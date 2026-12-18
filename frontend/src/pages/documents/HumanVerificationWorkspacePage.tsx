import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileCheck2, RotateCcw, Send, XCircle } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { statusBadgeVariant } from "../../components/dashboard/DashboardStates";
import { BinaryPreviewPane } from "../../components/documents/BinaryPreviewPane";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  fetchDocumentDetail,
  fetchDocumentRiskAnalysis,
  fetchExtractedDocumentData,
  submitDocumentReview,
  type ExtractedDataBundle,
  type ReviewHistoryItem,
  type RiskAnalysisBundle,
} from "../../services/api";

export function HumanVerificationWorkspacePage() {
  const { accessToken, user } = useAuth();
  const { documents, selectedDocId, setSelectedDocId, reload } = useDocumentCatalog();

  const [extracted, setExtracted] = useState<ExtractedDataBundle | null>(null);
  const [risks, setRisks] = useState<RiskAnalysisBundle | null>(null);
  const [history, setHistory] = useState<ReviewHistoryItem[]>([]);
  const [corrections, setCorrections] = useState<Record<string, string>>({});
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isPrivilegedReviewer =
    user?.role === "revenue_officer" || user?.role === "administrator";

  const loadWorkspace = useCallback(async () => {
    if (!accessToken || !selectedDocId) return;
    setError(null);
    try {
      const [ext, detail, risk] = await Promise.all([
        fetchExtractedDocumentData(accessToken, selectedDocId),
        fetchDocumentDetail(accessToken, selectedDocId),
        fetchDocumentRiskAnalysis(accessToken, selectedDocId),
      ]);
      setExtracted(ext);
      setHistory(detail.review_history);
      setRisks(risk);

      const initial: Record<string, string> = {};
      ext.fields.forEach((f) => {
        initial[f.field_key] = f.corrected_value ?? f.normalized_value ?? "";
      });
      setCorrections(initial);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load verification workspace.");
    }
  }, [accessToken, selectedDocId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleAction = async (
    action: "save_corrections" | "submit_for_verification" | "verify" | "request_correction" | "reject"
  ) => {
    if (!accessToken || !selectedDocId || !extracted) return;
    setSubmitting(true);
    setError(null);
    const changed: Record<string, string> = {};
    extracted.fields.forEach((f) => {
      const curr = f.corrected_value ?? f.normalized_value ?? "";
      const next = (corrections[f.field_key] ?? "").trim();
      if (next !== curr) changed[f.field_key] = next;
    });

    try {
      await submitDocumentReview(accessToken, selectedDocId, {
        action,
        field_corrections: changed,
        comments: comments.trim() || undefined,
      });
      setToast(`Recorded '${action.replace(/_/g, " ")}' in immutable review history.`);
      setTimeout(() => setToast(null), 4000);
      setComments("");
      await Promise.all([loadWorkspace(), reload()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      title="Human Verification Workspace"
      subtitle="Side-by-side original document viewer, field corrections, risk flags, and audited verification decisions"
      accentVariant="gold"
    >
      <DocumentSubNav
        documents={documents}
        selectedDocId={selectedDocId}
        onSelectDocId={setSelectedDocId}
      />

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}
      {toast ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      ) : null}

      {extracted ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 space-y-5">
            <Card
              eyebrow="ORIGINAL DOCUMENT VIEWER"
              title={extracted.document.original_filename || extracted.document.file_name}
              actions={
                <Badge variant={statusBadgeVariant(extracted.document.review_status)}>
                  {extracted.document.review_status.replace(/_/g, " ").toUpperCase()}
                </Badge>
              }
            >
              <BinaryPreviewPane
                documentId={extracted.document.id}
                mimeType={extracted.document.mime_type}
                fileName={extracted.document.original_filename || extracted.document.file_name}
              />
            </Card>

            <Card eyebrow="IMMUTABLE REVIEW HISTORY" title="Audit Log">
              {history.length === 0 ? (
                <div className="text-xs text-[#A7B8AC]">No human review actions recorded yet.</div>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/75 p-3 text-xs space-y-1"
                    >
                      <div className="flex justify-between">
                        <span className="font-mono text-[#10B981]">{h.action.toUpperCase()}</span>
                        <span className="text-[#A7B8AC] font-mono">
                          {new Date(h.created_at).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[#A7B8AC]">
                        {h.reviewer_email} ({h.reviewer_role})
                      </div>
                      {h.comments ? <div className="text-[#F8FAF5]">{h.comments}</div> : null}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="xl:col-span-7 space-y-5">
            <Card
              eyebrow="EXTRACTED INFORMATION & RISK FLAGS"
              title="Field Review & Decision Desk"
            >
              <div className="space-y-4">
                {risks && risks.indicators.length > 0 ? (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 p-3.5 space-y-1.5 text-xs">
                    <strong className="text-[#F5D77A] font-mono">
                      ACTIVE RISK FLAGS ({risks.indicators.length})
                    </strong>
                    {risks.indicators.map((ind) => (
                      <div key={ind.id} className="text-[#F8FAF5]">
                        • <strong>{ind.risk_category}</strong>: {ind.reason}
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {extracted.fields.map((f) => (
                    <div key={f.id}>
                      <label className="lt-label" htmlFor={`rev-${f.field_key}`}>
                        {f.field_label}{" "}
                        <span className="font-mono text-[10px] text-[#A7B8AC]">
                          ({Math.round(f.confidence * 100)}%)
                        </span>
                      </label>
                      <input
                        id={`rev-${f.field_key}`}
                        className="lt-input lt-mono text-xs"
                        value={corrections[f.field_key] ?? ""}
                        onChange={(e) =>
                          setCorrections((prev) => ({
                            ...prev,
                            [f.field_key]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="lt-label" htmlFor="rev-comments">
                    Reviewer Remarks
                  </label>
                  <textarea
                    id="rev-comments"
                    rows={3}
                    className="lt-input"
                    placeholder="Document verification notes, correction instructions, or source comparisons..."
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={submitting}
                    onClick={() => void handleAction("save_corrections")}
                  >
                    Save Corrections
                  </Button>
                  <Button
                    variant="gold"
                    size="sm"
                    disabled={submitting}
                    onClick={() => void handleAction("submit_for_verification")}
                  >
                    <Send size={13} />
                    Submit for Verification
                  </Button>

                  {isPrivilegedReviewer ? (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={submitting}
                        onClick={() => void handleAction("verify")}
                      >
                        <FileCheck2 size={13} />
                        Verify Document
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={submitting}
                        onClick={() => void handleAction("request_correction")}
                      >
                        <RotateCcw size={13} />
                        Request Correction
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={submitting}
                        onClick={() => void handleAction("reject")}
                      >
                        <XCircle size={13} />
                        Reject
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </Card>
          </div>
        </div>
      ) : null}
    </DashboardShell>
  );
}
