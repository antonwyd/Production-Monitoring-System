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
};

export const REPORT_HOME = FEATURES.planActual ? "/production-report" : "/production-report/rekap";
