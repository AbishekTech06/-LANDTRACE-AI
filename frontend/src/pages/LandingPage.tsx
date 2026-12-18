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
    accent: "text-[#F5D77A] bg-[#D4AF37]/15 border-[#D4AF37]/35",
  },
  {
    icon: FileSearch,
    title: "Document Intelligence",
    eyebrow: "BILINGUAL OCR PIPELINE",
    description:
      "Upload Patta, Chitta, FMB sketches, and Sale Deeds for Tesseract, RapidOCR, and PyMuPDF extraction with human-in-the-loop correction.",
    accent: "text-[#10B981] bg-[#10B981]/15 border-[#10B981]/35",
  },
  {
    icon: MapIcon,
    title: "GIS Explorer",
    eyebrow: "POSTGIS SRID 4326",
    description:
      "Inspect real PostGIS parcel boundaries over street or satellite layers with live document matching and spatial risk flags.",
    accent: "text-[#F5D77A] bg-[#D4AF37]/15 border-[#D4AF37]/35",
  },
  {
    icon: SlidersHorizontal,
    title: "Spatial Workbench",
    eyebrow: "GEOMETRIC VERIFICATION",
    description:
      "Validate WKT boundary shapes, project UTM parcel area, compute pairwise geodesic distance, check point-in-polygon, and import GeoJSON.",
    accent: "text-[#10B981] bg-[#10B981]/15 border-[#10B981]/35",
  },
  {
    icon: BarChart3,
    title: "Land Analytics",
    eyebrow: "LIVE DB TELEMETRY",
    description:
      "Examine geographic distribution by district and village, OCR match readiness, and pending spatial verifications with CSV/JSON export.",
    accent: "text-amber-300 bg-amber-500/15 border-amber-500/35",
  },
  {
    icon: Bot,
    title: "AI Land Assistant (EN / தமிழ்)",
    eyebrow: "GROUNDED RAG + GEMINI",
    description:
      "Ask questions on Patta, Chitta, Adangal, EC, and survey units in English or Tamil backed by authoritative Tamil Nadu & India sources.",
    accent: "text-[#10B981] bg-[#10B981]/15 border-[#10B981]/35",
  },
];

