import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { slugify } from "@/lib/localStore";
import type { DeviceType } from "@/types";

const BUCKET = (import.meta.env.VITE_SUPABASE_BUCKET as string | undefined)?.trim() || "wallpapers";

export interface InspectedImage {
  width: number;
  height: number;
  resolution: string;
  aspectRatio: string;
  deviceType: DeviceType;
  suggestedTitle: string;
}

export interface UploadedWallpaperAssets {
  imageUrl: string;
  downloadUrl: string;
  previewBytes: number;
  originalBytes: number;
}

const KNOWN_RATIOS: Array<{ label: string; value: number }> = [
  { label: "9:20", value: 9 / 20 },
  { label: "9:19.5", value: 9 / 19.5 },
  { label: "9:16", value: 9 / 16 },
  { label: "3:4", value: 3 / 4 },
  { label: "1:1", value: 1 },
  { label: "4:3", value: 4 / 3 },
  { label: "16:10", value: 16 / 10 },
  { label: "16:9", value: 16 / 9 },
  { label: "21:9", value: 21 / 9 },
];

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function detectAspectRatio(width: number, height: number): string {
  const ratio = width / height;
  for (const candidate of KNOWN_RATIOS) {
    if (Math.abs(ratio - candidate.value) / candidate.value <= 0.03) {
      return candidate.label;
    }
  }
  const divisor = gcd(width, height);
  return `${Math.round(width / divisor)}:${Math.round(height / divisor)}`;
}

function titleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  if (!base) return "";
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read this image file."));
    img.src = src;
  });
}

export async function inspectImageFile(file: File): Promise<InspectedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const width = img.naturalWidth || 1920;
    const height = img.naturalHeight || 1080;
    return {
      width,
      height,
      resolution: `${width}x${height}`,
      aspectRatio: detectAspectRatio(width, height),
      deviceType: height > width ? "mobile" : "pc",
      suggestedTitle: titleFromFilename(file.name),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function createWebpPreviewBlob(file: File, maxEdge = 1400): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetW, targetH);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.84)
    );
    return webpBlob && webpBlob.size < file.size ? webpBlob : file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function uploadWallpaperAssets(
  file: File,
  rawName: string
): Promise<UploadedWallpaperAssets> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY or paste URLs below.");
  }

  const safeSlug = slugify(rawName || file.name.replace(/\.[^.]+$/, "")) || "wallpaper";
  const stamp = Date.now();
  const originalExt = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";

  const previewBlob = await createWebpPreviewBlob(file);
  const previewExt = previewBlob.type === "image/webp" ? "webp" : originalExt;

  const previewPath = `previews/${stamp}-${safeSlug}.${previewExt}`;
  const originalPath = `originals/${stamp}-${safeSlug}.${originalExt}`;

  const [previewUpload, originalUpload] = await Promise.all([
    supabase.storage.from(BUCKET).upload(previewPath, previewBlob, {
      contentType: previewBlob.type || file.type,
      cacheControl: "31536000",
      upsert: false,
    }),
    supabase.storage.from(BUCKET).upload(originalPath, file, {
      contentType: file.type || "application/octet-stream",
      cacheControl: "31536000",
      upsert: false,
    }),
  ]);

  if (previewUpload.error) {
    throw new Error(`Preview upload failed: ${previewUpload.error.message}`);
  }
  if (originalUpload.error) {
    throw new Error(`Original upload failed: ${originalUpload.error.message}`);
  }

  const { data: previewPublic } = supabase.storage.from(BUCKET).getPublicUrl(previewPath);
  const { data: originalPublic } = supabase.storage.from(BUCKET).getPublicUrl(originalPath);

  return {
    imageUrl: previewPublic.publicUrl,
    downloadUrl: originalPublic.publicUrl,
    previewBytes: previewBlob.size,
    originalBytes: file.size,
  };
}
