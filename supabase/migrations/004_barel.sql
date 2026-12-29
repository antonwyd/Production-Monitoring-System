-- Modul Barrel (Barel): pengganti Excel "LAPORAN HARIAN BAREL" (FR/BR/17/00).
-- Dua line: kakei (Kakeishiki) dan jiki (Jiki). Input harian = jumlah M/c per type (reguler + lembur).
-- Actual pcs = M/c x QTY per M/c. Hanya diakses server Vercel (secret key); RLS aktif tanpa policy.

insert into proses (kode, nama, satuan, basis_jam, jam_normal) values
  ('barel', 'Barrel', 'pcs', 'mesin', 8)
on conflict (kode) do nothing;

-- Daftar type x D1/D2, QTY per M/c per line (MASTER kolom P = Kakeishiki, S = Jiki).
create table if not exists barel_type (
  id bigint generated always as identity primary key,
  urut int not null default 0,
  type text not null,
  d text not null,                    -- D1 / D2
  qty_kakei numeric,                  -- pcs per M/c Kakeishiki (kosong = belum diisi)
  qty_jiki numeric,                   -- pcs per M/c Jiki
  aktif boolean not null default true,
  diubah_oleh text,
  diubah_pada timestamptz default now(),
  unique (type, d)
);

-- Setting per bulan per line (MASTER C6:C28).
create table if not exists barel_bulan (
  bulan text not null,                -- YYYY-MM
  line text not null check (line in ('kakei','jiki')),
  plan_pcs numeric not null default 0,       -- plan bulanan (pcs)
  plan_mc_hari numeric not null default 0,   -- plan M/c per hari kerja
  kap_mc_hari numeric,                       -- kapasitas M/c per hari
  mc_per_jam numeric,                        -- M/c per jam (untuk Time Required)
  jam_normal numeric,                        -- jam normal sebulan
  diubah_oleh text,
  diubah_pada timestamptz default now(),
  primary key (bulan, line)
);

-- Plan per type per bulan per line (MASTER Q / R).
create table if not exists barel_plan_type (
  bulan text not null,
  line text not null check (line in ('kakei','jiki')),
  type_id bigint not null references barel_type(id),
  plan_pcs numeric not null default 0,
  primary key (bulan, line, type_id)
);

-- Pengecualian kalender (MASTER kolom Override): Sabtu/Minggu otomatis libur.
create table if not exists barel_kalender (
  tanggal date primary key,
  status text not null check (status in ('Kerja','Libur')),
  keterangan text,
  diubah_oleh text
);

-- Hasil harian: jumlah M/c per type per line. QTY per M/c disimpan saat input supaya riwayat tidak berubah.
create table if not exists barel_hasil (
  tanggal date not null,
  line text not null check (line in ('kakei','jiki')),
  type_id bigint not null references barel_type(id),
  mc_reg numeric not null default 0,
  mc_ot numeric not null default 0,
  qty_per_mc numeric not null default 0,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  diubah_oleh text,
  diubah_pada timestamptz,
  primary key (tanggal, line, type_id)
);

-- Per hari per line: Exec Plan + alasan, catatan harian, PDCA hari tidak target (sheet PDCA).
create table if not exists barel_harian (
  tanggal date not null,
  line text not null check (line in ('kakei','jiki')),
  exec_mc numeric,                    -- kosong = ikut plan
  alasan_plan text,                   -- PO turun / PPIC / Support / Problem / Lainnya
  kategori_4m text,
  masalah text,
  akar_masalah text,
  tindakan text,
  pic text,
  target_selesai date,
  hasil_cek text,                     -- Efektif / Belum efektif
  tgl_cek date,
  standarisasi text,
  other_jobs text,
  stop_jam numeric,
  status_line text,
  safety text,
  diubah_oleh text,
  diubah_pada timestamptz default now(),
  primary key (tanggal, line)
);

alter table barel_type enable row level security;
alter table barel_bulan enable row level security;
alter table barel_plan_type enable row level security;
alter table barel_kalender enable row level security;
alter table barel_hasil enable row level security;
alter table barel_harian enable row level security;
