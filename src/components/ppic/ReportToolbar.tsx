"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Unduh = { label: string; href: string; ikon: string; baru?: boolean };

/** Toolbar laporan: muat ulang, cetak, unduh. Tombol menunjukkan proses sampai file mulai diunduh. */
export default function ReportToolbar({
  files,
  disabled,
}: {
  files: Unduh[];
  disabled?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [proses, setProses] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  async function unduh(f: Unduh) {
    if (f.baru) {
      window.open(f.href, "_blank", "noopener");
      return;
    }
    setProses(f.label);
    setPesan(null);
    try {
      const r = await fetch(f.href);
      if (!r.ok)
        throw new Error(
          (await r.json().catch(() => null))?.error ?? `Gagal (${r.status})`,
        );
      const blob = await r.blob();
      const nama =
        /filename="([^"]+)"/.exec(
          r.headers.get("Content-Disposition") ?? "",
        )?.[1] ?? "laporan";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nama;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setPesan(`✓ ${nama} diunduh`);
    } catch (e) {
      setPesan(`✕ ${(e as Error).message}`);
    } finally {
      setProses(null);
      setTimeout(() => setPesan(null), 4000);
    }
  }

  const btn =
    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ring-1 transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50";
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => start(() => router.refresh())}
        disabled={pending}
        className={`${btn} bg-white text-slate-700 ring-slate-200 hover:ring-slate-400`}
      >
        <span className={pending ? "animate-spin" : ""} aria-hidden>
          ↻
        </span>
        {pending ? "Memuat…" : "Muat ulang"}
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        disabled={!!disabled}
        title={disabled}
        className={`${btn} bg-white text-slate-700 ring-slate-200 hover:ring-slate-400`}
      >
        <span aria-hidden>⎙</span> Cetak
      </button>
      {files.map((f) => (
        <button
          key={f.href}
          type="button"
          onClick={() => unduh(f)}
          disabled={!!disabled || !!proses}
          title={disabled}
          className={`${btn} ${f.ikon === "pdf" ? "bg-brand-600 text-white ring-brand-600 hover:bg-brand-700" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400"}`}
        >
          {proses === f.label ? (
            <span
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden
            />
          ) : (
            <span aria-hidden>⬇</span>
          )}
          {proses === f.label ? "Menyiapkan…" : f.label}
        </button>
      ))}
      {disabled && <span className="text-xs text-slate-500">{disabled}</span>}
      {pesan && (
        <span
          className={`anim-in text-xs font-medium ${pesan.startsWith("✓") ? "text-emerald-700" : "text-rose-700"}`}
        >
          {pesan}
        </span>
      )}
    </div>
  );
}
