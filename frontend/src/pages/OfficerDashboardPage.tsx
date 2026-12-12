import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, KpiTile } from "../components/design-system";
import {
  EmptyState,
  SkeletonGrid,
  statusBadgeVariant,
} from "../components/dashboard/DashboardStates";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  claimOfficerCase,
  decideOfficerCase,
  fetchOfficerDashboard,
  fetchOfficerVerifications,
  fetchOfficerWorkspace,
  type OfficerDashboardStats,
  type VerificationRequestItem,
  type VerificationWorkspaceDetail,
} from "../services/api";

export function OfficerDashboardPage() {
  const { user, accessToken } = useAuth();

  const [stats, setStats] = useState<OfficerDashboardStats | null>(null);
  const [queue, setQueue] = useState<VerificationRequestItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [workspace, setWorkspace] = useState<VerificationWorkspaceDetail | null>(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [assignedOnly, setAssignedOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [reviewComments, setReviewComments] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadQueueAndStats = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [dashData, queueData] = await Promise.all([
        fetchOfficerDashboard(accessToken),
        fetchOfficerVerifications(accessToken, {
          status: statusFilter,
          priority: priorityFilter,
          q: searchQuery,
          assigned_only: assignedOnly,
        }),
      ]);
      setStats(dashData);
      setQueue(queueData.items);
      if (queueData.items.length > 0 && !selectedId) {
        setSelectedId(queueData.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load officer command center.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, assignedOnly, priorityFilter, searchQuery, selectedId, statusFilter]);

  useEffect(() => {
    void loadQueueAndStats();
  }, [loadQueueAndStats]);

  const loadSelectedWorkspace = useCallback(
    async (reqId: number) => {
      if (!accessToken) return;
      setLoadingWorkspace(true);
      try {
        const detail = await fetchOfficerWorkspace(accessToken, reqId);
        setWorkspace(detail);
        setReviewComments(detail.request.review_comments || "");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to open verification workspace.");
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    if (selectedId) {
      void loadSelectedWorkspace(selectedId);
    }
  }, [loadSelectedWorkspace, selectedId]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleClaim = async (reqId: number) => {
    if (!accessToken) return;
    setSubmittingAction(true);
    setError(null);
    try {
      const updated = await claimOfficerCase(accessToken, reqId);
      notify(`Claimed case ${updated.request_code} for inspection.`);
      await Promise.all([loadQueueAndStats(), loadSelectedWorkspace(reqId)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to claim case.");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleDecision = async (
    action: "approve" | "reject" | "request_correction",
    e?: FormEvent
  ) => {
    e?.preventDefault();
    if (!accessToken || !workspace) return;
    if (reviewComments.trim().length < 4) {
      setError("Please provide review remarks (at least 4 characters) for the audit log.");
      return;
    }
    setSubmittingAction(true);
    setError(null);
    try {
      const updated = await decideOfficerCase(accessToken, workspace.request.id, {
        action,
        review_comments: reviewComments.trim(),
      });
      notify(`Recorded '${action.replace("_", " ")}' for ${updated.request_code} in Audit Log.`);
      await Promise.all([loadQueueAndStats(), loadSelectedWorkspace(workspace.request.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision submission failed.");
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <DashboardShell
      title="Revenue Officer Land Verification Command Center"
      subtitle={`Jurisdiction desk · ${user?.district}, ${user?.state}`}
      accentVariant="gold"
    >
      {toast ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      ) : null}
      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      {loading && !stats ? (
        <SkeletonGrid count={4} />
      ) : (
        <section className="lt-kpi-grid">
          <KpiTile
            label="Pending Verifications"
            value={stats?.pending_document_verifications ?? 0}
            meta="Awaiting field & document review"
            accent="amber"
            badge={<FileSearch size={14} color="var(--lt-amber-400)" />}
          />
          <KpiTile
            label="Assigned Requests"
            value={stats?.assigned_requests ?? 0}
            meta="Cases currently under your desk"
            accent="gold"
            badge={<UserCheck size={14} color="var(--lt-gold-400)" />}
          />
          <KpiTile
            label="Completed Verifications"
            value={stats?.completed_verifications ?? 0}
            meta="Approved or rejected decisions"
            accent="emerald"
            badge={<ClipboardCheck size={14} color="var(--lt-emerald-400)" />}
          />
          <KpiTile
            label="Flagged Inconsistencies"
            value={stats?.flagged_inconsistencies ?? 0}
            meta="Extent or ownership discrepancies"
            accent="rose"
            badge={<ShieldAlert size={14} color="var(--lt-rose-400)" />}
          />
        </section>
      )}

      {/* Command Center Split Workspace: Left Priority Queue, Right Dedicated Verification Desk */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 space-y-5">
          <Card
            eyebrow="VERIFICATION PRIORITY QUEUE"
            title="Active Inspection Queue"
            description="Select any case to inspect submitted documents and compare fields."
          >
            <div className="space-y-3">
              <input
                aria-label="Search verification queue"
                className="lt-input"
                placeholder="Search Request Code or Survey #..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  aria-label="Queue status filter"
                  className="lt-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_review">In Review</option>
                  <option value="correction_requested">Correction Requested</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select
                  aria-label="Queue priority filter"
                  className="lt-select"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="">All Priorities</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={assignedOnly}
                  onChange={(e) => setAssignedOnly(e.target.checked)}
                  style={{ accentColor: "var(--lt-gold-400)" }}
                />
                Show only cases assigned to me
              </label>

              {queue.length === 0 ? (
                <EmptyState
                  icon={<ClipboardCheck size={18} />}
                  title="Queue Empty"
                  description="No verification requests match your current filter criteria."
                />
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {queue.map((item) => {
                    const active = selectedId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                          active
                            ? "border-emerald-600 bg-emerald-50"
                            : "border-slate-200 bg-slate-50 hover:border-slate-600"
                        }`}
                      >
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-mono text-xs text-emerald-700">
                            {item.request_code}
                          </span>
                          <Badge
                            variant={
                              item.priority === "urgent"
                                ? "rose"
                                : item.priority === "high"
                                ? "amber"
                                : "neutral"
                            }
                          >
                            {item.priority.toUpperCase()}
                          </Badge>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-1">
                          {item.survey_number} · {item.parcel_title}
                        </div>
                        <div className="flex justify-between items-center mt-2 text-xs text-slate-400">
                          <span>
                            {item.district}, {item.state}
                          </span>
                          <Badge variant={statusBadgeVariant(item.status)}>
                            {item.status.replace("_", " ").toUpperCase()}
                          </Badge>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>

          <Card eyebrow="DISTRICT BREAKDOWN" title="District Statistics">
            <div className="space-y-2">
              {(stats?.district_stats ?? []).map((d) => (
                <div
                  key={`${d.state}-${d.district}`}
                  className="flex items-center justify-between text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <strong className="text-slate-900">{d.district}</strong>{" "}
                    <span className="text-slate-500">({d.state})</span>
                  </div>
                  <div className="font-mono flex gap-3">
                    <span className="text-emerald-400">{d.verified_count}V</span>
                    <span className="text-amber-400">{d.pending_count}P</span>
                    <span className="text-rose-400">{d.flagged_count}F</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right: Dedicated Verification Workspace */}
        <div className="xl:col-span-7 space-y-5">
          {loadingWorkspace || !workspace ? (
            <Card eyebrow="VERIFICATION WORKSPACE" title="Case Inspection Desk">
              <div className="text-sm text-slate-400">
                {loadingWorkspace
                  ? "Loading parcel record, extracted document fields, and audit log..."
                  : "Select a verification request from the queue to begin review."}
              </div>
            </Card>
          ) : (
            <>
              <Card
                eyebrow={`CASE WORKSPACE · ${workspace.request.request_code}`}
                title={`${workspace.land_record.survey_number} — ${workspace.land_record.title}`}
                description={`${workspace.land_record.village}, ${workspace.land_record.taluk}, ${workspace.land_record.district}, ${workspace.land_record.state}`}
                actions={
                  workspace.request.assigned_officer_id ? (
                    <Badge variant="gold">
                      ASSIGNED: {workspace.request.assigned_officer_email}
                    </Badge>
                  ) : (
                    <Button
                      variant="gold"
                      size="sm"
                      disabled={submittingAction}
                      onClick={() => void handleClaim(workspace.request.id)}
                    >
                      Claim Case
                    </Button>
                  )
                }
              >
                <div className="space-y-5">
                  {/* AI Risk Indicators */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase tracking-wider text-emerald-700">
                        AI Risk Indicators · Score {(workspace.land_record.risk_score * 100).toFixed(0)}%
                      </span>
                      <Badge
                        variant={
                          workspace.land_record.risk_level === "high"
                            ? "rose"
                            : workspace.land_record.risk_level === "medium"
                            ? "amber"
                            : "emerald"
                        }
                      >
                        {workspace.land_record.risk_level.toUpperCase()} RISK
                      </Badge>
                    </div>
                    {workspace.request.ai_risk_indicators.length === 0 ? (
                      <div className="text-xs text-emerald-400">
                        No automated boundary or document discrepancies flagged.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {workspace.request.ai_risk_indicators.map((ind, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2.5 text-xs rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-200"
                          >
                            <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                            <div>
                              <strong className="font-mono">{ind.code}</strong>: {ind.detail}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Document Comparison Table */}
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                      Submitted Document vs Registry Field Comparison
                    </div>
                    {workspace.field_comparisons.length === 0 ? (
                      <div className="text-xs text-slate-400">
                        No supporting document uploaded for field comparison yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-100 text-slate-400 font-mono uppercase">
                            <tr>
                              <th className="p-3">Field</th>
                              <th className="p-3">Land Record</th>
                              <th className="p-3">Submitted Document</th>
                              <th className="p-3">Match</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 bg-slate-50">
                            {workspace.field_comparisons.map((cmp) => (
                              <tr key={cmp.field_name}>
                                <td className="p-3 font-semibold text-slate-800">
                                  {cmp.field_name}
                                </td>
                                <td className="p-3 font-mono text-slate-700">{cmp.record_value}</td>
                                <td className="p-3 font-mono text-slate-700">
                                  {cmp.document_value}
                                </td>
                                <td className="p-3">
                                  <Badge variant={cmp.matches ? "emerald" : "rose"}>
                                    {cmp.matches ? "MATCH" : "MISMATCH"}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Submitted Documents List */}
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                      Submitted Documents ({workspace.documents.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {workspace.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                        >
                          <div className="font-semibold text-slate-900">{doc.file_name}</div>
                          <div className="font-mono text-slate-400 mt-1">
                            {doc.document_type.toUpperCase()} · {Math.round(doc.file_size_bytes / 1024)} KB
                          </div>
                          <div className="font-mono text-[11px] text-emerald-400 mt-1 truncate">
                            SHA-256: {doc.document_hash}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Review & Approval Decision Form */}
                  <form
                    onSubmit={(e) => void handleDecision("approve", e)}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3"
                  >
                    <label className="lt-label" htmlFor="officer-comments">
                      Officer Review Remarks (Recorded in Immutable Audit Log)
                    </label>
                    <textarea
                      id="officer-comments"
                      rows={3}
                      className="lt-input"
                      placeholder="Enter cadastral verification findings, survey match notes, or correction instructions..."
                      value={reviewComments}
                      onChange={(e) => setReviewComments(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={submittingAction}
                      >
                        <CheckCircle2 size={14} />
                        Approve Verification
                      </Button>
                      <Button
                        type="button"
                        variant="gold"
                        size="sm"
                        disabled={submittingAction}
                        onClick={() => void handleDecision("request_correction")}
                      >
                        <RotateCcw size={14} />
                        Request Corrections
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={submittingAction}
                        onClick={() => void handleDecision("reject")}
                      >
                        <XCircle size={14} />
                        Reject
                      </Button>
                    </div>
                  </form>
                </div>
              </Card>

              <Card eyebrow="OFFICER ACTIVITY & CASE AUDIT" title="Audit History">
                <div className="space-y-2">
                  {(workspace.audit_history.length > 0
                    ? workspace.audit_history
                    : stats?.recent_activities ?? []
                  ).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono text-emerald-700">{log.action}</span>{" "}
                        <span className="text-slate-400">by {log.actor_email}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
