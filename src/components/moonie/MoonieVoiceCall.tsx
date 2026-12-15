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

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  historyRef.current = history;
  mutedRef.current = muted;

  const stopPlayback = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioRef.current) {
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

  const fallbackSpeak = (text: string, onDone: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onDone();
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*_`#>-]/g, "").trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 1.02;
    utter.onend = () => {
      if (activeRef.current) onDone();
    };
    utter.onerror = () => {
      if (activeRef.current) onDone();
    };
    window.speechSynthesis.speak(utter);
  };

  const speakWithDeepgram = async (text: string, onDone: () => void) => {
    stopPlayback();
    try {
      const res = await fetch("/api/moonie-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!res.ok) {
        fallbackSpeak(text, onDone);
        return;
      }

      const blob = await res.blob();
      if (!activeRef.current) return;

      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;

      const audio = new Audio(url);
      audio.crossOrigin = "anonymous";
      audioRef.current = audio;

      // Wire output audio to orb scale via Web Audio AnalyserNode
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
          if (!activeRef.current || !audioRef.current || audioRef.current.paused) {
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
        // Audio still plays cleanly even if analyser isn't attached
      }

      audio.onended = () => {
        stopPlayback();
        if (activeRef.current) onDone();
      };
      audio.onerror = () => {
        stopPlayback();
        if (activeRef.current) onDone();
      };

      await audio.play();
    } catch {
      fallbackSpeak(text, onDone);
    }
  };

  const sendToMoonie = async (spoken: string) => {
    const clean = spoken.trim();
    if (!clean || sendingRef.current || !activeRef.current) return;

    sendingRef.current = true;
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
        body: JSON.stringify({ messages: nextHistory }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Moonie couldn't respond.");

      const answer = data.reply || "Hey, what's on your mind?";
      setReplyText(answer);
      onExchange(clean, answer);

      if (!activeRef.current) return;
      setState("speaking");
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

    // Pre-unlock AudioContext on open so mobile Chrome allows playback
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
            <div className="moonie-live-core" />
          </div>
        </button>

        <p className="mt-10 text-sm font-medium text-muted">{statusLabel}</p>

        <div className="mt-4 min-h-[72px] max-w-md px-2">
          {error ? (
            <p className="text-sm text-purple-300">{error}</p>
          ) : state === "listening" && transcript ? (
            <p className="text-base leading-relaxed text-ink">"{transcript}"</p>
          ) : replyText ? (
            <p className="line-clamp-3 text-sm leading-relaxed text-haze">
              {replyText}
            </p>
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
