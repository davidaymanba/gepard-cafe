import type { ReactNode } from "react";
import { RootShell } from "@/components/RootShell";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata("ar");
export { viewport } from "@/lib/seo";

export default function ArabicLayout({ children }: { children: ReactNode }) {
  return <RootShell lang="ar">{children}</RootShell>;
}
