import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Compass,
  FileCheck2,
  FolderKanban,
  Globe2,
  Lock,
  ScanText,
  SlidersHorizontal,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { InteractiveParcelPreview } from "../components/geospatial/InteractiveParcelPreview";
import { useAuth } from "../context/AuthContext";

const CAPABILITIES = [
  {
    icon: FolderKanban,
    eyebrow: "Citizen Portfolio",
    title: "Land Record Management",
    description:
      "Search existing holdings by survey number, village, or district, register parcel records, and manage linked documents.",
  },
  {
    icon: ScanText,
    eyebrow: "Document Intelligence",
    title: "AI-Powered OCR Extraction",
    description:
      "Upload PDFs or images (Sale Deeds, Patta, RTC extracts) to extract text using PyMuPDF, RapidOCR, and Tesseract for human review.",
  },
  {
    icon: Globe2,
    eyebrow: "GIS Explorer",
    title: "Interactive Parcel Map",
    description:
      "Explore stored parcel boundaries persisted in PostgreSQL + PostGIS with map layers, search, filters, and detail panels.",
  },
  {
    icon: BarChart3,
    eyebrow: "Land Analytics",
    title: "Live Registry Statistics",
    description:
      "Inspect district distribution, document matching status, and spatial metrics computed directly from real database records.",
  },
  {
    icon: SlidersHorizontal,
    eyebrow: "Spatial Workbench",
    title: "Boundary Validation & Area",
    description:
      "Validate parcel polygon shapes, compute projected UTM acreage and perimeter, and check overlaps across saved parcels.",
  },
  {
    icon: FileCheck2,
    eyebrow: "Human Verification",
    title: "Transparent Review Workflow",
    description:
      "Original OCR evidence is preserved alongside manual edits so citizens and officers clearly distinguish OCR output from official verification.",
  },
];

export function LandingPage() {
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <div className="lt-public-shell">
      {/* Clean Enterprise Public Top Bar */}
      <header className="lt-topbar">
        <div className="lt-topbar-inner">
          <Link to="/" className="lt-brand">
            <div className="lt-brand-mark" aria-hidden="true">
              <Compass size={19} />
            </div>
            <div>
              <div className="lt-brand-title">
                <span>LandTrace AI</span>
              </div>
              <div className="lt-brand-subtitle">Geospatial Land Intelligence</div>
            </div>
          </Link>

          <nav className="lt-nav-tabs" aria-label="Primary navigation">
            <a href="#overview" className="lt-nav-tab is-active">
              Overview
            </a>
            <a href="#capabilities" className="lt-nav-tab">
              Features
            </a>
            <Link to="/how-it-works" className="lt-nav-tab">
              How It Works
            </Link>
            {isAuthenticated ? (
              <Link to="/dashboard" className="lt-nav-tab">
                Dashboard
              </Link>
            ) : null}
          </nav>

          <div className="flex items-center gap-2 flex-wrap">
            {isAuthenticated && user ? (
              <>
                <Link to="/dashboard" className="lt-btn lt-btn--primary lt-btn--sm">
                  Open Workspace
                </Link>
                <Button variant="secondary" size="sm" onClick={() => void logout()}>
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="lt-btn lt-btn--secondary lt-btn--sm">
                  Sign In
                </Link>
                <Link to="/register" className="lt-btn lt-btn--primary lt-btn--sm">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="lt-container space-y-10">
        {/* Hero */}
        <section id="overview" className="lt-hero">
          <div>
            <Badge variant="emerald">GEOSPATIAL LAND INTELLIGENCE PLATFORM</Badge>
            <h1 className="lt-hero-title">
              AI-Powered Geospatial{" "}
              <span className="lt-hero-highlight">Land Intelligence.</span>
            </h1>
            <p className="mt-4 text-base text-slate-600 max-w-xl leading-relaxed">
              Manage land records, extract information from uploaded documents with OCR, visualize parcel boundaries on an interactive PostGIS map, and validate spatial geometry in one clean workspace.
            </p>

            <div className="flex flex-wrap gap-3 mt-6">
              <Link
                to={isAuthenticated ? "/dashboard" : "/register"}
                className="lt-btn lt-btn--primary"
              >
                {isAuthenticated ? "Go to Home Workspace" : "Get Started"}
                <ArrowRight size={15} />
              </Link>
              {!isAuthenticated ? (
                <Link to="/login" className="lt-btn lt-btn--secondary">
                  Sign In
                </Link>
              ) : (
                <Link to="/citizen" className="lt-btn lt-btn--secondary">
                  Citizen Portfolio
                </Link>
              )}
              <Link to="/how-it-works" className="lt-btn lt-btn--ghost">
                <BookOpen size={15} />
                How It Works
              </Link>
            </div>
          </div>

          <InteractiveParcelPreview />
        </section>

        {/* Honest Product Scope Callout */}
        <div className="lt-callout-legal" role="note">
          <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-600" />
          <div>
            <strong>Important Notice:</strong> LandTrace AI extracts text using automated OCR and performs PostGIS geometry checks to assist citizens and reviewers. Extracted OCR fields are not legally verified land ownership and do not register official title records.
          </div>
        </div>

        {/* Core Capabilities */}
        <section id="capabilities" className="space-y-5">
          <div className="flex items-end justify-between flex-wrap gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                PLATFORM MODULES
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">
                Built for Clarity & Practical Land Analysis
              </h2>
            </div>
            <Link to="/how-it-works" className="lt-btn lt-btn--secondary lt-btn--sm">
              Read How It Works Guide
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="lt-grid-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <Card key={cap.title} interactive eyebrow={cap.eyebrow} title={cap.title}>
                  <div className="space-y-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 grid place-items-center text-emerald-700">
                      <Icon size={17} />
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {cap.description}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <footer className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Lock size={14} className="text-emerald-600" />
            <span>LandTrace AI — Secure Geospatial Land Intelligence</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/how-it-works" className="hover:text-slate-900">How It Works</Link>
            <Link to="/login" className="hover:text-slate-900">Sign In</Link>
            <Link to="/register" className="hover:text-slate-900">Register</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
