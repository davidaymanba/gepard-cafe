"use client";
import { site } from "@/lib/site";
import { usePrefs } from "./Prefs";
import { ChatWidget } from "./ChatWidget";
import { WaIcon } from "./Reservation";

export function FloatingActions() {
  const { d } = usePrefs();
  return (
    <>
      <a
        href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(d.wa.hello)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={d.wa.label}
        title={d.wa.label}
        className="fixed bottom-5 start-5 z-50 inline-flex size-14 items-center justify-center rounded-full bg-[#1f8f4e] text-white shadow-lift ring-1 ring-white/20 transition hover:scale-105 hover:bg-[#187a41]"
      >
        <WaIcon size={28} />
      </a>
      <ChatWidget />
    </>
  );
}
