import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  BookOpen,
  Bot,
  Calculator,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileSearch,
  FileText,
  Landmark,
  Languages,
  Map as MapIcon,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  RotateCcw,
  ScanText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge, Button, ConfirmModal, MarkdownRenderer } from "../components/design-system";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  deleteAiConversation,
  fetchAiConversationDetail,
  fetchAiConversations,
  fetchAiSources,
  fetchAiStatus,
  fetchDocumentCapabilities,
  processDocumentJob,
  sendAiChatMessage,
  uploadBinaryDocuments,
  type AiConversationSummary,
  type AiMessageItem,
  type AiSourceReference,
  type AiStatusResponse,
  type DocumentCapabilities,
} from "../services/api";

const SUGGESTED_CARDS = [
  {
    title: "Explain my Patta document",
    prompt: "Explain what a Patta document contains and how to read my Patta in LandTrace AI.",
    category: "Ownership Basics",
    icon: FileText,
  },
  {
    title: "Patta vs Chitta difference",
    prompt: "What is the difference between Patta and Chitta?",
    category: "Revenue Records",
    icon: Landmark,
  },
  {
    title: "Verify land ownership",
    prompt: "How can I verify land ownership using official Tamil Nadu revenue and registration portals?",
    category: "Due Diligence",
    icon: ShieldCheck,
  },
  {
    title: "Calculate land area in cents",
    prompt: "Convert 2.25 acres into cents, square feet, and hectares",
    category: "Unit Calculator",
    icon: Calculator,
  },
  {
    title: "Explain land survey info",
    prompt: "Explain my land survey information, survey number, subdivision, and FMB sketch.",
    category: "Survey & FMB",
    icon: Compass,
  },
  {
    title: "GIS boundary change detection",
    prompt: "How can GIS detect boundary changes and polygon overlaps in LandTrace AI?",
    category: "PostGIS Spatial",
    icon: MapIcon,
  },
  {
    title: "Documents for buying land",
    prompt: "What documents are required to purchase land and avoid hidden encumbrances?",
    category: "Checklist",
    icon: FileSearch,
  },
  {
    title: "Explain Encumbrance Certificate",
    prompt: "Explain Encumbrance Certificate (EC) and how TNREGINET checks property transactions.",
    category: "Registration",
    icon: BookOpen,
  },
];

const TAMIL_PROMPT = "பட்டா, சிட்டா மற்றும் வில்லங்கச் சான்றிதழ் (EC) விளக்கம் எளிய தமிழில் கூறவும்";

function loadCustomTitles(): Record<number, string> {
  try {
    const raw = window.localStorage.getItem("landtrace_ai_chat_aliases_v1");
    return raw ? (JSON.parse(raw) as Record<number, string>) : {};
  } catch {
    return {};
  }
}

