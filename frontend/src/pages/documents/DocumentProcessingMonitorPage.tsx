import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlertTriangle, CheckCircle2, Cpu, Play } from "lucide-react";
import { Badge, Button, Card } from "../../components/design-system";
import { statusBadgeVariant } from "../../components/dashboard/DashboardStates";
import { DocumentSubNav } from "../../components/documents/DocumentSubNav";
import { useAuth } from "../../context/AuthContext";
import { useDocumentCatalog } from "../../hooks/useDocumentCatalog";
import { DashboardShell } from "../../layouts/DashboardShell";
import {
  fetchDocumentCapabilities,
  fetchDocumentDetail,
  processDocumentJob,
  type DocumentCapabilities,
  type ProcessingJobItem,
} from "../../services/api";

export function DocumentProcessingMonitorPage() {
  const { accessToken } = useAuth();
  const { documents, selectedDocId, selectedDoc, setSelectedDocId, reload } = useDocumentCatalog();

  const [capabilities, setCapabilities] = useState<DocumentCapabilities | null>(null);
  const [latestJob, setLatestJob] = useState<ProcessingJobItem | null>(null);
  const [preferredEngine, setPreferredEngine] = useState<"auto" | "tesseract" | "rapidocr">("auto");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    void fetchDocumentCapabilities(accessToken).then(setCapabilities).catch(() => undefined);
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !selectedDocId) return;
    void fetchDocumentDetail(accessToken, selectedDocId)
      .then((res) => setLatestJob(res.latest_job))
      .catch(() => setLatestJob(null));
  }, [accessToken, selectedDocId]);

  const handleRunOcr = async (docId: number) => {
    if (!accessToken) return;
    setRunning(true);
    setError(null);
    setStatusMsg(null);
    try {
      const job = await processDocumentJob(accessToken, docId, preferredEngine);
      setLatestJob(job);
      setStatusMsg(
        job.status === "completed"
          ? `Processed ${job.pages_processed} page(s) using ${job.ocr_engine}.`
          : `Job finished with status '${job.status}': ${job.dependency_warning || job.error_message}`
      );
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing execution failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <DashboardShell
      title="Document Processing Monitor"
      subtitle="OCR engine diagnostics, OpenCV preprocessing pipeline, and page execution telemetry"
      accentVariant="cyan"
    >
      <DocumentSubNav
        documents={documents}
        selectedDocId={selectedDocId}
        onSelectDocId={setSelectedDocId}
      />

      {capabilities && capabilities.ocr.missing_requirements.length > 0 ? (
        <div className="lt-alert lt-alert--gold" role="note">
          <AlertTriangle size={17} className="shrink-0 mt-0.5 text-emerald-700" />
          <div className="text-xs">
            <strong>OCR Environment Notice:</strong>{" "}
            {capabilities.ocr.missing_requirements.join(" ")}{" "}
            Active engines on this host:{" "}
            <span className="font-mono">
              PyMuPDF={String(capabilities.ocr.pymupdf_available)}, OpenCV=
              {String(capabilities.ocr.opencv_available)}, RapidOCR=
              {String(capabilities.ocr.rapidocr_available)}, Tesseract=
              {String(capabilities.ocr.tesseract_available)}
            </span>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}
      {statusMsg ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} />
          <span>{statusMsg}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <Card
            eyebrow="PROCESSING QUEUE"
            title="Document Pipeline Status"
            description="Trigger OpenCV deskew/denoise/contrast + OCR + Entity Extraction on any uploaded document."
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="lt-label mb-0" htmlFor="ocr-engine-select">
                  Preferred OCR Engine:
                </label>
                <select
                  id="ocr-engine-select"
                  className="lt-select w-56"
                  value={preferredEngine}
                  onChange={(e) =>
                    setPreferredEngine(e.target.value as typeof preferredEngine)
                  }
                >
                  <option value="auto">Auto (PyMuPDF / Tesseract / RapidOCR)</option>
                  <option value="rapidocr">RapidOCR (PaddleOCR ONNX)</option>
                  <option value="tesseract">Tesseract OCR (tam+eng+hin)</option>
                </select>
              </div>

              <div className="space-y-2.5">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      selectedDocId === doc.id
                        ? "border-[#D4AF37] bg-[#10382A]"
                        : "border-[#D4AF37]/20 bg-[#071D16]/75"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#F8FAF5]">
                        #{doc.id} · {doc.original_filename || doc.file_name}
                      </div>
                      <div className="text-xs font-mono text-[#A7B8AC] mt-0.5">
                        Confidence: {doc.ocr_confidence !== null ? `${Math.round(doc.ocr_confidence * 100)}%` : "—"} · Languages:{" "}
                        {doc.detected_languages.length ? doc.detected_languages.join(", ") : "pending"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadgeVariant(doc.processing_status)}>
                        {doc.processing_status.toUpperCase()}
                      </Badge>
                      <Button
                        variant="gold"
                        size="sm"
                        disabled={running}
                        onClick={() => {
                          setSelectedDocId(doc.id);
                          void handleRunOcr(doc.id);
                        }}
                      >
                        <Play size={13} />
                        Run OCR
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>

        <div className="xl:col-span-5">
          <Card
            eyebrow="LATEST JOB EXECUTION"
            title={selectedDoc ? `Job Telemetry · #${selectedDoc.id}` : "Select a Document"}
            actions={
              selectedDoc ? (
                <Link
                  to={`/documents/ocr?doc=${selectedDoc.id}`}
                  className="lt-btn lt-btn--secondary lt-btn--sm"
                >
                  Inspect OCR Output
                </Link>
              ) : null
            }
          >
            {latestJob ? (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#A7B8AC]">Job Status</span>
                  <Badge variant={statusBadgeVariant(latestJob.status)}>
                    {latestJob.status.toUpperCase()}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A7B8AC]">OCR Engine</span>
                  <span className="font-mono text-[#F8FAF5] flex items-center gap-1">
                    <Cpu size={13} className="text-[#10B981]" />
                    {latestJob.ocr_engine}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A7B8AC]">Pages Processed</span>
                  <span className="font-mono font-semibold text-[#F5D77A]">{latestJob.pages_processed}</span>
                </div>
                <div>
                  <div className="text-[#A7B8AC] mb-1.5">OpenCV & PDF Preprocessing Steps</div>
                  <div className="flex flex-wrap gap-1.5">
                    {latestJob.preprocessing_applied.map((step) => (
                      <Badge key={step} variant="teal">
                        {step}
                      </Badge>
                    ))}
                  </div>
                </div>
                {latestJob.dependency_warning ? (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-950/45 p-3 text-amber-200">
                    {latestJob.dependency_warning}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="text-xs text-[#A7B8AC] flex items-center gap-2">
                <Activity size={14} /> No processing job executed for the selected document yet.
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
