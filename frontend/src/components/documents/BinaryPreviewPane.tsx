import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { fetchDocumentPreviewBlob } from "../../services/api";

export function BinaryPreviewPane({
  documentId,
  mimeType,
  fileName,
}: {
  documentId: number;
  mimeType: string;
  fileName: string;
}) {
  const { accessToken } = useAuth();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);

    void fetchDocumentPreviewBlob(accessToken, documentId)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Preview unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [accessToken, documentId]);

  if (loading) {
    return (
      <div className="h-72 rounded-lg border border-slate-200 bg-slate-50 grid place-items-center text-xs text-slate-500">
        Loading document preview...
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="h-56 rounded-lg border border-dashed border-slate-300 bg-slate-50 grid place-items-center p-6 text-center text-xs text-slate-600">
        <div className="space-y-2">
          <FileText size={22} className="mx-auto text-slate-400" />
          <div>{error || "Preview unavailable for this document."}</div>
        </div>
      </div>
    );
  }

  if (mimeType === "application/pdf") {
    return (
      <iframe
        title={`PDF preview of ${fileName}`}
        src={objectUrl}
        className="w-full h-96 rounded-lg border border-slate-200 bg-white"
      />
    );
  }

  return (
    <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-3">
      <img
        src={objectUrl}
        alt={`Document preview of ${fileName}`}
        className="block w-full max-w-full h-auto max-h-96 object-contain rounded mx-auto"
      />
    </div>
  );
}
