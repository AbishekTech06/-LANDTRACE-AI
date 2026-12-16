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

  const content = (
    <div className="space-y-6 lt-page-enter max-w-5xl mx-auto">
      {/* Bright Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-600 via-teal-600 to-emerald-600 text-white border border-blue-500/30 shadow-elevated p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <Badge className="!bg-white/15 !border-white/25 !text-white">
              FIRST-TIME USER ONBOARDING
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              How LandTrace AI Works
            </h1>
            <p className="text-sm text-blue-50 leading-relaxed">
              Follow these 9 steps to digitize land records, verify extracted OCR data, inspect PostGIS parcel
              boundaries, and ask bilingual questions using our grounded AI Land Assistant.
            </p>
          </div>
          <Link to={isAuthenticated ? "/dashboard" : "/register"} className="no-underline shrink-0">
            <Button variant="secondary" size="md" className="px-5 py-2.5 text-sm shadow-sm">
              {isAuthenticated ? "Return to Dashboard" : "Get Started Free"} <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </div>

      {/* Mandatory Legal Notice */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 flex items-start gap-3.5 text-amber-950">
        <AlertTriangle size={20} className="text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm">
          <div className="font-bold">OCR Assistance vs. Official Land Ownership</div>
          <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
            AI OCR extraction, automated risk scoring, and AI Land Assistant explanations assist citizen review and
            preliminary analysis only. They do <strong>not</strong> grant statutory ownership title or replace
            verification by an authorized Revenue Officer, licensed surveyor, or Sub-Registrar office.
          </p>
        </div>
      </div>

      {/* 9-Step Timeline — responsive vertical rail at 390px and multi-col grid above */}
      <div className="relative pl-5 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-2.5 sm:before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-gradient-to-b before:from-blue-300 before:via-cyan-300 before:to-emerald-300">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const targetRoute = !isAuthenticated && step.number > 1 ? "/login" : step.route;
          return (
            <div key={step.number} className="relative">
              <span
                className="absolute -left-5 sm:-left-8 top-5 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-white font-mono text-xs font-bold grid place-items-center shadow-sm ring-4 ring-[#f8fbff]"
                aria-hidden="true"
              >
                {step.number}
              </span>
              <Card>
                <div className="lt-card-body flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Icon size={16} className="text-emerald-700 shrink-0" />
                      <h2 className="text-base font-bold text-slate-900">{step.title}</h2>
                    </div>
                    <p className="text-sm font-medium text-slate-700">{step.summary}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{step.detail}</p>
                  </div>

                  <Link to={targetRoute} className="no-underline shrink-0 self-start sm:self-center">
                    <Button variant="secondary" size="sm">
                      {step.cta} <ArrowRight size={13} />
                    </Button>
                  </Link>
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      {/* AI Land Assistant Spotlight */}
      <Card
        title="Bilingual AI Land Assistant (English & தமிழ்)"
        eyebrow="SOURCE-GROUNDED GUIDANCE"
        icon={<Bot size={18} className="text-emerald-700" />}
        actions={
          <Link to={isAuthenticated ? "/assistant" : "/login"} className="no-underline">
            <Button variant="primary" size="sm">
              Open AI Assistant <ArrowRight size={14} />
            </Button>
          </Link>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-700" />
              Authoritative Tamil Nadu &amp; India Sources
            </div>
            <p className="leading-relaxed">
              Ask about Patta, Chitta, Adangal, A-Register, FMB Sketches, Encumbrance Certificates (EC), and cent/acre
              conversions in English, தமிழ், or Tanglish with citations to TN e-Services &amp; TNREGINET.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-700" />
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
    <div className="min-h-screen flex flex-col bg-[#f8fbff] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2.5 text-slate-900 no-underline">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-emerald-500 text-white grid place-items-center shadow-sm">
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
