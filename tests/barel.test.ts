import { describe, expect, it } from "vitest";
import fx from "./fixtures/barel-des-2026.json";
import { hariLine, jamDariMc, kalender, masalahHari, rekapType, tidakStatus, ringkasLine, type HasilRow, type Kal, type Line, type Setting, type TypeRow } from "@/lib/barel/logic";

// Data asli dari "LAPORAN HARIAN BAREL NOV 2026 - v6.xlsx" (bulan Desember 2026, data s/d 18 Des).
const bulan = fx.setting.bulan;
const types: TypeRow[] = fx.types.map((t, i) => ({ id: i + 1, urut: t.urut, type: t.type, d: t.d, qty_kakei: t.qty_kakei, qty_jiki: t.qty_jiki, aktif: true }));
const hasil: HasilRow[] = fx.hasil.map((h) => ({ tanggal: h.tanggal, line: h.line as Line, type_id: h.urut, mc_reg: h.mc_reg, mc_ot: h.mc_ot, qty_per_mc: h.qty_per_mc }));
const setting = (line: Line): Setting => ({ bulan, line, ...(fx.setting[line] as Omit<Setting, "bulan" | "line">) });
const kal = kalender(bulan, fx.kalender as Kal[]);
const asOf = "2026-12-18";

describe("Barrel vs Excel Desember 2026", () => {
  it("hari kerja 18 (libur 25 & 28-31 Des)", () => {
    expect(kal.filter((k) => k.kerja).length).toBe(18);
    expect(kal.find((k) => k.tanggal === "2026-12-25")!.kerja).toBe(false);
  });
  it("actual & M/c sama dengan DASHBOARD Excel", () => {
    const k = ringkasLine(setting("kakei"), hariLine(bulan, "kakei", setting("kakei"), kal, hasil, [], asOf), asOf);
    const j = ringkasLine(setting("jiki"), hariLine(bulan, "jiki", setting("jiki"), kal, hasil, [], asOf), asOf);
    expect(k.act).toBe(fx.expected.kakei_act);
    expect(j.act).toBe(fx.expected.jiki_act);
    expect(k.mcReg).toBe(fx.expected.kakei_mc);
    expect(j.mcReg).toBe(fx.expected.jiki_mc_reg);
    expect(j.mcOt).toBe(fx.expected.jiki_mc_ot);
    expect(k.hariKerjaSd).toBe(14);
    // Time Required plan = 150 M/c x 18 hari / 17,5 = 154,3 jam; overtime perlu 18,3 jam (Excel F49/F50)
    expect(k.timeRequired).toBeCloseTo(154.2857, 3);
    expect(k.overtimePerlu).toBeCloseTo(18.2857, 3);
    expect(j.jamOt).toBeCloseTo(2.3415, 3);
  });
  it("status hari: 1 Des Kakei 90 dari 150 M/c = tidak target", () => {
    const h = hariLine(bulan, "kakei", setting("kakei"), kal, hasil, [], asOf);
    expect(h[0].mcReg).toBe(90);
    expect(h[0].status).toBe("tidak");
    expect(h.find((x) => x.tanggal === "2026-12-05")!.status).toBe("libur");
  });
  it("Exec Plan diubah menurunkan plan pcs secara proporsional", () => {
    const s = setting("kakei");
    const h = hariLine(bulan, "kakei", s, kal, hasil, [{ tanggal: "2026-12-01", line: "kakei", exec_mc: 75 } as never], asOf);
    expect(h[0].execPcs).toBeCloseTo(h[0].planPcs / 2, 3);
    expect(h[0].status).toBe("target");
  });
  it("rekap per type + status PDCA", () => {
    const r = rekapType(types, [], hasil, asOf);
    expect(r.reduce((a, x) => a + x.act.kakei + x.act.jiki, 0)).toBe(fx.expected.kakei_act + fx.expected.jiki_act);
  });
  it("sebab tidak target & status PDCA", () => {
    const ms = [
      { id: 1, line: "kakei", tanggal_mulai: "2026-12-09", tanggal_akhir: "2026-12-11", status: "open" as const, judul: "a" },
      { id: 2, line: null, tanggal_mulai: "2026-12-18", tanggal_akhir: null, status: "close" as const, judul: "b" },
    ];
    expect(tidakStatus(undefined, [])).toBe("sebab");
    expect(tidakStatus({ sebab: "Other job" }, [])).toBe("other");
    expect(tidakStatus({ sebab: "Masalah" }, [])).toBe("belum");
    expect(tidakStatus({ sebab: "Masalah" }, masalahHari("2026-12-10", "kakei", ms))).toBe("open");
    expect(masalahHari("2026-12-10", "jiki", ms)).toHaveLength(0);
    expect(tidakStatus({ sebab: "Masalah" }, masalahHari("2026-12-18", "jiki", ms))).toBe("close");
    expect(jamDariMc(150, 17.5)).toBeCloseTo(8.571, 2);
    expect(jamDariMc(150, null)).toBeNull();
  });
});
