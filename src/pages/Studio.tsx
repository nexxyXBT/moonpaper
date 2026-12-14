import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DownloadIcon } from "@/components/ui/Icons";
import { Spinner } from "@/components/ui/Loader";
import { createWallpaper } from "@/services/wallpapers.service";

type Mode = "wallpaper" | "meme";

const WALLPAPER_RATIOS = [
  { value: "16:9", label: "Desktop 16:9", res: "3840x2160", device: "pc" as const },
  { value: "9:16", label: "Mobile 9:16", res: "1440x3120", device: "mobile" as const },
  { value: "21:9", label: "Ultrawide 21:9", res: "5120x2160", device: "pc" as const },
];

const MEME_RATIOS = [
  { value: "1:1", label: "Square 1:1" },
  { value: "4:5", label: "Portrait 4:5" },
];

const STYLES = [
  { id: "moonpay-editorial", label: "MoonPay Editorial" },
  { id: "obsidian-3d", label: "Obsidian 3D" },
  { id: "amoled-pure", label: "AMOLED Black" },
  { id: "cyber-grid", label: "Wireframe Grid" },
  { id: "retro-crypto", label: "Print Poster" },
];

const STARTER_PROMPTS: Record<Mode, string[]> = {
  wallpaper: [
    "A matte black lunar crescent eclipsing a sharp violet ring over a calm horizon",
    "Minimal obsidian monoliths arranged in a geometric orbit with crisp violet rim light",
    "Deep AMOLED black lock screen with a single clean violet crystal sphere at the center",
  ],
  meme: [
    "An AI agent wearing sunglasses calmly buying SOL with MoonPay Balance while humans panic at gas fees",
    "A sleeping developer waking up to see their autonomous MoonPay Agent executed the dip buy perfectly",
    "Two astronauts looking at Earth realizing crypto on-ramps work in 30 seconds now",
  ],
};

