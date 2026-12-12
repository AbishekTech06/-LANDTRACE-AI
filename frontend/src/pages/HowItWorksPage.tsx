import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Compass,
  FolderKanban,
  HelpCircle,
  LogIn,
  Map as MapIcon,
  ScanText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";
import { Badge, Card } from "../components/design-system";
import { useAuth } from "../context/AuthContext";
import { AppShell } from "../layouts/AppShell";
import { DashboardShell } from "../layouts/DashboardShell";

interface StepItem {
  number: string;
  title: string;
  summary: string;
  actionLabel: string;
  route: string;
  authRequired?: boolean;
  icon: typeof LogIn;
  note: string;
}

const STEPS: StepItem[] = [
  {
    number: "01",
    title: "Login",
    summary:
      "Sign in with your account or register as a Citizen user to enter your private workspace.",
    actionLabel: "Sign In",
    route: "/login",
    icon: LogIn,
    note: "Each account only sees its own submitted land records and uploaded documents.",
  },
  {
    number: "02",
    title: "Open Citizen Portfolio",
    summary:
      "Go to Citizen Portfolio to view your registered land parcels or create a new parcel record.",
    actionLabel: "Open Citizen Portfolio",
    route: "/citizen",
    authRequired: true,
    icon: FolderKanban,
    note: "If you have not registered a parcel yet, you will see a clear empty screen with a button to create one.",
  },
  {
    number: "03",
    title: "Search available land information",
    summary:
      "Filter your holdings by survey number, village, district, or verification status.",
    actionLabel: "Search Portfolio",
    route: "/citizen",
    authRequired: true,
    icon: Search,
    note: "Declared holder summaries reflect your submitted records — they are not automatic title proof.",
  },
  {
    number: "04",
    title: "Upload a land document",
    summary:
      "Select or drag a PDF, JPG, PNG, or TIFF document (such as a Sale Deed or Patta) into Document Intelligence.",
    actionLabel: "Upload Document",
    route: "/documents/upload",
    authRequired: true,
    icon: UploadCloud,
    note: "Files are validated and fingerprinted with SHA-256 before OCR processing runs.",
  },
  {
    number: "05",
    title: "AI extracts available document information",
    summary:
      "PyMuPDF, RapidOCR, and Tesseract extract readable text, page confidence, and candidate fields.",
    actionLabel: "View Processing",
    route: "/documents/ocr",
    authRequired: true,
    icon: ScanText,
    note: "Supported OCR languages depend on installed packs (English, Tamil, Hindi in this environment).",
  },
  {
    number: "06",
    title: "Review extracted information",
    summary:
      "Compare the original document preview side-by-side with extracted text and save manual corrections if OCR misread any text.",
    actionLabel: "Review Extracted Data",
    route: "/documents/review",
    authRequired: true,
    icon: ShieldCheck,
    note: "Important: OCR output is never legally verified ownership.",
  },
  {
    number: "07",
    title: "Explore available land parcels on GIS Explorer",
    summary:
      "Open GIS Explorer to view saved parcel boundaries stored in PostgreSQL + PostGIS on an interactive map.",
    actionLabel: "Open GIS Explorer",
    route: "/gis-map",
    authRequired: true,
    icon: MapIcon,
    note: "Only real parcels stored in your database appear on the map — never fabricated demo parcels.",
  },
  {
    number: "08",
    title: "View analytics",
    summary:
      "Inspect Land Analytics for district summaries, document matching counts, and downloadable JSON or CSV reports.",
    actionLabel: "View Analytics",
    route: "/analytics",
    authRequired: true,
    icon: BarChart3,
    note: "Charts appear automatically when real records exist; empty filters show an empty state instead of blank boxes.",
  },
  {
    number: "09",
    title: "Run supported spatial analysis",
    summary:
      "Open Spatial Workbench to check polygon validity, calculate parcel area in acres/hectares, check overlaps, and match documents to parcels.",
    actionLabel: "Open Spatial Workbench",
    route: "/workbench",
    authRequired: true,
    icon: SlidersHorizontal,
    note: "All area and overlap calculations use PostgreSQL + PostGIS (or Shapely geometry checks when configured).",
  },
];

