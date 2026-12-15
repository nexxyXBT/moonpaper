import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { MoonieVoiceCall } from "@/components/moonie/MoonieVoiceCall";

interface Message {
  id: string;
  role: "user" | "model";
  text: string;
}

const STARTERS = [
  "How does MoonPay Balance avoid purchase fees?",
  "Explain MoonPay Agents and PayBox in simple terms.",
  "What are MoonPay Pots and how does SOL staking work?",
  "How does MoonPay keep wallets non-custodial and secure?",
];

export function Moonie() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const hasStarted = messages.length > 0;

  async function sendText(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: Message = { id: `u-${Date.now()}`, role: "user", text: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);
    setError(null);

    setTimeout(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    }, 30);

    try {
      const res = await fetch("/api/moonie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const raw = await res.text();
      let data: { reply?: string; error?: string } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(raw.slice(0, 180) || "Server returned an invalid response.");
      }
      if (!res.ok) throw new Error(data.error || "Moonie could not reply.");

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: "model",
          text: data.reply || "Hey—what's on your mind?",
        },
      ]);

      setTimeout(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection error.");
    } finally {
      setLoading(false);
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendText(input);
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-64px)] w-full max-w-3xl flex-col overflow-hidden px-4 sm:px-6">
      <div
        ref={listRef}
        className={`sheet-content flex-1 ${
          hasStarted ? "space-y-6 py-6" : "flex flex-col items-center justify-center py-8"
        }`}
      >
        {!hasStarted ? (
          <div className="w-full max-w-xl">
            <div className="flex flex-col items-center text-center">
              <BrandMark size={44} />
              <h1 className="mt-5 font-display text-3xl font-bold text-ink sm:text-4xl">
                Ask Moonie anything.
              </h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted sm:text-base">
                Conversational AI companion fluent in MoonPay Balance, Pots, Agents, and PayBox — type or tap Live Voice to talk.
              </p>
            </div>

            <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
              {STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void sendText(starter)}
                  disabled={loading}
                  className="chip cursor-pointer rounded-card bg-elevated p-4 text-left text-sm leading-snug text-haze transition-[transform,background-color,color] duration-150 [transition-timing-function:var(--ease-out)] hover:bg-surface hover:text-ink active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="moonie-bubble max-w-[85%] origin-bottom-right whitespace-pre-wrap rounded-2xl bg-surface px-4 py-3 text-base leading-relaxed text-ink sm:max-w-[75%]">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="moonie-bubble flex origin-bottom-left items-start gap-3">
                  <div className="mt-1 shrink-0">
                    <BrandMark size={24} />
                  </div>
                  <div className="max-w-[65ch] whitespace-pre-wrap text-base leading-relaxed text-ink">
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="moonie-bubble flex origin-bottom-left items-center gap-3">
                <BrandMark size={24} />
                <div aria-label="Moonie is thinking" className="inline-flex items-center gap-1.5 py-2">
                  <span className="moonie-dot h-1.5 w-1.5 rounded-full bg-purple-300" style={{ animationDelay: "0ms" }} />
                  <span className="moonie-dot h-1.5 w-1.5 rounded-full bg-purple-300" style={{ animationDelay: "150ms" }} />
                  <span className="moonie-dot h-1.5 w-1.5 rounded-full bg-purple-300" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}

            {error && (
              <div className="moonie-bubble rounded-control bg-elevated px-4 py-3 text-sm text-haze">
                {error}
              </div>
            )}
          </>
        )}
      </div>

      {/* Docked composer */}
      <div className="shrink-0 bg-void pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-2xl border border-line bg-elevated p-2 focus-within:border-ink/35"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            enterKeyHint="send"
            placeholder="Message Moonie..."
            className="min-h-[44px] flex-1 bg-transparent px-3 text-base text-ink placeholder:text-muted focus:outline-none"
            disabled={loading}
          />

          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            aria-label="Start live voice call with Moonie"
            title="Live voice call"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-purple-300 transition-[transform,border-color,color] duration-150 hover:border-purple-300 hover:text-ink active:scale-[0.96]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="22" />
            </svg>
          </button>

          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="flex h-11 cursor-pointer items-center justify-center rounded-xl bg-purple-core px-4 text-sm font-medium text-white transition-[transform,background-color,opacity] duration-150 [transition-timing-function:var(--ease-out)] hover:bg-purple-600 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35"
          >
            Send
          </button>
        </form>
      </div>

      <MoonieVoiceCall
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        history={messages.map((m) => ({ role: m.role, text: m.text }))}
        onExchange={(userText, modelText) => {
          setMessages((prev) => [
            ...prev,
            { id: `vu-${Date.now()}`, role: "user", text: userText },
            { id: `vm-${Date.now() + 1}`, role: "model", text: modelText },
          ]);
        }}
      />
    </div>
  );
}
