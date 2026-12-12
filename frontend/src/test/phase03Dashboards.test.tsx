import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import type { UserRole } from "../services/api";

function seedSession(role: UserRole) {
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

function mockBackendApi(role: UserRole) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = String(input);
    const method = (init?.method || "GET").toUpperCase();

    if (url.includes("/api/v1/users/me")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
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
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/citizen/dashboard")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            total_registered_parcels: 1,
            uploaded_documents: 1,
            verified_parcels: 1,
            pending_applications: 0,
            correction_requested_count: 0,
            unread_notifications: 1,
            recent_activities: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/citizen/records/55/documents")) {
      return Promise.resolve(new Response("[]", { status: 200 }));
    }

    if (url.includes("/api/v1/citizen/records/55")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            record: {
              id: 55,
              owner_id: 10,
              survey_number: "KA-BLR-555/A",
              title: "Citizen Jakkur Plot",
              state: "Karnataka",
              district: "Bengaluru Urban",
              taluk: "Yelahanka",
              village: "Jakkur",
              extent_acres: 2.5,
              extent_hectares: 1.01,
              land_type: "agricultural",
              ownership_summary: "Test citizen",
              verification_status: "verified",
              risk_score: 0.1,
              risk_level: "low",
              is_synthetic_demo: false,
              geometry: "POLYGON((77.59 13.07, 77.60 13.07, 77.60 13.08, 77.59 13.08, 77.59 13.07))",
              centroid_lat: 13.075,
              centroid_lng: 77.595,
              document_count: 1,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            documents: [
              {
                id: 1,
                land_record_id: 55,
                uploaded_by_id: 10,
                document_type: "rtc_pahani",
                file_name: "jakkur_rtc.pdf",
                file_size_bytes: 102400,
                document_hash: "abc1234567890def",
                extracted_fields: {},
                comparison_status: "matched",
                uploaded_at: new Date().toISOString(),
              },
            ],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/citizen/records")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 55,
                owner_id: 10,
                survey_number: "KA-BLR-555/A",
                title: "Citizen Jakkur Plot",
                state: "Karnataka",
                district: "Bengaluru Urban",
                taluk: "Yelahanka",
                village: "Jakkur",
                extent_acres: 2.5,
                extent_hectares: 1.01,
                land_type: "agricultural",
                ownership_summary: "Test citizen",
                verification_status: "verified",
                risk_score: 0.1,
                risk_level: "low",
                is_synthetic_demo: false,
                geometry: "POLYGON((77.59 13.07, 77.60 13.07, 77.60 13.08, 77.59 13.08, 77.59 13.07))",
                centroid_lat: 13.075,
                centroid_lng: 77.595,
                document_count: 1,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            page_size: 12,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/citizen/applications")) {
      return Promise.resolve(
        new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 12 }), { status: 200 })
      );
    }

    if (url.includes("/api/v1/notifications")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                user_id: 10,
                title: "Parcel Verified",
                message: "KA-BLR-555/A approved.",
                category: "verification",
                is_read: false,
                created_at: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            page_size: 12,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/officer/dashboard")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            pending_document_verifications: 3,
            assigned_requests: 1,
            completed_verifications: 2,
            flagged_inconsistencies: 1,
            district_stats: [
              {
                district: "Pune",
                state: "Maharashtra",
                total_records: 2,
                verified_count: 1,
                pending_count: 0,
                flagged_count: 1,
              },
            ],
            recent_activities: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/officer/verifications/9/decision") && method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 9,
            request_code: "VR-2026-0009",
            land_record_id: 9,
            citizen_id: 2,
            survey_number: "MH-PUN-089/B",
            parcel_title: "Baner Demo Parcel",
            state: "Maharashtra",
            district: "Pune",
            village: "Baner",
            extent_acres: 6.1,
            status: "approved",
            priority: "urgent",
            risk_score: 0.81,
            risk_level: "high",
            ai_risk_indicators: [],
            review_comments: "Verified against district record.",
            assigned_officer_id: 10,
            assigned_officer_email: "revenue_officer@example.com",
            is_synthetic_demo: true,
            submitted_at: new Date().toISOString(),
            reviewed_at: new Date().toISOString(),
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/officer/verifications/9")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            request: {
              id: 9,
              request_code: "VR-2026-0009",
              land_record_id: 9,
              citizen_id: 2,
              survey_number: "MH-PUN-089/B",
              parcel_title: "Baner Demo Parcel",
              state: "Maharashtra",
              district: "Pune",
              village: "Baner",
              extent_acres: 6.1,
              status: "pending",
              priority: "urgent",
              risk_score: 0.81,
              risk_level: "high",
              ai_risk_indicators: [
                {
                  code: "EXTENT_MISMATCH_CRITICAL",
                  severity: "high",
                  detail: "Document extent exceeds cadastral extent.",
                },
              ],
              review_comments: null,
              assigned_officer_id: null,
              assigned_officer_email: null,
              is_synthetic_demo: true,
              submitted_at: new Date().toISOString(),
              reviewed_at: null,
            },
            land_record: {
              id: 9,
              owner_id: 2,
              survey_number: "MH-PUN-089/B",
              title: "Baner Demo Parcel",
              state: "Maharashtra",
              district: "Pune",
              taluk: "Haveli",
              village: "Baner",
              extent_acres: 6.1,
              extent_hectares: 2.47,
              land_type: "residential",
              ownership_summary: "Demo Owner",
              verification_status: "flagged",
              risk_score: 0.81,
              risk_level: "high",
              is_synthetic_demo: true,
              geometry: "POLYGON((73.77 18.55, 73.78 18.55, 73.78 18.56, 73.77 18.56, 73.77 18.55))",
              centroid_lat: 18.555,
              centroid_lng: 73.775,
              document_count: 1,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            documents: [
              {
                id: 9,
                land_record_id: 9,
                uploaded_by_id: 2,
                document_type: "mutation_extract",
                file_name: "baner_extract.pdf",
                file_size_bytes: 204800,
                document_hash: "deadbeef1234",
                extracted_fields: {},
                comparison_status: "mismatch_detected",
                uploaded_at: new Date().toISOString(),
              },
            ],
            field_comparisons: [
              {
                field_name: "Land Extent (Acres)",
                record_value: "6.10",
                document_value: "7.40",
                matches: false,
              },
            ],
            audit_history: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/officer/verifications")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 9,
                request_code: "VR-2026-0009",
                land_record_id: 9,
                citizen_id: 2,
                survey_number: "MH-PUN-089/B",
                parcel_title: "Baner Demo Parcel",
                state: "Maharashtra",
                district: "Pune",
                village: "Baner",
                extent_acres: 6.1,
                status: "pending",
                priority: "urgent",
                risk_score: 0.81,
                risk_level: "high",
                ai_risk_indicators: [],
                review_comments: null,
                assigned_officer_id: null,
                assigned_officer_email: null,
                is_synthetic_demo: true,
                submitted_at: new Date().toISOString(),
                reviewed_at: null,
              },
            ],
            total: 1,
            page: 1,
            page_size: 12,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/admin/dashboard")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            total_users: 12,
            total_land_records: 8,
            total_demo_records: 6,
            total_uploaded_documents: 8,
            pending_officer_approvals: 1,
            suspicious_records: 1,
            verified_records: 4,
            pending_records: 3,
            district_analytics: [
              {
                district: "Bengaluru Urban",
                state: "Karnataka",
                total_records: 3,
                verified_count: 2,
                pending_count: 1,
                flagged_count: 0,
              },
            ],
            recent_activities: [],
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/admin/users")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 21,
                full_name: "Applicant Officer",
                email: "applicant@example.com",
                mobile_number: "+919900112233",
                state: "Karnataka",
                district: "Mysuru",
                role: "citizen",
                requested_role: "revenue_officer",
                verification_status: "pending_verification",
                is_active: true,
                last_login_at: null,
                created_at: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            page_size: 15,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/admin/audit-logs")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                actor_id: 10,
                actor_email: "administrator@example.com",
                actor_role: "administrator",
                action: "USER_AUTHORIZATION_UPDATED",
                target_type: "user",
                target_id: "applicant@example.com",
                details: {},
                created_at: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            page_size: 15,
          }),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/parcels")) {
      return Promise.resolve(
        new Response(
          JSON.stringify([
            {
              id: 1,
              survey_number: "KA-BLR-104/A",
              title: "Cauvery Agro Buffer Plot (Demo)",
              state: "Karnataka",
              district: "Bengaluru Urban",
              village: "Jakkur",
              extent_acres: 4.25,
              extent_hectares: 1.72,
              land_type: "agricultural",
              verification_status: "verified",
              risk_level: "low",
              is_synthetic_demo: true,
              boundary_notice: "SYNTHETIC DEMONSTRATION PARCEL — NOT AN OFFICIAL CADASTRAL BOUNDARY",
              centroid_lat: 13.081,
              centroid_lng: 77.598,
              polygon_latlngs: [
                [13.078, 77.595],
                [13.078, 77.602],
                [13.084, 77.602],
              ],
            },
          ]),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/gis/analytics")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            data_source_label: "Aggregated from PostgreSQL/SQLite repository (6 parcels, including 6 synthetic demonstration records).",
            total_records: 6,
            synthetic_demo_records: 6,
            district_records: [
              {
                district: "Bengaluru Urban",
                state: "Karnataka",
                total_records: 2,
                verified_count: 1,
                pending_count: 1,
                flagged_count: 0,
              },
            ],
            verification_trends: [{ label: "Verified", count: 2, secondary_count: 0 }],
            document_processing: [{ label: "Rtc Pahani", count: 2, secondary_count: 2 }],
            pending_analysis: [{ label: "Urgent", count: 1, secondary_count: 0 }],
            risk_distribution: [{ label: "Low", count: 3, secondary_count: 0 }],
            monthly_activity: [{ label: "2026-12", count: 6, secondary_count: 0 }],
          }),
          { status: 200 }
        )
      );
    }

    return Promise.resolve(new Response("{}", { status: 404 }));
  });
}

