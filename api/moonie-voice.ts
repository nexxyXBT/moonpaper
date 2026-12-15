import type { VercelRequest, VercelResponse } from "@vercel/node";

const DEFAULT_VOICE = "aura-2-luna-en";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({ error: "DEEPGRAM_API_KEY is not configured." });
    return;
  }

  const rawText = typeof req.body?.text === "string" ? req.body.text : "";
  const text = rawText.replace(/[*_`#>-]/g, "").trim().slice(0, 1800);
  if (!text) {
    res.status(400).json({ error: "Missing text to synthesize." });
    return;
  }

  const model = (process.env.DEEPGRAM_VOICE || DEFAULT_VOICE).trim();

  try {
    const dgRes = await fetch(
      `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
      }
    );

    if (!dgRes.ok) {
      const errText = await dgRes.text();
      res.status(dgRes.status).json({ error: errText.slice(0, 200) || "Deepgram TTS error." });
      return;
    }

    const audioBuffer = Buffer.from(await dgRes.arrayBuffer());
    res.setHeader("Content-Type", dgRes.headers.get("content-type") || "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(audioBuffer);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to reach Deepgram.",
    });
  }
}
