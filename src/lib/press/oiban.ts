import "server-only";
import { HttpError } from "../auth";
import { audit, del, ins, sel, upd, ups } from "../db/supa";
import type { OibanBaris } from "./oibanParse";

export type Oiban = OibanBaris & { id: number; tanggal: string; mesin_id: number; kirim_tanggal: string | null; kirim_oleh: string | null; diinput_oleh: string };
const COLS = "id,tanggal,mesin_id,item,item_id,lot,oiban,qty,kirim_tanggal,kirim_oleh,diinput_oleh";
const inList = (ids: number[]) => `in.(${ids.join(",")})`;

/** Oiban hasil satu MC pada satu tanggal. */
export const oibanHasil = (tanggal: string, mesinId: number) => sel<Oiban>(`press_oiban?tanggal=eq.${tanggal}&mesin_id=eq.${mesinId}&select=${COLS}&order=item,lot,oiban`);

/** Semua oiban yang belum dikirim (stok Press). */
export const oibanStok = () => sel<Oiban>(`press_oiban?kirim_tanggal=is.null&select=${COLS}&order=item,lot,oiban&limit=20000`);

/** Oiban yang dikirim pada satu tanggal. */
export const oibanTerkirim = (tanggal: string) => sel<Oiban>(`press_oiban?kirim_tanggal=eq.${tanggal}&select=${COLS}&order=item,lot,oiban`);

/** Tambah oiban hasil MC. Oiban yang sudah ada (item + lot + oiban sama) ditolak. */
export async function tambahOiban(tanggal: string, mesinId: number, rows: OibanBaris[], oleh: string) {
  const kunci = (r: { item: string; lot: string; oiban: number }) => `${r.item}|${r.lot}|${r.oiban}`;
  const unik = new Map(rows.map((r) => [kunci(r), r]));
  if (unik.size !== rows.length) throw new HttpError(422, "Ada oiban yang sama dua kali di daftar.");
  const lots = [...new Set(rows.map((r) => r.lot))];
  const ada = await sel<Oiban>(`press_oiban?lot=in.(${lots.map((l) => encodeURIComponent(`"${l.replace(/"/g, "")}"`)).join(",")})&select=${COLS}`);
  const dobel = ada.filter((a) => unik.has(kunci(a)));
  if (dobel.length) throw new HttpError(409, `Oiban sudah ada di stok: ${dobel.slice(0, 8).map((d) => `${d.item} lot ${d.lot} #${d.oiban}`).join(", ")}${dobel.length > 8 ? ` dan ${dobel.length - 8} lagi` : ""}.`);
  const dibuat = await ins<Oiban>("press_oiban", rows.map((r) => ({ tanggal, mesin_id: mesinId, item: r.item.trim(), item_id: r.item_id?.trim() || null, lot: r.lot.trim(), oiban: r.oiban, qty: r.qty, diinput_oleh: oleh })));
  await audit(oleh, "press_oiban", `${tanggal}|${mesinId}`, "tambah oiban", null, { n: rows.length, qty: rows.reduce((a, r) => a + r.qty, 0) });
  return dibuat.length;
}

/** Hapus oiban yang belum dikirim. */
export async function hapusOiban(ids: number[], oleh: string) {
  const rows = await sel<Oiban>(`press_oiban?id=${inList(ids)}&select=${COLS}`);
  const terkirim = rows.filter((r) => r.kirim_tanggal);
  if (terkirim.length) throw new HttpError(409, `${terkirim.length} oiban sudah dikirim ke Barrel. Batalkan kirimannya dulu.`);
  if (!rows.length) return 0;
  await del(`press_oiban?id=${inList(rows.map((r) => r.id))}&kirim_tanggal=is.null`);
  await audit(oleh, "press_oiban", rows.map((r) => r.id).join(","), "hapus oiban", rows, null);
  return rows.length;
}

