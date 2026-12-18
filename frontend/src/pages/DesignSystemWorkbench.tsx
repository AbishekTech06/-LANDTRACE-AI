import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Layers, Database, Compass, Check, Copy, Plus, ArrowLeft } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  KpiTile,
  StatusPill,
  TopBar,
} from "../components/design-system";
import { AppShell } from "../layouts/AppShell";
import { wktToSvgPoints } from "../lib/wktPreview";
import {
  createParcel,
  fetchHealth,
  fetchParcels,
  type HealthResponse,
  type Parcel,
} from "../services/api";

const COLOR_TOKENS = [
  { name: "Deep Forest", cssVar: "--lt-bg-canvas", hex: "#071D16", role: "Base Canvas" },
  { name: "Rich Green", cssVar: "--lt-bg-surface", hex: "#0B2B20", role: "Glass Surfaces" },
  { name: "Main Text", cssVar: "--lt-text-primary", hex: "#F8FAF5", role: "Primary Typography" },
  { name: "Secondary Text", cssVar: "--lt-text-secondary", hex: "#A7B8AC", role: "Muted Labels" },
  { name: "Emerald Trust", cssVar: "--lt-emerald-500", hex: "#10B981", role: "Primary Action / Verified" },
  { name: "Metallic Gold", cssVar: "--lt-gold-400", hex: "#D4AF37", role: "Parcel Boundaries" },
  { name: "Champagne Gold", cssVar: "--lt-gold-300", hex: "#F5D77A", role: "Selective Highlights" },
];

