-- Laporan Plan & Actual bulanan (format PPIC): jumlah MC, operator, jam normal & lembur per section per bulan.
-- Diisi PPIC. Tabel baru saja, tidak mengubah tabel lain. Kolom kosong (null) = pakai angka otomatis dari sistem.
create table if not exists plan_manpower (
  bulan text not null,          -- YYYY-MM
  baris text not null,          -- molding, press, barel_kakei, bowl_pf_iron, ... (lib/ppic/manpower.ts BARIS)
  plan_mc int,
  plan_operator numeric,
  plan_jam_normal numeric,      -- total jam orang normal sebulan; null = operator x hari kerja x 8
  plan_jam_ot numeric,
  act_mc int,
  act_operator numeric,
  act_jam_normal numeric,
  act_jam_ot numeric,
  act_pcs numeric,              -- hanya untuk section tanpa modul input (Wash, FG, Delivery)
  catatan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now(),
  primary key (bulan, baris)
);
alter table plan_manpower enable row level security;
