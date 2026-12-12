import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Bot,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  deleteAiConversation,
  fetchAiConversationDetail,
  fetchAiConversations,
  fetchAiSources,
  fetchAiStatus,
  sendAiChatMessage,
  type AiConversationSummary,
  type AiMessageItem,
  type AiSourceReference,
  type AiStatusResponse,
} from "../services/api";

const SUGGESTED_TOPICS = [
  "Explain Patta, Chitta, Adangal, and A-Register in simple terms",
  "How is an FMB Sketch used with Survey and Subdivision numbers?",
  "What is an Encumbrance Certificate (EC) on TNREGINET?",
  "Convert 2.25 acres into cents, square feet, and hectares",
  "Show my land records and document processing status",
  "How do I review OCR fields and check polygon overlaps in LandTrace AI?",
  "பட்டா, சிட்டா மற்றும் வில்லங்கச் சான்றிதழ் (EC) விளக்கம்",
];

export function AiAssistantPage() {
  const { accessToken } = useAuth();
  const [statusInfo, setStatusInfo] = useState<AiStatusResponse | null>(null);
  const [sources, setSources] = useState<AiSourceReference[]>([]);
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<AiMessageItem[]>([]);

  const [language, setLanguage] = useState<"auto" | "en" | "ta">("auto");
  const [includeRecords, setIncludeRecords] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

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
  }, [accessToken]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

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

  const handleDeleteConversation = async (id: number) => {
    if (!accessToken) return;
    try {
      await deleteAiConversation(accessToken, id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(undefined);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete conversation.");
    }
  };

  const handleNewChat = () => {
    setActiveConvId(undefined);
    setMessages([]);
    setError(null);
  };

  const handleSend = async (promptText?: string) => {
    if (!accessToken) return;
    const text = (promptText ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    if (!promptText) setInput("");

    try {
      const res = await sendAiChatMessage(accessToken, {
        message: text,
        conversation_id: activeConvId,
        language,
        include_my_records_locally: includeRecords,
        use_external_ai: true,
      });
      setActiveConvId(res.conversation_id);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      const updatedConvs = await fetchAiConversations(accessToken);
      setConversations(updatedConvs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant request failed.");
    } finally {
      setSending(false);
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

  return (
    <DashboardShell
      title="AI Land Assistant"
      subtitle="Bilingual English & Tamil land guidance grounded in official Tamil Nadu & Indian sources"
      breadcrumb="AI Land Assistant"
      actions={
        <Button variant="primary" size="sm" onClick={handleNewChat}>
          <MessageSquarePlus size={14} />
          New Chat
        </Button>
      }
    >
      <ModuleGuideBanner
        whatItDoes="Answers Tamil Nadu & Indian land record questions, converts units, and summarizes your LandTrace records privately."
        whyNeeded="Explains Patta, Chitta, Adangal, FMB, EC, and platform workflows without needing legal or GIS expertise."
        howToUse="Type a question in English or Tamil, or click a suggested topic."
        requiredInputs="Your question text; optional local toggle to include your own LandTrace records."
        whatHappensNext="Private records are checked strictly inside our backend (never sent to external AI), and public guidance includes source citations."
      />

      {/* Privacy & Engine Status Strip */}
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-emerald-700 shrink-0" />
          <span>
            <b>Strict Privacy Isolation:</b> Personal land records & documents are queried only in your
            local backend session and are <b>never transmitted</b> automatically to external AI providers.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statusInfo?.external_ai_configured ? "emerald" : "neutral"}>
            {statusInfo?.provider_name || "Verified Offline TN/India RAG"}
          </Badge>
        </div>
      </div>

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* History + Official Sources Column */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          <Card eyebrow="CONVERSATION HISTORY" title={`Saved Chats (${conversations.length})`}>
            {conversations.length === 0 ? (
              <div className="text-xs text-slate-500">
                No previous assistant chats yet. Ask a question to start a session.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-2 min-w-0 rounded-lg border px-3 py-2 text-xs ${
                      activeConvId === c.id
                        ? "border-emerald-500 bg-emerald-50 text-slate-900 font-medium"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleOpenConversation(c.id)}
                      className="text-left truncate flex-1 min-w-0"
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteConversation(c.id)}
                      aria-label={`Delete conversation ${c.title}`}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card eyebrow="OFFICIAL REFERENCES" title="Authoritative Sources">
            <div className="space-y-2.5 text-xs">
              {sources.map((src) => (
                <div key={src.url + src.title} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <BookOpen size={13} className="text-emerald-600 shrink-0" />
                    <span>{src.title}</span>
                  </div>
                  <div className="text-slate-600">{src.authority}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span>Verified: {src.retrieved_date}</span>
                    {src.url.startsWith("http") ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 hover:underline inline-flex items-center gap-1"
                      >
                        Visit Portal <ExternalLink size={11} />
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Interactive Chat Panel */}
        <div className="lg:col-span-8 min-w-0">
          <Card
            eyebrow="INTERACTIVE WORKSPACE"
            title="Ask LandTrace AI Assistant"
            description="Not a legal, survey, or registration authority — verify official decisions with Taluk/Sub-Registrar offices."
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={includeRecords}
                  onChange={(e) => setIncludeRecords(e.target.checked)}
                />
                <span>Check my LandTrace records locally when I ask about my holdings</span>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-slate-500">Language:</span>
                <select
                  aria-label="Response language"
                  className="lt-select py-1 text-xs"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "auto" | "en" | "ta")}
                >
                  <option value="auto">Auto-detect (English / தமிழ்)</option>
                  <option value="en">English</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 min-h-[340px] max-h-[520px] overflow-y-auto p-3 rounded-lg border border-slate-200 bg-slate-50">
              {messages.length === 0 ? (
                <div className="space-y-4 py-2">
                  <div className="flex items-start gap-3 bg-white border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700">
                    <Bot size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900 mb-1">
                        How can I help with your land records or GIS analysis?
                      </div>
                      <p>
                        Ask about Patta, Chitta, Adangal, FMB sketches, Encumbrance Certificates (EC),
                        land unit conversions, common record discrepancies, or checking your own LandTrace portfolio.
                      </p>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-700 mb-2">Suggested Topics</div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {SUGGESTED_TOPICS.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => void handleSend(topic)}
                          className="text-left px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors"
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3.5 text-xs leading-relaxed break-words overflow-hidden ${
                      m.role === "user"
                        ? "bg-[#0f172a] text-white sm:ml-12"
                        : "bg-white border border-slate-200 text-slate-800 sm:mr-6 space-y-2.5 shadow-sm"
                    }`}
                  >
                    <div className="whitespace-pre-wrap break-words">{m.content}</div>
                    {m.role === "assistant" ? (
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={m.provider_used === "gemini_api" ? "emerald" : "neutral"}>
                            {m.provider_used === "gemini_api" ? "Gemini + Official RAG" : "Offline Official RAG"}
                          </Badge>
                          {m.private_records_used ? (
                            <Badge variant="cyan">Private Records Checked Locally</Badge>
                          ) : null}
                          {(m.source_references || []).map((ref, idx) =>
                            ref.url.startsWith("http") ? (
                              <a
                                key={idx}
                                href={ref.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[11px] text-slate-700 hover:text-emerald-700"
                              >
                                {ref.title} <ExternalLink size={10} />
                              </a>
                            ) : null
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy(m.id, m.content)}
                          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
                        >
                          {copiedId === m.id ? <Check size={13} /> : <Copy size={13} />}
                          {copiedId === m.id ? "Copied" : "Copy Answer"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}

              {sending ? (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-500">
                  Synthesizing grounded answer...
                </div>
              ) : null}
            </div>

            <form onSubmit={handleSubmit} className="mt-3 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                className="lt-input flex-1 text-sm"
                placeholder="Ask a land question in English or தமிழ்..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <Button type="submit" variant="primary" isLoading={sending} disabled={!input.trim()}>
                <Send size={14} />
                Ask Assistant
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
