import { useState } from "react";
import { AlertTriangle, GitCompare } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  compareSelectedDocuments,
  type DocumentComparisonResult,
} from "../../services/api";

const STATUS_BADGE: Record<string, "emerald" | "amber" | "rose" | "neutral"> = {
  exact_match: "emerald",
  partial_match: "amber",
  conflict: "rose",
  missing_information: "neutral",
};

export function MultiDocumentComparisonPage() {
  const { accessToken } = useAuth();
  const { documents, selectedDocId, setSelectedDocId } = useDocumentCatalog();

  const [chosenIds, setChosenIds] = useState<number[]>([]);
  const [result, setResult] = useState<DocumentComparisonResult | null>(null);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleId = (id: number) => {
    setChosenIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 6) {
        setError("You can compare up to 6 documents at a time.");
        return prev;
      }
      setError(null);
      return [...prev, id];
    });
  };

  const handleCompare = async () => {
    if (!accessToken || chosenIds.length < 2) return;
    setComparing(true);
    setError(null);
    try {
      const res = await compareSelectedDocuments(accessToken, chosenIds);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setComparing(false);
    }
  };

  return (
    <DashboardShell
      title="Multi-Document Comparison Engine"
      subtitle="Compare 2–6 land records side-by-side with page references and conflict highlighting"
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

      <Card
        eyebrow="SELECT DOCUMENTS TO COMPARE"
        title="Document Selection (Choose 2 or More)"
        actions={
          <Button
            variant="gold"
            size="sm"
            disabled={comparing || chosenIds.length < 2}
            onClick={() => void handleCompare()}
          >
            <GitCompare size={14} />
            {comparing ? "Comparing..." : `Compare (${chosenIds.length})`}
          </Button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {documents.map((doc) => {
            const checked = chosenIds.includes(doc.id);
            return (
              <label
                key={doc.id}
                className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
                  checked
                    ? "border-[#10B981] bg-[#10382A]"
                    : "border-[#D4AF37]/22 bg-[#071D16]/75"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleId(doc.id)}
                  className="mt-0.5 accent-[#10B981]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F8FAF5] truncate">
                    #{doc.id} · {doc.original_filename || doc.file_name}
                  </div>
                  <div className="text-[11px] font-mono text-[#A7B8AC] mt-0.5">
                    {(doc.predicted_document_type || doc.document_type).toUpperCase()}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      {result ? (
        <Card
          eyebrow="COMPARISON MATRIX"
          title={`Compared ${result.summary.documents_compared} Documents`}
          description={result.summary.disclaimer}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="emerald">EXACT: {result.summary.exact_matches}</Badge>
              <Badge variant="amber">PARTIAL: {result.summary.partial_matches}</Badge>
              <Badge variant="rose">CONFLICTS: {result.summary.conflicts}</Badge>
              <Badge variant="neutral">MISSING: {result.summary.missing_information}</Badge>
            </div>

            {result.summary.possible_duplicate_pairs.length > 0 ? (
              <div className="lt-alert lt-alert--gold">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-400" />
                <div className="text-xs">
                  <strong>Possible Duplicate Detected:</strong>{" "}
                  {result.summary.possible_duplicate_pairs
                    .map((p) => `#${p.document_a_id} & #${p.document_b_id}: ${p.reason}`)
                    .join(" | ")}
                </div>
              </div>
            ) : null}

            <div className="overflow-x-auto rounded-xl border border-[#D4AF37]/25 bg-[#071D16]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#0B2B20] text-[#F5D77A] font-mono uppercase border-b border-[#D4AF37]/25">
                  <tr>
                    <th className="p-3">Field</th>
                    <th className="p-3">Status</th>
                    {result.field_matrix[0]?.entries.map((e) => (
                      <th key={e.document_id} className="p-3">
                        #{e.document_id} · {e.file_name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A7B8AC]/15 bg-[#071D16]">
                  {result.field_matrix.map((row) => (
                    <tr
                      key={row.field_key}
                      className={row.status === "conflict" ? "bg-rose-950/35" : ""}
                    >
                      <td className="p-3 font-semibold text-[#F8FAF5]">{row.field_label}</td>
                      <td className="p-3">
                        <Badge variant={STATUS_BADGE[row.status] ?? "neutral"}>
                          {row.status.replace("_", " ").toUpperCase()}
                        </Badge>
                      </td>
                      {row.entries.map((entry) => (
                        <td key={entry.document_id} className="p-3 font-mono text-[#F8FAF5]">
                          <div>{entry.value || "—"}</div>
                          {entry.source_page ? (
                            <div className="text-[10px] text-[#A7B8AC]">
                              Page {entry.source_page}
                            </div>
                          ) : null}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      ) : null}
    </DashboardShell>
  );
}
