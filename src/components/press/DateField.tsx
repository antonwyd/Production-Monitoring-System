"use client";
import { useEffect, useRef, useState } from "react";
import { ddmmyyyy, parseTgl } from "@/lib/press/pdca-logic";

/** Input tanggal format DD/MM/YYYY (ketik atau pilih dari kalender). Nilai = "YYYY-MM-DD" | null. */
export default function DateField({ value, onChange, disabled, className = "", invalid }: { value: string | null; onChange: (v: string | null) => void; disabled?: boolean; className?: string; invalid?: boolean }) {
  const [txt, setTxt] = useState(ddmmyyyy(value));
  const [err, setErr] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => setTxt(ddmmyyyy(value)), [value]);
  const commit = (s: string) => {
    if (s.trim() === "") {
      setErr(false);
      if (value !== null) onChange(null);
      return;
    }
    const v = parseTgl(s);
    setErr(!v);
    if (v && v !== value) onChange(v);
  };
  return (
    <div className={`relative ${className}`}>
      <input
        inputMode="numeric"
        placeholder="DD/MM/YYYY"
        value={txt}
        disabled={disabled}
        onChange={(e) => {
          setTxt(e.target.value);
          if (parseTgl(e.target.value)) commit(e.target.value);
        }}
        onBlur={(e) => commit(e.target.value)}
        className={`h-10 w-full rounded-lg border-0 bg-white pl-3 pr-10 text-sm tabular-nums text-slate-900 ring-1 ring-inset placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600 disabled:bg-slate-50 disabled:text-slate-700 ${err || invalid ? "ring-rose-400" : "ring-slate-200"}`}
      />
      {!disabled && (
        <button
          type="button"
          aria-label="Pilih tanggal"
          onClick={() => {
            const el = pick.current;
            if (!el) return;
            el.value = value ?? "";
            try {
              el.showPicker();
            } catch {
              el.click();
            }
          }}
          className="absolute inset-y-0 right-0 grid w-9 place-items-center text-slate-400 hover:text-slate-700"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="3" y="4.5" width="14" height="12" rx="2" />
            <path d="M3 8.5h14M7 3v3M13 3v3" />
          </svg>
        </button>
      )}
      <input ref={pick} type="date" tabIndex={-1} aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0" onChange={(e) => e.target.value && onChange(e.target.value)} />
      {err && <div className="mt-1 text-xs text-rose-600">Format tanggal DD/MM/YYYY</div>}
    </div>
  );
}
