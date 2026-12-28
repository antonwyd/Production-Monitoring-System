// Menyajikan halaman form member & leader dari Vercel. Panggilan google.script.run
// di halaman itu diganti fetch ke /api/rpc/<fungsi>, yang menjalankan logika yang sama
// (src/lib/sheets/qa.ts) langsung ke Google Sheet.
import { PAGE_HTML } from "./legacyPage";
import { tipHari } from "./level";
import { vapidPublik } from "./push";
import { todayJakarta } from "./dates";

export const APP_VERSION = "v7.12"; // v7.12: hijau diganti pink lembut (#D6336C) di form, leader, halaman masuk, layar pembuka & ikon (Anton). // v7.11: ungu diganti hijau daun (#D6336C) di form, leader, halaman masuk, layar pembuka & ikon (Anton: ungu sakit di mata). // v7.10: logo TKI di header form/leader putih (logo-tki-form-dark.png), logo terang export const APP_VERSION = "v7.9"; // v7.9 halaman masuk member ungu (logo-tki-form.png). // v7.9: layar pembuka aplikasi (splash), ikon form/leader dan halaman masuk member ikut ungu. // v7.8: form member & halaman leader berwarna ungu (Anton 28 Des 2026, bosan merah); merah tetap untuk tanda bahaya (ditolak, qty tidak wajar, isian salah, hapus). // v7.7: kata-kata harian setelah kirim laporan dimatikan (PESAN_AKTIF=false, Anton 28 Des 2026). // v7.6: halaman leader: klik tanggal membuka kalender (showPicker) juga di laptop/PC. // v7.5: cek qty tidak wajar: form menampilkan pcs/jam vs standar (MC: Std MC per menit MC, lainnya: STKI per menit orang); > Qty warning (130%) kuning, > Qty block (200%) merah = ketik ulang qty + alasan wajib (dicek juga di server); halaman leader label oranye "Qty tidak wajar X%", di urutan atas, tidak ikut setujui semua. Batas di Master Data Setting S21:T22. // v7.4: member bisa isi "Izin / pulang cepat" (layar bawah + tombol Simpan izin, form hanya ringkasan) (izin setengah hari, pulang cepat, datang terlambat, izin keluar + menit); waktu kerja wajib = 480 - menit izin, izin bukan lost time (tidak masuk Input - Lost Time), disimpan di JSON kiriman, tampil di kartu leader. // v7.3: kata-kata harian setelah kirim + ucapan ulang tahun diganti kamus baru (src/lib/kamus.ts), semua isi netral, nomor urut tetap untuk QA + perbantuan supaya tidak ada yang sama di hari yang sama; kamus habis -> urutan diacak otomatis + peringatan ke admin (notif Senin + Hari Ini). // v7.2: halaman leader memberi petunjuk lot (awalan/bulan salah, part Jepang lot 31, lot baru untuk part itu, mirip lot lain = salah ketik); kiriman "Cek lot" tidak ikut setujui semua; v7.1: leader/admin bisa "Batalkan persetujuan" (baris Input dihapus, kiriman kembali Menunggu); v7.0: leader menandai member belum kirim sebagai tidak masuk (Cuti/Sakit/Izin/Alpa, tab Kehadiran); tidak dihitung belum kirim, tampil di dashboard; v6.9: tab Menunggu leader ikut menampilkan kiriman tanggal sebelumnya yang belum divalidasi (paling atas, dihitung di badge) + notifikasi HP 19:00 ke leader; v6.8: kartu merah "Laporan X DITOLAK" di atas form sampai dikirim ulang (7 hari), pengingat HP 19:00 juga untuk yang ditolak belum kirim ulang, leader lihat ditolak di tanggal lain, kartu notifikasi muncul lagi 3 hari setelah "Nanti"; v6.7: halaman leader tab Menunggu menampilkan yang ditolak & belum kirim ulang (dihitung belum kirim); v6.6: notifikasi HP (disetujui/ditolak leader, pengingat belum kirim ±19:00 Senin-Jumat), tombol Aktifkan notifikasi di form; v6.5: pesan setelah kirim per hari kerja (Senin pantun kehidupan, Selasa penyemangat, Rabu jenaka, Kamis kata-kata bijak 4 baris, Jumat tebak-tebakan; Sabtu/Minggu kosong), L juga dapat (pengingat sholat dihapus); v6.4: ucapan ulang tahun (Users kolom I) di form, layar kirim, halaman leader & dashboard; v6.3: poin jam kirim (maks 30 menit setelah jam kerja selesai = 16:00 + menit lembur, +2; lewat -1), ditolak/diedit leader -1, NG rate tidak dipakai, bonus streak +5 per 5 laporan sempurna; v6.2: karakter member + level (poin harian & syarat kualitas 30 hari, Users kolom H) (tips harian dimatikan dulu); v6.1: pesan setelah kirim (pantun untuk P, pengingat sholat untuk L, Users kolom G); v6.0: Sabtu/Minggu = hari libur, semua kerja OT (batas OT libur 12 jam); v5.9: halaman leader per tanggal (default hari ini); v5.8: lost time bisa ditandai Lembur (OT)

const CALL_V1 = "function call(fn,args,ok,fail){";
const CALL_WEB = `function call(fn,args,ok,fail){
  var f=fail||showErr;
  fetch('/api/rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args||[])})
    .then(function(r){return r.json();})
    .then(function(j){if(j&&j.ok){ok&&ok(j.data);}else{f((j&&j.error)||'Gagal memproses.');}})
    .catch(function(){f('Tidak ada koneksi internet. Coba lagi.');});
  return;`;
for (const s of [CALL_V1, "%%VERSI%%", "<head>"])
  if (!PAGE_HTML.includes(s)) throw new Error(`legacyPage: penanda "${s}" tidak ditemukan`);

export type LegacyUser = { name: string; nik: string; lock: boolean; leader?: boolean; home?: string };

export function renderLegacyPage(boot: { page: string; m?: unknown; user?: LegacyUser | null }) {
  const json = JSON.stringify({ page: boot.page, url: "/", m: boot.m ?? null, user: boot.user ?? null, tip: tipHari(todayJakarta()), vapid: vapidPublik() }).replace(/</g, "\\u003c");
  return PAGE_HTML.replace("%%VERSI%%", APP_VERSION)
    .replace(CALL_V1, CALL_WEB)
    .replace(
      "<head>",
      `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>QA Production • Takai</title><meta name="theme-color" content="#D6336C"><link rel="icon" type="image/png" sizes="48x48" href="/favicon-form-48.png?v=1"><link rel="apple-touch-icon" href="/icon-form-192.png?v=1"><link rel="manifest" href="/${boot.page === "leader" ? "manifest-leader" : "manifest"}.webmanifest"><script>window.BOOT=${json};</script>`,
    );
}
