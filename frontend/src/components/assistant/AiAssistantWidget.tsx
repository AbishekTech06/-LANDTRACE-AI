import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Plus,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { sendAiChatMessage, type AiMessageItem } from "../../services/api";

const QUICK_PROMPTS = [
  "What is Patta, Chitta, Adangal, and FMB sketch?",
  "Convert 1.5 acres into cents and square feet",
  "Show my land records and uploaded documents",
  "பட்டா மற்றும் சிட்டா என்றால் என்ன?",
];

export function AiAssistantWidget() {
  const { accessToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<"auto" | "en" | "ta">("auto");
  const [conversationId, setConversationId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<AiMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  if (!accessToken) {
    return null;
  }

  const handleSend = async (promptText?: string) => {
    const q = (promptText ?? input).trim();
    if (!q || sending) return;
    setSending(true);
    setError(null);
    if (!promptText) setInput("");

    try {
      const res = await sendAiChatMessage(accessToken, {
        message: q,
        conversation_id: conversationId,
        language,
        include_my_records_locally: true,
        use_external_ai: true,
      });
      setConversationId(res.conversation_id);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach AI Land Assistant.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  const handleNewChat = () => {
    setConversationId(undefined);
    setMessages([]);
    setError(null);
  };

  const handleCopy = async (id: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard unavailability
    }
  };

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Land Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700 transition-colors"
        >
          <Bot size={18} />
          <span className="hidden sm:inline">AI Land Assistant</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="AI Land Assistant Drawer"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[82vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        >
          <div className="bg-[#0f172a] px-4 py-3 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 grid place-items-center shrink-0">
                <Bot size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">AI Land Assistant</div>
                <div className="text-[11px] text-slate-300 truncate">English & Tamil · Privacy-First</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleNewChat}
                title="New Chat"
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <Plus size={15} />
              </button>
              <Link
                to="/assistant"
                onClick={() => setOpen(false)}
                title="Open full workspace"
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <Maximize2 size={14} />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Land Assistant"
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2 text-[11px] text-emerald-900">
            <span className="inline-flex items-center gap-1 font-medium">
              <ShieldCheck size={13} className="text-emerald-700 shrink-0" />
              Private records stay local only
            </span>
            <select
              aria-label="Assistant language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "auto" | "en" | "ta")}
              className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-[11px] text-slate-800"
            >
              <option value="auto">Auto (EN / தமிழ்)</option>
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50 min-h-[260px]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-lg border border-slate-200">
                  Ask in <b>English or Tamil</b> about Patta, Chitta, Adangal, FMB sketches, Encumbrance
                  Certificates (EC), acre/cent/hectare conversions, or your LandTrace records.
                </p>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Suggested Questions
                  </div>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSend(q)}
                      className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg p-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#0f172a] text-white ml-8"
                      : "bg-white border border-slate-200 text-slate-800 mr-4 space-y-2"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  {m.role === "assistant" ? (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(m.source_references || []).slice(0, 2).map((ref, idx) =>
                          ref.url.startsWith("http") ? (
                            <a
                              key={idx}
                              href={ref.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[10px] text-slate-700 hover:text-emerald-700"
                            >
                              {ref.title.split(" ")[0]} <ExternalLink size={10} />
                            </a>
                          ) : null
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(m.id, m.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900"
                      >
                        {copiedId === m.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === m.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
            {sending ? (
              <div className="text-xs text-slate-500 bg-white border border-slate-200 rounded-lg p-3">
                Checking verified sources & local workspace...
              </div>
            ) : null}
            {error ? (
              <div className="lt-alert lt-alert--error text-xs" role="alert">
                {error}
              </div>
            ) : null}
          </div>

          <form onSubmit={handleSubmit} className="p-2.5 bg-white border-t border-slate-200 flex gap-2">
            <input
              type="text"
              className="lt-input flex-1 text-xs"
              placeholder="Ask about Patta, FMB, EC, units, or your records..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="lt-btn lt-btn--primary lt-btn--sm"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
