-- PPCIMS tahap 1: Press (plan PPIC, hasil harian, master MC + standar, audit).
-- Akses hanya dari server Vercel dengan secret key; RLS aktif tanpa policy = tertutup untuk anon.

create table if not exists proses (
  kode text primary key,
  nama text not null,
  satuan text not null default 'pcs',
  basis_jam text not null default 'mesin',     -- mesin | orang
  jam_normal numeric not null default 8,        -- jam kerja per hari (Press: 1 shift 8 jam)
  target_pct numeric not null default 100,      -- On Target = tepat 100%
  aktif boolean not null default true
);

create table if not exists mesin (
  id bigint generated always as identity primary key,
  proses text not null references proses(kode),
  kode text not null,                 -- MC01
  jenis text,                         -- SD / J / KT
  type_utama text,                    -- type yang biasa dijalankan
  std_pcs_jam numeric,                -- diisi manual (Pak Anton/Idris)
  berat_pcs_gram numeric,             -- untuk NG kg = material masuk - pcs x berat
  aktif boolean not null default true,
  diubah_oleh text,
  diubah_pada timestamptz default now(),
  unique (proses, kode)
);

-- Satu baris = satu upload plan (Original = revisi 0, berikutnya Execution Plan).
create table if not exists plan_upload (
  id bigint generated always as identity primary key,
  proses text not null references proses(kode),
  bulan text not null,                -- YYYY-MM
  revisi int not null,
  alasan text,
  nama_file text,
  diunggah_oleh text not null,
  diunggah_pada timestamptz not null default now(),
  unique (proses, bulan, revisi)
);

create table if not exists plan_harian (
  upload_id bigint not null references plan_upload(id) on delete cascade,
  mesin_id bigint not null references mesin(id),
  type text,
  tanggal date not null,
  qty numeric not null default 0,
  primary key (upload_id, mesin_id, tanggal)
);

-- Hasil harian Press, diinput leader (Idris). Satu baris per MC per tanggal.
create table if not exists hasil_harian (
  id bigint generated always as identity primary key,
  proses text not null references proses(kode),
  mesin_id bigint not null references mesin(id),
  tanggal date not null,
  type text,
  pcs_ok numeric not null default 0,
  material_kg numeric,
  jam_jalan numeric,
  penyebab text,                      -- wajib bila actual <> plan
  kategori_4m text,                   -- Man / Machine / Method / Material / Environment
  catatan text,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  diubah_oleh text,
  diubah_pada timestamptz,
  unique (mesin_id, tanggal)
);

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  waktu timestamptz not null default now(),
  oleh text not null,
  tabel text not null,
  ref text,
  aksi text not null,
  lama jsonb,
  baru jsonb
);

alter table proses enable row level security;
alter table mesin enable row level security;
alter table plan_upload enable row level security;
alter table plan_harian enable row level security;
alter table hasil_harian enable row level security;
alter table audit_log enable row level security;

insert into proses (kode, nama, satuan, basis_jam, jam_normal) values
  ('press', 'Press', 'pcs', 'mesin', 8)
on conflict (kode) do nothing;

-- 20 MC Press dari file "Planning Produksi Press November 2026 Rev" (type Nov 2026).
insert into mesin (proses, kode, jenis, type_utama) values
  ('press','MC01','SD','625 HD1'), ('press','MC02','SD','688A HD1'), ('press','MC03','J','629 JD1'),
  ('press','MC04','J','627 JD1'), ('press','MC05','SD','625 HD1'), ('press','MC06','SD','688 HD2'),
  ('press','MC07',null,'627 JD2'), ('press','MC08','J','629 JD1'), ('press','MC09','KT','629 JD2'),
  ('press','MC10','KT','625 HD2'), ('press','MC11','KT','627 JD2'), ('press','MC12','SD','627 JD2'),
  ('press','MC13','SD','629 JD2'), ('press','MC14','SD','629 JD2'), ('press','MC15','SD','688A HD1'),
  ('press','MC16','J','627 JD1'), ('press','MC17','SD','629 JD2'), ('press','MC18','J','627 JD1'),
  ('press','MC19','SD','627 JD2'), ('press','MC20','SD','688 HD2')
on conflict (proses, kode) do nothing;
