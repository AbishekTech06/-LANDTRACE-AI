import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, CopyCheck, GitCompare } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { EmptyState } from "../../components/dashboard/DashboardStates";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  fetchDocumentDuplicates,
  reviewDuplicateMatch,
  type DuplicateMatchItem,
} from "../../services/api";

export function DuplicateDetectionPage() {
  const { accessToken, user } = useAuth();
  const { documents, selectedDocId, setSelectedDocId } = useDocumentCatalog();

  const [matches, setMatches] = useState<DuplicateMatchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isReviewer = user?.role === "revenue_officer" || user?.role === "administrator";

  const loadDuplicates = useCallback(async () => {
    if (!accessToken || !selectedDocId) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchDocumentDuplicates(accessToken, selectedDocId);
      setMatches(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load duplicate matches.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedDocId]);

  useEffect(() => {
    void loadDuplicates();
  }, [loadDuplicates]);

  const handleReview = async (matchId: number, status: "confirmed_duplicate" | "dismissed") => {
    if (!accessToken) return;
    setError(null);
    try {
      await reviewDuplicateMatch(accessToken, matchId, status);
      setToast(`Duplicate match #${matchId} marked as ${status.replace("_", " ")}.`);
      setTimeout(() => setToast(null), 3500);
      await loadDuplicates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update match status.");
    }
  };

  return (
    <DashboardShell
      title="Duplicate Detection Center"
      subtitle="SHA-256 binary hashing, normalized OCR similarity, and survey/reference matching (no auto-merge)"
      accentVariant="gold"
    >
      <DocumentSubNav
        documents={documents}
        selectedDocId={selectedDocId}
        onSelectDocId={setSelectedDocId}
      />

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

      <Card
        eyebrow="DUPLICATE INTELLIGENCE"
        title={selectedDocId ? `Duplicate Analysis · Document #${selectedDocId}` : "Select a Document"}
        description="Records are never auto-merged. Authorized officers review flagged pairs."
      >
        {loading ? (
          <div className="text-xs text-[#A7B8AC]">Scanning SHA-256 and OCR similarity...</div>
        ) : matches.length === 0 ? (
          <EmptyState
            icon={<CopyCheck size={20} />}
            title="No Exact or Near Duplicates Found"
            description="This document appears unrelated or distinct from your other processed documents."
          />
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/75 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        m.match_category === "exact_duplicate"
                          ? "rose"
                          : m.match_category === "near_duplicate"
                          ? "amber"
                          : "cyan"
                      }
                    >
                      {m.match_category.replace("_", " ").toUpperCase()}
                    </Badge>
                    <span className="font-mono text-xs text-[#F8FAF5]">
                      Matches Document #{m.matched_document_id}
                      {m.matched_filename ? ` (${m.matched_filename})` : ""} ·{" "}
                      {Math.round(m.similarity_score * 100)}% Similarity
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/documents/compare?doc=${selectedDocId ?? ""}`}
                      className="text-xs font-medium text-[#F5D77A] hover:underline inline-flex items-center gap-1"
                    >
                      <GitCompare size={12} />
                      Compare Side-by-Side
                    </Link>
                    <Badge variant="neutral">{m.review_status.replace("_", " ").toUpperCase()}</Badge>
                  </div>
                </div>

                <ul className="list-disc pl-5 text-xs text-[#A7B8AC] space-y-1">
                  {m.match_reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>

                {isReviewer && m.review_status === "pending_review" ? (
                  <div className="flex gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void handleReview(m.id, "confirmed_duplicate")}
                    >
                      Confirm Duplicate
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleReview(m.id, "dismissed")}
                    >
                      Dismiss Match
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </DashboardShell>
  );
}
