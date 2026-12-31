"use client";
import { useMemo, useState } from "react";
import {
  bacaTempelInduk,
  KELOMPOK,
  SECTION_INDUK,
  SECTION_SEMUA,
  TOLERANSI,
  type Kelompok,
  type SectionInduk,
  type SelInduk,
} from "@/lib/planInduk";
import { fmtDigits, n0, parseId } from "@/components/press/ui";

type Info = {
  pic: string | null;
  update_tgl: string | null;
  catatan: string | null;
  diubah_oleh?: string;
  diubah_pada?: string;
} | null;
type Row = { kelompok: Kelompok; part: string; d: string; urut: number };
const rk = (r: { kelompok: string; part: string; d: string }) =>
  `${r.kelompok}|${r.part}|${r.d}`;
const num = (s: string | undefined) => parseId(s ?? "") ?? 0;

const BTN =
  "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold ring-1 transition active:scale-[.98]";
const Ikon = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    className="h-4 w-4"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={d} />
  </svg>
);

/** Tabel Monthly Production Plan PPIC (FR/PPC/02): baris = part (D1/D2), kolom = section. Bisa tempel langsung dari Excel. */
export default function PlanInduk({
  bulan,
  sel,
  info,
  canEdit,
  prev = [],
  namaPrev = "bulan lalu",
}: {
  bulan: string;
  sel: SelInduk[];
  info: Info;
  canEdit: boolean;
  prev?: SelInduk[];
  namaPrev?: string;
}) {
  const [data, setData] = useState(sel);
  const [nilai, setNilai] = useState<Record<string, string>>(() =>
    Object.fromEntries(sel.map((x) => [`${x.section}#${rk(x)}`, n0(x.qty)])),
  );
  const [pic, setPic] = useState(info?.pic ?? "");
  const [tgl, setTgl] = useState(info?.update_tgl ?? "");
  const [catatan, setCatatan] = useState(info?.catatan ?? "");
  const [tempelBuka, setTempelBuka] = useState(sel.length === 0 && canEdit);
  const [teks, setTeks] = useState("");
  const [pesan, setPesan] = useState<{
    ok: boolean;
    t: string;
    detail?: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ubah, setUbah] = useState(false);
  const [baru, setBaru] = useState<{
    kelompok: Kelompok;
    part: string;
    d: string;
  }>({ kelompok: "metal", part: "", d: "D1" });

  function mulai(dari: SelInduk[], denganAngka: boolean) {
    const src = dari.length
      ? dari
      : KELOMPOK.map((k, i) => ({
          section: "press" as SectionInduk,
          kelompok: k.k,
          part: "",
          d: "",
          qty: 0,
          urut: i,
        }));
    setData(src);
    setNilai(
      denganAngka
        ? Object.fromEntries(
            src.map((x) => [`${x.section}#${rk(x)}`, n0(x.qty)]),
          )
        : {},
    );
    setTempelBuka(false);
    setUbah(true);
    setPesan({
      ok: true,
      t: denganAngka
        ? `Disalin dari ${namaPrev}. Ubah angka yang perlu, lalu Simpan.`
        : "Isi angka langsung di tabel. Baris total terisi otomatis dari jumlah part.",
    });
  }
  /** Ubah satu sel part: total kelompok di section itu ikut bergeser sebesar selisihnya. */
  function ubahSel(
    key: string,
    nilaiBaru: string,
    s: SectionInduk,
    r: { kelompok: Kelompok; part: string },
  ) {
    setNilai((m) => {
      const out = { ...m, [key]: nilaiBaru };
      if (r.part) {
        const tk = `${s}#${r.kelompok}||`;
        if (m[tk] != null && m[tk] !== "")
          out[tk] = n0(Math.max(0, num(m[tk]) + num(nilaiBaru) - num(m[key])));
      }
      return out;
    });
  }
  function tambahPart() {
    const part = baru.part.trim();
    if (!part) return;
    if (
      rows.some(
        (r) =>
          r.kelompok === baru.kelompok && r.part === part && r.d === baru.d,
      )
    )
      return setPesan({ ok: false, t: `${part} ${baru.d} sudah ada.` });
    const urut = Math.max(0, ...data.map((x) => x.urut)) + 1;
    setData((d) => [
      ...d,
      {
        section: "press",
        kelompok: baru.kelompok,
        part,
        d: baru.d,
        qty: 0,
        urut,
      },
    ]);
    setBaru((b) => ({ ...b, part: "" }));
    setPesan(null);
  }
  function hapusPart(r: Row) {
    setData((d) => d.filter((x) => rk(x) !== rk(r)));
    setNilai((m) => {
      const out = { ...m };
      for (const s of SECTION_SEMUA) {
        const key = `${s.k}#${rk(r)}`;
        const tk = `${s.k}#${r.kelompok}||`;
        if (out[tk] != null && out[tk] !== "" && out[key])
          out[tk] = n0(Math.max(0, num(out[tk]) - num(out[key])));
        delete out[key];
      }
      return out;
    });
  }

  const rows = useMemo<Row[]>(() => {
    const m = new Map<string, Row>();
    for (const x of [...data].sort((a, b) => a.urut - b.urut))
      if (!m.has(rk(x)))
        m.set(rk(x), {
          kelompok: x.kelompok,
          part: x.part,
          d: x.d,
          urut: x.urut,
        });
    return [...m.values()];
  }, [data]);
  const kolom = SECTION_INDUK;
  const v = (
    s: SectionInduk,
    r: { kelompok: string; part: string; d: string },
  ) => num(nilai[`${s}#${rk(r)}`]);
  const ada = (s: SectionInduk, r: Row) =>
    nilai[`${s}#${rk(r)}`] != null && nilai[`${s}#${rk(r)}`] !== "";
  const totalRow = (k: Kelompok): Row => ({
    kelompok: k,
    part: "",
    d: "",
    urut: 0,
  });
  const totalK = (s: SectionInduk, k: Kelompok) => {
    const t = rows.find((r) => r.kelompok === k && !r.part);
    return t && ada(s, t)
      ? v(s, t)
      : rows
          .filter((r) => r.kelompok === k && r.part)
          .reduce((a, r) => a + v(s, r), 0);
  };
  const jumlahPart = (s: SectionInduk, k: Kelompok) =>
    rows
      .filter((r) => r.kelompok === k && r.part)
      .reduce((a, r) => a + v(s, r), 0);
  const total = (s: SectionInduk) =>
    KELOMPOK.reduce((a, k) => a + totalK(s, k.k), 0);
  const blok = (k: Kelompok) => rows.filter((r) => r.kelompok === k && r.part);

  function terapkan() {
    const h = bacaTempelInduk(teks);
    if (!h.sel.length)
      return setPesan({
        ok: false,
        t: h.pesan[0] ?? "Tidak ada angka yang terbaca.",
      });
    setData(h.sel);
    setNilai(
      Object.fromEntries(
        h.sel.map((x) => [`${x.section}#${rk(x)}`, n0(x.qty)]),
      ),
    );
    setTempelBuka(false);
    setTeks("");
    setUbah(true);
    setPesan({
      ok: h.pesan.length === 0,
      t: `${h.baris} baris, ${h.kolom.length} section terbaca. Cek lalu Simpan.`,
      detail: h.pesan.length
        ? ["Total di Excel beda dengan jumlah barisnya:", ...h.pesan]
        : undefined,
    });
  }

  async function simpan() {
    setBusy(true);
    setPesan(null);
    try {
      const out: SelInduk[] = [];
      const semua = [
        ...KELOMPOK.map((k) => totalRow(k.k)),
        ...rows.filter((r) => r.part),
      ];
      for (const r of semua)
        for (const s of SECTION_SEMUA) {
          const key = `${s.k}#${rk(r)}`;
          if (nilai[key] == null || nilai[key] === "") continue;
          out.push({
            section: s.k,
            kelompok: r.kelompok,
            part: r.part,
            d: r.d,
            qty: num(nilai[key]),
            urut: r.urut,
          });
        }
      const res = await fetch("/api/ppic/induk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulan,
          pic: pic || null,
          update_tgl: tgl || null,
          catatan: catatan || null,
          sel: out,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setPesan({ ok: true, t: "Monthly Production Plan tersimpan." });
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      setPesan({
        ok: false,
        t: e instanceof Error ? e.message : "Gagal menyimpan.",
      });
    } finally {
      setBusy(false);
    }
  }

  const sel_ = (s: SectionInduk, r: Row, bold = false) => {
    const key = `${s}#${rk(r)}`;
    const x = nilai[key];
    if (canEdit && ubah)
      return (
        <input
          inputMode="numeric"
          value={x ?? ""}
          onChange={(e) => ubahSel(key, fmtDigits(e.target.value), s, r)}
          onFocus={(e) => e.currentTarget.select()}
          className={`w-full min-w-[84px] rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-right tabular-nums outline-none hover:border-slate-200 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 ${bold ? "font-semibold" : ""}`}
        />
      );
    return (
      <span
        className={`block px-1.5 text-right tabular-nums ${x == null || x === "" ? "text-slate-200" : num(x) === 0 ? "text-slate-300" : bold ? "font-semibold text-slate-900" : "text-slate-700"}`}
      >
        {x == null || x === "" ? "·" : x}
      </span>
    );
  };

  return (
    <div>
      {(rows.length > 0 || canEdit) && (
        <div className="no-print mb-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && rows.length > 0 && !ubah && (
              <button
                type="button"
                onClick={() => {
                  setUbah(true);
                  setTempelBuka(false);
                  setPesan(null);
                  setTimeout(
                    () =>
                      document
                        .getElementById("tabel-induk")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                    50,
                  );
                }}
                className={`${BTN} bg-brand-600 text-white ring-brand-600 hover:bg-brand-700`}
              >
                <Ikon d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                Ubah plan
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => (setTempelBuka(!tempelBuka), setPesan(null))}
                className={`${BTN} ${rows.length ? "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400" : "bg-brand-600 text-white ring-brand-600 hover:bg-brand-700"}`}
              >
                <Ikon d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2" />
                {tempelBuka
                  ? "Tutup tempel"
                  : rows.length
                    ? "Tempel ulang dari Excel"
                    : "Tempel dari Excel"}
              </button>
            )}
            {rows.length > 0 && !ubah && (
              <>
                <a
                  href={`/api/ppic/unduh/plan-induk.pdf?bulan=${bulan}`}
                  target="_blank"
                  rel="noopener"
                  className={`${BTN} bg-white text-slate-700 ring-slate-200 hover:ring-slate-400`}
                  title="Buka PDF A4 landscape, lalu tekan Ctrl+P untuk mencetak"
                >
                  <Ikon d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" />
                  Cetak / PDF
                </a>
                <a
                  href={`/api/ppic/unduh/plan-induk.xlsx?bulan=${bulan}`}
                  className={`${BTN} bg-white text-slate-700 ring-slate-200 hover:ring-slate-400`}
                >
                  <Ikon d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                  Unduh Excel
                </a>
              </>
            )}
            {canEdit && !ubah && (
              <p className="min-w-0 flex-1 basis-64 text-xs text-slate-500">
                <b>Ubah plan</b>: klik angka di tabel lalu ketik, tambah atau
                hapus baris part, lalu Simpan. <b>Tempel</b>: di Excel{" "}
                <b>PLAN PRODUCTION</b> blok dari baris <b>SECTION</b> sampai
                part terakhir, Ctrl+C, lalu tempel.
              </p>
            )}
          </div>
          {canEdit && ubah && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
              <b>Mode ubah aktif.</b>
              <span>
                Klik angka di tabel lalu ketik. Baris part bisa ditambah di
                bawah tabel atau dihapus dengan tombol ✕. Total kelompok ikut
                menyesuaikan. Tekan <b>Simpan Monthly Production Plan</b> di bawah layar.
              </span>
            </div>
          )}
          {tempelBuka && (
            <div className="mt-3 grid gap-2">
              <textarea
                autoFocus
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
                rows={7}
                placeholder={
                  "SECTION\t\tMolding\tPress\tBarrel\tDrum Pf\tBowl Pf\tSeiretsu\tSenbetsu\tWash\tFG\tDelivery\nMETAL/Iron\t\t0\t27,396,000\t24,822,300\t...\n627 -J*KD\tD1\t\t6,652,800\t3,866,400\t..."
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
              />
              <div>
                <button
                  type="button"
                  disabled={!teks.trim()}
                  onClick={terapkan}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Masukkan ke tabel
                </button>
              </div>
            </div>
          )}
          {pesan && (
            <div
              className={`mt-3 rounded-xl px-3 py-2 text-sm ${pesan.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
            >
              <div className="font-medium">{pesan.t}</div>
              {pesan.detail?.map((d) => (
                <div key={d} className="text-xs">
                  {d}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-200/70">
          <div className="text-lg font-semibold text-slate-900">
            Monthly Production Plan {bulan} belum diisi
          </div>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Monthly Production Plan adalah patokan plan bulanan semua section. Pilih cara
            mengisi:
          </p>
          {canEdit && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {prev.length > 0 && (
                <button
                  type="button"
                  onClick={() => mulai(prev, true)}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  Salin dari {namaPrev}
                </button>
              )}
              <button
                type="button"
                onClick={() => mulai(prev, false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
              >
                Isi manual di tabel
              </button>
              <button
                type="button"
                onClick={() => setTempelBuka(true)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                Tempel dari Excel
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          id="tabel-induk"
          className={`scroll-mt-4 overflow-hidden rounded-2xl bg-white shadow-sm ${ubah ? "ring-2 ring-amber-300" : "ring-1 ring-slate-200/70"}`}
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                FR/PPC/02
              </div>
              <div className="text-lg font-bold tracking-tight text-slate-900">
                Plan Production PT. Takai Seiki Indonesia
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2 text-slate-500">
                Up date
                {canEdit && ubah ? (
                  <input
                    type="date"
                    value={tgl}
                    onChange={(e) => setTgl(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-slate-800"
                  />
                ) : (
                  <b className="text-slate-800">{tgl || "-"}</b>
                )}
              </label>
              <label className="flex items-center gap-2 text-slate-500">
                PIC
                {canEdit && ubah ? (
                  <input
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    placeholder="nama PIC PPIC"
                    className="w-40 rounded-lg border border-slate-200 px-2 py-1 text-slate-800"
                  />
                ) : (
                  <b className="text-slate-800">{pic || "-"}</b>
                )}
              </label>
            </div>
          </div>
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-[13px]">
              <thead className="sticky top-0 z-20">
                <tr className="bg-slate-800 text-white">
                  <th className="sticky left-0 z-30 min-w-[170px] bg-slate-800 py-2.5 pl-4 pr-2 text-left text-[11px] font-semibold uppercase tracking-wider">
                    Section
                  </th>
                  {kolom.map((s) => (
                    <th
                      key={s.k}
                      className="min-w-[104px] px-2 py-2.5 text-right text-[12px] font-semibold"
                    >
                      {s.nama}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {KELOMPOK.map((k) => (
                  <tr key={k.k} className="bg-slate-50/70">
                    <td className="sticky left-0 z-10 border-b border-slate-100 bg-slate-50 py-1.5 pl-4 pr-2 font-semibold text-slate-800">
                      {k.nama}
                    </td>
                    {kolom.map((s) => {
                      const t = totalRow(k.k);
                      const beda =
                        rows.some((r) => r.kelompok === k.k && !r.part) &&
                        ada(s.k, t) &&
                        Math.abs(v(s.k, t) - jumlahPart(s.k, k.k)) >
                          TOLERANSI &&
                        blok(k.k).length > 0;
                      return (
                        <td
                          key={s.k}
                          className={`border-b border-slate-100 py-1 ${beda ? "bg-amber-50" : ""}`}
                          title={
                            beda
                              ? `Jumlah baris part: ${n0(jumlahPart(s.k, k.k))}`
                              : undefined
                          }
                        >
                          {sel_(s.k, t, true)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="bg-sky-100/70">
                  <td className="sticky left-0 z-10 border-b border-sky-200 bg-sky-100 py-2 pl-4 pr-2 font-bold text-slate-900">
                    Total Production
                  </td>
                  {kolom.map((s) => (
                    <td
                      key={s.k}
                      className="border-b border-sky-200 px-2 py-2 text-right font-bold tabular-nums text-slate-900"
                    >
                      {n0(total(s.k))}
                    </td>
                  ))}
                </tr>
                {(["plastic", "metal", "shield"] as Kelompok[]).map((k) =>
                  blok(k).length ? (
                    <Blok
                      key={k}
                      judul={KELOMPOK.find((x) => x.k === k)!.nama}
                      span={kolom.length + 1}
                    >
                      {blok(k).map((r, i, arr) => (
                        <tr key={rk(r)} className="group">
                          <td className="sticky left-0 z-10 border-b border-slate-100 bg-white py-1 pl-4 pr-2 group-hover:bg-slate-50">
                            {canEdit && ubah && (
                              <button
                                type="button"
                                title="Hapus baris"
                                onClick={() => hapusPart(r)}
                                className="float-right ml-1 rounded px-1 text-xs text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                              >
                                ✕
                              </button>
                            )}
                            {r.d ? (
                              <span className="flex items-center gap-2">
                                <span
                                  className={`min-w-0 flex-1 truncate ${arr[i - 1]?.part === r.part ? "text-transparent" : "font-medium text-slate-800"}`}
                                >
                                  {r.part}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-600">
                                  {r.d}
                                </span>
                              </span>
                            ) : (
                              <span className="font-medium text-slate-800">
                                {r.part}
                              </span>
                            )}
                          </td>
                          {kolom.map((s) => (
                            <td
                              key={s.k}
                              className="border-b border-slate-100 py-0.5 group-hover:bg-slate-50/60"
                            >
                              {sel_(s.k, r)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </Blok>
                  ) : null,
                )}
              </tbody>
            </table>
          </div>
          {canEdit && ubah && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-sm">
              <span className="font-semibold text-slate-700">Tambah part</span>
              <select
                value={baru.kelompok}
                onChange={(e) =>
                  setBaru((b) => ({
                    ...b,
                    kelompok: e.target.value as Kelompok,
                  }))
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5"
              >
                {KELOMPOK.map((k) => (
                  <option key={k.k} value={k.k}>
                    {k.nama}
                  </option>
                ))}
              </select>
              <input
                value={baru.part}
                onChange={(e) =>
                  setBaru((b) => ({ ...b, part: e.target.value }))
                }
                onKeyDown={(e) => e.key === "Enter" && tambahPart()}
                placeholder="nama part, mis. 627 -J*KD"
                className="w-56 rounded-lg border border-slate-200 bg-white px-2 py-1.5"
              />
              <select
                value={baru.d}
                onChange={(e) => setBaru((b) => ({ ...b, d: e.target.value }))}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5"
              >
                <option value="">tanpa D</option>
                <option value="D1">D1</option>
                <option value="D2">D2</option>
              </select>
              <button
                type="button"
                onClick={tambahPart}
                disabled={!baru.part.trim()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white disabled:opacity-40"
              >
                + Tambah
              </button>
              <span className="text-xs text-slate-500">
                Total kelompok ikut berubah saat angka part diubah.
              </span>
            </div>
          )}
          {(catatan || (canEdit && ubah)) && (
            <div className="border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
              <span className="font-semibold text-slate-700">Catatan{canEdit && ubah ? " (ikut tercetak di kotak Catatan PDF)" : ""}: </span>
              {canEdit && ubah ? (
                <input
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="mis. Target Press 85%, target Molding 90%"
                  className="w-full max-w-3xl rounded-lg border border-slate-200 px-2 py-1"
                />
              ) : (
                catatan
              )}
            </div>
          )}
        </div>
      )}

      {canEdit && ubah && rows.length > 0 && (
        <div className="sticky bottom-16 z-30 mt-4 lg:bottom-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl">
            <div className="leading-tight">
              <div className="font-semibold">
                {rows.filter((r) => r.part).length} baris part
              </div>
              <div className="text-xs text-slate-400">
                Simpan mengganti Monthly Production Plan {bulan}
              </div>
            </div>
            {pesan && !pesan.ok && (
              <span className="text-rose-300">{pesan.t}</span>
            )}
            <button
              type="button"
              onClick={() => location.reload()}
              className="ml-auto rounded-xl px-4 py-2 font-semibold text-slate-300 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              disabled={busy}
              onClick={simpan}
              className="rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40"
            >
              {busy ? "Menyimpan..." : "Simpan Monthly Production Plan"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Blok({
  judul,
  span,
  children,
}: {
  judul: string;
  span: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <tr>
        <td
          colSpan={span}
          className="sticky left-0 border-b border-slate-200 bg-white px-4 pb-1.5 pt-4 text-[11px] font-bold uppercase tracking-wider text-brand-700"
        >
          {judul}
        </td>
      </tr>
      {children}
    </>
  );
}
