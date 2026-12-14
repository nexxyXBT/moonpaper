import type { ReactNode } from "react";

export function Privacy() {
  return (
    <div className="container-page py-14">
      <div className="mx-auto max-w-3xl rounded-card border border-line bg-elevated p-6 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">Privacy policy</h1>
        <p className="mt-2 text-sm text-muted">Last updated: December 2026</p>

        <div className="mt-8 space-y-7 text-sm leading-relaxed text-haze">
          <Section title="1. Overview">
            Browsing MOONpaper, generating images in the Studio, and chatting with Moonie do not require an account or payment information.
          </Section>

          <Section title="2. Prompts and chat messages">
            Prompts submitted in Create Studio and messages sent to Moonie are forwarded through serverless API routes to Google Gemini solely to produce your requested text or image. Do not enter private keys, seed phrases, or sensitive personal data.
          </Section>

          <Section title="3. Third-party services">
            Optional wallpaper storage and admin authentication are powered by Supabase. AI generation is powered by the Google Gemini API.
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-display text-lg font-semibold text-ink">{title}</h2>
      <p>{children}</p>
    </section>
  );
}
