import { useEffect, useState } from "react";
import { Activity, Database, Layers, ScanText, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { Badge } from "../design-system";
import { fetchHealth, type HealthResponse } from "../../services/api";

type EngineTab = "postgis" | "ocr" | "workbench";

const ENGINE_MODULES: Record<
  EngineTab,
  {
    eyebrow: string;
    title: string;
    description: string;
    specs: Array<{ label: string; value: string }>;
    badge: "emerald" | "amber" | "cyan";
  }
> = {
  postgis: {
    eyebrow: "POSTGIS SPATIAL STORAGE",
    title: "Spatial Indexing & Boundary Validation",
    description:
      "Stores citizen-submitted parcel boundaries in SRID 4326 with PostGIS spatial indexing and geometry checks.",
    specs: [
      { label: "Coordinate System", value: "EPSG:4326 (WGS 84)" },
      { label: "Area Calculation", value: "Dynamic UTM Projection" },
      { label: "Spatial Index", value: "PostGIS GIST" },
      { label: "Data Policy", value: "Real Records Only" },
    ],
    badge: "emerald",
  },
  ocr: {
    eyebrow: "AI DOCUMENT EXTRACTION",
    title: "Multi-Engine OCR & Field Extraction",
    description:
      "Processes uploaded PDF and image land records using PyMuPDF, RapidOCR, and Tesseract (English, Tamil, Hindi) for manual review.",
    specs: [
      { label: "Supported Formats", value: "PDF, PNG, JPG, TIFF" },
      { label: "OCR Engines", value: "Tesseract + RapidOCR + PyMuPDF" },
      { label: "File Integrity", value: "SHA-256 Digest" },
      { label: "Scope", value: "Assistive Review Only" },
    ],
    badge: "amber",
  },
  workbench: {
    eyebrow: "SPATIAL ANALYSIS",
    title: "Projected Area & Overlap Verification",
    description:
      "Validates WKT boundary shapes, computes parcel area in acres and square meters, and checks for spatial overlaps.",
    specs: [
      { label: "Topology Check", value: "PostGIS / Shapely" },
      { label: "Overlap Check", value: "Parcel Intersection" },
      { label: "Analytics", value: "District & Status Filters" },
      { label: "Exports", value: "JSON & CSV Summaries" },
    ],
    badge: "cyan",
  },
};

export function InteractiveParcelPreview() {
  const [activeTab, setActiveTab] = useState<EngineTab>("postgis");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        // Offline graceful fallback
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const mod = ENGINE_MODULES[activeTab];

  return (
    <div className="lt-card overflow-hidden">
      <div className="lt-card-header flex-wrap gap-3 bg-slate-50">
        <div>
          <div className="lt-card-eyebrow">PLATFORM CAPABILITIES</div>
          <div className="lt-card-title">Core Processing Pipeline</div>
        </div>

        <div className="lt-nav-tabs" role="tablist" aria-label="Architecture engine inspection">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "postgis"}
            className={`lt-nav-tab ${activeTab === "postgis" ? "is-active" : ""}`}
            onClick={() => setActiveTab("postgis")}
            style={{ fontSize: "11px" }}
          >
            POSTGIS
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ocr"}
            className={`lt-nav-tab ${activeTab === "ocr" ? "is-active" : ""}`}
            onClick={() => setActiveTab("ocr")}
            style={{ fontSize: "11px" }}
          >
            AI OCR
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "workbench"}
            className={`lt-nav-tab ${activeTab === "workbench" ? "is-active" : ""}`}
            onClick={() => setActiveTab("workbench")}
            style={{ fontSize: "11px" }}
          >
            WORKBENCH
          </button>
        </div>
      </div>

      <div className="lt-card-body space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 px-3 py-2 rounded-md border border-slate-200 bg-slate-50 text-xs">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <Activity size={14} className="text-emerald-600" />
            <span>
              {loading
                ? "Checking database connection..."
                : health?.database.postgis_enabled
                ? `PostgreSQL + PostGIS ${health.database.postgis_version || "Active"}`
                : health
                ? `Database: ${health.database.backend.toUpperCase()}`
                : "Backend Ready at localhost:8000"}
            </span>
          </div>
          <Badge variant={health?.status === "healthy" ? "emerald" : "amber"}>
            {health ? `SRID ${health.database.default_srid} · Online` : "System Ready"}
          </Badge>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {activeTab === "postgis" ? (
                <Database size={16} className="text-emerald-600" />
              ) : activeTab === "ocr" ? (
                <ScanText size={16} className="text-amber-600" />
              ) : (
                <SlidersHorizontal size={16} className="text-sky-600" />
              )}
              <span className="font-semibold text-sm text-slate-900">{mod.title}</span>
            </div>
            <Badge variant={mod.badge}>{mod.eyebrow.split(" ")[0]}</Badge>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">{mod.description}</p>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
            {mod.specs.map((spec) => (
              <div key={spec.label}>
                <div className="text-[11px] font-medium text-slate-500">{spec.label}</div>
                <div className="text-xs font-semibold text-slate-800 mt-0.5">{spec.value}</div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Layers size={12} className="text-emerald-600" /> Real Records Only
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck size={12} className="text-emerald-600" /> Human Review Supported
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
