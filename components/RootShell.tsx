import type { ReactNode } from "react";
import { fontVars } from "@/lib/fonts";
import type { Lang } from "@/lib/site";
import { PrefsProvider } from "./Prefs";
import "@/app/globals.css";

export function RootShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={fontVars}>
      <body className="min-h-dvh">
        <PrefsProvider lang={lang}>{children}</PrefsProvider>
      </body>
    </html>
  );
}
