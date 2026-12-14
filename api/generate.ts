import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";

const ALLOWED_RATIOS = new Set(["16:9", "9:16", "1:1", "4:5", "21:9"]);
const STYLE_HINTS: Record<string, string> = {
  "moonpay-editorial":
    "Minimalist dark obsidian (#0B0716) and MoonPay violet (#7C4DFF) palette, crisp geometric lighting, museum-grade digital art, zero watermarks.",
  "obsidian-3d":
    "Matte black obsidian sculpture with sharp violet rim lighting, studio render, high contrast, clean negative space for icons.",
  "amoled-pure":
    "True #000000 AMOLED background covering 70% of frame, single razor-sharp violet and white focal element, minimal and clean.",
  "cyber-grid":
    "Architectural dark indigo grid, crisp wireframe geometry, restrained electric violet accents, sharp focus, no visual clutter.",
  "retro-crypto":
    "Crisp 1990s editorial print poster aesthetic, halftone texture, bold high-contrast purple and white ink, clean composition.",
};

function createClient(apiKey: string) {
  if (apiKey.startsWith("AQ.")) {
    return new GoogleGenAI({ vertexai: true, apiKey });
  }
  return new GoogleGenAI({ apiKey });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured in Vercel environment variables." });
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
      imageSize = "2K",
    } = body;

    const cleanPrompt = String(prompt).trim();
    if (!cleanPrompt) {
      return res.status(400).json({ error: "Enter a prompt describing what to generate." });
    }

    const safeRatio = ALLOWED_RATIOS.has(aspectRatio) ? aspectRatio : "16:9";
    const styleDirection = STYLE_HINTS[style] ?? STYLE_HINTS["moonpay-editorial"];

    let finalPrompt = "";
    if (mode === "meme") {
      const captionLines = [
        String(topText).trim()
          ? `Top caption text (bold, crisp, high-contrast white sans-serif with clean dark outline): "${String(topText).trim()}"`
          : "",
        String(bottomText).trim()
          ? `Bottom caption text (bold, crisp, high-contrast white sans-serif with clean dark outline): "${String(bottomText).trim()}"`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      finalPrompt = [
        "Create a sharp, witty crypto / MoonPay-inspired internet meme image.",
        `Scene: ${cleanPrompt}`,
        captionLines || "Include a punchy, legible meme composition with clear visual humor.",
        "Visual rules: crisp typography with accurate spelling, clean framing, subtle MoonPay purple (#7C4DFF) accent, no gibberish text, no watermarks.",
      ].join("\n");
    } else {
      finalPrompt = [
        `Create a high-resolution ${safeRatio} wallpaper artwork.`,
        `Subject: ${cleanPrompt}`,
        `Art direction: ${styleDirection}`,
        "Composition: edge-to-edge full bleed artwork, no text, no borders, no UI frames, no watermarks.",
      ].join("\n");
    }

    const ai = createClient(apiKey);
    const imageCandidates = [
      process.env.GEMINI_IMAGE_MODEL,
      "gemini-3.1-flash-image",
      "gemini-3.1-flash-lite-image",
      "gemini-2.5-flash-image",
    ].filter(Boolean) as string[];

    let response: any = null;
    let lastErr: any = null;
    for (const model of imageCandidates) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: finalPrompt,
          config: {
            responseModalities: ["IMAGE", "TEXT"],
            imageConfig: {
              aspectRatio: safeRatio,
              imageSize: mode === "meme" ? "1K" : imageSize === "4K" ? "4K" : "2K",
            },
          },
        });
        break;
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || "");
        if (!msg.includes("NOT_FOUND") && !msg.includes("404") && !msg.includes("not found")) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastErr || new Error("No available Gemini image model responded.");
    }

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p: any) => p.inlineData?.data);

    if (!imagePart?.inlineData?.data) {
      return res.status(502).json({ error: "No image was returned. Try adjusting your prompt." });
    }

    const mimeType = imagePart.inlineData.mimeType || "image/png";
    return res.status(200).json({
      imageDataUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
      mimeType,
      aspectRatio: safeRatio,
      mode,
    });
  } catch (err: any) {
    console.error("Image generation error:", err);
    return res.status(500).json({
      error: err?.message || "Image generation failed. Check your Gemini API key or quota.",
    });
  }
}
