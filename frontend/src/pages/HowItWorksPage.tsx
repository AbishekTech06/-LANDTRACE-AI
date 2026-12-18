import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Compass,
  FileCheck2,
  FileUp,
  FolderKanban,
  LogIn,
  Map as MapIcon,
  ScanText,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { Badge, Button, Card } from "../components/design-system";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";

const STEPS = [
  {
    number: 1,
    icon: LogIn,
    title: "Login & Role Access",
    summary: "Sign in to your Citizen, Revenue Officer, or Administrator workspace.",
    detail:
      "Every account uses JWT + Argon2id security. Your private holdings, uploaded files, and AI chat threads remain strictly isolated to your authenticated session.",
    route: "/login",
    cta: "Sign In",
  },
  {
    number: 2,
    icon: FolderKanban,
    title: "Open Citizen Portfolio",
    summary: "Review registered parcel summaries, verification status, and linked deed counts.",
    detail:
      "Create real parcel entries with survey numbers, village/taluk metadata, and boundary polygons without any synthetic demo records.",
    route: "/citizen",
    cta: "Go to Portfolio",
  },
  {
    number: 3,
    icon: Search,
    title: "Search Available Land Information",
    summary: "Filter Land Records by survey number, district, village, and duplicate scan flags.",
    detail:
      "Inspect sortable columns, provenance status, and review flagged duplicate candidates safely without deleting original records.",
    route: "/land-records",
    cta: "Search Land Records",
  },
  {
    number: 4,
    icon: FileUp,
    title: "Upload a Land Document",
    summary: "Upload Patta, Chitta, Adangal, FMB sketches, or Sale Deeds (PDF / PNG / JPG / TIFF).",
    detail:
      "Each uploaded file receives a SHA-256 checksum digest and streams safely into private storage before processing.",
    route: "/documents/upload",
    cta: "Upload Document",
  },
  {
    number: 5,
    icon: ScanText,
    title: "AI Extracts Available Document Information",
    summary: "PyMuPDF, RapidOCR, and Tesseract extract English, Tamil, and Hindi land entities.",
    detail:
      "Survey numbers, extent values, village names, and registration markers are surfaced alongside side-by-side binary document preview.",
    route: "/documents/ocr",
    cta: "View OCR Workspace",
  },
  {
    number: 6,
    icon: FileCheck2,
    title: "Review & Verify Extracted Information",
    summary: "Inspect and correct extracted fields manually and save human review decisions.",
    detail:
      "Cross-check up to 6 documents, inspect automated risk heuristics, and record clear approval or correction notes.",
    route: "/documents/review",
    cta: "Human Review",
  },
  {
    number: 7,
    icon: MapIcon,
    title: "Explore Land Parcels on GIS Explorer",
    summary: "Visualize PostGIS boundaries (SRID 4326) with parcel inspection and layer toggles.",
    detail:
      "Only real PostGIS geometries appear on the interactive map. Compare historical snapshots and match extracted documents directly to parcels.",
    route: "/gis-map",
    cta: "Open GIS Explorer",
  },
  {
    number: 8,
    icon: BarChart3,
    title: "View Land Analytics",
    summary: "Inspect real parcel metrics, district breakdowns, OCR matching rates, and overlap counts.",
    detail:
      "Filter by District or Village and export structured JSON or CSV analytics summaries directly from PostgreSQL telemetry.",
    route: "/analytics",
    cta: "Open Land Analytics",
  },
  {
    number: 9,
    icon: SlidersHorizontal,
    title: "Run supported spatial analysis",
    summary: "Validate WKT topology, compute area & distance, test point-in-polygon, or import GeoJSON.",
    detail:
      "Run PostGIS/Shapely spatial verification tools and jump straight into GIS Explorer to inspect validated boundaries.",
    route: "/workbench",
    cta: "Open Spatial Workbench",
  },
];

