import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge, Card, KpiTile } from "../../components/design-system";
import { EmptyState } from "../../components/dashboard/DashboardStates";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import { fetchDocumentRiskAnalysis, type RiskAnalysisBundle } from "../../services/api";

export function RiskAnalysisPage() {
  const { accessToken } = useAuth();
  const { documents, selectedDocId, setSelectedDocId } = useDocumentCatalog();

  const [bundle, setBundle] = useState<RiskAnalysisBundle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !selectedDocId) return;
    setError(null);
    void fetchDocumentRiskAnalysis(accessToken, selectedDocId)
      .then(setBundle)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load risk analysis.")
      );
  }, [accessToken, selectedDocId]);

  return (
    <DashboardShell
      title="Explainable AI Risk Analysis"
      subtitle="Transparent inconsistency flags separating OCR confidence, consistency signals, and official verification status"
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

      {bundle ? (
        <div className="space-y-6">
          <div className="lt-alert lt-alert--gold" role="note">
            <ShieldAlert size={17} className="shrink-0 mt-0.5 text-emerald-700" />
            <span className="text-xs md:text-sm">{bundle.disclaimer}</span>
          </div>

          <section className="lt-kpi-grid">
            <KpiTile
              label="OCR Confidence"
              value={`${Math.round(bundle.ocr_confidence * 100)}%`}
              meta="Recognition quality signal"
              accent={bundle.ocr_confidence >= 0.72 ? "emerald" : "amber"}
            />
            <KpiTile
              label="Overall Risk Score"
              value={`${Math.round(bundle.overall_risk_score * 100)}%`}
              meta={`${bundle.indicators.length} indicator(s) flagged`}
              accent={bundle.overall_risk_score >= 0.7 ? "rose" : "gold"}
            />
            <KpiTile
              label="Official Verification Status"
              value={bundle.official_review_status.replace(/_/g, " ").toUpperCase()}
              meta="Determined strictly by authorized human review"
              accent="cyan"
            />
          </section>

          <Card eyebrow="EXPLAINABLE FLAGS" title="Detected Risk Indicators">
            {bundle.indicators.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck size={20} />}
                title="No Risk Indicators Flagged"
                description="OCR confidence, classification, and linked record fields showed no automated inconsistencies."
              />
            ) : (
              <div className="space-y-3">
                {bundle.indicators.map((ind) => (
                  <div
                    key={ind.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2"
                  >
                    <div className="flex justify-between items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-emerald-700">
                        {ind.risk_category.toUpperCase()}
                      </span>
                      <div className="flex gap-2">
                        <Badge
                          variant={
                            ind.severity === "high"
                              ? "rose"
                              : ind.severity === "medium"
                              ? "amber"
                              : "emerald"
                          }
                        >
                          {ind.severity.toUpperCase()} ({Math.round(ind.risk_score * 100)}%)
                        </Badge>
                      </div>
                    </div>
                    <p className="text-sm text-slate-800">{ind.reason}</p>
                    <div className="text-xs font-medium text-emerald-700">
                      Recommended Review Action: {ind.recommended_action}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </DashboardShell>
  );
}
