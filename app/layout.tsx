import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Caveat, Cinzel, Cinzel_Decorative, Courier_Prime, Dancing_Script, IM_Fell_English, JetBrains_Mono, Libre_Caslon_Text, Pinyon_Script, Source_Serif_4, Special_Elite } from "next/font/google";
import "@/client/theme/globals.css";
import "@/client/theme/ui.css";
import "@/client/theme/modes.css";
import "@/client/theme/modeviews.css";
import { DEFAULT_MODE, isMode, MODE_COOKIE, toMode, type Mode } from "@/shared/limits";
import { loadPageContext } from "@/server/page-guards";
import { Scenery } from "@/client/components/Scenery";

// Fonts are self-hosted by Next at build time (no runtime request to Google: CSP font-src 'self').
// Engraved capitals for the name and small labels (as on an old title page)
const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "600"], variable: "--f-cinzel", display: "swap" });
const cinzelDeco = Cinzel_Decorative({ subsets: ["latin"], weight: ["700"], variable: "--f-cinzel-deco", display: "swap" });
// The book serif for reading and writing; the editor uses an upright-only copy so the live mirror and the textarea
// on top of it have identical glyph widths (live *italic* is a per-word transform, see ui.css).
const serif = Source_Serif_4({ subsets: ["latin"], weight: ["400", "600"], style: ["normal", "italic"], variable: "--f-serif", display: "swap" });
const serifUpright = Source_Serif_4({ subsets: ["latin"], weight: ["400", "600"], style: ["normal"], variable: "--f-serif-upright", display: "swap" });
// Old letterpress for headings and dates (Casebook, Salon)
const fell = IM_Fell_English({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--f-fell", display: "swap" });
// Copperplate script for flourishes (Salon, Rose)
const script = Pinyon_Script({ subsets: ["latin"], weight: ["400"], variable: "--f-script", display: "swap" });
// Caslon, the book face of old casebooks and case files (Casebook); the editor again uses an upright-only copy
const caslon = Libre_Caslon_Text({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--f-caslon", display: "swap" });
const caslonUpright = Libre_Caslon_Text({ subsets: ["latin"], weight: ["400", "700"], style: ["normal"], variable: "--f-caslon-upright", display: "swap" });
// Typewriter for case notes (Evidence)
const typewriter = Special_Elite({ subsets: ["latin"], weight: ["400"], variable: "--f-typewriter", display: "swap" });
// The faces notes are written in: a clerk's typewriter (Casebook), a pen on letter paper (Salon), a clear joined
// hand (Rose). Evidence uses the worn typewriter above. All upright, so the live editor's mirror lines up.
const courier = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], style: ["normal"], variable: "--f-courier", display: "swap" });
const pen = Caveat({ subsets: ["latin"], weight: ["400", "600"], variable: "--f-pen", display: "swap" });
const joined = Dancing_Script({ subsets: ["latin"], weight: ["400", "600"], variable: "--f-joined", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Lumen Quill", template: "%s · Lumen Quill" },
  description: "A private archive for your days. Dated notes in four modes: Casebook, Salon, Evidence and Rose.",
  robots: { index: true, follow: false },
};

export const viewport: Viewport = { themeColor: "#121626" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [jar, ctx] = await Promise.all([cookies(), loadPageContext()]);
  const cookieMode = jar.get(MODE_COOKIE)?.value;
  // The mode cookie is written on every change and at sign-in, so it is never older than the (briefly cached)
  // profile; the profile is the fallback when the cookie is missing (e.g. a new browser). Retired modes are mapped.
  const mode: Mode = isMode(cookieMode) ? cookieMode : ctx.configured && ctx.user ? ctx.user.settings.mode : cookieMode ? toMode(cookieMode) : DEFAULT_MODE;
  const fonts = [cinzel, cinzelDeco, serif, serifUpright, caslon, caslonUpright, fell, script, typewriter, courier, pen, joined, mono].map((f) => f.variable).join(" ");
  return (
    <html lang="en" data-mode={mode} className={fonts}>
      <body>
        <Scenery />
        <a className="skip-link" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
