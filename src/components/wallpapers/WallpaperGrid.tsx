import { useEffect, useRef, useState } from "react";
import type { Wallpaper } from "@/types";
import { WallpaperCard } from "@/components/wallpapers/WallpaperCard";
import { WallpaperPreviewModal } from "@/components/wallpapers/WallpaperPreviewModal";
import { SkeletonCard } from "@/components/wallpapers/SkeletonCard";
import { EmptyState } from "@/components/ui/EmptyState";

interface WallpaperGridProps {
  wallpapers: Wallpaper[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  skeletonCount?: number;
}

const WAVE_DELAYS_MS = [0, 35, 65, 90, 110, 125];

export function WallpaperGrid({
  wallpapers,
  loading,
  emptyTitle = "Nothing here yet.",
  emptyDescription = "New wallpapers are landing soon.",
  skeletonCount = 8,
}: WallpaperGridProps) {
  const [preview, setPreview] = useState<Wallpaper | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [toastOpen, setToastOpen] = useState(false);

  const hasMountedWaveRef = useRef(false);
  const [playWave, setPlayWave] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!loading && wallpapers.length > 0 && !hasMountedWaveRef.current) {
      hasMountedWaveRef.current = true;
      setPlayWave(true);
    }
  }, [loading, wallpapers.length]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleDownloaded = (title: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToastText(`Saved "${title}"`);
    requestAnimationFrame(() => setToastOpen(true));
    toastTimerRef.current = window.setTimeout(() => {
      setToastOpen(false);
    }, 2200);
  };

  if (loading) {
    return (
      <div className="columns-2 gap-3 sm:gap-4 lg:columns-3 xl:columns-4 [&>*]:mb-3 sm:[&>*]:mb-4 [&>*]:break-inside-avoid">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <SkeletonCard key={i} portrait={i % 3 === 0} />
        ))}
      </div>
    );
  }

  if (!wallpapers.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      <div className="columns-2 gap-3 sm:gap-4 lg:columns-3 xl:columns-4 [&>*]:mb-3 sm:[&>*]:mb-4 [&>*]:break-inside-avoid">
        {wallpapers.map((wallpaper, index) => (
          <WallpaperCard
            key={wallpaper.id}
            wallpaper={wallpaper}
            onPreview={setPreview}
            onDownloaded={handleDownloaded}
            enterDelayMs={
              playWave
                ? WAVE_DELAYS_MS[Math.min(index, WAVE_DELAYS_MS.length - 1)]
                : undefined
            }
          />
        ))}
      </div>

      <WallpaperPreviewModal
        wallpaper={preview}
        onClose={() => setPreview(null)}
        onDownloaded={handleDownloaded}
      />

      {toastText && (
        <div
          role="status"
          aria-live="polite"
          data-open={toastOpen ? "true" : "false"}
          className="toast-pill pointer-events-none fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex items-center gap-2 rounded-full border border-line bg-elevated px-4 py-2.5 text-xs font-medium text-ink shadow-xl"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#b79cff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
          <span>{toastText}</span>
        </div>
      )}
    </>
  );
}