/** Tambah/kurangi qty kirim ke Barrel per MC (press_kirim) supaya stok per MC tetap sama dengan oiban. */
async function geserKirim(tanggal: string, perMc: Map<number, { qty: number; type: string }>, oleh: string) {
  if (!perMc.size) return;
  const lama = await sel<{ mesin_id: number; qty: number; type: string | null }>(`press_kirim?tanggal=eq.${tanggal}&mesin_id=${inList([...perMc.keys()])}&select=mesin_id,qty,type`);
  const L = new Map(lama.map((k) => [k.mesin_id, k]));
  for (const [mesinId, d] of perMc) {
    const baru = Number(L.get(mesinId)?.qty ?? 0) + d.qty;
    if (baru > 0) await ups("press_kirim", [{ tanggal, mesin_id: mesinId, type: L.get(mesinId)?.type ?? d.type, qty: baru, tujuan: "Barrel", diinput_oleh: oleh, diinput_pada: new Date().toISOString() }], "tanggal,mesin_id");
    else if (L.has(mesinId)) await del(`press_kirim?tanggal=eq.${tanggal}&mesin_id=eq.${mesinId}`);
  }
}

const perMcDari = (rows: Oiban[], tanda: 1 | -1) => {
  const m = new Map<number, { qty: number; type: string }>();
  for (const r of rows) {
    const x = m.get(r.mesin_id) ?? { qty: 0, type: r.item };
    x.qty += tanda * r.qty;
    m.set(r.mesin_id, x);
  }
  return m;
};

/** Kirim oiban ke Barrel pada tanggal itu. Hanya oiban yang masih di stok. */
export async function kirimOiban(tanggal: string, ids: number[], oleh: string) {
  const rows = await sel<Oiban>(`press_oiban?id=${inList(ids)}&select=${COLS}`);
  const sudah = rows.filter((r) => r.kirim_tanggal);
  if (sudah.length) throw new HttpError(409, `${sudah.length} oiban sudah dikirim sebelumnya: ${sudah.slice(0, 6).map((r) => `#${r.oiban}`).join(", ")}.`);
  const awal = rows.filter((r) => r.tanggal > tanggal);
  if (awal.length) throw new HttpError(422, `Oiban ${awal.slice(0, 6).map((r) => `#${r.oiban}`).join(", ")} baru diproduksi sesudah tanggal kirim.`);
  if (!rows.length) return { n: 0, qty: 0 };
  const ok = await upd<Oiban>(`press_oiban?id=${inList(rows.map((r) => r.id))}&kirim_tanggal=is.null`, { kirim_tanggal: tanggal, kirim_oleh: oleh, kirim_pada: new Date().toISOString() });
  const jadi = rows.filter((r) => ok.some((o) => o.id === r.id));
  await geserKirim(tanggal, perMcDari(jadi, 1), oleh);
  const qty = jadi.reduce((a, r) => a + r.qty, 0);
  await audit(oleh, "press_oiban", tanggal, "kirim oiban ke Barrel", null, { ids: jadi.map((r) => r.id), qty });
  return { n: jadi.length, qty };
}

/** Batalkan kiriman oiban (kembali ke stok). */
export async function batalKirimOiban(ids: number[], oleh: string) {
  const rows = (await sel<Oiban>(`press_oiban?id=${inList(ids)}&select=${COLS}`)).filter((r) => r.kirim_tanggal);
  if (!rows.length) return 0;
  await upd(`press_oiban?id=${inList(rows.map((r) => r.id))}`, { kirim_tanggal: null, kirim_oleh: null, kirim_pada: null });
  const perTgl = new Map<string, Oiban[]>();
  for (const r of rows) perTgl.set(r.kirim_tanggal!, [...(perTgl.get(r.kirim_tanggal!) ?? []), r]);
  for (const [tgl, list] of perTgl) await geserKirim(tgl, perMcDari(list, -1), oleh);
  await audit(oleh, "press_oiban", rows.map((r) => r.id).join(","), "batal kirim oiban", rows, null);
  return rows.length;
}
