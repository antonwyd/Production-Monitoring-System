-- Molding: 14 MC (dibuat MC01-MC14, lalu diganti ke nomor pabrik di 011). Mirip Press, bedanya type per MC bisa ganti (hitungan minggu/bulan).
-- - Type aktif per MC disimpan sebagai riwayat dengan tanggal mulai berlaku.
-- - Hasil harian dikunci per tanggal + MC + type, supaya hari pergantian type bisa 2 baris.
-- - Plan memakai plan_upload / plan_harian yang sama dengan Press (proses = 'molding').
-- - Stok dihitung per type; kirim ke QA per tanggal + type.
-- Tabel Press tidak diubah.

insert into proses (kode, nama, satuan, basis_jam, jam_normal, target_pct)
values ('molding', 'Molding', 'pcs', 'mesin', 8, 100)
on conflict (kode) do nothing;

insert into mesin (proses, kode, diubah_oleh)
select 'molding', 'MC' || lpad(n::text, 2, '0'), 'Setup Molding'
from generate_series(1, 14) n
on conflict (proses, kode) do nothing;

create table if not exists molding_type_mc (
  mesin_id bigint not null references mesin(id),
  berlaku_mulai date not null,
  type text not null,
  catatan text,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  primary key (mesin_id, berlaku_mulai)
);
comment on table molding_type_mc is 'Riwayat type yang dijalankan MC Molding: berlaku mulai tanggal ini sampai ada baris berikutnya.';

create table if not exists molding_hasil (
  id bigint generated always as identity primary key,
  tanggal date not null,
  mesin_id bigint not null references mesin(id),
  type text not null,
  pcs_ok numeric not null default 0 check (pcs_ok >= 0),
  jam_jalan numeric,
  jam_ot numeric,
  operator text,
  mc_status text not null default 'running' check (mc_status in ('running', 'mati')),
  penyebab text,
  kategori_4m text,
  catatan text,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  diubah_oleh text,
  diubah_pada timestamptz,
  unique (tanggal, mesin_id, type)
);
create index if not exists molding_hasil_mc on molding_hasil (mesin_id, tanggal);
comment on table molding_hasil is 'Hasil harian Molding per tanggal + MC + type (hari ganti type boleh 2 baris).';

create table if not exists molding_stok_awal (
  bulan text not null check (bulan ~ '^\d{4}-\d{2}$'),
  type text not null,
  qty bigint not null check (qty >= 0),
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  primary key (bulan, type)
);
comment on table molding_stok_awal is 'Stok awal bulan per type (stock opname). Bulan tanpa baris = stok akhir bulan sebelumnya.';

create table if not exists molding_kirim (
  tanggal date not null,
  type text not null,
  qty bigint not null check (qty > 0),
  tujuan text not null default 'QA',
  catatan text,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  primary key (tanggal, type)
);
comment on table molding_kirim is 'Kirim hasil Molding ke QA per tanggal + type (mengurangi stok Molding).';

alter table molding_type_mc enable row level security;
alter table molding_hasil enable row level security;
alter table molding_stok_awal enable row level security;
alter table molding_kirim enable row level security;
