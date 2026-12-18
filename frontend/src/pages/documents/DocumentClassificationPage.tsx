import { useEffect, useState } from "react";
import { CheckCircle2, Tags } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import { submitDocumentReview } from "../../services/api";

const DOC_TYPES = [
  "patta",
  "chitta",
  "adangal",
  "sale_deed",
  "encumbrance_certificate",
  "fmb_sketch",
  "land_tax_receipt",
  "other_land_document",
  "unknown_non_land",
];

export function DocumentClassificationPage() {
  const { accessToken } = useAuth();
  const { documents, selectedDocId, selectedDoc, setSelectedDocId, reload } = useDocumentCatalog();

  const [overrideType, setOverrideType] = useState("patta");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedDoc?.predicted_document_type) {
      setOverrideType(selectedDoc.predicted_document_type);
    }
  }, [selectedDoc]);

  const handleCorrectClassification = async () => {
    if (!accessToken || !selectedDoc) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      await submitDocumentReview(accessToken, selectedDoc.id, {
        action: "save_corrections",
        corrected_document_type: overrideType,
        comments: `Manual classification override to '${overrideType}'.`,
      });
      setMsg(`Document #${selectedDoc.id} classification updated to '${overrideType}'.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update classification.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="Document Classification Results"
      subtitle="Modular Tamil & English land record classification with confidence explanation and manual override"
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
      {msg ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} />
          <span>{msg}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <Card elevated3d eyebrow="CLASSIFICATION PIPELINE" title="All Document Predictions">
            <div className="space-y-3">
              {documents.map((doc) => {
                const pred = doc.predicted_document_type || doc.document_type;
                const isUnknown = pred === "unknown_non_land";
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`w-full text-left rounded-xl border p-4 space-y-2 transition-all cursor-pointer lt-3d-card lt-3d-card--hover ${
                      selectedDocId === doc.id
                        ? "border-[#D4AF37] bg-[#10382A] ring-2 ring-[#D4AF37]/20"
                        : "border-[#D4AF37]/22 bg-[#071D16]/75"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-2 flex-wrap">
                      <strong className="text-sm text-[#F8FAF5]">
                        #{doc.id} · {doc.original_filename || doc.file_name}
                      </strong>
                      <div className="flex items-center gap-2">
                        <Badge variant={isUnknown ? "rose" : "emerald"}>
                          {pred.replace(/_/g, " ").toUpperCase()}
                        </Badge>
                        {doc.classification_confidence !== null ? (
                          <Badge variant="gold">
                            {Math.round(doc.classification_confidence * 100)}% CONF
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <p className="text-xs text-[#A7B8AC]">
                      {doc.classification_explanation || "Pending OCR classification run."}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-5">
          <Card
            eyebrow="MANUAL CORRECTION"
            title={
              selectedDoc
                ? `Override Type · #${selectedDoc.id}`
                : "Select a Document"
            }
            description="Correct misclassified scans without altering original OCR text."
          >
            {selectedDoc ? (
              <div className="space-y-4">
                <div>
                  <label className="lt-label" htmlFor="cls-type">
                    Corrected Document Classification
                  </label>
                  <select
                    id="cls-type"
                    className="lt-select"
                    value={overrideType}
                    onChange={(e) => setOverrideType(e.target.value)}
                  >
                    {DOC_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace(/_/g, " ").toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  variant="gold"
                  disabled={saving}
                  onClick={() => void handleCorrectClassification()}
                >
                  <Tags size={14} />
                  {saving ? "Updating..." : "Save Classification"}
                </Button>
              </div>
            ) : (
              <div className="text-xs text-[#A7B8AC]">Select a document to review classification.</div>
            )}
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
