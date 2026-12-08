"use client";
import { useMemo } from "react";
import { dateLabel, todayRiyadh } from "@/lib/format";
import { useToday } from "./hooks";
import { usePrefs } from "./Prefs";

export function DateChips({ value, onChange, days = 14, label }: { value: string; onChange: (d: string) => void; days?: number; label: string }) {
  const { lang, numerals, d } = usePrefs();
  const today = useToday();
  const dates = useMemo(() => (today ? Array.from({ length: days }, (_, i) => todayRiyadh(i)) : []), [days, today]);
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div role="radiogroup" aria-label={label} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {!today && Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 w-[4.75rem] shrink-0 animate-pulse rounded-2xl bg-sand" />)}
        {dates.map((iso, i) => {
          const top = i === 0 ? d.form.today : i === 1 ? d.form.tomorrow : dateLabel(iso, lang, numerals, { weekday: "short" });
          const bottom = dateLabel(iso, lang, numerals, { day: "numeric", month: "short" });
          const on = value === iso;
          return (
            <button
              key={iso}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(iso)}
              className={`flex min-h-16 min-w-[4.75rem] shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-2 text-sm transition ${
                on ? "border-espresso bg-espresso text-cream shadow-soft" : "border-coffee/15 bg-white text-ink hover:border-coffee/50"
              }`}
            >
              <span className={`text-xs ${on ? "text-cream/70" : "text-muted"}`}>{top}</span>
              <span className="mt-0.5 font-semibold">{bottom}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Stepper({ value, onChange, min = 1, max = 12, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  const { n, lang } = usePrefs();
  const btn = "inline-flex size-12 items-center justify-center rounded-full border border-coffee/15 bg-white text-xl text-coffee transition hover:border-coffee disabled:opacity-35";
  return (
    <div>
      <span className="field-label" id={`lbl-${label}`}>{label}</span>
      <div className="flex items-center gap-4" role="group" aria-labelledby={`lbl-${label}`}>
        <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={lang === "ar" ? "إنقاص" : "Decrease"}>−</button>
        <output className="min-w-10 text-center text-2xl font-semibold text-espresso" aria-live="polite">{n(value)}</output>
        <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={lang === "ar" ? "زيادة" : "Increase"}>+</button>
      </div>
    </div>
  );
}

export function TextField(props: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
  required?: boolean; invalid?: boolean; error?: string; autoComplete?: string; inputMode?: "tel" | "text"; dir?: "ltr" | "rtl" | "auto"; textarea?: boolean; maxLength?: number;
}) {
  const id = "f-" + props.label.replace(/\s+/g, "-");
  const common = {
    id,
    value: props.value,
    placeholder: props.placeholder,
    required: props.required,
    "aria-invalid": props.invalid || undefined,
    "aria-describedby": props.error ? id + "-err" : undefined,
    maxLength: props.maxLength,
    dir: props.dir,
    className: "field" + (props.textarea ? " min-h-24 resize-none" : ""),
  };
  return (
    <div>
      <label htmlFor={id} className="field-label">{props.label}</label>
      {props.textarea ? (
        <textarea {...common} rows={3} onChange={(e) => props.onChange(e.target.value)} />
      ) : (
        <input {...common} type={props.type ?? "text"} autoComplete={props.autoComplete} inputMode={props.inputMode} onChange={(e) => props.onChange(e.target.value)} />
      )}
      {props.error && <p id={id + "-err"} className="mt-1.5 text-sm text-[#b4400f]">{props.error}</p>}
    </div>
  );
}

export function Spinner() {
  return <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-e-transparent" aria-hidden />;
}