export function Studio() {
  const [mode, setMode] = useState<Mode>("wallpaper");
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [style, setStyle] = useState("moonpay-editorial");
  const [topText, setTopText] = useState("");
  const [bottomText, setBottomText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setAspectRatio(next === "wallpaper" ? "16:9" : "1:1");
    setError(null);
    setSavedNotice(null);
  }

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || loading) return;

    setLoading(true);
    setError(null);
    setSavedNotice(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          prompt,
          aspectRatio,
          style,
          topText: mode === "meme" ? topText : "",
          bottomText: mode === "meme" ? bottomText : "",
        }),
      });
      const raw = await res.text();
      let data: any = {};
      try { data = JSON.parse(raw); } catch { throw new Error(raw.slice(0, 180) || 'Server returned an invalid response.'); }
      if (!res.ok) throw new Error(data.error || "Generation failed.");
      setResultUrl(data.imageDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate image.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!resultUrl) return;
    const link = document.createElement("a");
    link.href = resultUrl;
    link.download = `moonpaper-${mode}-${Date.now()}.png`;
    link.click();
  }

  async function handleSaveToArchive() {
    if (!resultUrl || mode !== "wallpaper") return;
    const preset = WALLPAPER_RATIOS.find((r) => r.value === aspectRatio) ?? WALLPAPER_RATIOS[0];
    await createWallpaper({
      title: prompt.trim().slice(0, 48) || "Studio Creation",
      slug: "",
      description: prompt.trim(),
      image_url: resultUrl,
      download_url: resultUrl,
      device_type: preset.device,
      category: "crypto-web3",
      resolution: preset.res,
      aspect_ratio: preset.value,
      tags: ["studio", "gemini", "moonpay"],
      featured: false,
      published: true,
    });
    setSavedNotice("Added to your session archive.");
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink sm:text-5xl">Create Studio</h1>
          <p className="mt-2 max-w-xl text-base text-haze">
            Generate 2K wallpapers for desktop and mobile, or build MoonPay and crypto memes with Gemini.
          </p>
        </div>

        <div className="inline-flex rounded-control border border-line bg-elevated p-1">
          <button
            type="button"
            onClick={() => switchMode("wallpaper")}
            className={`min-h-[40px] cursor-pointer rounded-control px-4 text-sm font-medium transition-colors ${
              mode === "wallpaper" ? "bg-purple-core text-white" : "text-haze hover:text-ink"
            }`}
          >
            Wallpaper
          </button>
          <button
            type="button"
            onClick={() => switchMode("meme")}
            className={`min-h-[40px] cursor-pointer rounded-control px-4 text-sm font-medium transition-colors ${
              mode === "meme" ? "bg-purple-core text-white" : "text-haze hover:text-ink"
            }`}
          >
            Meme
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
        <form onSubmit={handleGenerate} className="space-y-5 rounded-card border border-line bg-elevated p-5 sm:p-6">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">
              {mode === "wallpaper" ? "Describe the wallpaper" : "Describe the meme scene"}
            </span>
            <textarea
              required
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === "wallpaper"
                  ? "Obsidian lunar horizon with a crisp violet eclipse..."
                  : "An AI agent casually paying for coffee with stablecoins..."
              }
              className="input resize-none"
            />
          </label>

          <div>
            <span className="mb-2 block text-xs font-medium text-muted">Quick ideas</span>
            <div className="flex flex-col gap-1.5">
              {STARTER_PROMPTS[mode].map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setPrompt(idea)}
                  className="cursor-pointer rounded-control border border-line bg-surface px-3 py-2 text-left text-xs text-haze transition-colors hover:border-purple-300 hover:text-ink"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {mode === "meme" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-haze">Top caption (optional)</span>
                <input
                  value={topText}
                  onChange={(e) => setTopText(e.target.value)}
                  placeholder="WHEN GAS FEES DROP"
                  className="input"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-haze">Bottom caption (optional)</span>
                <input
                  value={bottomText}
                  onChange={(e) => setBottomText(e.target.value)}
                  placeholder="0% FEE ON BALANCE"
                  className="input"
                />
              </label>
            </div>
          )}

          <div>
            <span className="mb-2 block text-sm font-medium text-ink">Format</span>
            <div className="flex flex-wrap gap-2">
              {(mode === "wallpaper" ? WALLPAPER_RATIOS : MEME_RATIOS).map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setAspectRatio(r.value)}
                  className={`min-h-[40px] cursor-pointer rounded-control border px-3.5 text-xs font-medium transition-colors ${
                    aspectRatio === r.value
                      ? "border-purple-core bg-purple-core text-white"
                      : "border-line bg-surface text-haze hover:border-purple-300 hover:text-ink"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {mode === "wallpaper" && (
            <div>
              <span className="mb-2 block text-sm font-medium text-ink">Art direction</span>
              <div className="flex flex-wrap gap-2">
                {STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`min-h-[38px] cursor-pointer rounded-control border px-3 text-xs font-medium transition-colors ${
                      style === s.id
                        ? "border-purple-300 bg-surface2 text-ink"
                        : "border-line bg-surface text-haze hover:text-ink"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-control border border-purple-300 bg-surface px-3.5 py-2.5 text-sm text-ink">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? (
              <>
                <Spinner size={16} /> Generating {mode}...
              </>
            ) : mode === "wallpaper" ? (
              "Generate wallpaper"
            ) : (
              "Generate meme"
            )}
          </Button>
        </form>

        <div className="flex flex-col rounded-card border border-line bg-elevated p-5 sm:p-6">
          <div className="flex min-h-[340px] flex-1 items-center justify-center overflow-hidden rounded-control border border-line bg-void p-4">
            {loading ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <Spinner size={28} />
                <p className="text-sm text-haze">Rendering with Gemini...</p>
              </div>
            ) : resultUrl ? (
              <img
                src={resultUrl}
                alt={prompt}
                className="max-h-[600px] w-auto max-w-full rounded-control object-contain"
              />
            ) : (
              <p className="max-w-xs text-center text-sm text-muted">
                Your generated {mode} appears here. Pick a starter prompt or write your own to render.
              </p>
            )}
          </div>

          {resultUrl && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={handleDownload}>
                  <DownloadIcon size={16} /> Download PNG
                </Button>
                {mode === "wallpaper" && (
                  <Button type="button" variant="secondary" onClick={handleSaveToArchive}>
                    Save to archive
                  </Button>
                )}
              </div>
              {savedNotice && <span className="text-xs text-purple-300">{savedNotice}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
