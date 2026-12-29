-- Target harian = kapasitas 100% (keputusan Anton 29 Des 2026). Plan bulanan = Plan Induk PPIC.
-- Press memakai kolom mesin.std_pcs_jam + mesin.jam_plan_hari yang sudah ada.

-- Molding: kapasitas per type x MC (type sama di MC lain bisa beda kapasitas).
create table if not exists molding_kapasitas (
  type text not null,
  mesin_id bigint not null references mesin(id) on delete cascade,
  ct numeric,             -- cycle time detik (info)
  cavity_aktif int,
  cavity_total int,
  pcs_jam numeric not null,
  jam_hari numeric not null default 24,
  catatan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now(),
  primary key (type, mesin_id)
);
alter table molding_kapasitas enable row level security;

-- Barrel: kapasitas line (M/c per jam x jam kerja).
create table if not exists barel_kapasitas_line (
  line text primary key,  -- kakei | jiki
  mc_jam numeric not null,
  jam_hari numeric not null,
  catatan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now()
);
alter table barel_kapasitas_line enable row level security;

-- Washing (senjou): pcs per busket per type + kapasitas mesin (busket). Modul Washing belum ada; master disimpan dulu.
create table if not exists washing_type (
  kelompok text not null,  -- Metal | Plastic | Shield
  type text not null,
  d text not null default '',
  qty_busket numeric,
  mesin text,
  aktif boolean not null default true,
  catatan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now(),
  primary key (kelompok, type, d)
);
create table if not exists washing_mesin (
  mesin text primary key,
  kelompok text,
  busket_jam numeric not null,
  jam_hari numeric not null,
  catatan text,
  diubah_oleh text not null,
  diubah_pada timestamptz not null default now()
);
alter table washing_type enable row level security;
alter table washing_mesin enable row level security;
