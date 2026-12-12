import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import type { UserRole } from "../services/api";

function seedSession(role: UserRole = "citizen") {
  window.localStorage.setItem(
    "landtrace_auth_session_v1",
    JSON.stringify({
      accessToken: "valid.access.token",
      refreshToken: "valid.refresh.token",
      rememberMe: true,
      user: {
        id: 10,
        full_name: `Test ${role}`,
        email: `${role}@example.com`,
        mobile_number: "+919876543210",
        state: "Karnataka",
        district: "Bengaluru Urban",
        role,
        requested_role: role,
        verification_status: "verified",
        is_active: true,
        last_login_at: null,
        created_at: new Date().toISOString(),
      },
    })
  );
}

const SAMPLE_PARCELS = [
  {
    id: 1,
    survey_number: "KA-BLR-104/A",
    subdivision_number: "A",
    title: "Jakkur Wet Agricultural Holding",
    state: "Karnataka",
    district: "Bengaluru Urban",
    taluk: "Yelahanka",
    village: "Jakkur",
    owner_name: "Test citizen",
    extent_acres: 2.5,
    extent_hectares: 1.01,
    projected_area_sq_meters: 10117.0,
    utm_epsg: 32643,
    land_type: "Agricultural",
    verification_status: "verified",
    risk_level: "low",
    centroid_lat: 13.078,
    centroid_lng: 77.606,
    polygon_latlngs: [
      [13.077, 77.605],
      [13.077, 77.607],
      [13.079, 77.607],
      [13.079, 77.605],
    ],
    boundary_notice: "SYNTHETIC DEMONSTRATION PARCEL — NOT AN OFFICIAL CADASTRAL BOUNDARY",
    geometry_geojson: {
      type: "Polygon",
      coordinates: [[[77.605, 13.077], [77.607, 13.077], [77.607, 13.079], [77.605, 13.079], [77.605, 13.077]]],
    },
    is_synthetic_demo: true,
    official_boundary_source: "synthetic_demo",
    data_source_label: "Synthetic Demo Dataset",
    active_spatial_issue_count: 1,
    linked_document_count: 1,
    has_history: true,
    has_historical_comparison: true,
  },
  {
    id: 2,
    survey_number: "TN-CHN-312/D",
    subdivision_number: "D",
    title: "Sholinganallur Vacant Plot",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Sholinganallur",
    village: "Perumbakkam",
    owner_name: "Test citizen",
    extent_acres: 1.25,
    extent_hectares: 0.51,
    projected_area_sq_meters: 5058.5,
    utm_epsg: 32644,
    land_type: "Urban",
    verification_status: "pending",
    risk_level: "medium",
    centroid_lat: 12.901,
    centroid_lng: 80.228,
    polygon_latlngs: [
      [12.9, 80.227],
      [12.9, 80.229],
      [12.902, 80.229],
      [12.902, 80.227],
    ],
    boundary_notice: "SYNTHETIC DEMONSTRATION PARCEL — NOT AN OFFICIAL CADASTRAL BOUNDARY",
    geometry_geojson: {
      type: "Polygon",
      coordinates: [[[80.227, 12.9], [80.229, 12.9], [80.229, 12.902], [80.227, 12.902], [80.227, 12.9]]],
    },
    is_synthetic_demo: true,
    official_boundary_source: "synthetic_demo",
    data_source_label: "Synthetic Demo Dataset",
    active_spatial_issue_count: 0,
    linked_document_count: 0,
    has_history: false,
    has_historical_comparison: false,
  },
];

