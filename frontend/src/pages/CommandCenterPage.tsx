import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileText,
  FolderKanban,
  FolderPlus,
  Map as MapIcon,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";
import { Badge, Card, KpiTile } from "../components/design-system";
import { EmptyState, SkeletonGrid, statusBadgeVariant } from "../components/dashboard/DashboardStates";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  fetchCitizenDashboard,
  fetchCitizenRecords,
  fetchDocumentsList,
  fetchGisParcels,
  fetchHealth,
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHome = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, recRes, docRes, gisRes, healthRes] = await Promise.allSettled([
        fetchCitizenDashboard(accessToken),
        fetchCitizenRecords(accessToken, { page_size: 4 }),
        fetchDocumentsList(accessToken, { page_size: 4 }),
        fetchGisParcels(accessToken, { include_demo: false }),
        fetchHealth(),
      ]);

      if (dashRes.status === "fulfilled") setStats(dashRes.value);
      else setError("Unable to load workspace statistics.");

      if (recRes.status === "fulfilled") setRecords(recRes.value.items);
      if (docRes.status === "fulfilled") setDocs(docRes.value.items);
      if (gisRes.status === "fulfilled") setGisParcels(gisRes.value);
      if (healthRes.status === "fulfilled") setHealth(healthRes.value);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  return (
    <DashboardShell
      title="Welcome to LandTrace AI"
      subtitle="Your unified workspace for land documents, geographic information and spatial intelligence."
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/documents/upload" className="lt-btn lt-btn--primary lt-btn--sm">
            <UploadCloud size={14} />
            Upload Document
          </Link>
          <Link to="/citizen" className="lt-btn lt-btn--secondary lt-btn--sm">
            <FolderPlus size={14} />
            Citizen Portfolio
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

      {/* Summary Counts (Real Data Only, Zero Charts on Home) */}
      {loading && !stats ? (
        <SkeletonGrid count={4} />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiTile
            label="My Land Records"
            value={stats?.total_registered_parcels ?? records.length}
            meta={`${stats?.verified_parcels ?? 0} verified`}
            accent="emerald"
          />
          <KpiTile
            label="My Documents"
            value={Math.max(stats?.uploaded_documents ?? 0, docs.length)}
            meta={`${docs.filter((d) => d.processing_status === "completed").length} OCR completed`}
            accent="cyan"
          />
          <KpiTile
            label="Explore GIS Map"
            value={gisParcels.length}
            meta={health?.database.postgis_enabled ? `PostGIS ${health.database.postgis_version} Ready` : "Spatial Layer"}
            accent="emerald"
          />
          <KpiTile
            label="Pending Applications"
            value={stats?.pending_applications ?? 0}
            meta={`${stats?.unread_notifications ?? 0} unread alerts`}
            accent="amber"
          />
        </section>
      )}

      {/* Quick Actions */}
      <section className="lt-card">
        <div className="lt-card-header">
          <div>
            <div className="lt-card-eyebrow">QUICK ACTIONS</div>
            <h2 className="lt-card-title">Where would you like to start{user?.full_name ? `, ${user.full_name}` : ""}?</h2>
          </div>
          <Link to="/how-it-works" className="text-xs font-semibold text-emerald-700 hover:underline">
            Read How It Works
          </Link>
        </div>
        <div className="lt-card-body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/documents/upload"
            className="rounded-lg border border-slate-200 p-3.5 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors flex items-start justify-between gap-2"
          >
            <div>
              <UploadCloud size={18} className="text-emerald-600 mb-2" />
              <div className="text-sm font-semibold text-slate-900">Upload Land Document</div>
              <p className="text-xs text-slate-600 mt-0.5">Extract text using AI OCR</p>
            </div>
            <ArrowRight size={14} className="text-slate-400 mt-1 shrink-0" />
          </Link>

          <Link
            to="/citizen"
            className="rounded-lg border border-slate-200 p-3.5 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors flex items-start justify-between gap-2"
          >
            <div>
              <FolderKanban size={18} className="text-emerald-600 mb-2" />
              <div className="text-sm font-semibold text-slate-900">Open Citizen Portfolio</div>
              <p className="text-xs text-slate-600 mt-0.5">Search or register land records</p>
            </div>
            <ArrowRight size={14} className="text-slate-400 mt-1 shrink-0" />
          </Link>

          <Link
            to="/gis-map"
            className="rounded-lg border border-slate-200 p-3.5 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors flex items-start justify-between gap-2"
          >
            <div>
              <MapIcon size={18} className="text-emerald-600 mb-2" />
              <div className="text-sm font-semibold text-slate-900">Explore GIS Map</div>
              <p className="text-xs text-slate-600 mt-0.5">View saved parcel boundaries</p>
            </div>
            <ArrowRight size={14} className="text-slate-400 mt-1 shrink-0" />
          </Link>

          <Link
            to="/workbench"
            className="rounded-lg border border-slate-200 p-3.5 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors flex items-start justify-between gap-2"
          >
            <div>
              <SlidersHorizontal size={18} className="text-emerald-600 mb-2" />
              <div className="text-sm font-semibold text-slate-900">Spatial Workbench</div>
              <p className="text-xs text-slate-600 mt-0.5">Validate boundaries & area</p>
            </div>
            <ArrowRight size={14} className="text-slate-400 mt-1 shrink-0" />
          </Link>
        </div>
      </section>

      {/* Main Two-Column Content: My Land Records & My Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          eyebrow="MY LAND RECORDS"
          title="Registered Parcels"
          description="Records scoped to your account"
          actions={
            <Link to="/citizen" className="text-xs font-semibold text-emerald-700 hover:underline">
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
                <Link to="/citizen" className="lt-btn lt-btn--primary lt-btn--sm">
                  Register Land Record
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {records.map((rec) => (
                <Link
                  key={rec.id}
                  to="/citizen"
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 hover:border-emerald-500 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-emerald-700">{rec.survey_number}</div>
                    <div className="text-sm font-semibold text-slate-900 truncate">{rec.title}</div>
                    <div className="text-xs text-slate-500">{rec.village}, {rec.district} · {rec.extent_acres.toFixed(2)} ac</div>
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
            <Link to="/documents/upload" className="text-xs font-semibold text-emerald-700 hover:underline">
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
                <Link to="/documents/upload" className="lt-btn lt-btn--primary lt-btn--sm">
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
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 hover:border-emerald-500 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {d.original_filename || d.file_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {d.document_type.replace(/_/g, " ").toUpperCase()} · {Math.max(1, Math.round(d.file_size_bytes / 1024))} KB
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

      {/* Explore GIS Map + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          eyebrow="GEOGRAPHIC INFORMATION"
          title="Explore GIS Map"
          description="Inspect saved PostGIS parcel boundaries and location filters"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900">
                {gisParcels.length === 0
                  ? "No real parcel boundaries saved yet"
                  : `${gisParcels.length} mapped parcel boundary(s) available`}
              </div>
              <p className="text-xs text-slate-600">
                {health?.database.postgis_enabled
                  ? `Connected to PostgreSQL + PostGIS ${health.database.postgis_version || ""} (SRID ${health.database.default_srid}).`
                  : "Interactive map ready for real citizen parcel boundaries."}
              </p>
            </div>
            <Link to="/gis-map" className="lt-btn lt-btn--primary lt-btn--sm shrink-0">
              <MapIcon size={14} />
              Open GIS Explorer
            </Link>
          </div>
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
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock size={13} className="text-emerald-600 shrink-0" />
                    <span className="font-medium text-slate-800 truncate">
                      {act.action.replace(/_/g, " ")}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">#{act.target_id}</span>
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
            <div className="text-xs text-slate-500 py-3">
              No recent activity recorded yet. Uploading a document or registering a land record creates an activity entry.
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
