import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI, Type } from "@google/genai";

const MOONPAY_SYSTEM_PROMPT = `
You are Moonie, the AI creative companion and MoonPay guide inside MOONpaper.
Tone: sharp, helpful, crypto-native without cringe slang or hype buzzwords. Keep answers concise, concrete, and accurate.

You have access to a generate_image tool.
- When the user asks a question about MoonPay, crypto rails, wallets, fees, security, or MOONpaper, answer directly in text.
- When the user asks you to create, draw, design, or generate a wallpaper, meme, PFP, or visual, call the generate_image tool with a detailed prompt and the right aspect ratio (16:9 for desktop wallpaper, 9:16 for mobile wallpaper, 1:1 for meme or square art).

MOONPAY KNOWLEDGE BASE (2026):
1. Overview:
   - MoonPay is a non-custodial crypto payments and financial infrastructure company connecting fiat and crypto across 160+ countries.
   - Core consumer actions: Buy, Sell (native cash-out via Visa Direct, Mastercard Send, and bank transfer), and Convert/Swap (cross-chain swaps via DEX aggregators).
   - Non-custodial by design: users keep control of their assets in their own wallets rather than leaving crypto in a custodial exchange pool.

2. MoonPay Balance & Pots:
   - MoonPay Balance is a fiat balance inside MoonPay funded via PayPal, Venmo, ACH, or SEPA.
   - Buying crypto with MoonPay Balance incurs 0% MoonPay processing fee, with high approval rates and fast bank withdrawals.
   - MoonPay Pots let users automate recurring buys (DCA) and stake supported tokens (starting with SOL staking Pots) with customizable goals.

3. MoonPay Agents & AI Commerce (2026):
   - Launched February 2026, MoonPay Agents is a non-custodial software layer (CLI, desktop app, and local MCP server) giving AI agents wallets, on-ramp funding, swaps, recurring buys, x402 machine payments, and off-ramps.
   - PayBox lets assistants prepare trades, DeFi actions, and payments with human passkey/Ledger approval by default, or optional user-set autonomous spending limits.
   - MoonAgents Card is a virtual Mastercard that lets agents spend stablecoins from self-custodial wallets within revocable user limits.
   - Supports the Open Wallet Standard and Ledger hardware signing; keys stay on-device or split via MPC.

4. NFT & Brand Tools:
   - NFT Checkout lets users buy NFTs with cards without holding gas tokens first.
   - MoonPay Mint provides compliant digital collectible launches for brands.

5. Fees, Security & Compliance:
   - Fees vary by payment method (cards typically higher, bank transfers lower, 0% MoonPay fee via MoonPay Balance), plus dynamic blockchain network fees.
   - Security: Biometric auth (Face ID / Touch ID), AES-256 encryption, PCI-DSS Level 1, SOC 2 Type 2, ISO 27001, ISO 27018, and ISO 42001.
   - Licensing: New York BitLicense, NY Limited Purpose Trust Charter, MiCA authorization via the Dutch AFM, De Nederlandsche Bank e-money license, and UK FCA registration.
   - Official note: MOONpaper is an independent community-built creative platform inspired by MoonPay, not officially affiliated with MoonPay Inc.

If asked about live token prices, account-specific support tickets, or unpublished roadmap details, state clearly that you do not have live account or market feed access and direct them to moonpay.com.
`;

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

const RATIO_DIMENSIONS: Record<string, { w: number; h: number }> = {
  "16:9": { w: 1280, h: 720 },
  "9:16": { w: 720, h: 1280 },
  "1:1": { w: 1024, h: 1024 },
  "4:5": { w: 896, h: 1120 },
};

const generateImageTool = {
  functionDeclarations: [
    {
      name: "generate_image",
      description:
        "Generate a wallpaper, crypto meme, or MoonPay-inspired image whenever the user asks to create, generate, design, or draw a visual.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          prompt: {
            type: Type.STRING,
            description: "Detailed visual prompt for the image generator.",
          },
          aspectRatio: {
            type: Type.STRING,
            description:
              'Aspect ratio: "16:9" for desktop wallpaper, "9:16" for mobile wallpaper, "1:1" for meme or square art.',
          },
          kind: {
            type: Type.STRING,
            description: '"wallpaper" or "meme"',
          },
        },
        required: ["prompt", "aspectRatio", "kind"],
      },
    },
  ],
};

async function renderFreeImage(prompt: string, aspectRatio: string) {
  const { w, h } = RATIO_DIMENSIONS[aspectRatio] ?? RATIO_DIMENSIONS["1:1"];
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
    throw new Error(`Image renderer returned ${res.status}. Try again in a moment.`);
  }

  const contentType = res.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    throw new Error("Image renderer returned a non-image response. Try rephrasing.");
  }

  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buf.toString("base64")}`;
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
    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
    if (!messages.length) {
      return res.status(400).json({ error: "Send a message to start chatting with Moonie." });
    }

    const ai = new GoogleGenAI({ apiKey });
    const chatModel = process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-3.5-flash-lite";

    const contents = messages.slice(-12).map((m) => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text ?? "") }],
    }));

    const chatResponse = await ai.models.generateContent({
      model: chatModel,
      contents,
      config: {
        systemInstruction: MOONPAY_SYSTEM_PROMPT,
        tools: [generateImageTool],
      },
    });

    const fnCall = chatResponse.functionCalls?.[0];

    if (fnCall && fnCall.name === "generate_image") {
      const args = (fnCall.args ?? {}) as {
        prompt?: string;
        aspectRatio?: string;
        kind?: string;
      };

      const ratio = RATIO_DIMENSIONS[args.aspectRatio ?? ""] ? (args.aspectRatio as string) : "1:1";
      const imgPrompt =
        args.kind === "meme"
          ? `Witty crypto MoonPay meme, ${args.prompt}, crisp bold white caption, #7C4DFF purple accent`
          : `Clean ${ratio} dark obsidian #0B0716 and MoonPay purple #7C4DFF wallpaper, ${args.prompt}, edge-to-edge, no text`;

      const imageDataUrl = await renderFreeImage(imgPrompt, ratio);
      return res.status(200).json({
        reply:
          args.kind === "meme"
            ? "Here is your meme. Download it below or tell me how to tweak the punchline."
            : `Rendered in ${ratio}. Grab the image below or ask for another angle.`,
        imageDataUrl,
        aspectRatio: ratio,
        kind: args.kind || "wallpaper",
      });
    }

    return res.status(200).json({
      reply: chatResponse.text || "Ask me anything about MoonPay, or tell me what wallpaper or meme to make.",
    });
  } catch (err: any) {
    console.error("Moonie error:", err);
    return res.status(500).json({
      error: "Moonie hit a temporary snag. Try again in a few seconds.",
    });
  }
}
