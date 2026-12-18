import { useCallback, useEffect, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Play,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Badge, Button, Card, ConfirmModal } from "../../components/design-system";
import { EmptyState, statusBadgeVariant } from "../../components/dashboard/DashboardStates";
import { ModuleGuideBanner } from "../../components/dashboard/ModuleGuideBanner";
import { BinaryPreviewPane } from "../../components/documents/BinaryPreviewPane";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  deleteDocumentById,
  fetchCitizenRecords,
  fetchDocumentCapabilities,
  fetchDocumentDownloadBlob,
  uploadBinaryDocuments,
  type DocumentCapabilities,
  type LandRecordItem,
} from "../../services/api";

const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".tiff", ".tif"];
const MAX_SIZE_BYTES = 15 * 1024 * 1024;

export function DocumentUploadCenterPage() {
  const { accessToken, user } = useAuth();
  const { documents, selectedDocId, selectedDoc, setSelectedDocId, reload } = useDocumentCatalog();

  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [landRecords, setLandRecords] = useState<LandRecordItem[]>([]);
  const [linkedRecordId, setLinkedRecordId] = useState<string>("");
  const [autoProcess, setAutoProcess] = useState<boolean>(true);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState<boolean>(false);
  const [capabilities, setCapabilities] = useState<DocumentCapabilities | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<{ id: number; filename: string } | null>(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    void fetchDocumentCapabilities(accessToken).then(setCapabilities).catch(() => undefined);
    if (user?.role === "citizen") {
      void fetchCitizenRecords(accessToken)
        .then((res) => setLandRecords(res.items))
        .catch(() => undefined);
    }
  }, [accessToken, user?.role]);

  const validateAndAddFiles = useCallback((incoming: FileList | File[]) => {
    setError(null);
    const accepted: File[] = [];
    const errors: string[] = [];

    Array.from(incoming).forEach((file) => {
      const lower = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
      if (!hasValidExt) {
        errors.push(`'${file.name}' has an unsupported extension. Allowed: PDF, JPG, JPEG, PNG, TIFF.`);
      } else if (file.size > MAX_SIZE_BYTES) {
        errors.push(`'${file.name}' exceeds 15 MB limit.`);
      } else if (file.size === 0) {
        errors.push(`'${file.name}' is empty.`);
      } else {
        accepted.push(file);
      }
    });

    if (errors.length > 0) {
      setError(errors.join(" "));
    }
    if (accepted.length > 0) {
      setQueuedFiles((prev) => [...prev, ...accepted]);
    }
  }, []);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) {
      validateAndAddFiles(e.dataTransfer.files);
    }
  };

  const handleUpload = async () => {
    if (!accessToken || queuedFiles.length === 0) return;
    setUploading(true);
    setUploadProgress(5);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await uploadBinaryDocuments(
        accessToken,
        queuedFiles,
        {
          landRecordId: linkedRecordId ? Number(linkedRecordId) : null,
          autoProcess,
        },
        (pct) => setUploadProgress(pct)
      );
      setUploadProgress(100);
      setQueuedFiles([]);
      setSuccessMsg(
        `Uploaded ${res.uploaded.length} document(s) with SHA-256 verification${
          autoProcess ? " and executed OCR intelligence pipeline." : "."
        }`
      );
      if (res.uploaded.length > 0) {
        setSelectedDocId(res.uploaded[0].id);
      }
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadSelected = async (docId: number, filename: string) => {
    if (!accessToken) return;
    try {
      const blob = await fetchDocumentDownloadBlob(accessToken, docId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  };

  const executeDeleteDoc = async () => {
    if (!accessToken || !confirmDeleteDoc) return;
    setDeletingDoc(true);
    try {
      await deleteDocumentById(accessToken, confirmDeleteDoc.id);
      setSuccessMsg(`Deleted "${confirmDeleteDoc.filename}".`);
      setConfirmDeleteDoc(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete document.");
    } finally {
      setDeletingDoc(false);
    }
  };

  return (
    <DashboardShell
      title="Document Intelligence"
      subtitle="Upload your land document to extract and review available information using AI-powered OCR."
      breadcrumb="Document Intelligence"
      accentVariant="emerald"
    >
      <ModuleGuideBanner
        whatItDoes="Securely stores original land deeds, Patta extracts, EC PDFs, and sketches, then extracts Tamil & English text."
        whyNeeded="Converts scanned documents into searchable, editable fields you can inspect alongside the original scan."
        howToUse="Drop or choose PDF/image files, run OCR, review/correct fields, and link to a land record."
        requiredInputs="Valid PDF, JPG, JPEG, PNG, or TIFF document up to 15 MB."
        whatHappensNext="Unfound fields stay marked as unknown; OCR results require human verification and are not legal proof."
      />
      <DocumentSubNav
        documents={documents}
        selectedDocId={selectedDocId}
        onSelectDocId={setSelectedDocId}
      />

      <div className="lt-callout-legal" role="note">
        <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-400" />
        <div>
          <strong className="text-amber-200">Workflow:</strong> (1) Select or drag a PDF/image file &rarr; (2) Click Upload &rarr; (3) Watch progress &rarr; (4) Inspect OCR extracted text &rarr; (5) Review fields &rarr; (6) Confirm values &rarr; (7) Preview document. <strong>OCR output is never legally verified ownership.</strong>
        </div>
      </div>

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-6 min-w-0">
          <Card
            elevated3d
            eyebrow="SECURE BINARY INGESTION"
            title="Upload Land Documents"
            description="Supports multi-file drag & drop for PDF, JPG, JPEG, PNG, and TIFF up to 15 MB."
            actions={
              <Badge variant="emerald">
                <ShieldCheck size={12} />
                {(capabilities?.storage_backend || "local").toUpperCase()} STORAGE
              </Badge>
            }
          >
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all shadow-[inset_0_1px_0_rgba(245,215,122,0.12),0_12px_28px_-14px_rgba(2,10,7,0.65)] ${
                  dragActive
                    ? "border-[#10B981] bg-[#10382A]"
                    : "border-[#D4AF37]/35 bg-[#071D16]/75 hover:border-[#D4AF37]/75"
                }`}
              >
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl lt-3d-card grid place-items-center text-[#F5D77A] lt-3d-float">
                  <UploadCloud size={26} />
                </div>
                <div className="text-sm font-semibold text-[#F8FAF5]">
                  Drag and drop land documents here
                </div>
                <p className="text-xs text-[#A7B8AC] mt-1">
                  Server validates binary signatures, generates UUID storage keys, and computes SHA-256 hashes.
                </p>
                <label className="mt-4 inline-flex lt-btn lt-btn--secondary lt-btn--sm cursor-pointer">
                  Browse Files
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.tiff,.tif"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) validateAndAddFiles(e.target.files);
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="lt-label" htmlFor="link-parcel">
                    Link to Land Record (Optional)
                  </label>
                  <select
                    id="link-parcel"
                    className="lt-select"
                    value={linkedRecordId}
                    onChange={(e) => setLinkedRecordId(e.target.value)}
                  >
                    <option value="">Standalone Document (Link Later)</option>
                    {landRecords.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.survey_number} — {rec.title}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#F8FAF5] cursor-pointer pb-2.5">
                  <input
                    type="checkbox"
                    checked={autoProcess}
                    onChange={(e) => setAutoProcess(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                  Automatically run OpenCV preprocessing & OCR after upload
                </label>
              </div>

              {queuedFiles.length > 0 ? (
                <div className="space-y-2 rounded-xl border border-[#D4AF37]/24 bg-[#071D16]/80 p-3.5">
                  <div className="text-xs font-mono text-[#F5D77A]">
                    STAGED FOR UPLOAD ({queuedFiles.length})
                  </div>
                  {queuedFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between text-xs text-[#F8FAF5]"
                    >
                      <span className="font-mono truncate">{f.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-[#A7B8AC]">{Math.max(1, Math.round(f.size / 1024))} KB</span>
                        <button
                          type="button"
                          className="text-rose-400 hover:underline bg-transparent border-0 cursor-pointer text-xs font-medium"
                          onClick={() =>
                            setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {uploading || uploadProgress > 0 ? (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono text-[#10B981] font-semibold">
                    <span>{uploading ? "UPLOADING & HASHING..." : "UPLOAD COMPLETE"}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#071D16] border border-[#D4AF37]/20 overflow-hidden">
                    <div
                      className="h-full bg-[#10B981] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <Button
                variant="gold"
                disabled={uploading || queuedFiles.length === 0}
                onClick={() => void handleUpload()}
              >
                <Play size={14} />
                {uploading ? "Storing Binary Documents..." : "Upload & Verify Integrity"}
              </Button>
            </div>
          </Card>

          <Card eyebrow="UPLOAD HISTORY" title={`Stored Documents (${documents.length})`}>
            {documents.length === 0 ? (
              <EmptyState
                icon={<FileText size={20} />}
                title="No Binary Documents Uploaded Yet"
                description="Upload a PDF, PNG, JPG, or TIFF land record above to begin OCR extraction and verification."
              />
            ) : (
              <div className="space-y-2.5">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                      selectedDocId === doc.id
                        ? "border-[#D4AF37] bg-[#10382A]"
                        : "border-[#D4AF37]/20 bg-[#071D16]/75"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F8FAF5] truncate">
                        {doc.original_filename || doc.file_name}
                      </div>
                      <div className="text-xs font-mono text-[#A7B8AC] mt-0.5">
                        SHA-256: {doc.document_hash.slice(0, 16)}… ·{" "}
                        {Math.round(doc.file_size_bytes / 1024)} KB
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={statusBadgeVariant(doc.processing_status)}>
                        {doc.processing_status.toUpperCase()}
                      </Badge>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedDocId(doc.id)}
                      >
                        <Eye size={13} />
                        Preview
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void handleDownloadSelected(doc.id, doc.original_filename || doc.file_name)
                        }
                      >
                        <Download size={13} />
                        Download
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${doc.original_filename || doc.file_name}`}
                        onClick={() =>
                          setConfirmDeleteDoc({
                            id: doc.id,
                            filename: doc.original_filename || doc.file_name,
                          })
                        }
                        title="Delete document"
                      >
                        <Trash2 size={13} className="text-rose-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="xl:col-span-5 space-y-5 min-w-0">
          <Card
            eyebrow="DOCUMENT PREVIEW"
            title={
              selectedDoc
                ? selectedDoc.original_filename || selectedDoc.file_name
                : "Select a Document"
            }
            actions={
              selectedDoc ? (
                <div className="flex gap-1.5 flex-wrap">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void handleDownloadSelected(
                        selectedDoc.id,
                        selectedDoc.original_filename || selectedDoc.file_name
                      )
                    }
                  >
                    <Download size={13} />
                    Download
                  </Button>
                  <Link
                    to={`/documents/ocr?doc=${selectedDoc.id}`}
                    className="lt-btn lt-btn--primary lt-btn--sm"
                  >
                    Open OCR Workspace
                  </Link>
                </div>
              ) : null
            }
          >
            {selectedDoc ? (
              <BinaryPreviewPane
                documentId={selectedDoc.id}
                mimeType={selectedDoc.mime_type}
                fileName={selectedDoc.original_filename || selectedDoc.file_name}
              />
            ) : (
              <div className="text-xs text-[#A7B8AC]">
                Select an uploaded document to inspect its streamed binary preview.
              </div>
            )}
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmDeleteDoc)}
        title="Delete Stored Document"
        description={
          confirmDeleteDoc
            ? `Permanently delete "${confirmDeleteDoc.filename}" and its binary file? Audit logs remain preserved.`
            : ""
        }
        confirmLabel="Delete Document"
        variant="danger"
        busy={deletingDoc}
        onCancel={() => setConfirmDeleteDoc(null)}
        onConfirm={() => void executeDeleteDoc()}
      />
    </DashboardShell>
  );
}