const WORKFLOW_STEPS = [
  { step: "01", title: "Authenticate", copy: "Sign in as a Citizen, Revenue Officer, or Administrator.", tone: "text-[#F5D77A]" },
  { step: "02", title: "Upload & OCR", copy: "Extract English & Tamil fields from land PDFs or scans.", tone: "text-[#10B981]" },
  { step: "03", title: "Human Review", copy: "Correct OCR fields before saving to your private ledger.", tone: "text-[#F5D77A]" },
  { step: "04", title: "Spatial Check", copy: "Validate polygon geometry against PostGIS boundaries.", tone: "text-[#10B981]" },
];

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#071D16] text-[#F8FAF5]">
      {/* Forest & Gold Frosted Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/22 bg-[#071D16]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-3 text-[#F8FAF5] no-underline">
            <span className="w-9 h-9 rounded-xl bg-[#10B981] text-[#042419] grid place-items-center shadow-md">
              <Compass size={19} />
            </span>
            <div>
              <div className="text-[15px] font-bold tracking-tight leading-tight text-[#F8FAF5]">LandTrace AI</div>
              <div className="text-[11px] font-semibold text-[#F5D77A]">Land Intelligence Platform</div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Public navigation">
            <Link
              to="/how-it-works"
              className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#0B2B20] transition-colors no-underline"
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

      {/* Forest & Gold Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden lt-hero-mesh border-b border-[#D4AF37]/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 lt-page-enter">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B2B20]/90 border border-[#D4AF37]/35 shadow-xs text-[#F5D77A] text-xs font-semibold tracking-wide">
                <Sparkles size={14} className="text-[#10B981]" />
                POSTGIS SPATIAL REGISTRY · TAMIL &amp; ENGLISH OCR
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[3rem] font-extrabold tracking-tight text-[#F8FAF5] leading-[1.12]">
                AI-Powered Geospatial{" "}
                <span className="lt-gradient-text">Land Intelligence Platform</span>
              </h1>

              <p className="text-base sm:text-lg text-[#A7B8AC] leading-relaxed max-w-xl">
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#F5D77A] hover:text-[#10B981] transition-colors no-underline"
                >
                  Explore 9-Step Guide <ArrowRight size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-5 border-t border-[#D4AF37]/20">
                <div className="rounded-xl lt-3d-glass p-3">
                  <div className="text-[11px] font-medium text-[#A7B8AC]">Spatial Engine</div>
                  <div className="text-sm font-bold text-[#F5D77A] mt-0.5">PostGIS SRID 4326</div>
                </div>
                <div className="rounded-xl lt-3d-glass p-3">
                  <div className="text-[11px] font-medium text-[#A7B8AC]">Document OCR</div>
                  <div className="text-sm font-bold text-[#10B981] mt-0.5">EN · தமிழ் · HI</div>
                </div>
                <div className="rounded-xl lt-3d-glass p-3">
                  <div className="text-[11px] font-medium text-[#A7B8AC]">Privacy Model</div>
                  <div className="text-sm font-bold text-[#F5D77A] mt-0.5">Strict DB Isolation</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl p-1.5 bg-[#0B2B20]/80 border border-[#D4AF37]/30 shadow-elevated">
                <InteractiveParcelPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="gold">ENTERPRISE ARCHITECTURE</Badge>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAF5]">
                Six Integrated Land Intelligence Workspaces
              </h2>
              <p className="text-sm sm:text-base text-[#A7B8AC]">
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
                <div key={item.title} className="lt-3d-card lt-3d-card--hover rounded-2xl p-6 flex flex-col gap-4 h-full">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`w-11 h-11 rounded-xl border grid place-items-center shadow-xs ${item.accent}`}>
                      <Icon size={20} />
                    </span>
                    <span className="text-[11px] font-bold tracking-wider text-[#D4AF37] uppercase">
                      {item.eyebrow}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-[#F8FAF5]">{item.title}</h3>
                    <p className="text-sm text-[#A7B8AC] leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Transparent Verification Workflow Strip */}
        <section className="bg-[#0B2B20]/70 border-y border-[#D4AF37]/20 lt-survey-grid">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-[#D4AF37]">
                  HUMAN-IN-THE-LOOP ASSURANCE
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#F8FAF5] mt-1">
                  Transparent Boundary &amp; Document Verification Flow
                </h2>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-950/45 border border-amber-500/40 text-xs font-medium text-amber-200">
                <Layers size={15} className="text-amber-400 shrink-0" />
                AI OCR &amp; RAG outputs assist review only—never a substitute for official registration.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="rounded-2xl lt-3d-card lt-3d-card--hover p-5 space-y-2 h-full">
                  <div className={`font-mono text-xs font-bold ${item.tone}`}>STEP {item.step}</div>
                  <div className="text-sm font-bold text-[#F8FAF5]">{item.title}</div>
                  <p className="text-xs text-[#A7B8AC] leading-relaxed">{item.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Forest & Gold Footer */}
      <footer className="bg-[#071D16] text-[#A7B8AC] border-t border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-[#F8FAF5]">
            <ShieldCheck size={16} className="text-[#10B981]" />
            <span className="font-bold">LandTrace AI</span>
            <span className="text-[#D4AF37]">·</span>
            <span className="text-[#A7B8AC]">PostgreSQL + PostGIS Geospatial Intelligence</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <Link to="/how-it-works" className="text-[#A7B8AC] hover:text-[#F5D77A] no-underline">
              How It Works
            </Link>
            <Link to="/login" className="text-[#A7B8AC] hover:text-[#F5D77A] no-underline">
              Sign In
            </Link>
            <Link to="/register" className="text-[#A7B8AC] hover:text-[#10B981] no-underline">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
