import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  fetchVerificationReport,
  type VerificationReportPayload,
} from "../../services/api";

export function VerificationReportPage() {
  const { accessToken } = useAuth();
  const { documents, selectedDocId, setSelectedDocId } = useDocumentCatalog();

  const [report, setReport] = useState<VerificationReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !selectedDocId) return;
    setError(null);
    void fetchVerificationReport(accessToken, selectedDocId)
      .then(setReport)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load verification report.")
      );
  }, [accessToken, selectedDocId]);

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `landtrace-report-doc-${selectedDocId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell
      title="Explainable Verification Report"
      subtitle="Comprehensive audit-ready intelligence report separating OCR confidence, consistency, risk flags, and human verification"
      accentVariant="emerald"
      actions={
        report ? (
          <Button variant="gold" size="sm" onClick={handleDownloadJson}>
            <Download size={14} />
            Export JSON Report
          </Button>
        ) : null
      }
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

      {report ? (
        <div className="space-y-5">
          <div className="lt-alert lt-alert--gold" role="note">
            <ShieldAlert size={17} className="shrink-0 mt-0.5 text-amber-400" />
            <span className="text-xs md:text-sm">
              {report.official_verification_status.ai_determination_disclaimer}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card eyebrow="OCR SUMMARY" title="Recognition Telemetry">
              <div className="space-y-2 text-xs text-[#A7B8AC]">
                <div>
                  Status:{" "}
                  <strong className="font-mono text-[#10B981]">
                    {String(report.ocr_summary.processing_status).toUpperCase()}
                  </strong>
                </div>
                <div>
                  Engine:{" "}
                  <span className="font-mono text-[#F8FAF5]">
                    {String(report.ocr_summary.ocr_engine)}
                  </span>
                </div>
                <div>
                  Average Confidence:{" "}
                  <span className="font-mono text-[#F5D77A]">
                    {Math.round(Number(report.ocr_summary.average_ocr_confidence || 0) * 100)}%
                  </span>
                </div>
              </div>
            </Card>

            <Card eyebrow="CLASSIFICATION" title="Document Type">
              <div className="space-y-2 text-xs">
                <Badge variant="emerald">
                  {String(report.classification_summary.predicted_document_type)
                    .replace(/_/g, " ")
                    .toUpperCase()}
                </Badge>
                <p className="text-[#A7B8AC]">
                  {String(report.classification_summary.explanation || "—")}
                </p>
              </div>
            </Card>

            <Card eyebrow="OFFICIAL STATUS" title="Human Verification">
              <div className="space-y-2 text-xs">
                <Badge variant="gold">
                  {report.official_verification_status.review_status
                    .replace(/_/g, " ")
                    .toUpperCase()}
                </Badge>
                <div className="text-[#A7B8AC]">
                  Review Actions Recorded:{" "}
                  <span className="font-mono text-[#F8FAF5]">
                    {report.official_verification_status.review_history.length}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          <Card
            eyebrow="STRUCTURED FIELDS"
            title="Extracted & Corrected Land Attributes"
            actions={<FileSpreadsheet size={16} className="text-[#F5D77A]" />}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D4AF37]/25 font-mono text-[#F5D77A] uppercase">
                    <th className="py-2 pr-3">Field</th>
                    <th className="py-2 pr-3">Effective Value</th>
                    <th className="py-2 pr-3">Original OCR</th>
                    <th className="py-2 pr-3">Confidence</th>
                    <th className="py-2">Page</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A7B8AC]/15">
                  {report.extracted_fields.map((f, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3 font-semibold text-[#F8FAF5]">
                        {String(f.field_label)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#10B981]">
                        {f.effective_value ? String(f.effective_value) : "null"}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#A7B8AC]">
                        {f.original_ocr_value ? String(f.original_ocr_value) : "null"}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {Math.round(Number(f.confidence || 0) * 100)}%
                      </td>
                      <td className="py-2.5 font-mono">
                        {f.source_page ? `p.${String(f.source_page)}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}
    </DashboardShell>
  );
}
