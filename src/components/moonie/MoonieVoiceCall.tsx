import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/ui/Icons";

export interface VoiceHistoryItem {
  role: "user" | "model";
  text: string;
}

interface MoonieVoiceCallProps {
  open: boolean;
  onClose: () => void;
  history: VoiceHistoryItem[];
  onExchange: (userText: string, modelText: string) => void;
}

type VoiceState = "listening" | "thinking" | "speaking" | "paused";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function splitIntoChunks(text: string): string[] {
  const clean = text.replace(/[*_`#>-]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const chunks: string[] = [];
  for (const raw of sentences) {
    const s = raw.trim();
    if (!s) continue;
    // Keep the first chunk short for fast time-to-first-audio
    if (chunks.length > 0 && chunks.length >= 2 && chunks[chunks.length - 1].length + s.length < 180) {
      chunks[chunks.length - 1] += " " + s;
    } else {
      chunks.push(s);
    }
  }
  return chunks;
}

export function MoonieVoiceCall({
  open,
  onClose,
  history,
  onExchange,
}: MoonieVoiceCallProps) {
  const [state, setState] = useState<VoiceState>("listening");
  const [transcript, setTranscript] = useState("");
  const [replyText, setReplyText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const orbRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const historyRef = useRef<VoiceHistoryItem[]>(history);
  const activeRef = useRef(false);
  const mutedRef = useRef(false);
  const latestTextRef = useRef("");
  const sendingRef = useRef(false);
  const playbackIdRef = useRef(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  historyRef.current = history;
  mutedRef.current = muted;

  const stopPlayback = () => {
    playbackIdRef.current += 1;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioRef.current) {
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (orbRef.current) {
      orbRef.current.style.transform = "scale(1)";
    }
  };

  const stopAll = () => {
    activeRef.current = false;
    sendingRef.current = false;
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    stopPlayback();
  };

  const fallbackSpeak = (text: string, onStart: () => void, onDone: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onStart();
      onDone();
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*_`#>-]/g, "").trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 1.02;
    utter.onstart = () => {
      if (activeRef.current) onStart();
    };
    utter.onend = () => {
      if (activeRef.current) onDone();
    };
    utter.onerror = () => {
      if (activeRef.current) onDone();
    };
    window.speechSynthesis.speak(utter);
  };

  const fetchVoiceBlob = async (chunk: string): Promise<Blob | null> => {
    try {
      const res = await fetch("/api/moonie-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: chunk }),
      });
      if (!res.ok) return null;
      return await res.blob();
    } catch {
      return null;
    }
  };

  const playBlob = (blob: Blob, runId: number, onStart?: () => void): Promise<void> =>
    new Promise((resolve) => {
      if (!activeRef.current || playbackIdRef.current !== runId) {
        resolve();
        return;
      }

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }

      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;

      const audio = new Audio(url);
      audio.crossOrigin = "anonymous";
      audioRef.current = audio;

      const attachVisualizer = async () => {
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
            audioCtxRef.current = new AudioCtx();
          }
          const ctx = audioCtxRef.current;
          if (ctx.state === "suspended") await ctx.resume();

          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          analyser.connect(ctx.destination);

          const bins = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (
              !activeRef.current ||
              playbackIdRef.current !== runId ||
              !audioRef.current ||
              audioRef.current.paused
            ) {
              if (orbRef.current) orbRef.current.style.transform = "scale(1)";
              return;
            }
            analyser.getByteFrequencyData(bins);
            let sum = 0;
            for (let i = 0; i < bins.length; i++) sum += bins[i];
            const avg = sum / bins.length;
            const scale = 1 + Math.min(avg / 140, 0.24);
            if (orbRef.current) {
              orbRef.current.style.transform = `scale(${scale.toFixed(3)})`;
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        } catch {
          // Audio still plays cleanly without analyser
        }
      };

      audio.onplay = () => {
        if (playbackIdRef.current === runId) {
          onStart?.();
          void attachVisualizer();
        }
      };
      audio.onended = () => resolve();
      audio.onerror = () => resolve();

      audio.play().catch(() => resolve());
    });

  const speakWithDeepgram = async (fullText: string, onDone: () => void) => {
    stopPlayback();
    const runId = playbackIdRef.current;
    const chunks = splitIntoChunks(fullText);
    if (chunks.length === 0) {
      onDone();
      return;
    }

    // Kick off all chunk fetches in parallel so chunk 2+ are ready before chunk 1 ends
    const blobPromises = chunks.map((chunk) => fetchVoiceBlob(chunk));
    const firstBlob = await blobPromises[0];

    if (!activeRef.current || playbackIdRef.current !== runId) return;

    if (!firstBlob) {
      fallbackSpeak(
        fullText,
        () => {
          setState("speaking");
          setReplyText(fullText);
        },
        onDone
      );
      return;
    }

    for (let i = 0; i < blobPromises.length; i++) {
      if (!activeRef.current || playbackIdRef.current !== runId) return;
      const blob = i === 0 ? firstBlob : await blobPromises[i];
      if (!blob || !activeRef.current || playbackIdRef.current !== runId) continue;

      await playBlob(blob, runId, () => {
        if (i === 0) {
          setState("speaking");
          setReplyText(fullText);
        }
      });
    }

    if (activeRef.current && playbackIdRef.current === runId) {
      stopPlayback();
      onDone();
    }
  };

  const sendToMoonie = async (spoken: string) => {
    const clean = spoken.trim();
    if (!clean || sendingRef.current || !activeRef.current) return;

    sendingRef.current = true;
    setReplyText("");
    setState("thinking");
    setError(null);

    try {
      const nextHistory: VoiceHistoryItem[] = [
        ...historyRef.current,
        { role: "user", text: clean },
      ];
      const res = await fetch("/api/moonie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextHistory, mode: "voice" }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Moonie couldn't respond.");

      const answer = data.reply || "Hey, what's on your mind?";
      onExchange(clean, answer);

      if (!activeRef.current) return;
      // Stay in "thinking" until audio.onplay fires so text and voice start together
      await speakWithDeepgram(answer, () => {
        sendingRef.current = false;
        if (activeRef.current && !mutedRef.current) {
          startListening();
        } else {
          setState("paused");
        }
      });
    } catch (err) {
      sendingRef.current = false;
      setError(err instanceof Error ? err.message : "Connection error.");
      setState("paused");
    }
  };

  const startListening = () => {
    if (!activeRef.current || mutedRef.current || sendingRef.current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("Voice recognition isn't supported in this browser. Try Chrome on Android or desktop.");
      setState("paused");
      return;
    }

    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }

    setError(null);
    setState("listening");
    setTranscript("");
    setReplyText("");
    latestTextRef.current = "";

    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    recRef.current = rec;

    rec.onresult = (e) => {
      let combined = "";
      for (let i = 0; i < e.results.length; i++) {
        combined += e.results[i][0].transcript;
      }
      const clean = combined.trim();
      latestTextRef.current = clean;
      setTranscript(clean);
    };

    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      if (e.error === "not-allowed") {
        setError("Microphone permission denied. Allow mic access in Chrome site settings.");
      } else if (e.error === "audio-capture") {
        setError("No microphone detected or another app is using it.");
      } else {
        setError(`Voice error: ${e.error}. Tap the orb to retry.`);
      }
      setState("paused");
    };

    rec.onend = () => {
      if (!activeRef.current || sendingRef.current) return;
      const captured = latestTextRef.current.trim();
      if (captured) {
        void sendToMoonie(captured);
      } else if (!mutedRef.current) {
        setTimeout(() => {
          if (activeRef.current && !mutedRef.current && !sendingRef.current) {
            startListening();
          }
        }, 350);
      }
    };

    try {
      rec.start();
    } catch {
      setState("paused");
    }
  };

  useEffect(() => {
    if (!open) {
      stopAll();
      return;
    }
    activeRef.current = true;
    sendingRef.current = false;
    setMuted(false);
    setReplyText("");
    setTranscript("");
    setError(null);

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume();
      }
    } catch {
      // ignore
    }

    startListening();

    return () => {
      stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    if (next) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setState("paused");
    } else {
      startListening();
    }
  };

  const handleOrbTap = () => {
    if (state === "listening") {
      if (latestTextRef.current.trim()) {
        try {
          recRef.current?.stop();
        } catch {
          // ignore
        }
      }
    } else if (state === "speaking") {
      stopPlayback();
      sendingRef.current = false;
      startListening();
    } else if (state === "paused") {
      setMuted(false);
      mutedRef.current = false;
      startListening();
    }
  };

  const statusLabel =
    state === "listening"
      ? transcript
        ? "Listening · Tap orb to send"
        : "Listening..."
      : state === "thinking"
        ? "Moonie is thinking..."
        : state === "speaking"
          ? "Moonie is speaking · Tap orb to interrupt"
          : muted
            ? "Mic muted"
            : "Tap orb to talk";

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#09090B] px-6 py-8 text-ink">
      <div className="flex w-full max-w-md items-center justify-between">
        <span className="font-display text-sm font-semibold text-purple-300">
          Moonie Live
        </span>
        <button
          type="button"
          aria-label="End voice call"
          onClick={onClose}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-elevated text-ink"
        >
          <CloseIcon size={16} />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <button
          type="button"
          onClick={handleOrbTap}
          aria-label="Interact with Moonie voice orb"
          className="cursor-pointer rounded-full focus:outline-none"
        >
          <div
            ref={orbRef}
            data-state={state}
            style={{
              transform: state === "listening" && transcript ? "scale(1.08)" : undefined,
            }}
            className="moonie-live-orb"
          >
            <div className="moonie-live-aura" />
            <svg
              className="moonie-live-rings"
              viewBox="0 0 240 240"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="moonieRibbonA" x1="20" y1="210" x2="220" y2="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.75" />
                  <stop offset="50%" stopColor="#C4B5FD" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#7C4DFF" stopOpacity="0.45" />
                </linearGradient>
                <linearGradient id="moonieRibbonB" x1="210" y1="210" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.15" />
                  <stop offset="50%" stopColor="#E9D5FF" stopOpacity="0.75" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
                </linearGradient>
              </defs>

              <g className="moonie-ring-cw">
                <ellipse
                  cx="116"
                  cy="124"
                  rx="94"
                  ry="58"
                  transform="rotate(-38 116 124)"
                  stroke="url(#moonieRibbonA)"
                  strokeWidth="1.4"
                  opacity="0.7"
                />
                <ellipse
                  cx="120"
                  cy="120"
                  rx="106"
                  ry="68"
                  transform="rotate(-42 120 120)"
                  stroke="url(#moonieRibbonB)"
                  strokeWidth="0.9"
                  opacity="0.45"
                />
                <circle cx="192" cy="96" r="2" fill="#E9D5FF" opacity="0.85" />
                <circle cx="52" cy="186" r="1.6" fill="#7DD3FC" opacity="0.8" />
              </g>

              <g className="moonie-ring-ccw">
                <ellipse
                  cx="122"
                  cy="118"
                  rx="84"
                  ry="46"
                  transform="rotate(-32 122 118)"
                  stroke="url(#moonieRibbonB)"
                  strokeWidth="1.2"
                  opacity="0.55"
                />
                <circle cx="114" cy="48" r="1.8" fill="#C4B5FD" opacity="0.75" />
                <circle cx="182" cy="158" r="1.4" fill="#A78BFA" opacity="0.7" />
              </g>
            </svg>
            <div className="moonie-orb-main" />
            <div className="moonie-orb-sat" />
          </div>
        </button>

        <p className="mt-10 text-sm font-medium text-muted">{statusLabel}</p>

        <div className="mt-4 max-h-36 min-h-[72px] max-w-md overflow-y-auto px-2">
          {error ? (
            <p className="text-sm text-purple-300">{error}</p>
          ) : (state === "listening" || state === "thinking") && transcript ? (
            <p className="text-base leading-relaxed text-ink">"{transcript}"</p>
          ) : state === "speaking" && replyText ? (
            <p className="text-sm leading-relaxed text-haze">{replyText}</p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-4 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={toggleMute}
          className={`flex h-14 cursor-pointer items-center justify-center rounded-full border px-6 text-sm font-medium transition-colors ${
            muted
              ? "border-purple-300 bg-surface text-purple-300"
              : "border-line bg-elevated text-ink"
          }`}
        >
          {muted ? "Unmute" : "Mute"}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="flex h-14 cursor-pointer items-center justify-center rounded-full bg-purple-core px-7 text-sm font-medium text-white transition-colors hover:bg-purple-600"
        >
          End call
        </button>
      </div>
    </div>,
    document.body
  );
}
