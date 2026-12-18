import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Download, FileSpreadsheet, Layers } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, KpiTile } from "../components/design-system";
import { SkeletonGrid } from "../components/dashboard/DashboardStates";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import { fetchLandAnalytics, type LandAnalyticsResponse } from "../services/api";

const RISK_COLORS = ["#10B981", "#D4AF37", "#ef4444"];

const TOOLTIP_STYLE = {
  backgroundColor: "#0B2B20",
  border: "1px solid rgba(212, 175, 55, 0.42)",
  borderRadius: "8px",
  color: "#F8FAF5",
  fontSize: "12px",
};

export function LandAnalyticsPage() {
  const { accessToken } = useAuth();
  const [analytics, setAnalytics] = useState<LandAnalyticsResponse | null>(null);
  const [districtFilter, setDistrictFilter] = useState("");
  const [villageFilter, setVillageFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLandAnalytics(accessToken, {
        district: districtFilter || undefined,
        village: villageFilter || undefined,
        date_from: dateFrom ? `${dateFrom}T00:00:00Z` : undefined,
        date_to: dateTo ? `${dateTo}T23:59:59Z` : undefined,
      });
      setAnalytics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load land analytics.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, dateFrom, dateTo, districtFilter, villageFilter]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleExportJson = () => {
    if (!analytics) return;
    const blob = new Blob([JSON.stringify(analytics, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "landtrace-gis-analytics.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (!analytics) return;
    const rows: string[] = [
      "Category,Label,State,PrimaryCount,VerifiedOrMatched,FlaggedOrSecondary",
      ...analytics.district_records.map(
        (d) => `"District","${d.district}","${d.state}",${d.total_records},${d.verified_count},${d.flagged_count}`
      ),
      ...analytics.verification_trends.map(
        (v) => `"Verification","${v.label}","",${v.count},${v.secondary_count ?? 0},0`
      ),
      ...analytics.document_processing.map(
        (doc) => `"Document","${doc.label}","",${doc.count},${doc.secondary_count ?? 0},0`
      ),
      ...analytics.risk_distribution.map(
        (r) => `"Risk","${r.label}","",${r.count},0,0`
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "landtrace-gis-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasDistrictData = (analytics?.district_records?.length ?? 0) > 0;
  const hasDocData = (analytics?.document_processing ?? []).some(
    (d) => d.count > 0 || (d.secondary_count ?? 0) > 0
  );
  const hasRiskData = (analytics?.risk_distribution ?? []).some((d) => d.count > 0);
  const hasVerificationData = (analytics?.verification_trends ?? []).some((d) => d.count > 0);
  const hasAnyChartData = hasDistrictData || hasDocData || hasRiskData || hasVerificationData;

  return (
    <DashboardShell
      title="Land Intelligence Analytics"
      subtitle="Actual geographic distribution, document matching, and spatial validation statistics"
      breadcrumb="Land Analytics"
      actions={
        analytics ? (
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="emerald">
              <Layers size={12} />
              {analytics.total_mapped_parcels ?? analytics.total_records} LIVE PARCELS
            </Badge>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <FileSpreadsheet size={13} />
              Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportJson}>
              <Download size={13} />
              Export Summary
            </Button>
          </div>
        ) : null
      }
    >
      <ModuleGuideBanner
        whatItDoes="Aggregates verified parcel counts, district distributions, document matching, and spatial risk alerts from PostgreSQL/PostGIS."
        whyNeeded="Helps spot regional imbalances, pending reviews, and spatial overlap clusters without fake charts."
        howToUse="Filter by district, village, or date range above, then export CSV or JSON reports."
        requiredInputs="Optional geographic and date range filters."
        whatHappensNext="Charts automatically hide when empty so zero synthetic data is ever displayed."
      />
      {/* 2. Relevant Filters */}
      <section className="lt-card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="lt-label" htmlFor="ana-district">District</label>
            <input
              id="ana-district"
              className="lt-input"
              placeholder="Filter district..."
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
            />
          </div>
          <div>
            <label className="lt-label" htmlFor="ana-village">Village</label>
            <input
              id="ana-village"
              className="lt-input"
              placeholder="Filter village..."
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
            />
          </div>
          <div>
            <label className="lt-label" htmlFor="ana-from">From Date</label>
            <input
              id="ana-from"
              type="date"
              className="lt-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="lt-label" htmlFor="ana-to">To Date</label>
            <input
              id="ana-to"
              type="date"
              className="lt-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDistrictFilter("");
              setVillageFilter("");
              setDateFrom("");
              setDateTo("");
            }}
          >
            Reset Filters
          </Button>
        </div>
      </section>

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      {loading || !analytics ? (
        <SkeletonGrid count={4} />
      ) : (
        <>
          {/* 3. Maximum 4 Meaningful KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiTile
              label="Total Mapped Parcels"
              value={analytics.total_mapped_parcels ?? analytics.total_records}
              meta={`${analytics.historical_comparison_available ?? 0} with historical records`}
              accent="blue"
            />
            <KpiTile
              label="Document Matching"
              value={analytics.parcels_with_linked_documents ?? 0}
              meta={`${analytics.matched_records ?? 0} matched · ${analytics.unmatched_records ?? 0} unmatched`}
              accent="cyan"
            />
            <KpiTile
              label="Spatial Validation & Overlaps"
              value={analytics.spatial_inconsistencies ?? 0}
              meta={`${analytics.overlapping_geometry_alerts ?? 0} overlap alert(s)`}
              accent="violet"
            />
            <KpiTile
              label="Pending Human Reviews"
              value={analytics.pending_human_reviews ?? 0}
              meta="Calculated from live PostgreSQL data"
              accent="emerald"
            />
          </section>

          {/* Clean Empty State if Zero Real Data Exists — No Empty Chart Panels */}
          {!hasAnyChartData ? (
            <div className="lt-empty-panel space-y-3">
              <BarChart3 size={28} className="mx-auto text-[#F5D77A]" />
              <div className="text-base font-semibold text-[#F8FAF5]">
                No analytics data available yet
              </div>
              <p className="text-xs sm:text-sm text-[#A7B8AC] max-w-lg mx-auto leading-relaxed">
                Charts appear once real land parcels or documents match the selected filters. Register a land parcel or upload a document to see live metrics.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <Link to="/citizen" className="lt-btn lt-btn--primary lt-btn--sm">
                  Register Land Record
                </Link>
                <Link to="/documents/upload" className="lt-btn lt-btn--secondary lt-btn--sm">
                  Upload Land Document
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* 4. Geographic Distribution */}
              {hasDistrictData ? (
                <Card
                  elevated3d
                  eyebrow="GEOGRAPHIC DISTRIBUTION"
                  title="District-Wise Land Records"
                  description="Total, verified, and flagged parcels by district."
                >
                  <div style={{ width: "100%", height: "250px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.district_records}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(167, 184, 172, 0.18)" />
                        <XAxis dataKey="district" stroke="#A7B8AC" fontSize={11} />
                        <YAxis stroke="#A7B8AC" fontSize={11} allowDecimals={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend />
                        <Bar dataKey="total_records" name="Total" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="verified_count" name="Verified" fill="#10B981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="flagged_count" name="Flagged" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ) : null}

              {/* 5. Document Matching Information */}
              {hasDocData ? (
                <Card
                  elevated3d
                  eyebrow="DOCUMENT MATCHING"
                  title="Document Processing & Registry Match"
                  description="Uploaded documents vs matched parcel validations."
                >
                  <div style={{ width: "100%", height: "250px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.document_processing}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(167, 184, 172, 0.18)" />
                        <XAxis dataKey="label" stroke="#A7B8AC" fontSize={11} />
                        <YAxis stroke="#A7B8AC" fontSize={11} allowDecimals={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend />
                        <Bar dataKey="count" name="Uploaded" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="secondary_count" name="Matched" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ) : null}

              {/* 6. Spatial Analysis / Risk Breakdown */}
              {hasRiskData ? (
                <Card
                  elevated3d
                  eyebrow="SPATIAL ANALYSIS"
                  title="Risk Distribution"
                  description="Low, medium, and high risk classification."
                >
                  <div style={{ width: "100%", height: "250px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.risk_distribution}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={88}
                          paddingAngle={3}
                        >
                          {analytics.risk_distribution.map((entry, index) => (
                            <Cell
                              key={entry.label}
                              fill={RISK_COLORS[index % RISK_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ) : null}

              {hasVerificationData ? (
                <Card
                  elevated3d
                  eyebrow="VERIFICATION STATUS"
                  title="Parcel Verification Breakdown"
                  description="Verified, pending, correction, and flagged holdings."
                >
                  <div style={{ width: "100%", height: "250px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.verification_trends}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(167, 184, 172, 0.18)" />
                        <XAxis dataKey="label" stroke="#A7B8AC" fontSize={11} />
                        <YAxis stroke="#A7B8AC" fontSize={11} allowDecimals={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar dataKey="count" name="Parcels" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ) : null}
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
