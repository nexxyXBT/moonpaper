import type { VercelRequest, VercelResponse } from "@vercel/node";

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

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body ?? {};
    const audioBase64 = typeof body.audio === "string" ? body.audio : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "audio/webm";

    if (!audioBase64) {
      res.status(400).json({ error: "Missing audio payload." });
      return;
    }

    const audioBuffer = Buffer.from(audioBase64, "base64");
    if (audioBuffer.length < 400) {
      res.status(200).json({ transcript: "" });
      return;
    }

    const dgRes = await fetch(
      "https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&language=en",
      {
        method: "POST",
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": mimeType,
        },
        body: audioBuffer,
      }
    );

    if (!dgRes.ok) {
      const errText = await dgRes.text();
      res.status(dgRes.status).json({ error: errText.slice(0, 200) || "Deepgram STT error." });
      return;
    }

    const data = (await dgRes.json()) as {
      results?: {
        channels?: Array<{
          alternatives?: Array<{ transcript?: string }>;
        }>;
      };
    };

    const transcript =
      data.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() || "";

    res.status(200).json({ transcript });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to transcribe audio.",
    });
  }
}
