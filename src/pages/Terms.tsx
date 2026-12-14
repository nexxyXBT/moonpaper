import type { ReactNode } from "react";

export function Terms() {
  return (
    <div className="container-page py-14">
      <div className="mx-auto max-w-3xl rounded-card border border-line bg-elevated p-6 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">Terms and conditions</h1>
        <p className="mt-2 text-sm text-muted">Last updated: December 2026</p>

        <div className="mt-8 space-y-7 text-sm leading-relaxed text-haze">
          <Section title="1. Overview">
            These terms govern your use of MOONpaper, an independent platform for browsing wallpapers, generating images and memes, and chatting with Moonie. By using this site, you agree to these terms.
          </Section>

          <Section title="2. Use of wallpapers and generated art">
            Wallpapers and generated images on MOONpaper are intended for personal, non-commercial use unless stated otherwise. MOONpaper is inspired by MoonPay and is not officially affiliated with MoonPay Inc.
          </Section>

          <Section title="3. AI-generated content">
            Studio generations and Moonie responses are powered by Google Gemini APIs. Do not rely on Moonie for financial, investment, or legal advice; verify official MoonPay terms and fees directly at moonpay.com.
          </Section>

          <Section title="4. Availability">
            MOONpaper is provided on an as-is basis. Content and generation quotas may change at any time.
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
