-- Plan induk PPIC (FR/PPC/02) + plan Molding per type (29 Des 2026).
-- Plan induk: qty bulanan per section x part (D1/D2), plus total per kelompok (part = '').
create table if not exists plan_induk (
  bulan text not null,                 -- YYYY-MM
  section text not null,               -- molding, press, barel, drum_pf, bowl_pf, seiretsu, senbetsu, wash, fg, delivery
  kelompok text not null default '',   -- metal | plastic | shield
  part text not null default '',       -- '' = baris total kelompok dari Excel
  d text not null default '',          -- D1 / D2 / ''
  qty numeric not null default 0,
  urut int not null default 0,
  primary key (bulan, section, kelompok, part, d)
);
create table if not exists plan_induk_info (
  bulan text primary key,
  pic text,
  update_tgl date,
  catatan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now()
);
alter table plan_induk enable row level security;
alter table plan_induk_info enable row level security;

-- Plan Molding per type per hari (versi = plan_upload proses molding; revisi 0 = Plan Awal).
-- baris = kunci baris (type, atau "type #2" kalau type sama jalan di MC lain).
create table if not exists plan_type_harian (
  upload_id bigint not null references plan_upload(id) on delete cascade,
  baris text not null,
  type text not null,
  cavity text,
  ct numeric,
  tanggal date not null,
  qty numeric not null default 0,
  primary key (upload_id, baris, tanggal)
);
alter table plan_type_harian enable row level security;

-- Master type Molding: daftar PPIC (Plan Molding Desember 2026) + cycle time & cavity.
alter table molding_type add column if not exists ct numeric;
alter table molding_type add column if not exists cavity text;
-- Ejaan lama (belum dipakai di data mana pun) diganti ejaan PPIC.
delete from molding_type t where not exists (select 1 from molding_type_mc m where m.type = t.kode) and not exists (select 1 from molding_hasil h where h.type = t.kode);
insert into molding_type (kode, urut, ct, cavity, diinput_oleh) values
  ('6800 T1X', 1, 10, '3/4', 'PPIC Des 2026'),
  ('6900 T1X', 2, 8.2, '2/4', 'PPIC Des 2026'),
  ('696 T12ZZ', 3, 7, '4/4', 'PPIC Des 2026'),
  ('626T1X', 4, 10, '4/4', 'PPIC Des 2026'),
  ('8050', 5, 9.383, '4/4', 'PPIC Des 2026'),
  ('608T1X', 6, 10, '4/4', 'PPIC Des 2026'),
  ('695T12', 7, 10, '2/4', 'PPIC Des 2026'),
  ('698 T1X', 8, 10, '2/4', 'PPIC Des 2026'),
  ('695 T1XH', 9, 8.3, '1/4', 'PPIC Des 2026'),
  ('684 T12L', 10, 7, '2/4', 'PPIC Des 2026'),
  ('B10-98 T1X', 11, 11, '1/2', 'PPIC Des 2026'),
  ('629 T1X', 12, 10, '2/4', 'PPIC Des 2026'),
  ('B10-100 T1X-1', 13, 9.3, '1/2', 'PPIC Des 2026'),
  ('P608 T', 14, 12, '8/8', 'PPIC Des 2026'),
  ('6801', 15, 10, '2/4', 'PPIC Des 2026'),
  ('624', 16, 9.5, '1/4', 'PPIC Des 2026'),
  ('696-2-X-2', 17, 10, '3/4', 'PPIC Des 2026'),
  ('08266140-12B2', 18, 10, '3/4', 'PPIC Des 2026'),
  ('608-X3', 19, 7, '4/4', 'PPIC Des 2026'),
  ('604', 21, 10, '4/4', 'PPIC Des 2026'),
  ('605-4', 22, 9.5, '4/4', 'PPIC Des 2026'),
  ('6700', 23, 10.5, '2/4', 'PPIC Des 2026'),
  ('626', 24, 8, '2/4', 'PPIC Des 2026'),
  ('6000FG', 25, 9, '2/2', 'PPIC Des 2026'),
  ('W693-X3', 26, 10.6, '6/8', 'PPIC Des 2026'),
  ('608-X1', 27, 9, '1/4', 'PPIC Des 2026'),
  ('698', 28, 9, '3/4', 'PPIC Des 2026'),
  ('EWC 0606X', 29, 11, '2/2', 'PPIC Des 2026'),
  ('EWC 0608X', 30, 11, '2/2', 'PPIC Des 2026'),
  ('608TT', 31, 11, '1/2', 'PPIC Des 2026'),
  ('W688', 32, 9, '2/4', 'PPIC Des 2026'),
  ('ML5009-5', 33, 10.8, '1/4', 'PPIC Des 2026'),
  ('629T85', 34, 10.7, '2/2', 'PPIC Des 2026'),
  ('S-8030', 35, 11.5, '8/8', 'PPIC Des 2026'),
  ('6902T1X', 36, null, null, 'PPIC Des 2026')
on conflict (kode) do update set urut = excluded.urut, ct = excluded.ct, cavity = excluded.cavity, aktif = true;