export function HowItWorksPage() {
  const { isAuthenticated } = useAuth();
  const prefersReduced = useReducedMotion();

  const content = (
    <div className="space-y-6 lt-page-enter max-w-5xl mx-auto">
      {/* Forest & Gold Header Banner */}
      <div className="rounded-2xl bg-[#0B2B20] text-[#F8FAF5] border border-[#D4AF37]/30 shadow-elevated p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <Badge variant="gold">
              FIRST-TIME USER ONBOARDING
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAF5]">
              How LandTrace AI Works
            </h1>
            <p className="text-sm text-[#A7B8AC] leading-relaxed">
              Follow these 9 steps to digitize land records, verify extracted OCR data, inspect PostGIS parcel
              boundaries, and ask bilingual questions using our grounded AI Land Assistant.
            </p>
          </div>
          <Link to={isAuthenticated ? "/dashboard" : "/register"} className="no-underline shrink-0">
            <Button variant="primary" size="md" className="px-5 py-2.5 text-sm shadow-sm">
              {isAuthenticated ? "Return to Dashboard" : "Get Started Free"} <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </div>

      {/* Mandatory Legal Notice */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-5 flex items-start gap-3.5 text-amber-100">
        <AlertTriangle size={20} className="text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm">
          <div className="font-bold text-amber-200">OCR Assistance vs. Official Land Ownership</div>
          <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
            AI OCR extraction, automated risk scoring, and AI Land Assistant explanations assist citizen review and
            preliminary analysis only. They do <strong>not</strong> grant statutory ownership title or replace
            verification by an authorized Revenue Officer, licensed surveyor, or Sub-Registrar office.
          </p>
        </div>
      </div>

      {/* 9-Step Timeline — responsive vertical rail at 390px and multi-col grid above */}
      <div className="relative pl-5 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-2.5 sm:before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-[#D4AF37]/35">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const targetRoute = !isAuthenticated && step.number > 1 ? "/login" : step.route;
          const useScrollAnim = !prefersReduced && typeof IntersectionObserver !== "undefined";
          return (
            <motion.div
              key={step.number}
              initial={useScrollAnim ? { opacity: 0, y: 12 } : false}
              whileInView={useScrollAnim ? { opacity: 1, y: 0 } : undefined}
              viewport={useScrollAnim ? { once: true, amount: 0.15 } : undefined}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="relative"
            >
              <span
                className="absolute -left-5 sm:-left-8 top-5 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#10B981] text-[#042419] font-mono text-xs font-bold grid place-items-center lt-3d-pill ring-4 ring-[#071D16]"
                aria-hidden="true"
              >
                {step.number}
              </span>
              <Card interactive elevated3d>
                <div className="lt-card-body flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Icon size={16} className="text-[#F5D77A] shrink-0" />
                      <h2 className="text-base font-bold text-[#F8FAF5]">{step.title}</h2>
                    </div>
                    <p className="text-sm font-medium text-[#F8FAF5]">{step.summary}</p>
                    <p className="text-xs text-[#A7B8AC] leading-relaxed">{step.detail}</p>
                  </div>

                  <Link to={targetRoute} className="no-underline shrink-0 self-start sm:self-center">
                    <Button variant="secondary" size="sm">
                      {step.cta} <ArrowRight size={13} />
                    </Button>
                  </Link>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* AI Land Assistant Spotlight */}
      <Card
        title="Bilingual AI Land Assistant (English & தமிழ்)"
        eyebrow="SOURCE-GROUNDED GUIDANCE"
        icon={<Bot size={18} className="text-[#10B981]" />}
        actions={
          <Link to={isAuthenticated ? "/assistant" : "/login"} className="no-underline">
            <Button variant="primary" size="sm">
              Open AI Assistant <ArrowRight size={14} />
            </Button>
          </Link>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#A7B8AC]">
          <div className="p-3.5 rounded-lg bg-[#071D16]/85 border border-[#D4AF37]/22 space-y-1.5">
            <div className="font-semibold text-[#F8FAF5] flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-[#10B981]" />
              Authoritative Tamil Nadu &amp; India Sources
            </div>
            <p className="leading-relaxed">
              Ask about Patta, Chitta, Adangal, A-Register, FMB Sketches, Encumbrance Certificates (EC), and cent/acre
              conversions in English, தமிழ், or Tanglish with citations to TN e-Services &amp; TNREGINET.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#071D16]/85 border border-[#D4AF37]/22 space-y-1.5">
            <div className="font-semibold text-[#F8FAF5] flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-[#10B981]" />
              Zero Automatic External Data Sharing
            </div>
            <p className="leading-relaxed">
              Your private records stay strictly inside the authenticated backend. External AI only answers general
              questions unless you explicitly enable local private context locally.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );

  if (isAuthenticated) {
    return (
      <DashboardShell
        title="How It Works"
        subtitle="Complete 9-step guide to LandTrace AI workflows, OCR boundaries, and PostGIS spatial tools."
      >
        {content}
      </DashboardShell>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#071D16] text-[#F8FAF5]">
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/22 bg-[#071D16]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2.5 text-[#F8FAF5] no-underline">
            <span className="w-8 h-8 rounded-lg bg-[#10B981] text-[#042419] grid place-items-center shadow-sm">
              <Compass size={17} />
            </span>
            <span className="font-bold text-sm tracking-tight">LandTrace AI</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link to="/" className="no-underline">
              <Button variant="ghost" size="sm">
                <ArrowLeft size={14} /> Home
              </Button>
            </Link>
            <Link to="/login" className="no-underline">
              <Button variant="secondary" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/register" className="no-underline hidden sm:inline-flex">
              <Button variant="primary" size="sm">
                Register
              </Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 px-4 sm:px-6 py-8">{content}</main>
    </div>
  );
}
