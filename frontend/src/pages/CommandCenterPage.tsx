import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Clock,
  FileText,
  FolderKanban,
  FolderPlus,
  Map as MapIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, KpiTile } from "../components/design-system";
import { EmptyState, SkeletonGrid, statusBadgeVariant } from "../components/dashboard/DashboardStates";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  fetchAiStatus,
  fetchCitizenDashboard,
  fetchCitizenRecords,
  fetchDocumentsList,
  fetchGisParcels,
  fetchHealth,
  type AiStatusResponse,
  type CitizenDashboardStats,
  type DocumentIntelligenceItem,
  type GisParcelFeature,
  type HealthResponse,
  type LandRecordItem,
} from "../services/api";

export function CommandCenterPage() {
  const { user, accessToken } = useAuth();
  const [stats, setStats] = useState<CitizenDashboardStats | null>(null);
  const [records, setRecords] = useState<LandRecordItem[]>([]);
  const [docs, setDocs] = useState<DocumentIntelligenceItem[]>([]);
  const [gisParcels, setGisParcels] = useState<GisParcelFeature[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHome = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, recRes, docRes, gisRes, healthRes, aiRes] = await Promise.allSettled([
        fetchCitizenDashboard(accessToken),
        fetchCitizenRecords(accessToken, { page_size: 4 }),
        fetchDocumentsList(accessToken, { page_size: 4 }),
        fetchGisParcels(accessToken, { include_demo: false }),
        fetchHealth(),
        fetchAiStatus(accessToken),
      ]);

      if (dashRes.status === "fulfilled") setStats(dashRes.value);
      else setError("Unable to load workspace statistics.");

      if (recRes.status === "fulfilled") setRecords(recRes.value.items);
      if (docRes.status === "fulfilled") setDocs(docRes.value.items);
      if (gisRes.status === "fulfilled") setGisParcels(gisRes.value);
      if (healthRes.status === "fulfilled") setHealth(healthRes.value);
      if (aiRes.status === "fulfilled") setAiStatus(aiRes.value);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  const totalParcels = stats?.total_registered_parcels ?? records.length;
  const totalDocs = Math.max(stats?.uploaded_documents ?? 0, docs.length);
  const verifiedParcels = stats?.verified_parcels ?? 0;
  const pendingApps = stats?.pending_applications ?? 0;
  const hasRealTelemetry = totalParcels > 0 || totalDocs > 0 || gisParcels.length > 0;

  const overviewChartData = [
    { metric: "Parcels", count: totalParcels },
    { metric: "Verified", count: verifiedParcels },
    { metric: "Documents", count: totalDocs },
    { metric: "Mapped GIS", count: gisParcels.length },
    { metric: "Pending", count: pendingApps },
  ];

  return (
    <DashboardShell
      title="Welcome to LandTrace AI"
      subtitle="Your unified workspace for land documents, geographic information and spatial intelligence."
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/documents/upload" className="lt-btn lt-btn--primary lt-btn--sm no-underline">
            <UploadCloud size={14} />
            Upload Document
          </Link>
          <Link to="/citizen" className="lt-btn lt-btn--secondary lt-btn--sm no-underline">
            <FolderPlus size={14} />
            Citizen Portfolio
          </Link>
          <Link to="/assistant" className="lt-btn lt-btn--teal lt-btn--sm no-underline">
            <Bot size={14} />
            Ask AI Assistant
          </Link>
        </div>
      }
    >
      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Forest & Gold 3D Workspace Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0B2B20] text-[#F8FAF5] border border-[#D4AF37]/30 p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(245,215,122,0.18),0_20px_40px_-14px_rgba(2,10,7,0.7)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(212,175,55,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(212,175,55,0.28) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="relative z-10 space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#F5D77A]">
            <Sparkles size={13} className="text-[#10B981]" />
            ACTIVE WORKSPACE · {user?.district}, {user?.state}
          </div>
          <div className="text-lg sm:text-xl font-bold text-[#F8FAF5]">
            Land Intelligence Workspace
          </div>
          <p className="text-xs text-[#A7B8AC] max-w-2xl">
            Real-time workspace connected strictly to your private PostgreSQL/PostGIS ledger. Zero synthetic demo data is shown.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#071D16]/85 border border-[#10B981]/38 text-[#10B981] text-xs font-semibold backdrop-blur-sm lt-3d-pill">
            {health?.database.postgis_enabled
              ? `PostGIS ${health.database.postgis_version || "Active"}`
              : "Spatial DB Ready"}
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#071D16]/85 border border-[#D4AF37]/38 text-[#F5D77A] text-xs font-semibold backdrop-blur-sm lt-3d-pill">
            {aiStatus?.external_ai_configured ? "Gemini + Offline RAG" : "Offline TN/India RAG"}
          </span>
        </div>
      </section>

      {/* Summary Counts (Real DB Telemetry) */}
      {loading && !stats ? (
        <SkeletonGrid count={4} />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiTile
            label="My Land Records"
            value={totalParcels}
            meta={`${verifiedParcels} verified parcels`}
            accent="blue"
            icon={<FolderKanban size={15} />}
          />
          <KpiTile
            label="My Documents"
            value={totalDocs}
            meta={`${docs.filter((d) => d.processing_status === "completed").length} OCR completed`}
            accent="emerald"
            icon={<FileText size={15} />}
          />
          <KpiTile
            label="Explore GIS Map"
            value={gisParcels.length}
            meta={health?.database.postgis_enabled ? `SRID ${health.database.default_srid} Ready` : "Spatial Layer"}
            accent="cyan"
            icon={<MapIcon size={15} />}
          />
          <KpiTile
            label="Pending Applications"
            value={pendingApps}
            meta={`${stats?.unread_notifications ?? 0} unread alerts`}
            accent="violet"
            icon={<ShieldCheck size={15} />}
          />
        </section>
      )}

      {/* Quick Actions */}
      <Card
        elevated3d
        eyebrow="QUICK ACTIONS"
        title="Start a Land Intelligence Workflow"
        description="Jump straight into your daily tasks across documents, parcels, maps, and bilingual AI."
        actions={
          <Link to="/how-it-works" className="text-xs font-semibold text-[#F5D77A] hover:underline no-underline">
            Read 9-Step Guide
          </Link>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/documents/upload"
            className="rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/75 p-4 hover:border-[#D4AF37] lt-3d-card lt-3d-card--hover flex items-start justify-between gap-2 no-underline h-full"
          >
            <div>
              <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F5D77A] grid place-items-center mb-2.5 shadow-xs">
                <UploadCloud size={18} />
              </span>
              <div className="text-sm font-semibold text-[#F8FAF5]">Upload Land Document</div>
              <p className="text-xs text-[#A7B8AC] mt-0.5">Extract text using AI OCR</p>
            </div>
            <ArrowRight size={14} className="text-[#A7B8AC] mt-1 shrink-0" />
          </Link>

          <Link
            to="/citizen"
            className="rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/75 p-4 hover:border-[#10B981] lt-3d-card lt-3d-card--hover flex items-start justify-between gap-2 no-underline h-full"
          >
            <div>
              <span className="w-9 h-9 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] grid place-items-center mb-2.5 shadow-xs">
                <FolderKanban size={18} />
              </span>
              <div className="text-sm font-semibold text-[#F8FAF5]">Open Citizen Portfolio</div>
              <p className="text-xs text-[#A7B8AC] mt-0.5">Search or register land records</p>
            </div>
            <ArrowRight size={14} className="text-[#A7B8AC] mt-1 shrink-0" />
          </Link>

          <Link
            to="/gis-map"
            className="rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/75 p-4 hover:border-[#D4AF37] lt-3d-card lt-3d-card--hover flex items-start justify-between gap-2 no-underline h-full"
          >
            <div>
              <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F5D77A] grid place-items-center mb-2.5 shadow-xs">
                <MapIcon size={18} />
              </span>
              <div className="text-sm font-semibold text-[#F8FAF5]">Explore GIS Map</div>
              <p className="text-xs text-[#A7B8AC] mt-0.5">View saved parcel boundaries</p>
            </div>
            <ArrowRight size={14} className="text-[#A7B8AC] mt-1 shrink-0" />
          </Link>

          <Link
            to="/workbench"
            className="rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/75 p-4 hover:border-[#10B981] lt-3d-card lt-3d-card--hover flex items-start justify-between gap-2 no-underline h-full"
          >
            <div>
              <span className="w-9 h-9 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] grid place-items-center mb-2.5 shadow-xs">
                <SlidersHorizontal size={18} />
              </span>
              <div className="text-sm font-semibold text-[#F8FAF5]">Spatial Workbench</div>
              <p className="text-xs text-[#A7B8AC] mt-0.5">Validate boundaries &amp; area</p>
            </div>
            <ArrowRight size={14} className="text-[#A7B8AC] mt-1 shrink-0" />
          </Link>
        </div>
      </Card>

      {/* Main Two-Column Content: My Land Records & My Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          eyebrow="MY LAND RECORDS"
          title="Registered Parcels"
          description="Records scoped to your account"
          actions={
            <Link to="/citizen" className="text-xs font-semibold text-[#F5D77A] hover:underline no-underline">
              View All
            </Link>
          }
        >
          {records.length === 0 ? (
            <EmptyState
              icon={<FolderKanban size={18} />}
              title="No land records available"
              description="Register your first parcel in Citizen Portfolio to view boundaries and attach deeds."
              action={
                <Link to="/citizen" className="lt-btn lt-btn--primary lt-btn--sm no-underline">
                  Register Land Record
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {records.map((rec) => (
                <Link
                  key={rec.id}
                  to={`/land-records/${rec.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/60 p-3 hover:border-[#D4AF37] hover:bg-[#10382A]/80 transition-colors no-underline"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-[#F5D77A]">{rec.survey_number}</div>
                    <div className="text-sm font-semibold text-[#F8FAF5] truncate">{rec.title}</div>
                    <div className="text-xs text-[#A7B8AC]">
                      {rec.village}, {rec.district} · {rec.extent_acres.toFixed(2)} ac
                    </div>
                  </div>
                  <Badge variant={statusBadgeVariant(rec.verification_status)}>
                    {rec.verification_status.replace(/_/g, " ").toUpperCase()}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card
          eyebrow="MY DOCUMENTS"
          title="Uploaded Land Documents"
          description="Files uploaded for OCR text extraction"
          actions={
            <Link to="/documents/upload" className="text-xs font-semibold text-[#F5D77A] hover:underline no-underline">
              Open Upload Center
            </Link>
          }
        >
          {docs.length === 0 ? (
            <EmptyState
              icon={<FileText size={18} />}
              title="No documents uploaded yet"
              description="Upload a PDF, PNG, JPG, or TIFF land document to extract text with AI-powered OCR."
              action={
                <Link to="/documents/upload" className="lt-btn lt-btn--primary lt-btn--sm no-underline">
                  Upload Land Document
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {docs.map((d) => (
                <Link
                  key={d.id}
                  to={`/documents/ocr?doc=${d.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/60 p-3 hover:border-[#D4AF37] hover:bg-[#10382A]/80 transition-colors no-underline"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F8FAF5] truncate">
                      {d.original_filename || d.file_name}
                    </div>
                    <div className="text-xs text-[#A7B8AC]">
                      {d.document_type.replace(/_/g, " ").toUpperCase()} ·{" "}
                      {Math.max(1, Math.round(d.file_size_bytes / 1024))} KB
                    </div>
                  </div>
                  <Badge variant={d.processing_status === "completed" ? "emerald" : "amber"}>
                    {d.processing_status.toUpperCase()}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Portfolio Visualization + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          eyebrow="LIVE TELEMETRY"
          title="Workspace Distribution"
          description="Live record, document, and GIS readiness counts from PostgreSQL"
          actions={
            <Link to="/analytics" className="text-xs font-semibold text-[#F5D77A] hover:underline no-underline">
              Full Analytics
            </Link>
          }
        >
          {!hasRealTelemetry ? (
            <div className="rounded-lg border border-[#D4AF37]/24 bg-[#071D16]/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#F8FAF5]">Ready for your first dataset</div>
                <p className="text-xs text-[#A7B8AC]">
                  Register a parcel or upload a deed to populate live portfolio telemetry charts.
                </p>
              </div>
              <Link to="/gis-map" className="no-underline shrink-0">
                <Button variant="primary" size="sm">
                  <MapIcon size={14} /> Open GIS Explorer
                </Button>
              </Link>
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overviewChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(167, 184, 172, 0.18)" />
                  <XAxis dataKey="metric" stroke="#A7B8AC" fontSize={11} />
                  <YAxis stroke="#A7B8AC" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B2B20",
                      border: "1px solid rgba(212, 175, 55, 0.4)",
                      borderRadius: "8px",
                      color: "#F8FAF5",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Records" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {(stats?.recent_activities?.length ?? 0) > 0 ? (
          <Card
            eyebrow="AUDIT TRAIL"
            title="Recent Activity"
            description="Latest recorded actions on your account"
          >
            <div className="space-y-2">
              {stats!.recent_activities.slice(0, 5).map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock size={13} className="text-[#10B981] shrink-0" />
                    <span className="font-medium text-[#F8FAF5] truncate">
                      {act.action.replace(/_/g, " ")}
                    </span>
                  </div>
                  <span className="font-mono text-[#F5D77A] shrink-0">#{act.target_id}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card
            eyebrow="AUDIT TRAIL"
            title="Recent Activity"
            description="Actions taken in your workspace appear here"
          >
            <div className="text-xs text-[#A7B8AC] py-3">
              No recent activity recorded yet. Uploading a document or registering a land record creates an activity
              entry.
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
