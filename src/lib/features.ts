/**
 * Fitur yang sementara disembunyikan (permintaan Anton, 2 Nov 2026).
 * Kode & data tetap ada; ubah ke true untuk menampilkan lagi.
 */
export const FEATURES = {
  /** Production Report > Plan vs Actual (laporan Presdir) + input plan. */
  planActual: false,
  /** Rencana Lembur (/overtime). */
  overtime: false,
  /** Forecast vs PO customer (/forecast). Disembunyikan 1 Des 2026 (permintaan Anton); data tab "Forecast Harian"/"PO Harian" tetap. */
  forecast: false,
  /** Perencanaan > Rencana Hari Ini (/perencanaan): alokasi orang & mesin pagi hari. Disembunyikan 23 Nov 2026 (belum dipakai). */
  planning: false,
  /** Modul Press (beranda, /press, Plan Press di PPIC). Rilis 29 Des 2026 khusus Barrel untuk trial; Press masih uji, hanya admin. */
  press: false,
  /** Modul Molding (beranda, /molding, Plan Molding di PPIC). Masih pengembangan, hanya admin. */
  molding: false,
};

/** Modul Press terlihat? Saat belum dirilis hanya admin (untuk uji). */
export const lihatPress = (role: string) => FEATURES.press || role === "admin";

/** Modul Molding terlihat? Saat belum dirilis hanya admin (untuk uji). */
export const lihatMolding = (role: string) => FEATURES.molding || role === "admin";

export const REPORT_HOME = FEATURES.planActual ? "/production-report" : "/production-report/rekap";