export function AiAssistantPage() {
  const { accessToken, user } = useAuth();
  const [statusInfo, setStatusInfo] = useState<AiStatusResponse | null>(null);
  const [docCaps, setDocCaps] = useState<DocumentCapabilities | null>(null);
  const [sources, setSources] = useState<AiSourceReference[]>([]);
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [customTitles, setCustomTitles] = useState<Record<number, string>>(loadCustomTitles);
  const [activeConvId, setActiveConvId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<AiMessageItem[]>([]);

  const [convSearch, setConvSearch] = useState("");
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AiConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [language, setLanguage] = useState<"auto" | "en" | "ta">("auto");
  const [includeRecords, setIncludeRecords] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Document attachment right inside composer
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{
    id: number;
    fileName: string;
    mimeType: string;
    confidence?: number | null;
    status: string;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadMetadata = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [st, src, convs] = await Promise.all([
        fetchAiStatus(accessToken),
        fetchAiSources(accessToken),
        fetchAiConversations(accessToken),
      ]);
      setStatusInfo(st);
      setSources(src);
      setConversations(convs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initialize AI Land Assistant.");
    }

    try {
      const caps = await fetchDocumentCapabilities(accessToken);
      setDocCaps(caps);
    } catch {
      // Optional capability badge degrades gracefully
    }
  }, [accessToken]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length, sending]);

  const handleOpenConversation = async (id: number) => {
    if (!accessToken) return;
    setError(null);
    try {
      const detail = await fetchAiConversationDetail(accessToken, id);
      setActiveConvId(detail.id);
      setMessages(detail.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversation.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!accessToken || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAiConversation(accessToken, deleteTarget.id);
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (activeConvId === deleteTarget.id) {
        setActiveConvId(undefined);
        setMessages([]);
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete conversation.");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveRename = (id: number) => {
    const cleaned = renameText.trim();
    if (cleaned) {
      const next = { ...customTitles, [id]: cleaned };
      setCustomTitles(next);
      try {
        window.localStorage.setItem("landtrace_ai_chat_aliases_v1", JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
    }
    setRenamingId(null);
  };

  const handleNewChat = () => {
    setActiveConvId(undefined);
    setMessages([]);
    setAttachedDoc(null);
    setError(null);
    textareaRef.current?.focus();
  };

  const handleAttachFile = async (file: File) => {
    if (!accessToken) return;
    setError(null);
    setUploadProgress(5);
    try {
      const uploaded = await uploadBinaryDocuments(
        accessToken,
        [file],
        { autoProcess: true, preferredEngine: "auto" },
        (pct) => setUploadProgress(pct)
      );
      const item = uploaded.uploaded[0];
      if (!item) throw new Error("Upload completed without document metadata.");
      setUploadProgress(95);
      let processedStatus = item.processing_status;
      const confidence = item.ocr_confidence;
      try {
        const proc = await processDocumentJob(accessToken, item.id, "auto");
        processedStatus = proc.status || processedStatus;
      } catch {
        // Auto-process already ran during upload or queued
      }
      setAttachedDoc({
        id: item.id,
        fileName: item.original_filename || item.file_name,
        mimeType: item.mime_type,
        confidence,
        status: processedStatus,
      });
      if (!input.trim()) {
        setInput(`Summarize document #${item.id} (${item.original_filename || item.file_name}) and check my records`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document attachment failed.");
    } finally {
      setUploadProgress(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleAttachFile(file);
  };

  const handleSend = async (promptText?: string) => {
    if (!accessToken) return;
    const rawText = (promptText ?? input).trim();
    const docPrefix =
      attachedDoc && !rawText.includes(`#${attachedDoc.id}`)
        ? `Regarding uploaded document #${attachedDoc.id} (${attachedDoc.fileName}): `
        : "";
    const finalMessage = `${docPrefix}${rawText}`.trim();
    if (!finalMessage || sending) return;

    setSending(true);
    setError(null);
    if (!promptText) {
      setInput("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }

    try {
      const res = await sendAiChatMessage(accessToken, {
        message: finalMessage,
        conversation_id: activeConvId,
        language,
        include_my_records_locally: includeRecords,
        use_external_ai: true,
      });
      setActiveConvId(res.conversation_id);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setAttachedDoc(null);
      const updatedConvs = await fetchAiConversations(accessToken);
      setConversations(updatedConvs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant request failed.");
    } finally {
      setSending(false);
    }
  };

  const handleRetry = (assistantIndex: number) => {
    for (let i = assistantIndex - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === "user") {
        void handleSend(messages[i].content);
        return;
      }
    }
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  const handleCopy = async (id: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      const display = (customTitles[c.id] || c.title).toLowerCase();
      return !q || display.includes(q);
    });
  }, [convSearch, conversations, customTitles]);

  const { todayConvs, earlierConvs } = useMemo(() => {
    const nowDay = new Date().toDateString();
    const today: AiConversationSummary[] = [];
    const earlier: AiConversationSummary[] = [];
    filteredConversations.forEach((c) => {
      if (new Date(c.updated_at).toDateString() === nowDay) {
        today.push(c);
      } else {
        earlier.push(c);
      }
    });
    return { todayConvs: today, earlierConvs: earlier };
  }, [filteredConversations]);

  const renderConvGroup = (label: string, items: AiConversationSummary[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <div className="px-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </div>
        {items.map((c) => {
          const displayTitle = customTitles[c.id] || c.title;
          const isActive = activeConvId === c.id;
          return (
            <div
              key={c.id}
              className={`group flex items-center justify-between gap-2 min-w-0 rounded-xl border px-3 py-2 text-xs transition-all ${
                isActive
                  ? "border-emerald-500 bg-emerald-50/90 text-slate-900 font-semibold shadow-card"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              {renamingId === c.id ? (
                <div className="flex items-center gap-1 flex-1 min-w-0">
                  <input
                    type="text"
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveRename(c.id);
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    className="lt-input py-1 px-2 text-xs flex-1"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveRename(c.id)}
                    aria-label="Save chat title"
                    className="p-1 text-emerald-700 hover:bg-emerald-100 rounded"
                  >
                    <Check size={13} />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleOpenConversation(c.id)}
                    className="text-left truncate flex-1 min-w-0"
                    title={displayTitle}
                  >
                    {displayTitle}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(c.id);
                        setRenameText(displayTitle);
                      }}
                      aria-label={`Rename conversation ${displayTitle}`}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(c)}
                      aria-label={`Delete conversation ${displayTitle}`}
                      className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <DashboardShell
      title="AI Land Assistant"
      subtitle="Bilingual English & Tamil land research workspace grounded in official Tamil Nadu & Indian sources"
      breadcrumb="AI Land Assistant"
      actions={
        <Button variant="primary" size="sm" onClick={handleNewChat}>
          <MessageSquarePlus size={14} />
          New Chat
        </Button>
      }
    >
      <ModuleGuideBanner
        whatItDoes="Answers Tamil Nadu & Indian land record questions, converts units, attaches land documents for OCR review, and summarizes your LandTrace records privately."
        whyNeeded="Translates complex Patta, Chitta, Adangal, FMB, and EC rules into plain English or Tamil with verified government source links."
        howToUse="Type in English, தமிழ், or Tanglish, click any prompt card below, or drop a PDF/image deed into the composer."
        requiredInputs="Your question or attached document; optional toggle to include your own LandTrace records locally."
        whatHappensNext="Private citizen holdings & uploaded files stay inside your backend session (never sent to Gemini), while general queries return source-cited answers."
      />

      {/* Bright AI Capability & Strict Privacy Intelligence Strip */}
      <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50 via-cyan-50/80 to-emerald-50 p-4 text-slate-800 shadow-card">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-emerald-200 grid place-items-center text-emerald-700 shrink-0 shadow-xs">
              <ShieldCheck size={18} />
            </div>
            <div className="text-xs leading-relaxed text-slate-700">
              <span className="font-bold text-slate-900">Strict Privacy Isolation:</span> Personal land records,
              citizens&apos; holdings &amp; uploaded OCR text stay strictly inside your local backend session and are{" "}
              <span className="text-emerald-700 font-semibold">never transmitted</span> automatically to Gemini AI.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Badge variant={statusInfo?.external_ai_configured ? "emerald" : "amber"} pulse>
              <Sparkles size={11} />
              {statusInfo?.external_ai_configured
                ? `Gemini (${statusInfo.model})`
                : "Offline RAG Active"}
            </Badge>
            <Badge variant="blue">
              Official RAG ({sources.length || 4} Sources)
            </Badge>
            {docCaps ? (
              <Badge variant={docCaps.ocr?.tesseract_available || docCaps.ocr?.rapidocr_available ? "cyan" : "neutral"}>
                <ScanText size={11} />
                {docCaps.ocr?.tesseract_available || docCaps.ocr?.rapidocr_available ? "OCR Ready" : "OCR Offline"}
              </Badge>
            ) : null}
            <Badge variant="violet">
              <Languages size={11} />
              {language === "ta" ? "தமிழ்" : language === "en" ? "EN" : "EN + தமிழ் Auto"}
            </Badge>
          </div>
        </div>
      </div>

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar: Conversation History + Official Sources */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          <section className="lt-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="lt-card-eyebrow">CONVERSATIONS</div>
                <h2 className="lt-card-title">Saved Chats ({conversations.length})</h2>
              </div>
              <Button variant="secondary" size="sm" onClick={handleNewChat}>
                <MessageSquarePlus size={13} />
                New
              </Button>
            </div>

            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label="Search conversations"
                placeholder="Search saved chats..."
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
                className="lt-input pl-8 text-xs"
              />
            </div>

            {filteredConversations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
                {conversations.length === 0
                  ? "No previous chats yet. Start with a land question or suggested card."
                  : "No chats match your search."}
              </div>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto pr-0.5">
                {renderConvGroup("Today", todayConvs)}
                {renderConvGroup("Earlier", earlierConvs)}
              </div>
            )}
          </section>

          <section className="lt-card p-4 space-y-3">
            <div>
              <div className="lt-card-eyebrow">VERIFIED GROUNDING</div>
              <h2 className="lt-card-title">Official Land Sources</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Authoritative Tamil Nadu &amp; Indian government references used for RAG citations.
              </p>
            </div>
            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-0.5 text-xs">
              {sources.map((src) => (
                <div
                  key={src.url + src.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-1.5 hover:border-emerald-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5 min-w-0">
                      <BookOpen size={13} className="text-emerald-600 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </div>
                    {src.url.startsWith("http") ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 font-semibold shrink-0"
                      >
                        Portal <ExternalLink size={11} />
                      </a>
                    ) : null}
                  </div>
                  <div className="text-slate-600 text-[11.5px] leading-snug">{src.authority}</div>
                  <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-0.5 border-t border-slate-200/70">
                    <span className="font-mono">Verified: {src.retrieved_date}</span>
                    <span className="text-emerald-700 font-medium">Official Ref</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Main AI Workspace */}
        <div className="lg:col-span-8 min-w-0">
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`lt-card overflow-hidden flex flex-col transition-all ${
              dragActive ? "ring-2 ring-emerald-500 border-emerald-500" : ""
            }`}
          >
            {/* Workspace Sub-header */}
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-teal-600 to-emerald-500 text-white grid place-items-center shrink-0 shadow-xs">
                  <Bot size={18} />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">Ask LandTrace AI Assistant</div>
                  <div className="text-[11.5px] text-slate-500">
                    Educational &amp; workflow guidance only — verify official legal title at Taluk/Sub-Registrar offices.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRecords}
                    onChange={(e) => setIncludeRecords(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Include my local records</span>
                </label>

                <select
                  aria-label="Response language"
                  className="lt-select py-1.5 px-2.5 text-xs w-auto"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "auto" | "en" | "ta")}
                >
                  <option value="auto">Auto (English / தமிழ்)</option>
                  <option value="en">English</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                </select>
              </div>
            </div>

            {/* Conversation Messages Stream */}
            <div className="flex-1 p-4 sm:p-5 space-y-4 min-h-[380px] max-h-[560px] overflow-y-auto bg-slate-50/60">
              {messages.length === 0 ? (
                <div className="space-y-5 py-1">
                  <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 sm:p-5 shadow-card flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 grid place-items-center text-emerald-700 shrink-0">
                      <Sparkles size={19} />
                    </div>
                    <div className="space-y-1.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                      <div className="text-sm font-bold text-slate-900">
                        {user?.full_name ? `Vanakkam, ${user.full_name}! ` : ""}
                        Land Intelligence Research Workspace
                      </div>
                      <p>
                        Ask questions in <strong>English, தமிழ், or Tanglish</strong> about Patta, Chitta, Adangal,
                        FMB sketches, Encumbrance Certificates (EC), acre/cent conversions, PostGIS spatial checks,
                        or drop a land document below for private OCR summary.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Suggested Questions
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleSend(TAMIL_PROMPT)}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                      >
                        தமிழில் கேட்க →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {SUGGESTED_CARDS.map((card) => {
                        const Icon = card.icon;
                        return (
                          <button
                            key={card.title}
                            type="button"
                            onClick={() => void handleSend(card.prompt)}
                            className="group text-left rounded-xl border border-slate-200 bg-white p-3.5 hover:border-emerald-500 hover:bg-emerald-50/35 transition-all shadow-card flex items-start gap-3"
                          >
                            <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 group-hover:bg-emerald-50 group-hover:border-emerald-200 grid place-items-center text-slate-600 group-hover:text-emerald-700 shrink-0 transition-colors">
                              <Icon size={15} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-700 font-semibold">
                                {card.category}
                              </div>
                              <div className="text-xs font-bold text-slate-900 mt-0.5 leading-snug">
                                {card.title}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl p-4 break-words overflow-hidden ${
                        m.role === "user"
                          ? "bg-gradient-to-br from-blue-600 via-teal-600 to-emerald-600 text-white shadow-card rounded-br-sm"
                          : "bg-white border border-slate-200 text-slate-800 shadow-card rounded-bl-sm space-y-3"
                      }`}
                    >
                      {m.role === "user" ? (
                        <div className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">
                          {m.content}
                        </div>
                      ) : (
                        <>
                          <MarkdownRenderer content={m.content} />

                          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={m.provider_used === "gemini_api" ? "emerald" : "neutral"}>
                                {m.provider_used === "gemini_api"
                                  ? "Gemini + Official RAG"
                                  : "Offline Official RAG"}
                              </Badge>
                              {m.private_records_used ? (
                                <Badge variant="cyan">Private Records Checked Locally</Badge>
                              ) : null}
                              {(m.source_references || []).map((ref, rIdx) =>
                                ref.url.startsWith("http") ? (
                                  <a
                                    key={rIdx}
                                    href={ref.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
                                  >
                                    {ref.title} <ExternalLink size={10} />
                                  </a>
                                ) : null
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleRetry(idx)}
                                disabled={sending}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              >
                                <RotateCcw size={12} />
                                Retry
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCopy(m.id, m.content)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              >
                                {copiedId === m.id ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                                {copiedId === m.id ? "Copied" : "Copy Answer"}
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}

              {sending ? (
                <div className="flex items-center gap-3 max-w-md rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card text-xs text-slate-600">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:120ms]" />
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:240ms]" />
                  </div>
                  <span>Synthesizing grounded English/Tamil response...</span>
                </div>
              ) : null}

              <div ref={chatEndRef} />
            </div>

            {/* Composer with Document Drag-and-Drop & Attachment */}
            <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white space-y-2.5">
              {dragActive ? (
                <div className="rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50/70 p-3 text-center text-xs font-semibold text-emerald-800 flex items-center justify-center gap-2">
                  <Upload size={15} />
                  Drop PDF, PNG, JPG, or TIFF land document to process privately via OCR
                </div>
              ) : null}

              {uploadProgress !== null ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-emerald-900">
                    <span>Uploading &amp; running local OCR extraction...</span>
                    <span className="font-mono">{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {attachedDoc ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={15} className="text-emerald-700 shrink-0" />
                    <span className="font-semibold text-slate-900 truncate">{attachedDoc.fileName}</span>
                    <Badge variant="emerald">Doc #{attachedDoc.id}</Badge>
                    <Badge variant="cyan">{attachedDoc.status.toUpperCase()}</Badge>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove attached document"
                    onClick={() => setAttachedDoc(null)}
                    className="p-1 rounded text-slate-500 hover:text-slate-900"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : null}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleAttachFile(file);
                  e.target.value = "";
                }}
              />

              <div className="rounded-2xl border border-slate-300 bg-slate-50/60 focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all p-2.5 space-y-2">
                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  onKeyDown={handleComposerKeyDown}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                  }}
                  placeholder="Ask a land question in English or தமிழ்..."
                  className="w-full resize-none bg-transparent border-0 outline-none text-sm text-slate-900 placeholder:text-slate-400 px-1.5 py-1 leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadProgress !== null}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-700 transition-colors"
                    >
                      <Paperclip size={13} />
                      <span>Attach Deed / PDF</span>
                    </button>
                    <span className="hidden sm:inline text-[11px] text-slate-400">
                      Enter to send · Shift+Enter for new line
                    </span>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={sending}
                    disabled={!input.trim() && !attachedDoc}
                  >
                    <Send size={13} />
                    Ask Assistant
                  </Button>
                </div>
              </div>
            </form>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Assistant Conversation?"
        description={`This will permanently remove "${
          deleteTarget ? customTitles[deleteTarget.id] || deleteTarget.title : ""
        }" and its message history from your account.`}
        confirmLabel="Delete Chat"
        variant="danger"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardShell>
  );
}
