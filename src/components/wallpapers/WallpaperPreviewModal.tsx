import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Link } from "react-router-dom";
import type { Wallpaper } from "@/types";
import { Button } from "@/components/ui/Button";
import { DownloadIcon } from "@/components/ui/Icons";

interface WallpaperPreviewModalProps {
  wallpaper: Wallpaper | null;
  onClose: () => void;
  onDownloaded: (title: string) => void;
}

export function WallpaperPreviewModal({
  wallpaper,
  onClose,
  onDownloaded,
}: WallpaperPreviewModalProps) {
  const [rendered, setRendered] = useState<Wallpaper | null>(wallpaper);
  const [open, setOpen] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<{ y: number; time: number } | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (wallpaper) {
      setRendered(wallpaper);
      setDownloaded(false);
      setDragY(0);
      setDragging(false);
      const raf = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(raf);
    }

    setOpen(false);
    closeTimerRef.current = window.setTimeout(() => {
      setRendered(null);
    }, 320);

    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, [wallpaper]);

  useEffect(() => {
    if (!rendered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rendered, onClose]);

  if (!rendered) return null;

  const isPortrait = rendered.device_type === "mobile";

  const handleDownload = async () => {
    try {
      const response = await fetch(rendered.download_url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${rendered.slug || rendered.title}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(rendered.download_url, "_blank");
    }

    setDownloaded(true);
    onDownloaded(rendered.title);
    window.setTimeout(() => setDownloaded(false), 1500);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 640) return;
    dragStartRef.current = { y: e.clientY, time: performance.now() };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const delta = Math.max(0, e.clientY - dragStartRef.current.y);
    setDragY(delta);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const delta = Math.max(0, e.clientY - dragStartRef.current.y);
    const dt = Math.max(1, performance.now() - dragStartRef.current.time);
    const velocity = delta / dt;

    setDragging(false);
    dragStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already released
    }

    if (delta > 100 || velocity > 0.11) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={rendered.title}
    >
      <div
        data-open={open ? "true" : "false"}
        onClick={onClose}
        className="lightbox-backdrop fixed inset-0 bg-black/75 backdrop-blur-sm"
      />

      <div
        data-open={open ? "true" : "false"}
        data-dragging={dragging ? "true" : "false"}
        style={dragging && dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        className="lightbox-panel sheet-content relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:max-h-[88dvh] sm:max-w-3xl sm:rounded-card"
      >
        {/* Mobile swipe handle */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="drag-handle flex touch-pan-x items-center justify-center py-3 sm:hidden"
        >
          <span className="h-1.5 w-11 rounded-full bg-white/20" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-3 top-3 z-20 hidden h-9 w-9 cursor-pointer items-center justify-center rounded-control border border-line bg-void/80 text-ink transition-[transform,border-color] duration-150 [transition-timing-function:var(--ease-out)] hover:border-purple-300 active:scale-[0.97] sm:flex"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <div className="flex items-center justify-center bg-void/90 px-4 py-3 sm:p-6">
          <img
            src={rendered.image_url}
            alt={rendered.title}
            className={`w-auto rounded-lg object-contain ${
              isPortrait ? "max-h-[54dvh] sm:max-h-[62dvh]" : "max-h-[46dvh] w-full sm:max-h-[60dvh]"
            }`}
          />
        </div>

        <div className="flex flex-col gap-4 border-t border-line bg-elevated px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold text-ink">{rendered.title}</h2>
            <p className="mt-0.5 text-xs text-muted tabular">
              {rendered.resolution} — {rendered.device_type === "pc" ? "Desktop 4K" : "AMOLED Mobile"}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to={`/wallpaper/${rendered.slug}`} onClick={onClose} className="flex-1 sm:flex-initial">
              <Button variant="secondary" size="sm" className="w-full">
                Full details
              </Button>
            </Link>
            <Button onClick={handleDownload} size="sm" className="flex-1 sm:flex-initial">
              {downloaded ? (
                <span className="check-pop inline-flex items-center gap-1.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  Saved
                </span>
              ) : (
                <>
                  <DownloadIcon size={14} />
                  Download
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
