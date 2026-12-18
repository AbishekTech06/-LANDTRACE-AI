import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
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
    polygonPoints: string;
    polygonStroke: string;
    polygonFill: string;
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
    polygonPoints: "24,20 112,14 128,60 32,68",
    polygonStroke: "#D4AF37",
    polygonFill: "rgba(16, 185, 129, 0.24)",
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
    polygonPoints: "40,14 134,22 118,68 28,58",
    polygonStroke: "#F5D77A",
    polygonFill: "rgba(212, 175, 55, 0.2)",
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
    polygonPoints: "28,24 124,16 138,56 46,66",
    polygonStroke: "#10B981",
    polygonFill: "rgba(245, 215, 122, 0.2)",
  },
};

export function InteractiveParcelPreview() {
  const [activeTab, setActiveTab] = useState<EngineTab>("postgis");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const prefersReduced = useReducedMotion();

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
    <div className="lt-card lt-3d-glass overflow-hidden rounded-2xl">
        <div className="lt-card-header flex-wrap gap-3 bg-[#071D16]/70">
          <div>
            <div className="lt-card-eyebrow">PLATFORM CAPABILITIES</div>
            <div className="lt-card-title">Core Processing Pipeline</div>
          </div>

          <div className="lt-nav-tabs relative" role="tablist" aria-label="Architecture engine inspection">
            {(
              [
                { id: "postgis", label: "POSTGIS" },
                { id: "ocr", label: "AI OCR" },
                { id: "workbench", label: "WORKBENCH" },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`lt-nav-tab relative z-10 ${active ? "is-active" : ""}`}
                  onClick={() => setActiveTab(tab.id)}
                  style={{ fontSize: "11px" }}
                >
                  {active ? (
                    <motion.span
                      layoutId="hero-preview-tab"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-[7px] bg-[#0B2B20] border border-[#D4AF37]/40 shadow-xs -z-10"
                      aria-hidden="true"
                    />
                  ) : null}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lt-card-body space-y-4 relative">
          {/* Layer 1: Cadastral Survey Grid + Extruded Polygon Footprint */}
          <div className="relative rounded-xl border border-[#D4AF37]/25 bg-[#071D16]/85 px-3.5 py-2.5 flex items-center justify-between gap-3 lt-survey-grid">
            <div className="flex items-center gap-2.5 min-w-0">
              <svg width="74" height="40" viewBox="0 0 160 80" className="shrink-0" aria-hidden="true">
                <polygon
                  points={mod.polygonPoints}
                  transform="translate(4, 6)"
                  fill="rgba(2, 10, 7, 0.5)"
                />
                <polygon
                  points={mod.polygonPoints}
                  fill={mod.polygonFill}
                  stroke={mod.polygonStroke}
                  strokeWidth="3"
                />
              </svg>
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Layer 1 · Cadastral Footprint
                </div>
                <div className="text-xs font-semibold text-[#F8FAF5] truncate">
                  {activeTab === "postgis"
                    ? "SRID 4326 Geometry"
                    : activeTab === "ocr"
                      ? "Patta / Deed Scan"
                      : "Projected UTM Grid"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
              <Badge variant={health?.status === "healthy" ? "emerald" : "amber"} className="lt-3d-pill">
                {health ? `SRID ${health.database.default_srid} · Online` : "System Ready"}
              </Badge>
            </div>
          </div>

          <div className="flex items-center justify-between flex-wrap gap-2 px-3 py-2 rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/75 text-xs">
            <div className="flex items-center gap-2 font-medium text-[#F8FAF5]">
              <Activity size={14} className="text-[#10B981]" />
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
            <span className="font-mono text-[11px] font-semibold text-[#F5D77A]">
              {mod.eyebrow}
            </span>
          </div>

          <motion.div
            key={activeTab}
            initial={prefersReduced ? false : { opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="rounded-xl border border-[#D4AF37]/25 bg-[#071D16]/80 backdrop-blur-md p-4 space-y-3 shadow-[0_14px_28px_-10px_rgba(2,10,7,0.65)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeTab === "postgis" ? (
                  <Database size={16} className="text-[#10B981]" />
                ) : activeTab === "ocr" ? (
                  <ScanText size={16} className="text-amber-400" />
                ) : (
                  <SlidersHorizontal size={16} className="text-[#F5D77A]" />
                )}
                <span className="font-semibold text-sm text-[#F8FAF5]">{mod.title}</span>
              </div>
              <Badge variant={mod.badge}>{mod.eyebrow.split(" ")[0]}</Badge>
            </div>

            <p className="text-xs text-[#A7B8AC] leading-relaxed">{mod.description}</p>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#D4AF37]/15">
              {mod.specs.map((spec) => (
                <div key={spec.label}>
                  <div className="text-[11px] font-medium text-[#A7B8AC]">{spec.label}</div>
                  <div className="text-xs font-semibold text-[#F8FAF5] mt-0.5">{spec.value}</div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#D4AF37]/15 flex items-center justify-between text-[11px] text-[#A7B8AC]">
              <span className="inline-flex items-center gap-1">
                <Layers size={12} className="text-[#10B981]" /> Real Records Only
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck size={12} className="text-[#10B981]" /> Human Review Supported
              </span>
            </div>
          </motion.div>
        </div>
      </div>
  );
}
