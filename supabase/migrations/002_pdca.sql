-- PPCIMS: masalah + PDCA + 5 Why (generik per proses; dipakai Press dulu).
create table if not exists masalah (
  id bigint generated always as identity primary key,
  proses text not null references proses(kode),
  mesin_id bigint references mesin(id),
  judul text not null,
  kategori_4m text,
  tanggal_mulai date not null,
  tanggal_akhir date,
  downtime_jam numeric,
  dampak_pcs bigint,
  -- 5 Why + akar masalah
  why1 text, why2 text, why3 text, why4 text, why5 text,
  akar_masalah text,
  -- PDCA
  plan_tindakan text,
  pic text,
  target_selesai date,
  do_pelaksanaan text,
  do_tanggal date,
  check_hasil text,
  check_efektif boolean,
  act_standar text,
  -- status
  status text not null default 'open' check (status in ('open','close')),
  ditutup_oleh text,
  ditutup_pada timestamptz,
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now(),
  diubah_oleh text,
  diubah_pada timestamptz
);
create index if not exists masalah_proses_status on masalah(proses, status);
create index if not exists masalah_mesin on masalah(mesin_id, tanggal_mulai);

-- Arahan / komentar (Top Management, leader)
create table if not exists masalah_catatan (
  id bigint generated always as identity primary key,
  masalah_id bigint not null references masalah(id) on delete cascade,
  oleh text not null,
  peran text,
  isi text not null,
  waktu timestamptz not null default now()
);
create index if not exists masalah_catatan_m on masalah_catatan(masalah_id, waktu);

alter table masalah enable row level security;
alter table masalah_catatan enable row level security;
