import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { CSSProperties, MouseEvent } from "react";
import type { Wallpaper } from "@/types";
import { WallpaperImage } from "@/components/ui/WallpaperImage";
import { DownloadIcon } from "@/components/ui/Icons";

interface WallpaperCardProps {
  wallpaper: Wallpaper;
  onPreview?: (wallpaper: Wallpaper) => void;
  onDownloaded?: (title: string) => void;
  enterDelayMs?: number;
}

export function WallpaperCard({
  wallpaper,
  onPreview,
  onDownloaded,
  enterDelayMs,
}: WallpaperCardProps) {
  const isPortrait = wallpaper.device_type === "mobile";
  const [downloaded, setDownloaded] = useState(false);
  const cardRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof CSS !== "undefined" && CSS.supports("animation-timeline", "view()")) return;

    const el = cardRef.current;
    const img = el?.querySelector<HTMLImageElement>(".wallpaper-card-img");
    if (!el || !img) return;

    let visible = false;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (!visible) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
      const offset = (progress - 0.5) * 8;
      img.style.translate = `0 ${offset.toFixed(2)}%`;
    };

    const onScroll = () => {
      if (visible && !rafId) rafId = window.requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) onScroll();
      },
      { rootMargin: "80px 0px" }
    );

    observer.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      img.style.translate = "";
    };
  }, []);

  const handleDownload = async (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      const response = await fetch(wallpaper.download_url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${wallpaper.slug || wallpaper.title}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(wallpaper.download_url, "_blank");
    }

    setDownloaded(true);
    onDownloaded?.(wallpaper.title);
    window.setTimeout(() => setDownloaded(false), 1500);
  };

  const handleCardClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onPreview || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onPreview(wallpaper);
  };

  const style =
    enterDelayMs !== undefined
      ? ({ "--enter-delay": `${enterDelayMs}ms` } as CSSProperties)
      : undefined;

  return (
    <Link
      ref={cardRef}
      to={`/wallpaper/${wallpaper.slug}`}
      onClick={handleCardClick}
      style={style}
      className={`wallpaper-card group relative block overflow-hidden rounded-card bg-elevated ${
        enterDelayMs !== undefined ? "card-enter" : ""
      }`}
    >
      <WallpaperImage
        src={wallpaper.image_url}
        alt={wallpaper.title}
        aspect={isPortrait ? "portrait" : "landscape"}
        className="rounded-none"
        imgClassName="wallpaper-card-img"
      />

      {/* Flat obsidian scrim flush at bottom inside the frame */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-[#09090B]/82 px-3 py-2.5 backdrop-blur-sm">
        <div className="min-w-0">
          <p className="truncate font-display text-xs font-semibold text-ink sm:text-sm">
            {wallpaper.title}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted tabular">
            {wallpaper.resolution}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          aria-label={`Download ${wallpaper.title}`}
          className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[transform,background-color,color] duration-150 [transition-timing-function:var(--ease-out)] active:scale-[0.95] ${
            downloaded
              ? "bg-purple-core text-white"
              : "bg-surface/90 text-ink hover:bg-purple-core hover:text-white"
          }`}
        >
          {downloaded ? (
            <svg
              className="check-pop"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
          ) : (
            <DownloadIcon size={14} />
          )}
        </button>
      </div>
    </Link>
  );
}
