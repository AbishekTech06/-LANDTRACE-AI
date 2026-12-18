import { useEffect, useState } from "react";
import { FileText, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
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
  const [zoomPct, setZoomPct] = useState(100);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setZoomPct(100);
  }, [documentId]);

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
      <div className="h-72 rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/75 grid place-items-center text-xs text-[#A7B8AC]">
        Loading document preview...
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="h-56 rounded-xl border border-dashed border-[#D4AF37]/30 bg-[#071D16]/75 grid place-items-center p-6 text-center text-xs text-[#A7B8AC]">
        <div className="space-y-2">
          <FileText size={22} className="mx-auto text-[#F5D77A]" />
          <div>{error || "Preview unavailable for this document."}</div>
        </div>
      </div>
    );
  }

  if (mimeType === "application/pdf") {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#A7B8AC] px-1">
          <span className="font-mono truncate">PDF · {fileName}</span>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#D4AF37]/30 bg-[#0B2B20] text-[#F5D77A] hover:border-[#F5D77A] cursor-pointer"
          >
            {expanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            {expanded ? "Compact" : "Expand"}
          </button>
        </div>
        <iframe
          title={`PDF preview of ${fileName}`}
          src={objectUrl}
          className={`w-full rounded-xl border border-[#D4AF37]/28 bg-white transition-all ${
            expanded ? "h-[600px]" : "h-[400px]"
          }`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A7B8AC] px-1">
        <span className="font-mono truncate">{zoomPct}% zoom</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out preview"
            onClick={() => setZoomPct((z) => Math.max(50, z - 25))}
            className="p-1.5 rounded border border-[#D4AF37]/28 bg-[#0B2B20] hover:border-[#F5D77A] text-[#F8FAF5] cursor-pointer"
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            aria-label="Reset zoom preview"
            onClick={() => setZoomPct(100)}
            className="p-1.5 rounded border border-[#D4AF37]/28 bg-[#0B2B20] hover:border-[#F5D77A] text-[#F8FAF5] cursor-pointer"
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            aria-label="Zoom in preview"
            onClick={() => setZoomPct((z) => Math.min(250, z + 25))}
            className="p-1.5 rounded border border-[#D4AF37]/28 bg-[#0B2B20] hover:border-[#F5D77A] text-[#F8FAF5] cursor-pointer"
          >
            <ZoomIn size={13} />
          </button>
        </div>
      </div>

      <div className="w-full overflow-auto max-h-[460px] rounded-xl border border-[#D4AF37]/28 bg-[#071D16] p-3">
        <img
          src={objectUrl}
          alt={`Document preview of ${fileName}`}
          style={{ width: `${zoomPct}%`, maxWidth: zoomPct > 100 ? "none" : "100%" }}
          className="block h-auto object-contain rounded mx-auto bg-white shadow-xs transition-all"
        />
      </div>
    </div>
  );
}
