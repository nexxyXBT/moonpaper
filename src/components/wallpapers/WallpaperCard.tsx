import { Link } from "react-router-dom";
import type { MouseEvent } from "react";
import type { Wallpaper } from "@/types";
import { WallpaperImage } from "@/components/ui/WallpaperImage";
import { DownloadIcon } from "@/components/ui/Icons";

export function WallpaperCard({ wallpaper }: { wallpaper: Wallpaper }) {
  const isPortrait = wallpaper.device_type === "mobile";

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
  };

  return (
    <Link
      to={`/wallpaper/${wallpaper.slug}`}
      className="group block overflow-hidden rounded-card border border-line bg-elevated transition-colors duration-150 hover:border-purple-300"
    >
      <WallpaperImage
        src={wallpaper.image_url}
        alt={wallpaper.title}
        aspect={isPortrait ? "portrait" : "landscape"}
        className="rounded-none"
        imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />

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
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-control border border-line bg-surface text-ink transition-colors duration-150 hover:border-purple-core hover:bg-purple-core hover:text-white"
        >
          <DownloadIcon size={15} />
        </button>
      </div>
    </Link>
  );
}