export function DesignSystemWorkbench() {
  const [activeTab, setActiveTab] = useState<string>("telemetry");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const [parcelCode, setParcelCode] = useState("LT-PAR-0003");
  const [title, setTitle] = useState("Columbia Basin Telemetry Grid");
  const [region, setRegion] = useState("Plateau Sector 07");
  const [areaHectares, setAreaHectares] = useState("64.5");
  const [ndviScore, setNdviScore] = useState("0.79");
  const [geometry, setGeometry] = useState(
    "POLYGON((-121.18 45.61, -121.14 45.61, -121.14 45.64, -121.18 45.64, -121.18 45.61))"
  );
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadTelemetry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthData, parcelData] = await Promise.all([
        fetchHealth(),
        fetchParcels(),
      ]);
      setHealth(healthData);
      setParcels(parcelData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Backend telemetry unavailable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTelemetry();
  }, [loadTelemetry]);

  const handleCopyToken = async (cssVar: string) => {
    try {
      await navigator.clipboard?.writeText(`var(${cssVar})`);
    } catch {
      // Clipboard API may be unavailable in headless environments
    }
    setCopiedToken(cssVar);
    setTimeout(() => setCopiedToken(null), 1400);
  };

  const handleCreateParcel = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitMsg(null);
    try {
      const created = await createParcel({
        parcel_code: parcelCode.trim(),
        title: title.trim(),
        region: region.trim(),
        area_hectares: Number(areaHectares),
        ndvi_score: Number(ndviScore),
        status: "verified",
        geometry: geometry.trim(),
      });
      setSubmitMsg(`Registered ${created.parcel_code} (${created.centroid_lat}, ${created.centroid_lng})`);
      const nextNum = parcels.length + 2;
      setParcelCode(`LT-PAR-000${nextNum}`);
      await loadTelemetry();
    } catch (err) {
      setSubmitMsg(err instanceof Error ? err.message : "Failed to register parcel");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      topBar={
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          tabs={[
            { id: "telemetry", label: "Architecture & Telemetry" },
            { id: "design-system", label: "Design System" },
          ]}
          statusSlot={
            <StatusPill
              database={health?.database}
              loading={loading}
              error={error}
            />
          }
        />
      }
    >
      <div className="grid gap-5 lt-page-enter">
        <section className="flex items-end justify-between flex-wrap gap-4">
          <div>
            <Badge variant="teal">FOUNDATION WORKBENCH · EPSG:4326</Badge>
            <h1 className="text-2xl font-bold text-[#F8FAF5] mt-2.5">
              LandTrace AI Spatial Foundation
            </h1>
            <p className="text-sm text-[#A7B8AC] mt-1 max-w-2xl">
              Architecture console verifying FastAPI spatial persistence, PostgreSQL + PostGIS readiness, and the
              Luminous 3D Cadastral UI design system.
            </p>
          </div>
          <div className="flex gap-2.5 items-center flex-wrap">
            <Link to="/" className="lt-btn lt-btn--ghost lt-btn--sm no-underline">
              <ArrowLeft size={14} />
              Portal Home
            </Link>
            <Button variant="secondary" onClick={() => void loadTelemetry()} disabled={loading}>
              <RefreshCw size={14} />
              Refresh Telemetry
            </Button>
          </div>
        </section>

        <section className="lt-kpi-grid">
          <KpiTile
            label="Database Engine"
            value={health ? health.database.backend.toUpperCase() : "OFFLINE"}
            meta={
              health?.database.fallback_active
                ? "Automatic SQLite fallback active"
                : health?.database.postgis_enabled
                ? `PostGIS ${health.database.postgis_version}`
                : "Direct spatial adapter"
            }
            accent={health?.database.fallback_active ? "amber" : "emerald"}
            icon={<Database size={14} />}
          />
          <KpiTile
            label="Spatial Reference"
            value={`EPSG:${health?.database.default_srid ?? 4326}`}
            meta="WGS 84 Geographic Coordinate System"
            accent="teal"
            icon={<Compass size={14} />}
          />
          <KpiTile
            label="Registered Parcels"
            value={health?.architecture.parcel_count ?? parcels.length}
            meta="Active baseline WKT / PostGIS geometries"
            accent="emerald"
            icon={<Layers size={14} />}
          />
          <KpiTile
            label="API Environment"
            value={(health?.architecture.environment ?? "standby").toUpperCase()}
            meta={health ? `v${health.version} · ${health.architecture.api_version}` : "Start backend on :8000"}
            accent={error ? "rose" : "navy"}
          />
        </section>

        {activeTab === "telemetry" ? (
          <div className="lt-grid-2">
            <Card
              eyebrow="SPATIAL REGISTRY"
              title="Geospatial Parcel Geometries"
              description="Seeded and registered WKT polygons rendered with normalized SVG footprint previews."
            >
              {error ? (
                <div className="lt-alert lt-alert--error">
                  Backend API unreachable ({error}). Start FastAPI (`uvicorn app.main:app --port 8000`) to inspect live
                  database telemetry.
                </div>
              ) : (
                <div className="lt-parcel-list">
                  {parcels.map((parcel) => {
                    const points = wktToSvgPoints(parcel.geometry);
                    return (
                      <div key={parcel.id} className="lt-parcel-row">
                        <div className="w-[76px] h-[64px] rounded-xl bg-[#071D16] border border-[#D4AF37]/35 grid place-items-center">
                          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                            {points ? (
                              <polygon
                                points={points}
                                fill="rgba(16, 185, 129, 0.24)"
                                stroke="#D4AF37"
                                strokeWidth="1.9"
                              />
                            ) : (
                              <circle cx="32" cy="32" r="5" fill="#D4AF37" />
                            )}
                          </svg>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="lt-mono text-xs font-semibold text-[#F5D77A]">
                              {parcel.parcel_code}
                            </span>
                            <strong className="text-sm text-[#F8FAF5]">{parcel.title}</strong>
                          </div>
                          <div className="text-xs text-[#A7B8AC] mt-0.5">
                            {parcel.region} · {parcel.area_hectares.toFixed(2)} ha · NDVI {parcel.ndvi_score.toFixed(2)}
                          </div>
                          {parcel.centroid_lat !== null && parcel.centroid_lng !== null ? (
                            <div className="lt-mono text-[11px] text-[#A7B8AC] mt-1">
                              Centroid: {parcel.centroid_lat.toFixed(4)}°, {parcel.centroid_lng.toFixed(4)}°
                            </div>
                          ) : null}
                        </div>

                        <Badge variant={parcel.status === "verified" ? "emerald" : "teal"}>
                          {parcel.status.toUpperCase()}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card
              eyebrow="DUAL-MODE PERSISTENCE TEST"
              title="Register Spatial Parcel"
              description="Submits a validated EPSG:4326 WKT polygon to PostGIS or SQLite fallback."
            >
              <form onSubmit={(e) => void handleCreateParcel(e)} style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label className="lt-label" htmlFor="parcel-code">Parcel Code</label>
                    <input
                      id="parcel-code"
                      className="lt-input lt-mono"
                      value={parcelCode}
                      onChange={(e) => setParcelCode(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="lt-label" htmlFor="parcel-region">Sector / Region</label>
                    <input
                      id="parcel-region"
                      className="lt-input"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="lt-label" htmlFor="parcel-title">Parcel Title</label>
                  <input
                    id="parcel-title"
                    className="lt-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label className="lt-label" htmlFor="parcel-area">Area (Hectares)</label>
                    <input
                      id="parcel-area"
                      type="number"
                      step="0.01"
                      className="lt-input lt-mono"
                      value={areaHectares}
                      onChange={(e) => setAreaHectares(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="lt-label" htmlFor="parcel-ndvi">NDVI Score</label>
                    <input
                      id="parcel-ndvi"
                      type="number"
                      step="0.01"
                      min="-1"
                      max="1"
                      className="lt-input lt-mono"
                      value={ndviScore}
                      onChange={(e) => setNdviScore(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="lt-label" htmlFor="parcel-wkt">Geometry (WKT · EPSG:4326)</label>
                  <textarea
                    id="parcel-wkt"
                    rows={3}
                    className="lt-input lt-mono"
                    value={geometry}
                    onChange={(e) => setGeometry(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                  <Button type="submit" variant="primary" disabled={submitting}>
                    <Plus size={14} />
                    {submitting ? "Persisting..." : "Persist Parcel"}
                  </Button>
                  {submitMsg ? (
                    <span className="lt-mono text-xs text-[#10B981] font-medium">
                      {submitMsg}
                    </span>
                  ) : null}
                </div>
              </form>
            </Card>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "20px" }}>
            <Card
              elevated3d
              eyebrow="COLOR TOKENS"
              title="Luminous 3D Cadastral Palette"
              description="Click any swatch to copy its CSS custom property reference."
            >
              <p className="text-xs text-[#A7B8AC] mb-3">
                Migrated cleanly from the legacy <span className="font-medium text-[#F5D77A]">Obsidian Cartographic Palette</span> to Forest &amp; Gold tokens.
              </p>
              <div className="lt-swatch-grid">
                {COLOR_TOKENS.map((token) => (
                  <button
                    key={token.cssVar}
                    type="button"
                    className="lt-swatch lt-3d-card w-full"
                    onClick={() => void handleCopyToken(token.cssVar)}
                  >
                    <div className="lt-swatch-color" style={{ backgroundColor: token.hex }} />
                    <div className="lt-swatch-info">
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                        <strong style={{ fontSize: "13px" }}>{token.name}</strong>
                        {copiedToken === token.cssVar ? (
                          <Check size={13} className="text-[#10B981]" />
                        ) : (
                          <Copy size={12} className="text-[#A7B8AC]" />
                        )}
                      </div>
                      <div className="lt-mono text-[11px] text-[#A7B8AC] mt-1">
                        {token.hex} · {token.role}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            <div className="lt-grid-2">
              <Card
                eyebrow="COMPONENT PRIMITIVES"
                title="Buttons & Semantic Telemetry Badges"
                description="Consistent interactive hierarchy across primary, secondary, and ghost controls."
              >
                <div style={{ display: "grid", gap: "18px" }}>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <Button variant="primary">Primary Action</Button>
                    <Button variant="secondary">Secondary Control</Button>
                    <Button variant="ghost">Ghost Trigger</Button>
                    <Button variant="primary" size="sm">Compact</Button>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <Badge variant="emerald" pulse>POSTGIS ACTIVE</Badge>
                    <Badge variant="cyan">SENTINEL-2 PASS</Badge>
                    <Badge variant="amber" pulse>SQLITE FALLBACK</Badge>
                    <Badge variant="rose">BOUNDARY DRIFT</Badge>
                    <Badge variant="neutral">EPSG:4326</Badge>
                  </div>
                </div>
              </Card>

              <Card
                eyebrow="TYPOGRAPHY SPEC"
                title="Display, Body & Spatial Monospace"
                description="Tabular numerals preserve vertical alignment across live telemetry tables."
              >
                <div className="grid gap-3">
                  <div>
                    <div className="lt-mono text-[11px] text-[#A7B8AC]">
                      DISPLAY · PLUS JAKARTA SANS
                    </div>
                    <div className="text-xl font-bold text-[#F8FAF5]">
                      Watershed Canopy Telemetry
                    </div>
                  </div>
                  <div>
                    <div className="lt-mono text-[11px] text-[#A7B8AC]">
                      MONO · JETBRAINS MONO (TABULAR)
                    </div>
                    <div className="lt-mono text-sm text-[#F5D77A] font-medium">
                      45.5300° N, 122.4100° W · SRID 4326 · NDVI +0.784
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