function createFetchMock() {
  const analyticsUrls: string[] = [];
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = String(input);
    const method = (init?.method || "GET").toUpperCase();

    if (url.includes("/api/v1/users/me")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 10,
            full_name: "Test citizen",
            email: "citizen@example.com",
            mobile_number: "+919876543210",
            state: "Karnataka",
            district: "Bengaluru Urban",
            role: "citizen",
            requested_role: "citizen",
            verification_status: "verified",
            is_active: true,
            last_login_at: null,
            created_at: new Date().toISOString(),
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/parcels/1/spatial-analysis")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            parcel: SAMPLE_PARCELS[0],
            spatial_engine: {
              spatial_engine_mode: "sqlite_shapely_pyproj_fallback",
              postgis_enabled: false,
              postgis_version: null,
              postgis_notice: "PostgreSQL/PostGIS unavailable on current host; executed Shapely + PyProj UTM fallback.",
            },
            projected_metrics: {
              utm_epsg: 32643,
              area_sq_meters: 10117.2,
              area_hectares: 1.0117,
              area_acres: 2.5,
              perimeter_meters: 402.1,
              geodesic_area_sq_meters: 10116.8,
              is_valid: true,
              validity_reason: "Valid Geometry",
            },
            validation_issues: [
              {
                id: 501,
                issue_type: "overlapping_geometry",
                severity: "high",
                spatial_operation: "shapely.intersection (UTM EPSG:32643)",
                calculation_details: { overlap_sq_meters: 412.5, conflicting_survey_number: "KA-BLR-219/D" },
                evidence: "Boundary overlaps with KA-BLR-219/D by ~412.5 sq.m.",
                recommended_action: "Flag for revenue surveyor field check before boundary certification.",
                review_status: "open",
              },
            ],
            risk_analysis: {
              parcel_id: 1,
              survey_number: "KA-BLR-104/A",
              spatial_data_quality: [{ metric: "Geometry Validity", status: "valid" }],
              document_inconsistencies: [],
              potential_risk_indicators: [
                {
                  id: 701,
                  risk_category: "boundary_overlap",
                  severity: "high",
                  explanation: "Potential overlap detected with synthetic demo parcel KA-BLR-219/D.",
                  spatial_evidence: { overlap_sq_meters: 412.5 },
                  related_document_id: 42,
                  review_recommendation: "Submit spatial evidence for revenue officer review.",
                  verification_status: "open",
                },
              ],
              official_verification_decisions: {
                parcel_verification_status: "verified",
                linked_documents_count: 1,
                disclaimer: "Spatial risk indicators are advisory evidence only and do not establish ownership or fraud.",
              },
            },
            historical_summary: { history_available: true, snapshot_count: 2, difference_count: 2 },
            linked_documents: [
              {
                id: 42,
                file_name: "jakkur_patta_2025.pdf",
                document_type: "patta",
                processing_status: "completed",
                review_status: "verified",
                ocr_confidence: 0.91,
              },
            ],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/parcels/2/spatial-analysis")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            parcel: SAMPLE_PARCELS[1],
            spatial_engine: {
              spatial_engine_mode: "sqlite_shapely_pyproj_fallback",
              postgis_enabled: false,
              postgis_version: null,
              postgis_notice: "PostgreSQL/PostGIS unavailable on current host; executed Shapely + PyProj UTM fallback.",
            },
            projected_metrics: {
              utm_epsg: 32644,
              area_sq_meters: 5058.5,
              area_hectares: 0.5059,
              area_acres: 1.25,
              perimeter_meters: 285.0,
              geodesic_area_sq_meters: 5058.1,
              is_valid: true,
              validity_reason: "Valid Geometry",
            },
            validation_issues: [],
            risk_analysis: {
              parcel_id: 2,
              survey_number: "TN-CHN-312/D",
              spatial_data_quality: [],
              document_inconsistencies: [],
              potential_risk_indicators: [],
              official_verification_decisions: {
                parcel_verification_status: "pending",
                linked_documents_count: 0,
                disclaimer: "Advisory indicators only.",
              },
            },
            historical_summary: { history_available: false, snapshot_count: 0, difference_count: 0 },
            linked_documents: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/historical-comparison/1")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            parcel_id: 1,
            survey_number: "KA-BLR-104/A",
            history_available: true,
            snapshot_count: 2,
            message: "2 dated snapshots available for historical comparison.",
            timeline: [
              {
                id: 11,
                version_number: 1,
                effective_date: "2018-04-01T00:00:00Z",
                owner_name: "Raghavan Nair",
                survey_number: "KA-BLR-104/A",
                subdivision_number: "A",
                extent_acres: 2.8,
                extent_hectares: 1.13,
                land_type: "Agricultural",
                document_reference: "DOC-2018-104",
                source_document_id: null,
                change_summary: "Earlier seeded baseline snapshot",
                is_synthetic_demo: true,
              },
              {
                id: 12,
                version_number: 2,
                effective_date: "2024-07-15T00:00:00Z",
                owner_name: "Test citizen",
                survey_number: "KA-BLR-104/A",
                subdivision_number: "A",
                extent_acres: 2.5,
                extent_hectares: 1.01,
                land_type: "Agricultural",
                document_reference: "DOC-2024-104",
                source_document_id: 42,
                change_summary: "Subdivision road acquisition adjustment",
                is_synthetic_demo: true,
              },
            ],
            previous_record: null,
            current_record: null,
            differences: [
              {
                field_key: "extent_acres",
                field_label: "Extent (Acres)",
                previous_value: "2.8",
                current_value: "2.5",
                change_type: "modified",
              },
            ],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/historical-comparison/2")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            parcel_id: 2,
            survey_number: "TN-CHN-312/D",
            history_available: false,
            snapshot_count: 0,
            message: "Historical comparison unavailable: fewer than 2 dated snapshots exist for this parcel.",
            timeline: [],
            previous_record: null,
            current_record: null,
            differences: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/parcels")) {
      return Promise.resolve(new Response(JSON.stringify(SAMPLE_PARCELS), { status: 200 }));
    }

    if (url.includes("/api/v1/documents") && method === "GET") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 42,
                owner_id: 10,
                land_record_id: 1,
                file_name: "jakkur_patta_2025.pdf",
                content_type: "application/pdf",
                file_size_bytes: 20480,
                sha256_checksum: "abc123",
                document_type: "patta",
                classification_confidence: 0.94,
                processing_status: "completed",
                review_status: "verified",
                detected_languages: ["en", "ta"],
                ocr_confidence: 0.91,
                created_at: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            page_size: 50,
            total_pages: 1,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/spatial-validation") && method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            spatial_engine: {
              spatial_engine_mode: "sqlite_shapely_pyproj_fallback",
              postgis_enabled: false,
              postgis_version: null,
              postgis_notice: "PostgreSQL/PostGIS unavailable on current host; executed Shapely + PyProj UTM fallback.",
            },
            validated_parcel_count: 2,
            total_issues_detected: 1,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/document-matching") && method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            document_id: 42,
            document_filename: "jakkur_patta_2025.pdf",
            extracted_summary: { survey_number: "KA-BLR-104/A", village: "Jakkur" },
            missing_fields: ["subdivision_number"],
            is_ambiguous: true,
            selection_policy: "ambiguity_preserved_no_auto_select",
            candidates: [
              {
                land_record_id: 1,
                survey_number: "KA-BLR-104/A",
                title: "Jakkur Wet Agricultural Holding",
                village: "Jakkur",
                district: "Bengaluru Urban",
                state: "Karnataka",
                extent_acres: 2.5,
                is_synthetic_demo: true,
                match_confidence: 0.86,
                match_status: "ambiguous_candidate",
                is_ambiguous: true,
                matched_fields: ["survey_number", "village"],
                conflicting_fields: [
                  { field: "owner_name", document_value: "R. Nair", parcel_value: "Test citizen" },
                ],
                missing_fields: ["subdivision_number"],
                selected: false,
              },
              {
                land_record_id: 99,
                survey_number: "KA-BLR-104/B",
                title: "Jakkur Adjacent Holding",
                village: "Jakkur",
                district: "Bengaluru Urban",
                state: "Karnataka",
                extent_acres: 2.1,
                is_synthetic_demo: true,
                match_confidence: 0.81,
                match_status: "ambiguous_candidate",
                is_ambiguous: true,
                matched_fields: ["village"],
                conflicting_fields: [],
                missing_fields: [],
                selected: false,
              },
            ],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/risk-indicators/1/submit-review") && method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({ parcel_id: 1, submitted_issue_count: 1, status: "submitted_for_review" }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/analytics")) {
      analyticsUrls.push(url);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            total_records: 5,
            synthetic_demo_records: 5,
            data_source_label: "Synthetic Demonstration Cadastral Dataset (Non-Official)",
            total_mapped_parcels: 5,
            parcels_with_linked_documents: 3,
            matched_records: 3,
            unmatched_records: 2,
            spatial_inconsistencies: 2,
            overlapping_geometry_alerts: 1,
            historical_comparison_available: 2,
            pending_human_reviews: 2,
            district_records: [
              { district: "Bengaluru Urban", total_records: 3, verified_count: 2, flagged_count: 1 },
            ],
            verification_trends: [{ label: "Verified", count: 3 }],
            document_processing: [{ label: "Patta", count: 3, secondary_count: 2 }],
            pending_analysis: [{ label: "High", count: 1 }],
            risk_distribution: [{ label: "Low", count: 3 }],
            monthly_activity: [{ label: "2026-12", count: 7 }],
          }),
          { status: 200 }
        )
      );
    }

    return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
  });

  return { fetchSpy, analyticsUrls };
}

