import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { BrandMark } from "@/components/ui/BrandMark";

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
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "model",
      text: "Hey, I'm Moonie. Ask me anything about MoonPay — Balance, Pots, Agents, fees, or security — or just chat about whatever's on your mind.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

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
    <div className="container-page py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center gap-3.5">
          <BrandMark size={38} />
          <div>
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Moonie</h1>
            <p className="text-sm text-haze">Conversational AI companion &amp; MoonPay guide.</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {STARTERS.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => void sendText(starter)}
              disabled={loading}
              className="chip cursor-pointer rounded-control border border-line bg-elevated px-3.5 py-2 text-left text-xs text-haze transition-[transform,border-color,color] duration-150 [transition-timing-function:var(--ease-out)] hover:border-purple-300 hover:text-ink active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
            >
              {starter}
            </button>
          ))}
        </div>

        <div className="mt-5 flex h-[62dvh] min-h-[420px] flex-col overflow-hidden rounded-card border border-line bg-elevated">
          <div
            ref={listRef}
            className="sheet-content flex-1 space-y-4 px-4 py-5 sm:px-6"
          >
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`moonie-bubble max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                      isUser
                        ? "origin-bottom-right bg-purple-core text-white"
                        : "origin-bottom-left border border-line bg-surface text-ink"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div
                  aria-label="Moonie is thinking"
                  className="moonie-bubble inline-flex origin-bottom-left items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3.5"
                >
                  <span className="moonie-dot h-2 w-2 rounded-full bg-purple-300" style={{ animationDelay: "0ms" }} />
                  <span className="moonie-dot h-2 w-2 rounded-full bg-purple-300" style={{ animationDelay: "150ms" }} />
                  <span className="moonie-dot h-2 w-2 rounded-full bg-purple-300" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}

            {error && (
              <div className="moonie-bubble rounded-control border border-purple-300/40 bg-surface px-4 py-3 text-xs text-haze">
                {error}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2.5 border-t border-line bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              enterKeyHint="send"
              placeholder="Chat with Moonie or ask about MoonPay..."
              className="input flex-1"
              disabled={loading}
            />
            <Button type="submit" size="md" disabled={loading || !input.trim()}>
              Send
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
