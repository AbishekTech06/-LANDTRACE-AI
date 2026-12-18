import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { MarkdownRenderer } from "../design-system";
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
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<"auto" | "en" | "ta">("auto");
  const [conversationId, setConversationId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<AiMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) scrollEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length, sending, open]);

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

  const handleRetry = (assistantIndex: number) => {
    for (let i = assistantIndex - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === "user") {
        void handleSend(messages[i].content);
        return;
      }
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

  const isMapWorkbench = location.pathname === "/workbench" || location.pathname === "/gis-map";

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Land Assistant"
          className={`fixed ${
            isMapWorkbench ? "bottom-12 right-4 sm:bottom-11 sm:right-5" : "bottom-5 right-5"
          } z-40 inline-flex items-center gap-2.5 rounded-full bg-[#10B981] border border-[#F5D77A]/50 px-4 py-3 text-sm font-bold text-[#042419] lt-3d-pill ring-4 ring-[#D4AF37]/20 hover:bg-[#059669] hover:text-[#F8FAF5] hover:-translate-y-0.5 transition-all cursor-pointer lt-3d-float`}
        >
          <span className="w-6 h-6 rounded-full bg-[#071D16]/20 border border-[#071D16]/20 grid place-items-center text-current shadow-xs">
            <Sparkles size={14} />
          </span>
          <span className="hidden sm:inline">AI Land Assistant</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="AI Land Assistant Drawer"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[440px] max-h-[84vh] flex flex-col rounded-2xl border border-[#D4AF37]/30 bg-[#0B2B20] shadow-elevated overflow-hidden lt-page-enter"
        >
          <div className="bg-[#071D16] border-b border-[#D4AF37]/25 px-4 py-3.5 text-[#F8FAF5] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#10B981] border border-[#F5D77A]/35 text-[#042419] grid place-items-center shrink-0">
                <Bot size={16} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#F8FAF5] truncate">AI Land Assistant</div>
                <div className="text-[11px] text-[#F5D77A] truncate">
                  English &amp; தமிழ் · Privacy-First
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleNewChat}
                title="New Chat"
                className="p-1.5 rounded-lg text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#0B2B20] cursor-pointer bg-transparent border-0"
              >
                <Plus size={15} />
              </button>
              <Link
                to="/assistant"
                onClick={() => setOpen(false)}
                title="Open full workspace"
                className="p-1.5 rounded-lg text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#0B2B20]"
              >
                <Maximize2 size={14} />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Land Assistant"
                className="p-1.5 rounded-lg text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#0B2B20] cursor-pointer bg-transparent border-0"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="px-3.5 py-2 bg-[#0B2B20] border-b border-[#D4AF37]/20 flex items-center justify-between gap-2 text-[11px] text-[#F8FAF5]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldCheck size={13} className="text-[#10B981] shrink-0" />
              Private records stay local only
            </span>
            <select
              aria-label="Assistant language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "auto" | "en" | "ta")}
              className="rounded-md border border-[#D4AF37]/35 bg-[#071D16] px-2 py-0.5 text-[11px] text-[#F8FAF5]"
            >
              <option value="auto">Auto (EN / தமிழ்)</option>
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#071D16] min-h-[260px]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-[#A7B8AC] leading-relaxed bg-[#0B2B20] p-3.5 rounded-xl border border-[#D4AF37]/22 shadow-card">
                  Ask in <b className="text-[#F8FAF5]">English or தமிழ்</b> about Patta, Chitta, Adangal, FMB sketches, Encumbrance
                  Certificates (EC), acre/cent conversions, or your LandTrace records.
                </p>
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Suggested Questions
                  </div>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSend(q)}
                      className="w-full text-left px-3 py-2.5 rounded-xl border border-[#D4AF37]/22 bg-[#0B2B20] text-xs font-medium text-[#F8FAF5] hover:border-[#D4AF37] hover:bg-[#10382A] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#10B981] text-[#042419] font-medium ml-8 shadow-xs"
                      : "bg-[#0B2B20] border border-[#D4AF37]/25 text-[#F8FAF5] mr-4 space-y-2 shadow-card"
                  }`}
                >
                  {m.role === "user" ? (
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  ) : (
                    <>
                      <MarkdownRenderer content={m.content} className="text-xs" />
                      <div className="pt-2 border-t border-[#D4AF37]/20 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          {(m.source_references || []).slice(0, 2).map((ref, rIdx) =>
                            ref.url.startsWith("http") ? (
                              <a
                                key={rIdx}
                                href={ref.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#071D16] border border-[#D4AF37]/25 text-[10px] text-[#F5D77A] hover:border-[#F5D77A]"
                              >
                                {ref.title.split(" ")[0]} <ExternalLink size={10} />
                              </a>
                            ) : null
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRetry(idx)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#A7B8AC] hover:text-[#F5D77A] bg-transparent border-0 cursor-pointer"
                          >
                            <RotateCcw size={11} />
                            Retry
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(m.id, m.content)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#A7B8AC] hover:text-[#F5D77A] bg-transparent border-0 cursor-pointer"
                          >
                            {copiedId === m.id ? <Check size={12} /> : <Copy size={12} />}
                            {copiedId === m.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
            {sending ? (
              <div className="text-xs text-[#A7B8AC] bg-[#0B2B20] border border-[#D4AF37]/22 rounded-xl p-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                Checking verified sources &amp; local workspace...
              </div>
            ) : null}
            {error ? (
              <div className="lt-alert lt-alert--error text-xs" role="alert">
                {error}
              </div>
            ) : null}
            <div ref={scrollEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="p-3 bg-[#0B2B20] border-t border-[#D4AF37]/22 flex gap-2">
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
