import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Save, ScanText } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { BinaryPreviewPane } from "../../components/documents/BinaryPreviewPane";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  fetchExtractedDocumentData,
  submitDocumentReview,
  type ExtractedDataBundle,
} from "../../services/api";

export function OcrExtractionWorkspacePage() {
  const { accessToken } = useAuth();
  const { documents, selectedDocId, setSelectedDocId, reload } = useDocumentCatalog();

  const [bundle, setBundle] = useState<ExtractedDataBundle | null>(null);
  const [corrections, setCorrections] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!accessToken || !selectedDocId) return;
    setError(null);
    try {
      const data = await fetchExtractedDocumentData(accessToken, selectedDocId);
      setBundle(data);
      const initial: Record<string, string> = {};
      data.fields.forEach((f) => {
        initial[f.field_key] = f.corrected_value ?? f.normalized_value ?? "";
      });
      setCorrections(initial);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load OCR extracted data.");
    }
  }, [accessToken, selectedDocId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveCorrections = async () => {
    if (!accessToken || !selectedDocId || !bundle) return;
    setSaving(true);
    setError(null);
    const changed: Record<string, string> = {};
    bundle.fields.forEach((f) => {
      const currentVal = f.corrected_value ?? f.normalized_value ?? "";
      const nextVal = (corrections[f.field_key] ?? "").trim();
      if (nextVal !== currentVal) {
        changed[f.field_key] = nextVal;
      }
    });

    try {
      await submitDocumentReview(accessToken, selectedDocId, {
        action: "save_corrections",
        field_corrections: changed,
        comments: "Manual OCR field correction saved in OCR Extraction Workspace.",
      });
      setToast("Manual field corrections persisted with original OCR evidence preserved.");
      setTimeout(() => setToast(null), 4000);
      await Promise.all([loadData(), reload()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save field corrections.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="OCR & Structured Land Entity Workspace"
      subtitle="Page-wise Tamil, English, and Hindi OCR with low-confidence highlighting and manual field correction"
      accentVariant="emerald"
    >
      <DocumentSubNav
        documents={documents}
        selectedDocId={selectedDocId}
        onSelectDocId={setSelectedDocId}
      />

      <div className="lt-callout-legal" role="note">
        <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-300" />
        <div>
          <strong className="text-[#F8FAF5]">OCR Output Notice:</strong> Extracted survey numbers, owner text, and land areas below are generated automatically from document text and require human review. Original OCR evidence is always preserved beside manual corrections.
        </div>
      </div>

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

      {bundle ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 space-y-5 min-w-0">
            <Card
              eyebrow="ORIGINAL BINARY DOCUMENT"
              title={bundle.document.original_filename || bundle.document.file_name}
              actions={
                <Badge variant="gold">
                  OCR {Math.round((bundle.document.ocr_confidence ?? 0) * 100)}%
                </Badge>
              }
            >
              <BinaryPreviewPane
                documentId={bundle.document.id}
                mimeType={bundle.document.mime_type}
                fileName={bundle.document.original_filename || bundle.document.file_name}
              />
            </Card>

            <Card
              eyebrow="PRESERVED ORIGINAL OCR TEXT"
              title={`Page-Wise Recognition (${bundle.pages.length} page(s))`}
            >
              {bundle.pages.length === 0 ? (
                <div className="text-xs text-[#A7B8AC] flex items-center gap-2">
                  <ScanText size={14} /> Run OCR from the Processing Monitor to view page text.
                </div>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {bundle.pages.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[#D4AF37]/22 bg-[#071D16]/75 p-3 space-y-1.5"
                    >
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-mono text-[#F5D77A]">
                          PAGE {p.page_number} · {p.ocr_engine}
                        </span>
                        <Badge variant={p.low_confidence_flag ? "amber" : "emerald"}>
                          {Math.round(p.confidence * 100)}% · {p.detected_language.toUpperCase()}
                        </Badge>
                      </div>
                      <pre className="text-xs text-[#F8FAF5] whitespace-pre-wrap font-mono leading-relaxed">
                        {p.raw_text || "(No text recognized on this page)"}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="xl:col-span-7">
            <Card
              eyebrow="12 EXTRACTED LAND FIELDS"
              title="Structured Land Entities & Manual Correction"
              description="Missing fields remain null (never invented). Low-confidence and Tamil handwritten values are flagged for verification."
              actions={
                <Button
                  variant="gold"
                  size="sm"
                  disabled={saving}
                  onClick={() => void handleSaveCorrections()}
                >
                  <Save size={14} />
                  {saving ? "Saving..." : "Save Corrections"}
                </Button>
              }
            >
              <div className="space-y-3">
                {bundle.fields.map((field) => (
                  <div
                    key={field.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      field.is_low_confidence
                        ? "border-amber-500/45 bg-amber-950/35"
                        : "border-[#D4AF37]/22 bg-[#071D16]/75"
                    }`}
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <label
                        htmlFor={`field-${field.field_key}`}
                        className="text-xs font-semibold text-[#F8FAF5]"
                      >
                        {field.field_label}
                      </label>
                      <div className="flex items-center gap-2">
                        {field.source_page ? (
                          <span className="font-mono text-[11px] text-[#A7B8AC]">
                            Page {field.source_page}
                          </span>
                        ) : null}
                        {field.manually_corrected ? (
                          <Badge variant="cyan">MANUALLY CORRECTED</Badge>
                        ) : null}
                        {field.is_low_confidence ? (
                          <Badge variant="amber">
                            <AlertTriangle size={11} />
                            LOW CONF ({Math.round(field.confidence * 100)}%)
                          </Badge>
                        ) : (
                          <Badge variant={field.normalized_value ? "emerald" : "neutral"}>
                            {field.normalized_value
                              ? `${Math.round(field.confidence * 100)}%`
                              : "UNKNOWN — NEEDS REVIEW"}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <input
                      id={`field-${field.field_key}`}
                      className="lt-input text-xs lt-mono"
                      placeholder="Unavailable in OCR (enter manually if present on scan)"
                      value={corrections[field.field_key] ?? ""}
                      onChange={(e) =>
                        setCorrections((prev) => ({
                          ...prev,
                          [field.field_key]: e.target.value,
                        }))
                      }
                    />

                    {field.text_evidence || field.original_ocr_value ? (
                      <div className="text-[11px] text-[#A7B8AC] font-mono">
                        Original OCR: {field.original_ocr_value || "null"} · Evidence:{" "}
                        {field.text_evidence || "—"}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : null}
    </DashboardShell>
  );
}
