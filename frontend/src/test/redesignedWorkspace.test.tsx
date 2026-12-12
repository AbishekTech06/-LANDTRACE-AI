import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";

function seedCitizenSession() {
  window.localStorage.setItem("landtrace_onboarding_seen_v1_10", "1");
  window.localStorage.setItem(
    "landtrace_auth_session_v1",
    JSON.stringify({
      accessToken: "valid.access.token",
      refreshToken: "valid.refresh.token",
      rememberMe: true,
      user: {
        id: 10,
        full_name: "Abishek Citizen",
        email: "citizen@example.com",
        mobile_number: "+919876543210",
        state: "Tamil Nadu",
        district: "Chennai",
        role: "citizen",
        requested_role: "citizen",
        verification_status: "verified",
        is_active: true,
        last_login_at: null,
        created_at: new Date().toISOString(),
      },
    })
  );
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

describe("Next-Gen LandTrace AI Platform Workflows & Zero-Demo Policy", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders mandatory 9-step How It Works guide and OCR legal notice", async () => {
    renderAt("/how-it-works");
    expect(await screen.findByText("How LandTrace AI Works")).toBeInTheDocument();
    expect(
      screen.getByText(/OCR Assistance vs\. Official Land Ownership/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Open Citizen Portfolio/i)).toBeInTheDocument();
    expect(screen.getByText(/Run supported spatial analysis/i)).toBeInTheDocument();
  });

  it("shows empty states instead of fake demo data in Citizen Portfolio, GIS Explorer, and Analytics", async () => {
    seedCitizenSession();
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/users/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              id: 10,
              full_name: "Abishek Citizen",
              email: "citizen@example.com",
              mobile_number: "+919876543210",
              state: "Tamil Nadu",
              district: "Chennai",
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
      if (url.includes("/api/v1/citizen/dashboard")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              total_registered_parcels: 0,
              uploaded_documents: 0,
              verified_parcels: 0,
              pending_applications: 0,
              correction_requested_count: 0,
              unread_notifications: 0,
              recent_activities: [],
            }),
            { status: 200 }
          )
        );
      }
      if (
        url.includes("/api/v1/citizen/records") ||
        url.includes("/api/v1/citizen/applications") ||
        url.includes("/api/v1/documents") ||
        url.includes("/api/v1/notifications")
      ) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 12 }), { status: 200 })
        );
      }
      if (url.includes("/api/v1/gis/parcels")) {
        return Promise.resolve(new Response("[]", { status: 200 }));
      }
      if (url.includes("/api/v1/gis/analytics")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data_source_label: "Live PostgreSQL Telemetry (0 parcels)",
              total_records: 0,
              synthetic_demo_records: 0,
              total_mapped_parcels: 0,
              parcels_with_linked_documents: 0,
              matched_records: 0,
              unmatched_records: 0,
              spatial_inconsistencies: 0,
              overlapping_geometry_alerts: 0,
              historical_comparison_available: 0,
              pending_human_reviews: 0,
              district_records: [],
              verification_trends: [],
              document_processing: [],
              pending_analysis: [],
              risk_distribution: [],
              monthly_activity: [],
            }),
            { status: 200 }
          )
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderAt("/citizen");
    expect(await screen.findByText("No land records available.")).toBeInTheDocument();

    cleanup();
    renderAt("/gis-map");
    expect(await screen.findByText("No real parcel data available")).toBeInTheDocument();

    cleanup();
    renderAt("/analytics");
    expect(await screen.findByText("No analytics data available yet")).toBeInTheDocument();
  });

  it("validates WKT polygon geometry and calculates UTM area in Spatial Workbench", async () => {
    seedCitizenSession();
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = (init?.method || "GET").toUpperCase();

      if (url.includes("/api/v1/users/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              id: 10,
              full_name: "Abishek Citizen",
              email: "citizen@example.com",
              mobile_number: "+919876543210",
              state: "Tamil Nadu",
              district: "Chennai",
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
      if (url.includes("/api/v1/gis/spatial-validation") && method === "POST") {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              spatial_engine: {
                spatial_engine_mode: "postgis_native",
                postgis_enabled: true,
                postgis_version: "3.4.3",
                postgis_notice: "PostgreSQL + PostGIS 3.4.3 active.",
              },
              projected_metrics: {
                utm_epsg: 32644,
                area_sq_meters: 12000.5,
                area_hectares: 1.2,
                area_acres: 2.965,
                perimeter_meters: 440.0,
                is_valid: true,
                validity_reason: "Valid Geometry",
              },
              issues: [],
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("/api/v1/gis/parcels")) {
        return Promise.resolve(new Response("[]", { status: 200 }));
      }
      if (url.includes("/api/v1/documents") || url.includes("/api/v1/notifications")) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 12 }), { status: 200 })
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderAt("/workbench");
    expect(await screen.findByText("Boundary Validation & Area Calculation")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Boundary Coordinates/i), {
      target: { value: "POLYGON((80.2 13.0, 80.201 13.0, 80.201 13.001, 80.2 13.001, 80.2 13.0))" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Run Analysis/i }));

    expect(await screen.findByText(/VALID BOUNDARY/i)).toBeInTheDocument();
    expect(screen.getByText(/POSTGIS_NATIVE · UTM EPSG:32644/i)).toBeInTheDocument();
    expect(screen.getByText("2.9650")).toBeInTheDocument();
  });
});
