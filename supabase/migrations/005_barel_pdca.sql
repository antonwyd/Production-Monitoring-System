-- Barrel: sebab hari tidak target (Other job / Masalah) + PDCA Barrel memakai tabel masalah (generik).
alter table barel_harian add column if not exists sebab text check (sebab in ('Other job', 'Masalah'));
alter table masalah add column if not exists line text;
create index if not exists masalah_proses_line on masalah(proses, line, tanggal_mulai);
