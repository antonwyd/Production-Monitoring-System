import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { setSheetsIO } from "../src/lib/sheets/qa";
import { readPlans } from "../src/lib/sheets/plan";
import { harianAwal, simpanAwalQa } from "../src/lib/qa/planQa";
import { FakeSheet } from "./fakeSheet";

const base = { month: "2027-01", section: "senbetsu-iron", production: 2_000_000, workDays: [4, 5, 6, 7, 8], hoursNormal: 0, units: 10, productivity: 900, note: "" };

describe("Plan Awal QA (PPIC) ke tab Plan Bulanan", () => {
  const sh = new FakeSheet();
  beforeAll(() => {
    sh.sheet("Plan Bulanan");
    setSheetsIO(sh);
  });
  afterAll(() => {
    setSheetsIO(null);
    vi.useRealTimers();
  });

  it("sebelum tgl 25: PPIC bisa isi dan ganti Plan Awal; tersimpan di tab yang dibaca laporan QA", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T03:00:00Z"));
    await simpanAwalQa(base, "Bayu", "ppic");
    await simpanAwalQa({ ...base, production: 2_500_000 }, "Bayu", "ppic");
    const p = await readPlans(["2027-01"]);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ section: "senbetsu-iron", production: 2_500_000, workDays: [4, 5, 6, 7, 8], by: "Bayu" });
  });

  it("setelah tgl 25: plan pcs & hari kerja terkunci, member/productivity masih boleh; admin boleh", async () => {
    vi.setSystemTime(new Date("2026-12-27T03:00:00Z"));
    await expect(simpanAwalQa({ ...base, production: 3_000_000 }, "Bayu", "ppic")).rejects.toThrow(/terkunci/);
    await expect(simpanAwalQa({ ...base, production: 2_500_000, workDays: [4, 5] }, "Bayu", "ppic")).rejects.toThrow(/terkunci/);
    await simpanAwalQa({ ...base, production: 2_500_000, units: 12 }, "Bayu", "ppic");
    expect((await readPlans(["2027-01"]))[0].units).toBe(12);
    await simpanAwalQa({ ...base, production: 3_000_000 }, "Anton", "admin");
    expect((await readPlans(["2027-01"]))[0].production).toBe(3_000_000);
  });

  it("plan harian awal = plan ÷ hari kerja, libur 0", () => {
    const h = harianAwal({ production: 1000, workDays: [4, 5] }, "2027-01");
    expect(h["2027-01-04"]).toBe(500);
    expect(h["2027-01-03"]).toBe(0);
  });
});
