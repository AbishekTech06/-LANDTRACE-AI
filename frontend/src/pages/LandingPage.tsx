import {
  ArrowRight,
  BarChart3,
  Bot,
  Compass,
  FileSearch,
  FolderKanban,
  Layers,
  Map as MapIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Button } from "../components/design-system";
import { InteractiveParcelPreview } from "../components/geospatial/InteractiveParcelPreview";
import { useAuth } from "../context/AuthContext";

const PLATFORM_CAPABILITIES = [
  {
    icon: FolderKanban,
    title: "Citizen Portfolio",
    eyebrow: "HOLDINGS & PROVENANCE",
    description:
      "Access your registered survey numbers, district metadata, verification status, and linked deeds from one unified ledger.",
    accent: "text-blue-700 bg-blue-50 border-blue-200",
  },
  {
    icon: FileSearch,
    title: "Document Intelligence",
    eyebrow: "BILINGUAL OCR PIPELINE",
    description:
      "Upload Patta, Chitta, FMB sketches, and Sale Deeds for Tesseract, RapidOCR, and PyMuPDF extraction with human-in-the-loop correction.",
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    icon: MapIcon,
    title: "GIS Explorer",
    eyebrow: "POSTGIS SRID 4326",
    description:
      "Inspect real PostGIS parcel boundaries over street or satellite layers with live document matching and spatial risk flags.",
    accent: "text-cyan-700 bg-cyan-50 border-cyan-200",
  },
  {
    icon: SlidersHorizontal,
    title: "Spatial Workbench",
    eyebrow: "GEOMETRIC VERIFICATION",
    description:
      "Validate WKT boundary shapes, project UTM parcel area, compute pairwise geodesic distance, check point-in-polygon, and import GeoJSON.",
    accent: "text-violet-700 bg-violet-50 border-violet-200",
  },
  {
    icon: BarChart3,
    title: "Land Analytics",
    eyebrow: "LIVE DB TELEMETRY",
    description:
      "Examine geographic distribution by district and village, OCR match readiness, and pending spatial verifications with CSV/JSON export.",
    accent: "text-amber-700 bg-amber-50 border-amber-200",
  },
  {
    icon: Bot,
    title: "AI Land Assistant (EN / தமிழ்)",
    eyebrow: "GROUNDED RAG + GEMINI",
    description:
      "Ask questions on Patta, Chitta, Adangal, EC, and survey units in English or Tamil backed by authoritative Tamil Nadu & India sources.",
    accent: "text-teal-700 bg-teal-50 border-teal-200",
  },
];

