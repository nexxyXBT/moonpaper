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
    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
    if (!messages.length) {
      return res.status(400).json({ error: "Send a message to start chatting with Moonie." });
    }

    const ai = createClient(apiKey);
    const chatCandidates = [
      process.env.GEMINI_CHAT_MODEL,
      "gemini-3.5-flash-lite",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
    ].filter(Boolean) as string[];

    const imageCandidates = [
      process.env.GEMINI_IMAGE_MODEL,
      "gemini-3.1-flash-image",
      "gemini-3.1-flash-lite-image",
      "gemini-2.5-flash-image",
    ].filter(Boolean) as string[];

    const contents = messages.slice(-12).map((m) => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text ?? "") }],
    }));

    let chatResponse: any = null;
    let lastChatErr: any = null;
    for (const model of chatCandidates) {
      try {
        chatResponse = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: MOONPAY_SYSTEM_PROMPT,
            tools: [generateImageTool],
          },
        });
        break;
      } catch (err: any) {
        lastChatErr = err;
        const msg = String(err?.message || "");
        if (!msg.includes("NOT_FOUND") && !msg.includes("404") && !msg.includes("not found")) {
          throw err;
        }
      }
    }

    if (!chatResponse) {
      throw lastChatErr || new Error("No available Gemini chat model responded.");
    }

    const fnCall = chatResponse.functionCalls?.[0];

    if (fnCall && fnCall.name === "generate_image") {
      const args = (fnCall.args ?? {}) as {
        prompt?: string;
        aspectRatio?: string;
        kind?: string;
      };

      const ratio = ["16:9", "9:16", "1:1", "4:5"].includes(args.aspectRatio ?? "")
        ? (args.aspectRatio as string)
        : "1:1";

      const imgPrompt =
        args.kind === "meme"
          ? `Create a sharp, legible crypto/MoonPay meme: ${args.prompt}. Crisp white bold caption if needed, subtle #7C4DFF purple accent, no watermarks.`
          : `Create a clean ${ratio} dark obsidian (#0B0716) and MoonPay purple (#7C4DFF) wallpaper: ${args.prompt}. Edge-to-edge, no text, no watermarks.`;

      let imgResponse: any = null;
      let lastImgErr: any = null;
      for (const model of imageCandidates) {
        try {
          imgResponse = await ai.models.generateContent({
            model,
            contents: imgPrompt,
            config: {
              responseModalities: ["IMAGE", "TEXT"],
              imageConfig: {
                aspectRatio: ratio,
                imageSize: "1K",
              },
            },
          });
          break;
        } catch (err: any) {
          lastImgErr = err;
          const msg = String(err?.message || "");
          if (!msg.includes("NOT_FOUND") && !msg.includes("404") && !msg.includes("not found")) {
            throw err;
          }
        }
      }

      if (!imgResponse) {
        throw lastImgErr || new Error("No available Gemini image model responded.");
      }

      const parts = imgResponse.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find((p: any) => p.inlineData?.data);

      if (!imagePart?.inlineData?.data) {
        return res.status(200).json({
          reply: "I tried generating that visual, but the image model came back empty. Try rephrasing the scene.",
        });
      }

      const mimeType = imagePart.inlineData.mimeType || "image/png";
      return res.status(200).json({
        reply:
          args.kind === "meme"
            ? "Here is your meme. Download the PNG below or tell me how to tweak the punchline."
            : `Rendered in ${ratio}. Grab the PNG below or ask for another angle.`,
        imageDataUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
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
      error: err?.message || "Moonie ran into a server error. Try again in a moment.",
    });
  }
}
