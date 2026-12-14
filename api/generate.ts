import type { VercelRequest, VercelResponse } from "@vercel/node";

const RATIO_DIMENSIONS: Record<string, { w: number; h: number }> = {
  "16:9": { w: 1280, h: 720 },
  "9:16": { w: 720, h: 1280 },
  "1:1": { w: 1024, h: 1024 },
  "4:5": { w: 896, h: 1120 },
  "21:9": { w: 1344, h: 576 },
};

const STYLE_HINTS: Record<string, string> = {
  "moonpay-editorial":
    "Minimalist dark obsidian (#0B0716) and MoonPay violet (#7C4DFF) palette, crisp geometric lighting, museum-grade digital art, no text, no watermarks.",
  "obsidian-3d":
    "Matte black obsidian sculpture with sharp violet rim lighting, studio render, high contrast, clean negative space, no text.",
  "amoled-pure":
    "True #000000 AMOLED background covering 70% of frame, single razor-sharp violet and white focal element, minimal, no text.",
  "cyber-grid":
    "Architectural dark indigo grid, crisp wireframe geometry, restrained electric violet accents, sharp focus, no text.",
  "retro-crypto":
    "Crisp 1990s editorial print poster aesthetic, halftone texture, bold high-contrast purple and white ink, clean composition.",
};

async function renderFreeImage(prompt: string, aspectRatio: string) {
  const { w, h } = RATIO_DIMENSIONS[aspectRatio] ?? RATIO_DIMENSIONS["16:9"];
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const encoded = encodeURIComponent(prompt.slice(0, 900));
  const pollinationsKey = process.env.POLLINATIONS_API_KEY?.trim();

  const url = pollinationsKey
    ? `https://gen.pollinations.ai/image/${encoded}?model=black-forest-labs/flux.1-schnell&width=${w}&height=${h}&nologo=true&seed=${seed}`
    : `https://image.pollinations.ai/prompt/${encoded}?width=${w}&height=${h}&nologo=true&seed=${seed}`;

  const headers: Record<string, string> = {};
  if (pollinationsKey) {
    headers.Authorization = `Bearer ${pollinationsKey}`;
  }

  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Image renderer returned ${res.status}. Try again in a few seconds.`);
  }

  const contentType = res.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    throw new Error("Image renderer returned a non-image response. Try a shorter prompt.");
  }

  const buf = Buffer.from(await res.arrayBuffer());
  return {
    imageDataUrl: `data:${contentType};base64,${buf.toString("base64")}`,
    mimeType: contentType,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body ?? {};
    const {
      mode = "wallpaper",
      prompt = "",
      aspectRatio = "16:9",
      style = "moonpay-editorial",
      topText = "",
      bottomText = "",
    } = body;

    const cleanPrompt = String(prompt).trim();
    if (!cleanPrompt) {
      return res.status(400).json({ error: "Enter a prompt describing what to generate." });
    }

    const safeRatio = RATIO_DIMENSIONS[aspectRatio] ? aspectRatio : "16:9";
    const styleDirection = STYLE_HINTS[style] ?? STYLE_HINTS["moonpay-editorial"];

    let finalPrompt = "";
    if (mode === "meme") {
      const captions = [
        String(topText).trim() ? `top text "${String(topText).trim()}"` : "",
        String(bottomText).trim() ? `bottom text "${String(bottomText).trim()}"` : "",
      ]
        .filter(Boolean)
        .join(", ");
      finalPrompt = `Witty crypto MoonPay internet meme, ${cleanPrompt}${captions ? `, bold white meme font ${captions}` : ""}, purple #7C4DFF accent, high contrast, clean framing`;
    } else {
      finalPrompt = `${cleanPrompt}, ${styleDirection}, edge-to-edge full bleed wallpaper, ultra crisp`;
    }

    const { imageDataUrl, mimeType } = await renderFreeImage(finalPrompt, safeRatio);
    return res.status(200).json({
      imageDataUrl,
      mimeType,
      aspectRatio: safeRatio,
      mode,
    });
  } catch (err: any) {
    console.error("Image generation error:", err);
    return res.status(500).json({
      error: err?.message || "Image generation failed. Try again in a moment.",
    });
  }
}
