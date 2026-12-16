import { Compass, ShieldCheck } from "lucide-react";

export function CadastralMapIllustration() {
  return (
    <div className="flex flex-col justify-between h-full gap-6 text-slate-900">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="inline-flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-teal-600 to-emerald-500 grid place-items-center text-white shadow-md"
            aria-hidden="true"
          >
            <Compass size={20} />
          </div>
          <div>
            <div className="font-bold text-base text-slate-900 tracking-tight">LandTrace AI</div>
            <div className="text-xs font-medium text-blue-600">Geospatial Land Intelligence</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-emerald-200 shadow-sm text-xs font-semibold text-emerald-700">
          <ShieldCheck size={13} />
          PostGIS Enabled
        </span>
      </div>

      <div className="rounded-2xl border border-blue-200/70 bg-white/90 backdrop-blur-md p-4 sm:p-5 shadow-card space-y-4">
        <div className="flex justify-between items-center text-xs text-slate-600 font-medium">
          <span>Coordinate Reference Grid</span>
          <span className="font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
            WGS 84 · SRID 4326
          </span>
        </div>

        <svg
          viewBox="0 0 460 220"
          width="100%"
          role="img"
          aria-label="Animated cadastral survey parcel map illustration"
          className="block rounded-xl bg-gradient-to-br from-[#f8fbff] via-[#f0f9ff] to-[#ecfdf5] border border-blue-100"
        >
          <defs>
            <pattern id="brightSurveyGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(37, 99, 235, 0.08)" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect width="460" height="220" fill="url(#brightSurveyGrid)" />

          {/* Boundary Polygon 1 (Emerald) */}
          <polygon
            points="72,48 190,38 206,120 86,132"
            fill="rgba(16, 185, 129, 0.16)"
            stroke="#059669"
            strokeWidth="2"
          />
          <circle cx="72" cy="48" r="3.5" fill="#059669" />
          <circle cx="190" cy="38" r="3.5" fill="#059669" />
          <circle cx="206" cy="120" r="3.5" fill="#059669" />
          <circle cx="86" cy="132" r="3.5" fill="#059669" />

          {/* Boundary Polygon 2 (Blue/Cyan) */}
          <polygon
            points="214,42 346,56 332,140 222,124"
            fill="rgba(37, 99, 235, 0.14)"
            stroke="#2563eb"
            strokeWidth="2"
          />
          <circle cx="214" cy="42" r="3.5" fill="#2563eb" />
          <circle cx="346" cy="56" r="3.5" fill="#2563eb" />

          {/* Boundary Polygon 3 (Violet) */}
          <polygon
            points="132,142 278,136 294,196 148,192"
            fill="rgba(124, 58, 237, 0.12)"
            stroke="#7c3aed"
            strokeWidth="2"
          />
          <circle cx="278" cy="136" r="3.5" fill="#7c3aed" />

          <text x="92" y="90" fill="#065f46" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">
            Boundary Geometry
          </text>
          <text x="234" y="96" fill="#1e40af" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">
            Area Calculation
          </text>
          <text x="164" y="170" fill="#5b21b6" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">
            Document OCR Review
          </text>
        </svg>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70">
            <div className="text-slate-500">Security</div>
            <div className="font-semibold text-blue-700 mt-0.5">Argon2id + JWT</div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
            <div className="text-slate-500">Database</div>
            <div className="font-semibold text-emerald-700 mt-0.5">PostgreSQL + PostGIS</div>
          </div>
          <div className="p-2.5 rounded-xl bg-violet-50/70 border border-violet-200/70">
            <div className="text-slate-500">Document OCR</div>
            <div className="font-semibold text-violet-700 mt-0.5">Tesseract + RapidOCR</div>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed bg-white/75 rounded-xl p-3.5 border border-slate-200/70">
        Access your Citizen Portfolio, upload Patta and Sale Deeds for Tamil/English OCR extraction, explore parcel
        boundaries on the GIS map, and run PostGIS spatial checks with real database precision.
      </p>
    </div>
  );
}
