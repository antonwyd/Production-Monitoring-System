import "server-only";
import { audit, del, ins, sel, upd, ups } from "./db/supa";
import type {
  HasilBaca,
  KapBarelLine,
  KapWashMesin,
  KapWashType,
} from "./kapasitasXlsx";
import { daftarMesin as mesinPress } from "./press/data";
import {
  daftarMesin as mesinMolding,
  kapasitasMolding,
  masterType,
  riwayatType,
} from "./molding/data";
import { typeAktif } from "./molding/logic";
import { daftarType as typeBarel, settingBulan } from "./barel/data";
import { todayJakarta } from "./dates";

const semua = <T>(p: string) => sel<T>(p).catch(() => [] as T[]);
export const barelLine = () =>
  semua<KapBarelLine & { diubah_oleh: string; diubah_pada: string }>(
    "barel_kapasitas_line?select=line,mc_jam,jam_hari,catatan,diubah_oleh,diubah_pada",
  );
export const washType = () =>
  semua<KapWashType>(
    "washing_type?order=kelompok,type,d&select=kelompok,type,d,qty_busket,mesin,aktif,catatan",
  );
export const washMesin = () =>
  semua<KapWashMesin>(
    "washing_mesin?order=mesin&select=mesin,kelompok,busket_jam,jam_hari,catatan",
  );

/** Semua master kapasitas untuk halaman PPIC > Kapasitas. */
export async function dataKapasitas() {
  const today = todayJakarta();
  const [
    press,
    mold,
    kap,
    master,
    riwayat,
    bType,
    bLine,
    wType,
    wMesin,
    bBulan,
  ] = await Promise.all([
    mesinPress(),
    mesinMolding(),
    kapasitasMolding(),
    masterType(),
    riwayatType(),
    typeBarel(),
    barelLine(),
    washType(),
    washMesin(),
    settingBulan(today.slice(0, 7)).catch(() => []),
  ]);
  return {
    press: press.filter((m) => m.aktif),
    molding: {
      mesin: mold
        .filter((m) => m.aktif)
        .map((m) => ({
          ...m,
          typeAktif: typeAktif(riwayat, m.id, today)?.type ?? null,
        })),
      kap,
      master,
    },
    barel: { type: bType, line: bLine, bulan: bBulan },
    washing: { type: wType, mesin: wMesin },
  };
}

/** Simpan hasil upload. Press: ubah std pcs/jam + jam kerja tiap MC. Molding/Washing: ganti seluruh master. Barrel: QTY per M/c + kapasitas line. */
export async function simpanKapasitas(
  d: HasilBaca,
  oleh: string,
  namaFile: string,
) {
  const now = new Date().toISOString();
  if (d.jenis === "press") {
    const mesin = await mesinPress();
    const K = new Map(mesin.map((m) => [m.kode, m]));
    const tidakAda = d.press.filter((x) => !K.has(x.mc)).map((x) => x.mc);
    if (tidakAda.length)
      throw new Error(`MC tidak ada di master Press: ${tidakAda.join(", ")}.`);
    const lama = mesin.map((m) => ({
      mc: m.kode,
      pcs_jam: m.std_pcs_jam,
      jam: m.jam_plan_hari,
    }));
    for (const x of d.press)
      await upd(`mesin?id=eq.${K.get(x.mc)!.id}`, {
        std_pcs_jam: x.pcs_jam,
        jam_plan_hari: x.jam_hari,
      });
    await audit(
      oleh,
      "kapasitas",
      "press",
      "upload kapasitas press",
      { mc: lama },
      { file: namaFile, mc: d.press.length },
    );
    return d.press.length;
  }
  if (d.jenis === "molding") {
    const mesin = await mesinMolding();
    const K = new Map(mesin.map((m) => [m.kode, m.id]));
    const tidakAda = [
      ...new Set(d.molding.filter((x) => !K.has(x.mc)).map((x) => x.mc)),
    ];
    if (tidakAda.length)
      throw new Error(`MC tidak ada di Molding: ${tidakAda.join(", ")}.`);
    if (!d.molding.length)
      throw new Error("Belum ada baris dengan Type + MC yang terisi.");
    const lama = await kapasitasMolding();
    await del("molding_kapasitas?mesin_id=gt.0");
    await ins(
      "molding_kapasitas",
      d.molding.map((x) => ({
        type: x.type,
        mesin_id: K.get(x.mc)!,
        ct: x.ct,
        cavity_aktif: x.cavity_aktif,
        cavity_total: x.cavity_total,
        pcs_jam: x.pcs_jam,
        jam_hari: x.jam_hari,
        catatan: x.catatan,
        diubah_oleh: oleh,
        diubah_pada: now,
      })),
    );
    await audit(
      oleh,
      "kapasitas",
      "molding",
      "upload kapasitas molding",
      { baris: lama.length },
      { file: namaFile, baris: d.molding.length },
    );
    return d.molding.length;
  }
  if (d.jenis === "barel") {
    const ada = await typeBarel();
    const K = new Map(ada.map((t) => [`${t.type}|${t.d}`, t]));
    let urut = ada.reduce((a, t) => Math.max(a, t.urut ?? 0), 0);
    for (const t of d.type) {
      if (!t.type || !/^D[12]$/.test(t.d)) continue;
      const lama = K.get(`${t.type}|${t.d}`);
      if (lama)
        await upd(`barel_type?id=eq.${lama.id}`, {
          qty_kakei: t.qty_kakei,
          qty_jiki: t.qty_jiki,
          aktif: t.aktif,
          diubah_oleh: oleh,
          diubah_pada: now,
        });
      else
        await ins("barel_type", [
          {
            urut: ++urut,
            type: t.type,
            d: t.d,
            qty_kakei: t.qty_kakei,
            qty_jiki: t.qty_jiki,
            aktif: t.aktif,
            diubah_oleh: oleh,
            diubah_pada: now,
          },
        ]);
    }
    if (d.line.length)
      await ups(
        "barel_kapasitas_line",
        d.line.map((l) => ({ ...l, diubah_oleh: oleh, diubah_pada: now })),
        "line",
      );
    await audit(oleh, "kapasitas", "barel", "upload konversi barrel", null, {
      file: namaFile,
      type: d.type.length,
      line: d.line.length,
    });
    if (d.wash) await simpanWash(d.wash, oleh, namaFile, now);
    return d.type.length;
  }
  await simpanWash(d, oleh, namaFile, now);
  return d.type.length;
}

