import "server-only";
import { audit, del, ins, sel, upd, ups } from "./db/supa";
import type { HasilBaca, KapBarelLine, KapWashMesin, KapWashType } from "./kapasitasXlsx";
import { daftarMesin as mesinPress } from "./press/data";
import { daftarMesin as mesinMolding, kapasitasMolding, masterType, riwayatType } from "./molding/data";
import { typeAktif } from "./molding/logic";
import { daftarType as typeBarel } from "./barel/data";
import { todayJakarta } from "./dates";

const semua = <T>(p: string) => sel<T>(p).catch(() => [] as T[]);
export const barelLine = () => semua<KapBarelLine & { diubah_oleh: string; diubah_pada: string }>("barel_kapasitas_line?select=line,mc_jam,jam_hari,catatan,diubah_oleh,diubah_pada");
export const washType = () => semua<KapWashType>("washing_type?order=kelompok,type,d&select=kelompok,type,d,qty_busket,mesin,aktif,catatan");
export const washMesin = () => semua<KapWashMesin>("washing_mesin?order=mesin&select=mesin,kelompok,busket_jam,jam_hari,catatan");

/** Semua master kapasitas untuk halaman PPIC > Kapasitas. */
export async function dataKapasitas() {
  const today = todayJakarta();
  const [press, mold, kap, master, riwayat, bType, bLine, wType, wMesin] = await Promise.all([
    mesinPress(),
    mesinMolding(),
    kapasitasMolding(),
    masterType(),
    riwayatType(),
    typeBarel(),
    barelLine(),
    washType(),
    washMesin(),
  ]);
  return {
    press: press.filter((m) => m.aktif),
    molding: { mesin: mold.filter((m) => m.aktif).map((m) => ({ ...m, typeAktif: typeAktif(riwayat, m.id, today)?.type ?? null })), kap, master },
    barel: { type: bType, line: bLine },
    washing: { type: wType, mesin: wMesin },
  };
}

/** Simpan hasil upload. Press: ubah std pcs/jam + jam kerja tiap MC. Molding/Washing: ganti seluruh master. Barrel: QTY per M/c + kapasitas line. */
export async function simpanKapasitas(d: HasilBaca, oleh: string, namaFile: string) {
  const now = new Date().toISOString();
  if (d.jenis === "press") {
    const mesin = await mesinPress();
    const K = new Map(mesin.map((m) => [m.kode, m]));
    const tidakAda = d.press.filter((x) => !K.has(x.mc)).map((x) => x.mc);
    if (tidakAda.length) throw new Error(`MC tidak ada di master Press: ${tidakAda.join(", ")}.`);
    const lama = mesin.map((m) => ({ mc: m.kode, pcs_jam: m.std_pcs_jam, jam: m.jam_plan_hari }));
    for (const x of d.press) await upd(`mesin?id=eq.${K.get(x.mc)!.id}`, { std_pcs_jam: x.pcs_jam, jam_plan_hari: x.jam_hari });
    await audit(oleh, "kapasitas", "press", "upload kapasitas press", { mc: lama }, { file: namaFile, mc: d.press.length });
    return d.press.length;
  }
  if (d.jenis === "molding") {
    const mesin = await mesinMolding();
    const K = new Map(mesin.map((m) => [m.kode, m.id]));
    const tidakAda = [...new Set(d.molding.filter((x) => !K.has(x.mc)).map((x) => x.mc))];
    if (tidakAda.length) throw new Error(`MC tidak ada di Molding: ${tidakAda.join(", ")}.`);
    if (!d.molding.length) throw new Error("Belum ada baris dengan Type + MC yang terisi.");
    const lama = await kapasitasMolding();
    await del("molding_kapasitas?mesin_id=gt.0");
    await ins(
      "molding_kapasitas",
      d.molding.map((x) => ({ type: x.type, mesin_id: K.get(x.mc)!, ct: x.ct, cavity_aktif: x.cavity_aktif, cavity_total: x.cavity_total, pcs_jam: x.pcs_jam, jam_hari: x.jam_hari, catatan: x.catatan, diubah_oleh: oleh, diubah_pada: now })),
    );
    await audit(oleh, "kapasitas", "molding", "upload kapasitas molding", { baris: lama.length }, { file: namaFile, baris: d.molding.length });
    return d.molding.length;
  }
  if (d.jenis === "barel") {
    const ada = await typeBarel();
    const K = new Map(ada.map((t) => [`${t.type}|${t.d}`, t]));
    let urut = ada.reduce((a, t) => Math.max(a, t.urut ?? 0), 0);
    for (const t of d.type) {
      if (!t.type || !/^D[12]$/.test(t.d)) continue;
      const lama = K.get(`${t.type}|${t.d}`);
      if (lama) await upd(`barel_type?id=eq.${lama.id}`, { qty_kakei: t.qty_kakei, qty_jiki: t.qty_jiki, aktif: t.aktif, diubah_oleh: oleh, diubah_pada: now });
      else await ins("barel_type", [{ urut: ++urut, type: t.type, d: t.d, qty_kakei: t.qty_kakei, qty_jiki: t.qty_jiki, aktif: t.aktif, diubah_oleh: oleh, diubah_pada: now }]);
    }
    if (d.line.length) await ups("barel_kapasitas_line", d.line.map((l) => ({ ...l, diubah_oleh: oleh, diubah_pada: now })), "line");
    await audit(oleh, "kapasitas", "barel", "upload konversi barrel", null, { file: namaFile, type: d.type.length, line: d.line.length });
    if (d.wash) await simpanWash(d.wash, oleh, namaFile, now);
    return d.type.length;
  }
  await simpanWash(d, oleh, namaFile, now);
  return d.type.length;
}

async function simpanWash(d: { type: KapWashType[]; mesin: KapWashMesin[] }, oleh: string, namaFile: string, now: string) {
  await del("washing_type?type=neq.__");
  if (d.type.length) await ins("washing_type", d.type.map((t) => ({ ...t, diubah_oleh: oleh, diubah_pada: now })));
  await del("washing_mesin?mesin=neq.__");
  if (d.mesin.length) await ins("washing_mesin", d.mesin.map((m) => ({ ...m, diubah_oleh: oleh, diubah_pada: now })));
  await audit(oleh, "kapasitas", "washing", "upload konversi washing", null, { file: namaFile, type: d.type.length, mesin: d.mesin.length });
}
