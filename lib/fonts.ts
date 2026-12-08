import { IBM_Plex_Sans_Arabic, Amiri, Cormorant_Garamond } from "next/font/google";

export const body = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});
export const displayAr = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-display-ar",
  display: "swap",
});
export const displayLatin = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display-latin",
  display: "swap",
});
export const fontVars = `${body.variable} ${displayAr.variable} ${displayLatin.variable}`;
