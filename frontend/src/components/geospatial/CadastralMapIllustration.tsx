import { Compass, ShieldCheck } from "lucide-react";

export function CadastralMapIllustration() {
  return (
    <div className="flex flex-col justify-between h-full gap-6 text-slate-100">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="inline-flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 grid place-items-center text-white" aria-hidden="true">
            <Compass size={19} />
          </div>
          <div>
            <div className="font-bold text-base text-white">LandTrace AI</div>
            <div className="text-xs text-slate-400">Geospatial Land Intelligence</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-medium text-emerald-300">
          <ShieldCheck size={13} />
          PostGIS Enabled
        </span>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
        <div className="flex justify-between items-center text-xs text-slate-400">
          <span>Coordinate Reference Grid</span>
          <span className="font-mono">WGS 84 · SRID 4326</span>
        </div>

        <svg
          viewBox="0 0 460 220"
          width="100%"
          role="img"
          aria-label="Animated cadastral survey parcel map illustration"
          className="block rounded-lg bg-[#0b1220] border border-slate-800"
        >
          <defs>
            <pattern id="cleanGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="460" height="220" fill="url(#cleanGrid)" />
          <polygon
            points="72,48 190,38 206,120 86,132"
            fill="rgba(16, 185, 129, 0.16)"
            stroke="#10b981"
            strokeWidth="1.6"
          />
          <polygon
            points="214,42 346,56 332,140 222,124"
            fill="rgba(56, 189, 248, 0.14)"
            stroke="#38bdf8"
            strokeWidth="1.6"
          />
          <polygon
            points="132,142 278,136 294,196 148,192"
            fill="rgba(251, 191, 36, 0.12)"
            stroke="#fbbf24"
            strokeWidth="1.6"
          />
          <text x="92" y="90" fill="#f8fafc" fontSize="10" fontFamily="Inter, sans-serif">
            Boundary Geometry
          </text>
          <text x="234" y="96" fill="#bae6fd" fontSize="10" fontFamily="Inter, sans-serif">
            Area Calculation
          </text>
          <text x="164" y="170" fill="#fde68a" fontSize="10" fontFamily="Inter, sans-serif">
            Document OCR Review
          </text>
        </svg>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-slate-400">Security</div>
            <div className="font-semibold text-white mt-0.5">Argon2id + JWT</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-slate-400">Database</div>
            <div className="font-semibold text-emerald-400 mt-0.5">PostgreSQL + PostGIS</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-slate-400">Document OCR</div>
            <div className="font-semibold text-amber-300 mt-0.5">Tesseract + RapidOCR</div>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-300 leading-relaxed">
        Sign in to access your Citizen Portfolio, upload land documents for OCR extraction, explore parcel boundaries on the GIS map, and run PostGIS spatial checks.
      </p>
    </div>
  );
}