function HowItWorksContent() {
  const { isAuthenticated } = useAuth();
  const [openTip, setOpenTip] = useState<string>("05");

  return (
    <div className="space-y-6">
      <div className="lt-callout-legal" role="note">
        <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-600" />
        <div className="space-y-1">
          <div className="font-semibold text-slate-900">
            Important Distinction: OCR Assistance vs. Official Land Ownership
          </div>
          <p className="text-slate-700">
            Automatic OCR extraction helps you read and organize uploaded land documents, and spatial checks detect boundary geometry issues.{" "}
            <strong>
              LandTrace AI does not automatically register land ownership or replace official government revenue records.
            </strong>{" "}
            Always review extracted values manually.
          </p>
        </div>
      </div>

      {/* Simple Visual 9-Step Overview */}
      <Card
        eyebrow="USER WORKFLOW OVERVIEW"
        title="How LandTrace AI Works in 9 Simple Steps"
        description="Follow the steps in order from signing in to inspecting spatial analysis."
      >
        <div className="overflow-x-auto pb-1">
          <svg
            viewBox="0 0 990 92"
            className="w-full min-w-[760px] h-auto"
            role="img"
            aria-label="9-step LandTrace AI user workflow diagram"
          >
            {STEPS.map((st, idx) => {
              const x = 6 + idx * 109;
              return (
                <g key={st.number} transform={`translate(${x}, 6)`}>
                  {idx < STEPS.length - 1 ? (
                    <line
                      x1="96"
                      y1="38"
                      x2="109"
                      y2="38"
                      stroke="#cbd5e1"
                      strokeWidth="1.5"
                    />
                  ) : null}
                  <rect
                    x="0"
                    y="0"
                    width="96"
                    height="76"
                    rx="8"
                    fill="#ffffff"
                    stroke={idx === 0 || idx === 3 || idx === 6 ? "#059669" : "#cbd5e1"}
                    strokeWidth="1.2"
                  />
                  <text x="10" y="22" fill="#059669" fontSize="10" fontWeight="700" fontFamily="Inter, sans-serif">
                    STEP {st.number}
                  </text>
                  <text x="10" y="42" fill="#0f172a" fontSize="10.5" fontWeight="600" fontFamily="Inter, sans-serif">
                    {st.title.split(" ").slice(0, 2).join(" ")}
                  </text>
                  <text x="10" y="57" fill="#64748b" fontSize="9.5" fontFamily="Inter, sans-serif">
                    {st.title.split(" ").slice(2, 4).join(" ")}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </Card>

      {/* Numbered Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const targetRoute = step.authRequired && !isAuthenticated ? "/login" : step.route;
          const tipVisible = openTip === step.number;

          return (
            <div
              key={step.number}
              className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 grid place-items-center text-emerald-700 shrink-0">
                      <Icon size={17} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-emerald-700">
                        STEP {step.number}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenTip(tipVisible ? "" : step.number)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                    title="Show note"
                  >
                    <HelpCircle size={12} />
                    <span>Note</span>
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{step.summary}</p>

                {tipVisible ? (
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed">
                    {step.note}
                  </div>
                ) : null}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <Badge variant={step.authRequired && !isAuthenticated ? "amber" : "emerald"}>
                  {step.authRequired && !isAuthenticated ? "Sign in required" : "Available"}
                </Badge>
                <Link to={targetRoute} className="lt-btn lt-btn--secondary lt-btn--sm">
                  <span>{step.authRequired && !isAuthenticated ? "Sign In First" : step.actionLabel}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return (
      <DashboardShell
        title="How LandTrace AI Works"
        subtitle="Simple 9-step walkthrough explaining how to upload documents, view maps, and run spatial checks"
        breadcrumb="How It Works"
      >
        <HowItWorksContent />
      </DashboardShell>
    );
  }

  return (
    <AppShell
      topBar={
        <header className="lt-topbar">
          <div className="lt-topbar-inner">
            <Link to="/" className="lt-brand">
              <div className="lt-brand-mark" aria-hidden="true">
                <Compass size={19} />
              </div>
              <div>
                <div className="lt-brand-title">LandTrace AI</div>
                <div className="lt-brand-subtitle">User Guide</div>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Link to="/" className="lt-btn lt-btn--ghost lt-btn--sm">Home</Link>
              <Link to="/login" className="lt-btn lt-btn--secondary lt-btn--sm">Sign In</Link>
              <Link to="/register" className="lt-btn lt-btn--primary lt-btn--sm">Register</Link>
            </div>
          </div>
        </header>
      }
    >
      <div className="space-y-6">
        <div>
          <Badge variant="emerald">USER GUIDE</Badge>
          <h1 className="text-2xl font-bold text-slate-900 mt-2">
            How LandTrace AI Works
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            A clear guide for first-time users explaining every module and its boundaries.
          </p>
        </div>
        <HowItWorksContent />
      </div>
    </AppShell>
  );
}

export function HowItWorksWrapper({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
