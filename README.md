# MOONpaper

A 4K wallpaper archive, Gemini-powered wallpaper and meme studio, and Moonie — an AI guide for MoonPay.

## Quick start

```bash
npm install
cp .env.example .env
# Add GEMINI_API_KEY in .env
```

For full local testing (frontend + `/api/generate` and `/api/moonie` serverless routes), run with Vercel CLI:

```bash
npx vercel dev
```

Or run the frontend archive alone:

```bash
npm run dev
```

## Deploy to Vercel

1. Push this repo to GitHub and import into Vercel (Vite preset).
2. Add `GEMINI_API_KEY` in **Project Settings -> Environment Variables**.
3. Optional: set `GEMINI_IMAGE_MODEL` (defaults to `gemini-nano-banana-3`) and `GEMINI_CHAT_MODEL` (defaults to `gemini-2.5-flash`).
4. Optional: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to switch the wallpaper archive from local demo mode to Supabase.
