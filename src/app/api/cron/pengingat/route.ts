import { handle } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { ditolakBelumUlang, menungguTelat, namaAdmin, namaLeader } from "@/lib/sheets/qa";
import { PESAN_AKTIF, statusKamus } from "@/lib/pantun";
import { kirimKe } from "@/lib/push";
import { buildToday } from "@/lib/views";

export const maxDuration = 60;

/**
 * GET /api/cron/pengingat — notifikasi HP "jangan lupa kirim laporan" untuk member QA yang belum kirim hari ini.
 * Dijalankan Vercel Cron Senin-Jumat sekitar 19:00 WIB (vercel.json); boleh juga dibuka admin yang login.
 */
export async function GET(req: Request) {
  return handle(async () => {
    const secret = process.env.CRON_SECRET;
    const isCron = !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
    if (!isCron) await requireApiRole(["admin"]);
    const hari = todayJakarta();
    const libur = [0, 6].includes(new Date(`${hari}T00:00:00Z`).getUTCDay());
    const belum = libur ? [] : (await buildToday(hari)).missing;
    let terkirim = 0;
    for (const nama of belum) {
      terkirim += await kirimKe([nama], {
        title: "⏰ Jangan lupa kirim laporan hari ini",
        body: `Halo ${nama.split(/\s+/)[0]}, laporan produksi hari ini belum terkirim. Yuk isi sekarang biar poinnya penuh! 💪`,
        url: "/",
        tag: `ingat-${hari}`,
      });
    }
    // Laporan hari sebelumnya yang ditolak dan belum dikirim ulang (7 hari terakhir).
    const tolak = (await ditolakBelumUlang(addDays(hari, -7))).filter((x) => x.date < hari);
    const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    for (const x of tolak) {
      terkirim += await kirimKe([x.member], {
        title: `❌ Laporan ${Number(x.date.slice(8, 10))} ${BLN[Number(x.date.slice(5, 7)) - 1]} masih ditolak`,
        body: `${x.note ? `Alasan: ${x.note}. ` : ""}Belum dikirim ulang. Buka aplikasi, tekan "Perbaiki & kirim ulang".`,
        url: "/",
        tag: `tolak-${x.date}`,
      });
    }
    // Leader: kiriman tanggal sebelumnya yang masih Menunggu validasi.
    const telat = await menungguTelat(hari);
    if (telat.length) {
      const fmtTgl = (d: string) => `${Number(d.slice(8, 10))} ${BLN[Number(d.slice(5, 7)) - 1]}`;
      terkirim += await kirimKe(await namaLeader(), {
        title: `⏳ ${telat.length} laporan tanggal sebelumnya belum divalidasi`,
        body: telat.slice(0, 4).map((x) => `${x.member} (${fmtTgl(x.date)})`).join(", ") + (telat.length > 4 ? `, +${telat.length - 4} lagi` : "") + ". Buka halaman leader, tab Menunggu.",
        url: "/?page=leader",
        tag: `telat-${hari}`,
      });
    }
    // v7.3: kamus kata-kata harian hampir habis -> ingatkan admin setiap Senin supaya kamus diganti baru.
    const kamus = PESAN_AKTIF ? statusKamus(hari).filter((x) => x.perluBaru) : [];
    if (kamus.length && new Date(`${hari}T00:00:00Z`).getUTCDay() === 1) {
      terkirim += await kirimKe(await namaAdmin(), {
        title: "📖 Kamus kata-kata harian hampir habis",
        body: kamus.map((x) => `${x.nama}: ${x.sisaMinggu ? `sisa ${x.sisaMinggu} minggu` : "sudah berulang"}`).join("; ") + ". Minta Claude membuat kamus baru (src/lib/kamus.ts).",
        url: "/hari-ini",
        tag: `kamus-${hari}`,
      });
    }
    return Response.json({ hari, belum: belum.length, tolak: tolak.length, telat: telat.length, kamus, terkirim });
  });
}
