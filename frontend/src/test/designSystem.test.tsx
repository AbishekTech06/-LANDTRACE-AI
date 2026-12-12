import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { Badge, KpiTile, StatusPill } from "../components/design-system";
import { wktToSvgPoints } from "../lib/wktPreview";
import { DesignSystemWorkbench } from "../pages/DesignSystemWorkbench";

describe("LandTrace AI Design System", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders StatusPill for PostGIS and SQLite fallback modes", () => {
    const { rerender } = render(
      <StatusPill
        database={{
          backend: "postgresql",
          url_redacted: "postgresql+psycopg://***@localhost:5432/landtrace",
          postgis_enabled: true,
          postgis_version: "3.4.2",
          fallback_active: false,
          fallback_reason: null,
          default_srid: 4326,
        }}
      />
    );
    expect(screen.getByText(/POSTGRES \+ POSTGIS 3\.4\.2/i)).toBeInTheDocument();

    rerender(
      <StatusPill
        database={{
          backend: "sqlite",
          url_redacted: "sqlite:///./data/landtrace_fallback.db",
          postgis_enabled: false,
          postgis_version: null,
          fallback_active: true,
          fallback_reason: "Postgres offline",
          default_srid: 4326,
        }}
      />
    );
    expect(screen.getByText(/SQLITE FALLBACK ACTIVE/i)).toBeInTheDocument();
  });

  it("normalizes WKT polygons into SVG coordinates", () => {
    const points = wktToSvgPoints("POLYGON((0 0, 10 0, 10 10, 0 10, 0 0))");
    expect(points).toBe("8.0,56.0 56.0,56.0 56.0,8.0 8.0,8.0 8.0,56.0");
  });

  it("renders Badge and KpiTile primitives", () => {
    render(
      <div>
        <Badge variant="emerald" pulse>VERIFIED</Badge>
        <KpiTile label="NDVI Index" value="0.84" meta="Canopy healthy" />
      </div>
    );
    expect(screen.getByText("VERIFIED")).toBeInTheDocument();
    expect(screen.getByText("NDVI Index")).toBeInTheDocument();
    expect(screen.getByText("0.84")).toBeInTheDocument();
  });

  it("switches between Telemetry and Design System tabs in the workbench", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/v1/health")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              status: "healthy",
              service: "LandTrace AI",
              version: "0.1.0",
              timestamp: new Date().toISOString(),
              database: {
                backend: "sqlite",
                url_redacted: "sqlite:///./data/landtrace_fallback.db",
                postgis_enabled: false,
                postgis_version: null,
                fallback_active: true,
                fallback_reason: "Postgres offline",
                default_srid: 4326,
              },
              architecture: {
                api_version: "v1",
                environment: "development",
                parcel_count: 1,
              },
            }),
            { status: 200 }
          )
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify([
            {
              id: 1,
              parcel_code: "LT-PAR-0001",
              title: "Cascade Watershed Buffer Zone A",
              region: "Pacific Northwest Sector 04",
              area_hectares: 142.85,
              ndvi_score: 0.78,
              status: "monitored",
              geometry: "POLYGON((-122.42 45.52, -122.40 45.52, -122.40 45.54, -122.42 45.54, -122.42 45.52))",
              centroid_lat: 45.53,
              centroid_lng: -122.41,
              created_at: new Date().toISOString(),
            },
          ]),
          { status: 200 }
        )
      );
    });

    render(
      <MemoryRouter>
        <DesignSystemWorkbench />
      </MemoryRouter>
    );
    expect(await screen.findByText("Cascade Watershed Buffer Zone A")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Design System" }));
    expect(screen.getByText("Obsidian Cartographic Palette")).toBeInTheDocument();
  });
});