describe("Phase 05 GIS Intelligence & Spatial Verification UI", () => {
  beforeEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("renders GIS Intelligence Center, runs spatial validation, preserves doc match ambiguity, shows historical diffs, and submits risk review", async () => {
    seedSession("citizen");
    createFetchMock();

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/gis-map"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole("heading", { name: "GIS Explorer" })).toBeInTheDocument();
    const epsgMatches = await screen.findAllByText(/EPSG:32643/i);
    expect(epsgMatches.length).toBeGreaterThanOrEqual(1);

    const overlaySelect = screen.getByLabelText(/Overlay Layer/i);
    fireEvent.change(overlaySelect, { target: { value: "spatial_risk" } });
    fireEvent.change(overlaySelect, { target: { value: "historical_changes" } });

    fireEvent.click(screen.getByRole("button", { name: /Run Spatial Validation/i }));
    await waitFor(() => {
      expect(screen.getByText(/Validated 2 parcel/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Spatial review comments/i), {
      target: { value: "Confirm overlap perimeter in field inspection." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Spatial Issues for Human Review/i }));
    await waitFor(() => {
      expect(screen.getByText(/Submitted 1 spatial issue/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("tab", { name: /Doc Match/i }));
    fireEvent.click(await screen.findByRole("button", { name: /^Match$/i }));
    expect(await screen.findByText(/ambiguity_preserved_no_auto_select/i)).toBeInTheDocument();
    expect(screen.getByText(/KA-BLR-104\/B/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^History$/i }));
    expect(await screen.findByText(/Raghavan Nair/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^Risk$/i }));
    expect(await screen.findByText(/BOUNDARY_OVERLAP/i)).toBeInTheDocument();
  });

  it("renders Phase 05 Land Analytics KPIs, filters by district and village, and exposes Export Summary", async () => {
    seedSession("citizen");
    const { analyticsUrls } = createFetchMock();

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/analytics"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Land Intelligence Analytics/i)).toBeInTheDocument();
    expect(await screen.findByText(/Total Mapped Parcels/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Document Matching/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Spatial Validation & Overlaps/i)).toBeInTheDocument();
    expect(screen.getByText(/Pending Human Reviews/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export Summary/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/District/i), { target: { value: "Bengaluru Urban" } });
    fireEvent.change(screen.getByLabelText(/Village/i), { target: { value: "Jakkur" } });

    await waitFor(() => {
      expect(
        analyticsUrls.some(
          (u) => u.includes("district=Bengaluru") && u.includes("village=Jakkur")
        )
      ).toBe(true);
    });
  });
});
