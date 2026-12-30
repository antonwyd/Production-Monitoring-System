import Link from "next/link";

export type Unduhan = {
  label: string;
  href: string;
  jenis: "pdf" | "xlsx" | "csv" | "pptx";
};
export type KartuLaporan = {
  judul: string;
  isi: string;
  buka?: string;
  unduh: Unduhan[];
};

const warna: Record<Unduhan["jenis"], string> = {
  pdf: "bg-brand-600 text-white ring-brand-600 hover:bg-brand-700",
  xlsx: "bg-emerald-50 text-emerald-800 ring-emerald-200 hover:ring-emerald-400",
  csv: "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400",
  pptx: "bg-amber-50 text-amber-800 ring-amber-200 hover:ring-amber-400",
};

/** Pusat laporan satu modul: semua laporan + unduhan di satu halaman. Hanya tautan ke laporan yang sudah ada. */
export default function PusatLaporan({
  kelompok,
  pratinjau,
}: {
  kelompok: { judul: string; kartu: KartuLaporan[] }[];
  pratinjau?: { judul: string; src: string };
}) {
  return (
    <div className="grid gap-6">
      {kelompok.map((g) => (
        <section key={g.judul}>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            {g.judul}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.kartu.map((k) => (
              <div
                key={k.judul}
                className="flex flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
              >
                <h3 className="font-semibold text-slate-900">{k.judul}</h3>
                <p className="mt-1 flex-1 text-sm text-slate-500">{k.isi}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {k.buka && (
                    <Link
                      href={k.buka}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                    >
                      Lihat
                    </Link>
                  )}
                  {k.unduh.map((u) => (
                    <a
                      key={u.href}
                      href={u.href}
                      target={u.jenis === "pdf" ? "_blank" : undefined}
                      rel="noreferrer"
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ${warna[u.jenis]}`}
                    >
                      {u.label}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      {pratinjau && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <h2 className="text-sm font-semibold text-slate-800">
              {pratinjau.judul}
            </h2>
            <a
              href={pratinjau.src}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              Buka layar penuh ↗
            </a>
          </div>
          <iframe
            title={pratinjau.judul}
            src={pratinjau.src}
            className="h-[70vh] w-full bg-slate-100"
          />
        </section>
      )}
    </div>
  );
}
