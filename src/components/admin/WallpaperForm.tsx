import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import type { Category, DeviceType, Wallpaper, WallpaperInput } from "@/types";
import { Button } from "@/components/ui/Button";
import { slugify } from "@/lib/localStore";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  formatBytes,
  inspectImageFile,
  uploadWallpaperAssets,
} from "@/lib/storage";

interface WallpaperFormProps {
  categories: Category[];
  initial?: Wallpaper;
  submitLabel: string;
  onSubmit: (input: WallpaperInput) => Promise<void>;
}

const emptyForm: WallpaperInput = {
  title: "",
  slug: "",
  description: "",
  image_url: "",
  download_url: "",
  device_type: "pc",
  category: "",
  resolution: "",
  aspect_ratio: "",
  tags: [],
  featured: false,
  published: true,
};

export function WallpaperForm({ categories, initial, submitLabel, onSubmit }: WallpaperFormProps) {
  const [form, setForm] = useState<WallpaperInput>(
    initial
      ? {
          title: initial.title,
          slug: initial.slug,
          description: initial.description,
          image_url: initial.image_url,
          download_url: initial.download_url,
          device_type: initial.device_type,
          category: initial.category,
          resolution: initial.resolution,
          aspect_ratio: initial.aspect_ratio,
          tags: initial.tags,
          featured: initial.featured,
          published: initial.published,
        }
      : emptyForm
  );
  const [tagsInput, setTagsInput] = useState(initial?.tags.join(", ") ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMeta, setUploadMeta] = useState<string | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [showManualUrls, setShowManualUrls] = useState(!isSupabaseConfigured || Boolean(initial));
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const relevantCategories = categories.filter(
    (c) => c.type === form.device_type || c.type === "both"
  );

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadMeta(null);

    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);

    try {
      const info = await inspectImageFile(file);
      const nextTitle = form.title.trim() || info.suggestedTitle;

      setForm((prev) => {
        const keepCategory = categories.some(
          (c) =>
            c.slug === prev.category &&
            (c.type === info.deviceType || c.type === "both")
        );
        return {
          ...prev,
          title: nextTitle,
          slug: prev.slug || slugify(nextTitle),
          resolution: info.resolution,
          aspect_ratio: info.aspectRatio,
          device_type: info.deviceType,
          category: keepCategory ? prev.category : "",
        };
      });

      setUploading(true);
      const uploaded = await uploadWallpaperAssets(file, nextTitle);

      setForm((prev) => ({
        ...prev,
        image_url: uploaded.imageUrl,
        download_url: uploaded.downloadUrl,
      }));
      setUploadMeta(
        `Uploaded · ${formatBytes(uploaded.previewBytes)} WebP preview + ${formatBytes(uploaded.originalBytes)} original`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setShowManualUrls(true);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (uploading) return;
    if (!form.image_url || !form.download_url) {
      setError("Upload an image file or paste both preview and download URLs first.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        ...form,
        slug: form.slug ? slugify(form.slug) : slugify(form.title),
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong saving this wallpaper.");
    } finally {
      setSaving(false);
    }
  }

  const activePreview = localPreviewUrl || form.image_url;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-control border border-white/20 bg-surface px-4 py-3 text-sm font-medium text-ink">
          {error}
        </div>
      )}

      {/* Direct device file picker + live preview */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-haze">Wallpaper file</span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif"
          onChange={handleFileChange}
          className="hidden"
        />

        {activePreview ? (
          <div className="overflow-hidden rounded-card border border-line bg-elevated">
            <div className="flex max-h-[340px] items-center justify-center bg-void p-4">
              <img
                src={activePreview}
                alt={form.title || "Wallpaper preview"}
                className="max-h-[300px] w-auto rounded-lg object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
              <div className="min-w-0 text-xs text-muted tabular">
                {uploading ? (
                  <span className="text-purple-300">Compressing preview &amp; uploading to storage...</span>
                ) : uploadMeta ? (
                  <span>{uploadMeta}</span>
                ) : (
                  <span>
                    {form.resolution || "Ready"} · {form.device_type === "mobile" ? "Mobile" : "Desktop"}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] cursor-pointer rounded-control border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-purple-300 active:scale-[0.97] disabled:opacity-40"
              >
                {uploading ? "Uploading..." : "Replace image"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[148px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-elevated px-4 py-6 text-center transition-colors duration-150 hover:border-purple-300 active:scale-[0.99] disabled:opacity-40"
          >
            <span className="font-display text-base font-semibold text-ink">
              {uploading ? "Uploading..." : "Tap to pick wallpaper from device"}
            </span>
            <span className="text-xs text-muted">
              PNG, JPG, or WebP · Auto-detects resolution, ratio, and Mobile vs. Desktop
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowManualUrls((v) => !v)}
          className="mt-2.5 cursor-pointer text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {showManualUrls ? "Hide manual URL fields" : "Or paste external image URLs"}
        </button>
      </div>

      {showManualUrls && (
        <div className="grid grid-cols-1 gap-4 rounded-card border border-line bg-elevated p-4 sm:grid-cols-2">
          <Field label="Preview URL">
            <input
              required
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              placeholder="https://..."
              className="input"
            />
          </Field>
          <Field label="Full-res download URL">
            <input
              required
              value={form.download_url}
              onChange={(e) => setForm({ ...form, download_url: e.target.value })}
              placeholder="https://..."
              className="input"
            />
          </Field>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Title">
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input"
          />
        </Field>
        <Field label="Slug (optional)">
          <input
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder={slugify(form.title) || "lunar-eclipse"}
            className="input"
          />
        </Field>
      </div>

      <Field label="Description">
        <textarea
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={3}
          className="input resize-none"
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Device type">
          <select
            value={form.device_type}
            onChange={(e) =>
              setForm({ ...form, device_type: e.target.value as DeviceType, category: "" })
            }
            className="input"
          >
            <option value="pc">Desktop</option>
            <option value="mobile">Mobile</option>
          </select>
        </Field>
        <Field label="Category">
          <select
            required
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="input"
          >
            <option value="">Select category</option>
            {relevantCategories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Resolution">
          <input
            required
            value={form.resolution}
            onChange={(e) => setForm({ ...form, resolution: e.target.value })}
            placeholder="3840x2160"
            className="input tabular"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Aspect ratio">
          <input
            required
            value={form.aspect_ratio}
            onChange={(e) => setForm({ ...form, aspect_ratio: e.target.value })}
            placeholder="16:9"
            className="input tabular"
          />
        </Field>
        <Field label="Tags (comma separated)">
          <input
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="space, dark, minimal"
            className="input"
          />
        </Field>
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-haze">
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(e) => setForm({ ...form, featured: e.target.checked })}
            className="h-4 w-4 rounded border-line bg-surface accent-purple-core"
          />
          Featured on homepage
        </label>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-haze">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => setForm({ ...form, published: e.target.checked })}
            className="h-4 w-4 rounded border-line bg-surface accent-purple-core"
          />
          Published
        </label>
      </div>

      <Button type="submit" disabled={saving || uploading} className="w-full sm:w-auto">
        {uploading ? "Uploading image..." : saving ? "Saving..." : submitLabel}
      </Button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-haze">{label}</span>
      {children}
    </label>
  );
}