async function simpanWash(
  d: { type: KapWashType[]; mesin: KapWashMesin[] },
  oleh: string,
  namaFile: string,
  now: string,
) {
  await del("washing_type?type=neq.__");
  if (d.type.length)
    await ins(
      "washing_type",
      d.type.map((t) => ({ ...t, diubah_oleh: oleh, diubah_pada: now })),
    );
  await del("washing_mesin?mesin=neq.__");
  if (d.mesin.length)
    await ins(
      "washing_mesin",
      d.mesin.map((m) => ({ ...m, diubah_oleh: oleh, diubah_pada: now })),
    );
  await audit(oleh, "kapasitas", "washing", "upload konversi washing", null, {
    file: namaFile,
    type: d.type.length,
    mesin: d.mesin.length,
  });
}

const angka = (s: string | undefined) => {
  const t = String(s ?? "")
    .replace(/\s/g, "")
    .replace(",", ".");
  if (t === "") return null;
  const v = Number(t);
  if (!Number.isFinite(v) || v < 0)
    throw new Error(`Angka tidak valid: "${s}".`);
  return v;
};

/** Simpan perubahan master kapasitas dari tabel "Ubah langsung" (tanpa upload). */
export async function simpanManual(
  mode: "press" | "molding" | "barel" | "barel_line",
  rows: Record<string, string>[],
  oleh: string,
  terapkanSejak?: string,
) {
  const now = new Date().toISOString();
  if (mode === "press")
    return simpanKapasitas(
      {
        jenis: "press",
        press: rows.map((r) => ({
          mc: r.mc,
          pcs_jam: angka(r.pcs_jam) ?? 0,
          jam_hari: angka(r.jam_hari) ?? 0,
          catatan: null,
        })),
        pesan: [],
      },
      oleh,
      "Input manual",
    );
  if (mode === "barel") {
    const type = rows.map((r) => {
      if (!r.type?.trim()) throw new Error("Nama type wajib diisi.");
      if (!/^D[12]$/.test(r.d))
        throw new Error(`D untuk ${r.type} harus D1 atau D2.`);
      const q = angka(r.qty);
      return {
        type: r.type.trim(),
        d: r.d,
        qty_kakei: q,
        qty_jiki: q,
        aktif: true,
      };
    });
    const n = await simpanKapasitas(
      { jenis: "barel", type, line: [], wash: null, pesan: [] },
      oleh,
      "Input manual",
    );
    const ikut = terapkanSejak
      ? await terapkanKeInput(type, terapkanSejak, oleh, now)
      : 0;
    return { baris: n, ikut };
  }
  if (mode === "barel_line") {
    const bulan = todayJakarta().slice(0, 7);
    for (const r of rows) {
      const line = r.line === "jiki" ? "jiki" : "kakei";
      const mc = angka(r.mc_hari);
      if (!mc) throw new Error("M/c per hari wajib diisi.");
      await ups(
        "barel_kapasitas_line",
        [
          {
            line,
            mc_jam: mc / 8,
            jam_hari: 8,
            catatan: "Input manual",
            diubah_oleh: oleh,
            diubah_pada: now,
          },
        ],
        "line",
      );
      // Target harian Barrel memakai plan M/c per hari bulan ini dan sesudahnya.
      await upd(`barel_bulan?line=eq.${line}&bulan=gte.${bulan}`, {
        plan_mc_hari: mc,
        diubah_oleh: oleh,
        diubah_pada: now,
      });
    }
    await audit(
      oleh,
      "kapasitas",
      "barel",
      "ubah M/c per hari (manual)",
      null,
      rows,
    );
    return rows.length;
  }
  // molding: master type (CT + cavity)
  const ada = await masterType();
  const lama = new Map(ada.map((t) => [t.kode, t]));
  const semua = await sel<{ kode: string; urut: number }>(
    "molding_type?select=kode,urut",
  );
  let urut = semua.reduce((a, t) => Math.max(a, t.urut ?? 0), 0);
  for (const r of rows) {
    const kode = r.kode?.trim();
    if (!kode) throw new Error("Nama type wajib diisi.");
    const ct = angka(r.ct);
    const cav = r.cavity?.trim() || null;
    if (cav && !/^\d+\s*\/\s*\d+$/.test(cav))
      throw new Error(`Cavity ${kode} harus seperti 2/4.`);
    const cavity = cav ? cav.replace(/\s/g, "") : null;
    if (lama.has(kode) || semua.some((t) => t.kode === kode))
      await upd(`molding_type?kode=eq.${encodeURIComponent(kode)}`, {
        ct,
        cavity,
        aktif: true,
      });
    else
      await ins("molding_type", [
        {
          kode,
          urut: ++urut,
          ct,
          cavity,
          aktif: true,
          diinput_oleh: oleh,
          diinput_pada: now,
        },
      ]);
  }
  await audit(
    oleh,
    "molding_type",
    "kapasitas",
    "ubah CT + cavity (manual)",
    rows.map((r) => lama.get(r.kode) ?? null),
    rows,
  );
  return rows.length;
}

