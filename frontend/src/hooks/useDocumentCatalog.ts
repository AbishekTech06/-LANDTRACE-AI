import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  fetchDocumentsList,
  type DocumentIntelligenceItem,
} from "../services/api";

export function useDocumentCatalog() {
  const { accessToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentIntelligenceItem[]>([]);
  const [selectedDocId, setSelectedDocIdState] = useState<number | null>(() => {
    const raw = searchParams.get("doc");
    return raw ? Number(raw) : null;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setSelectedDocId = useCallback(
    (id: number) => {
      setSelectedDocIdState(id);
      setSearchParams({ doc: String(id) });
    },
    [setSearchParams]
  );

  const reload = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDocumentsList(accessToken);
      setDocuments(res.items);
      if (res.items.length > 0) {
        const currentValid =
          selectedDocId && res.items.some((d) => d.id === selectedDocId);
        if (!currentValid) {
          setSelectedDocIdState(res.items[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedDocId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) ?? null;

  return {
    documents,
    selectedDocId,
    selectedDoc,
    setSelectedDocId,
    loading,
    error,
    reload,
  };
}
