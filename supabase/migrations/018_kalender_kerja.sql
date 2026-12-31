-- Kalender kerja perusahaan (diisi PPIC). Hanya pengecualian yang disimpan:
-- 'Libur' = hari kerja biasa (Sen-Jum) yang libur, 'Masuk' = Sabtu/Minggu yang masuk.
-- Tanggal tanpa baris = default Senin-Jumat kerja. Dipakai semua section (Barrel tetap bisa menambah libur sendiri).
create table if not exists kalender_kerja (
  tanggal date primary key,
  status text not null check (status in ('Libur', 'Masuk')),
  keterangan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now()
);
alter table kalender_kerja enable row level security;
insert into kalender_kerja (tanggal, status, keterangan, diubah_oleh) values ('2026-12-25', 'Libur', 'Natal', 'Anton Wahyudi (31 Des)') on conflict (tanggal) do nothing;