const WORKFLOW_STEPS = [
  { step: "01", title: "Authenticate", copy: "Sign in as a Citizen, Revenue Officer, or Administrator.", tone: "text-blue-700" },
  { step: "02", title: "Upload & OCR", copy: "Extract English & Tamil fields from land PDFs or scans.", tone: "text-emerald-700" },
  { step: "03", title: "Human Review", copy: "Correct OCR fields before saving to your private ledger.", tone: "text-cyan-700" },
  { step: "04", title: "Spatial Check", copy: "Validate polygon geometry against PostGIS boundaries.", tone: "text-violet-700" },
];

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fbff] text-slate-900">
      {/* Bright Frosted SaaS Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-3 text-slate-900 no-underline">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-teal-600 to-emerald-500 text-white grid place-items-center shadow-md">
              <Compass size={19} />
            </span>
            <div>
              <div className="text-[15px] font-bold tracking-tight leading-tight">LandTrace AI</div>
              <div className="text-[11px] font-semibold text-blue-600">Land Intelligence Platform</div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Public navigation">
            <Link
              to="/how-it-works"
              className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition-colors no-underline"
            >
              How It Works
            </Link>
            {isAuthenticated && user ? (
              <Link to="/dashboard" className="no-underline">
                <Button variant="primary" size="md">
                  Open Command Center <ArrowRight size={15} />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="no-underline">
                  <Button variant="secondary" size="md">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" className="no-underline">
                  <Button variant="primary" size="md">
                    Register
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Bright Luminous SaaS Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden lt-hero-mesh border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 lt-page-enter">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 border border-blue-200 shadow-xs text-blue-700 text-xs font-semibold tracking-wide">
                <Sparkles size={14} className="text-emerald-600" />
                POSTGIS SPATIAL REGISTRY · TAMIL &amp; ENGLISH OCR
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[3rem] font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                AI-Powered Geospatial{" "}
                <span className="lt-gradient-text">Land Intelligence Platform</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Manage land parcels, extract structured data from Patta and Chitta documents using multi-engine OCR,
                inspect PostGIS boundaries on bright interactive maps, and verify spatial geometry cleanly—built strictly
                on real database records with zero demo data.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated && user ? (
                  <Link to="/dashboard" className="no-underline">
                    <Button variant="primary" size="md" className="px-6 py-3 text-sm">
                      Go to Workspace <ArrowRight size={16} />
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="no-underline">
                      <Button variant="primary" size="md" className="px-6 py-3 text-sm">
                        Register <ArrowRight size={16} />
                      </Button>
                    </Link>
                    <Link to="/login" className="no-underline">
                      <Button variant="secondary" size="md" className="px-6 py-3 text-sm">
                        Sign In
                      </Button>
                    </Link>
                  </>
                )}
                <Link
                  to="/how-it-works"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-blue-700 hover:text-emerald-700 transition-colors no-underline"
                >
                  Explore 9-Step Guide <ArrowRight size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-5 border-t border-slate-200/80">
                <div className="rounded-xl bg-white/90 border border-slate-200/80 p-3 shadow-xs">
                  <div className="text-[11px] font-medium text-slate-500">Spatial Engine</div>
                  <div className="text-sm font-bold text-blue-700 mt-0.5">PostGIS SRID 4326</div>
                </div>
                <div className="rounded-xl bg-white/90 border border-slate-200/80 p-3 shadow-xs">
                  <div className="text-[11px] font-medium text-slate-500">Document OCR</div>
                  <div className="text-sm font-bold text-emerald-700 mt-0.5">EN · தமிழ் · HI</div>
                </div>
                <div className="rounded-xl bg-white/90 border border-slate-200/80 p-3 shadow-xs">
                  <div className="text-[11px] font-medium text-slate-500">Privacy Model</div>
                  <div className="text-sm font-bold text-violet-700 mt-0.5">Strict DB Isolation</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl p-1.5 bg-gradient-to-br from-blue-500/20 via-cyan-500/15 to-emerald-500/20 shadow-elevated">
                <InteractiveParcelPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="blue">ENTERPRISE ARCHITECTURE</Badge>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Six Integrated Land Intelligence Workspaces
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Every workflow connects directly to PostgreSQL/PostGIS, FastAPI OCR services, and verified Tamil Nadu
                and Indian land governance references.
              </p>
            </div>
            <Link to="/how-it-works" className="no-underline shrink-0">
              <Button variant="secondary" size="md">
                Read How It Works <ArrowRight size={15} />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PLATFORM_CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-card hover:shadow-elevated hover:border-blue-300/80 hover:-translate-y-0.5 transition-all flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`w-11 h-11 rounded-xl border grid place-items-center ${item.accent}`}>
                      <Icon size={20} />
                    </span>
                    <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      {item.eyebrow}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Transparent Verification Workflow Strip */}
        <section className="bg-gradient-to-br from-white via-blue-50/40 to-emerald-50/50 border-y border-slate-200 lt-survey-grid">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-blue-700">
                  HUMAN-IN-THE-LOOP ASSURANCE
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                  Transparent Boundary &amp; Document Verification Flow
                </h2>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
                <Layers size={15} className="text-amber-700 shrink-0" />
                AI OCR &amp; RAG outputs assist review only—never a substitute for official registration.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card hover:shadow-md transition-all space-y-2"
                >
                  <div className={`font-mono text-xs font-bold ${item.tone}`}>STEP {item.step}</div>
                  <div className="text-sm font-bold text-slate-900">{item.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Bright Footer */}
      <footer className="bg-white text-slate-600 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-slate-800">
            <ShieldCheck size={16} className="text-emerald-600" />
            <span className="font-bold">LandTrace AI</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">PostgreSQL + PostGIS Geospatial Intelligence</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <Link to="/how-it-works" className="text-slate-600 hover:text-blue-700 no-underline">
              How It Works
            </Link>
            <Link to="/login" className="text-slate-600 hover:text-blue-700 no-underline">
              Sign In
            </Link>
            <Link to="/register" className="text-slate-600 hover:text-emerald-700 no-underline">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