function renderAt(route: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("Phase 03 Role-Based Dashboards, GIS Map & Analytics", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders Command Center and Citizen Portfolio and blocks citizen from /admin", async () => {
    seedSession("citizen");
    mockBackendApi("citizen");

    renderAt("/dashboard");
    expect(await screen.findByText("Welcome to LandTrace AI")).toBeInTheDocument();

    cleanup();
    renderAt("/citizen");
    expect(await screen.findByText("Citizen Land Portfolio & Provenance")).toBeInTheDocument();
    expect(await screen.findByText("KA-BLR-555/A")).toBeInTheDocument();
    expect(await screen.findByText("jakkur_rtc.pdf")).toBeInTheDocument();

    // Verify Citizen cannot access /admin route (redirects to /dashboard Home)
    cleanup();
    renderAt("/admin");
    expect(await screen.findByText("Welcome to LandTrace AI")).toBeInTheDocument();
  });

  it("renders Revenue Officer Verification Command Center and submits decision", async () => {
    seedSession("revenue_officer");
    mockBackendApi("revenue_officer");

    renderAt("/officer");
    expect(
      await screen.findByText("Revenue Officer Land Verification Command Center")
    ).toBeInTheDocument();
    expect(await screen.findByText("VR-2026-0009")).toBeInTheDocument();
    expect(await screen.findByText("EXTENT_MISMATCH_CRITICAL")).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText(/Officer Review Remarks/i),
      { target: { value: "Verified against district record." } }
    );
    fireEvent.click(screen.getByRole("button", { name: /Approve Verification/i }));

    await waitFor(() => {
      expect(screen.getByText(/Recorded 'approve' for VR-2026-0009/i)).toBeInTheDocument();
    });
  });

  it("renders Administrator Control Center with pending approvals and audit logs", async () => {
    seedSession("administrator");
    mockBackendApi("administrator");

    renderAt("/admin");
    expect(
      await screen.findByText("Government Land Intelligence Control Center")
    ).toBeInTheDocument();
    const matches = await screen.findAllByText("Applicant Officer");
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("USER_AUTHORIZATION_UPDATED")).toBeInTheDocument();
  });

  it("renders GIS Explorer and Land Analytics cleanly", async () => {
    seedSession("citizen");
    mockBackendApi("citizen");

    renderAt("/gis-map");
    expect(await screen.findByRole("heading", { name: "GIS Explorer" })).toBeInTheDocument();
    expect(await screen.findByText(/SYNTHETIC DEMONSTRATION PARCEL/i)).toBeInTheDocument();
    expect(screen.getByText("Cauvery Agro Buffer Plot (Demo)")).toBeInTheDocument();

    renderAt("/analytics");
    expect(await screen.findByText("Land Intelligence Analytics")).toBeInTheDocument();
    expect(await screen.findByText(/6 LIVE PARCELS/i)).toBeInTheDocument();
  });
});
