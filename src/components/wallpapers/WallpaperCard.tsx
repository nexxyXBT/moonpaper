import { useState } from "react";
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
      to={`/wallpaper/${wallpaper.slug}`}
      onClick={handleCardClick}
      style={style}
      className={`wallpaper-card group relative block overflow-hidden rounded-card border border-line bg-elevated ${
        enterDelayMs !== undefined ? "card-enter" : ""
      }`}
    >
      <div className="relative overflow-hidden">
        <WallpaperImage
          src={wallpaper.image_url}
          alt={wallpaper.title}
          aspect={isPortrait ? "portrait" : "landscape"}
          className="rounded-none"
          imgClassName="wallpaper-card-img"
        />
        <span className="wallpaper-preview-cue pointer-events-none absolute bottom-2.5 left-2.5 rounded-full border border-white/15 bg-void/80 px-2.5 py-1 text-[11px] font-medium text-ink backdrop-blur-sm">
          Quick preview
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-3.5 py-3">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-ink">{wallpaper.title}</p>
          <p className="mt-0.5 text-xs text-muted tabular">
            {wallpaper.resolution} — {wallpaper.device_type === "pc" ? "Desktop" : "Mobile"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          aria-label={`Download ${wallpaper.title}`}
          className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-control border transition-[transform,background-color,border-color,color] duration-150 [transition-timing-function:var(--ease-out)] active:scale-[0.97] ${
            downloaded
              ? "border-purple-core bg-purple-core text-white"
              : "border-line bg-surface text-ink hover:border-purple-core hover:bg-purple-core hover:text-white"
          }`}
        >
          {downloaded ? (
            <svg
              className="check-pop"
              width="15"
              height="15"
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
            <DownloadIcon size={15} />
          )}
        </button>
      </div>
    </Link>
  );
}