/**
 * Standar pcs/tsubo baru ikut diterapkan ke input Barrel yang sudah tersimpan sejak tanggal tertentu
 * (pilihan PPIC saat mengubah master). Input sebelum tanggal itu tetap memakai standar lamanya.
 */
async function terapkanKeInput(
  type: { type: string; d: string; qty_kakei: number | null; qty_jiki: number | null }[],
  sejak: string,
  oleh: string,
  now: string,
): Promise<number> {
  const master = new Map((await typeBarel()).map((t) => [`${t.type}|${t.d}`, t.id]));
  let n = 0;
  const log: unknown[] = [];
  for (const t of type) {
    const id = master.get(`${t.type}|${t.d}`);
    if (!id) continue;
    const lama = await sel<{ tanggal: string; line: string; qty_per_mc: number }>(
      `barel_hasil?type_id=eq.${id}&tanggal=gte.${sejak}&select=tanggal,line,qty_per_mc`,
    );
    for (const L of ["kakei", "jiki"] as const) {
      const q = L === "kakei" ? t.qty_kakei : t.qty_jiki;
      const kena = lama.filter((h) => h.line === L && Number(h.qty_per_mc) !== q);
      if (!q || !kena.length) continue;
      await upd(`barel_hasil?type_id=eq.${id}&line=eq.${L}&tanggal=gte.${sejak}`, {
        qty_per_mc: q,
        diubah_oleh: `${oleh} (standar baru)`,
        diubah_pada: now,
      });
      n += kena.length;
      log.push({ type: t.type, d: t.d, line: L, baru: q, lama: kena });
    }
  }
  if (n) await audit(oleh, "barel_hasil", `sejak ${sejak}`, "terapkan standar baru ke input", log, { baris: n });
  return n;
}
