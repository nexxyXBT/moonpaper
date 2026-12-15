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

function splitIntoChunks(text: string): string[] {
  const clean = text.replace(/[*_`#>-]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const chunks: string[] = [];
  for (const raw of sentences) {
    const s = raw.trim();
    if (!s) continue;
    if (chunks.length > 0 && chunks.length >= 2 && chunks[chunks.length - 1].length + s.length < 180) {
      chunks[chunks.length - 1] += " " + s;
    } else {
      chunks.push(s);
    }
  }
  return chunks;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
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
  const historyRef = useRef<VoiceHistoryItem[]>(history);
  const activeRef = useRef(false);
  const mutedRef = useRef(false);
  const sendingRef = useRef(false);
  const playbackIdRef = useRef(0);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const micRafRef = useRef<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const speakRafRef = useRef<number>(0);

  historyRef.current = history;
  mutedRef.current = muted;

  const stopRecording = (discard = true) => {
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = 0;
    }
    const rec = recorderRef.current;
    if (rec) {
      if (discard) {
        rec.ondataavailable = null;
        rec.onstop = null;
      }
      if (rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      recorderRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (orbRef.current) {
      orbRef.current.style.transform = "scale(1)";
    }
  };

  const stopPlayback = () => {
    playbackIdRef.current += 1;
    if (speakRafRef.current) {
      cancelAnimationFrame(speakRafRef.current);
      speakRafRef.current = 0;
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
    stopRecording(true);
    stopPlayback();
  };

  const getAudioContext = async (): Promise<AudioContext> => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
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
          const ctx = await getAudioContext();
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
            speakRafRef.current = requestAnimationFrame(tick);
          };
          speakRafRef.current = requestAnimationFrame(tick);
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

  const processRecordedAudio = async (blob: Blob, mimeType: string) => {
    if (!activeRef.current || sendingRef.current) return;
    sendingRef.current = true;
    setReplyText("");
    setState("thinking");
    setError(null);

    try {
      const base64 = await blobToBase64(blob);
      if (!activeRef.current) return;

      const sttRes = await fetch("/api/moonie-stt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio: base64, mimeType }),
      });
      const sttData = (await sttRes.json()) as { transcript?: string; error?: string };
      if (!sttRes.ok) throw new Error(sttData.error || "Could not transcribe audio.");

      const clean = (sttData.transcript || "").trim();
      if (!clean) {
        sendingRef.current = false;
        if (activeRef.current && !mutedRef.current) {
          void startListening();
        } else {
          setState("paused");
        }
        return;
      }

      setTranscript(clean);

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
      await speakWithDeepgram(answer, () => {
        sendingRef.current = false;
        if (activeRef.current && !mutedRef.current) {
          void startListening();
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

  const startListening = async () => {
    if (!activeRef.current || mutedRef.current || sendingRef.current) return;
    stopRecording(true);

    setError(null);
    setState("listening");
    setTranscript("");
    setReplyText("");

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Microphone recording isn't supported in this browser.");
      setState("paused");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!activeRef.current || mutedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const mimeType = pickRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const recorded = new Blob(chunks, { type: finalType });
        stopRecording(true);
        if (activeRef.current && !mutedRef.current && recorded.size > 500) {
          void processRecordedAudio(recorded, finalType.split(";")[0]);
        } else if (activeRef.current && !mutedRef.current && !sendingRef.current) {
          void startListening();
        }
      };

      recorder.start();

      // Web Audio VAD (silence detection) + live orb reactivity
      const ctx = await getAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let heardSpeech = false;
      let silenceStart = 0;
      const SPEECH_THRESHOLD = 16;
      const SILENCE_MS = 1100;

      const monitor = () => {
        if (!activeRef.current || recorderRef.current !== recorder || recorder.state !== "recording") {
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;

        const scale = 1 + Math.min(avg / 130, 0.22);
        if (orbRef.current) {
          orbRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        }

        const now = performance.now();
        if (avg > SPEECH_THRESHOLD) {
          heardSpeech = true;
          silenceStart = 0;
        } else if (heardSpeech) {
          if (!silenceStart) silenceStart = now;
          if (now - silenceStart > SILENCE_MS) {
            try {
              recorder.stop();
            } catch {
              // ignore
            }
            return;
          }
        }

        micRafRef.current = requestAnimationFrame(monitor);
      };
      micRafRef.current = requestAnimationFrame(monitor);
    } catch {
      setError("Microphone permission denied. Allow mic access in your browser settings.");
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

    void getAudioContext().catch(() => {});
    void startListening();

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
      stopRecording(true);
      setState("paused");
    } else {
      void startListening();
    }
  };

  const handleOrbTap = () => {
    if (state === "listening") {
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    } else if (state === "speaking") {
      stopPlayback();
      sendingRef.current = false;
      void startListening();
    } else if (state === "paused") {
      setMuted(false);
      mutedRef.current = false;
      void startListening();
    }
  };

  const statusLabel =
    state === "listening"
      ? "Listening · Tap orb to send"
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
          <div ref={orbRef} data-state={state} className="moonie-live-orb">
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
          ) : state === "thinking" && transcript ? (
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
