import { useEffect, useState } from "react";
import { ImageOffIcon } from "@/components/ui/Icons";

interface WallpaperImageProps {
  src: string;
  alt: string;
  aspect: "landscape" | "portrait" | "square" | "wide";
  className?: string;
  imgClassName?: string;
  loading?: "lazy" | "eager";
}

const aspectClass: Record<WallpaperImageProps["aspect"], string> = {
  landscape: "aspect-[16/9]",
  portrait: "aspect-[9/16]",
  square: "aspect-square",
  wide: "aspect-[4/3]",
};

export function WallpaperImage({
  src,
  alt,
  aspect,
  className = "",
  imgClassName = "",
  loading = "lazy",
}: WallpaperImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
    setLoaded(false);
  }, [src]);

  function handleError() {
    if (attempt < 1) {
      setAttempt((a) => a + 1);
    } else {
      setFailed(true);
    }
  }

  const resolvedSrc = attempt === 0 ? src : `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}`;

  return (
    <div className={`relative overflow-hidden bg-surface ${aspectClass[aspect]} ${className}`}>
      {!failed && (
        <img
          key={`${src}-${attempt}`}
          src={resolvedSrc}
          alt={alt}
          loading={loading}
          onError={handleError}
          onLoad={() => setLoaded(true)}
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          } ${imgClassName}`}
        />
      )}

      {(!loaded || failed) && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface transition-opacity duration-200 ${
            failed ? "opacity-100" : loaded ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          {failed && (
            <>
              <ImageOffIcon size={24} className="text-muted" />
              <span className="text-xs text-muted">Preview unavailable</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
