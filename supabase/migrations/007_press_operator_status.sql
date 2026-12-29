-- Press: operator per MC, jam kerja normal + overtime, status MC running / mati.
alter table mesin add column if not exists operator text;
alter table hasil_harian add column if not exists operator text;
alter table hasil_harian add column if not exists jam_ot numeric;
alter table hasil_harian add column if not exists mc_status text not null default 'running';
alter table hasil_harian drop constraint if exists hasil_harian_mc_status_chk;
alter table hasil_harian add constraint hasil_harian_mc_status_chk check (mc_status in ('running','mati'));
comment on column mesin.operator is 'Operator tetap MC (default di input harian)';
comment on column hasil_harian.operator is 'Operator yang menjalankan MC hari itu';
comment on column hasil_harian.jam_jalan is 'Jam kerja MC jam normal';
comment on column hasil_harian.jam_ot is 'Jam kerja MC overtime';
comment on column hasil_harian.mc_status is 'running = MC jalan, mati = MC stop seharian (wajib penyebab)';
