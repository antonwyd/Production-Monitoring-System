-- Press: stok per MC (seperti Excel Control Daily Production Press):
-- Stok akhir = stok awal bulan + result - kirim ke Barrel.
alter table mesin add column if not exists jam_plan_hari numeric;
comment on column mesin.jam_plan_hari is 'Running time plan MC per hari kerja (jam), seperti Excel All Plane';

create table if not exists press_stok_awal (
  bulan text not null check (bulan ~ '^\d{4}-\d{2}$'),
  mesin_id bigint not null references mesin(id),
  type text,
  qty bigint not null check (qty >= 0),
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  primary key (bulan, mesin_id)
);
comment on table press_stok_awal is 'Stok awal bulan per MC (First Stock / stock opname). Bulan tanpa baris = stok akhir bulan sebelumnya.';

create table if not exists press_kirim (
  tanggal date not null,
  mesin_id bigint not null references mesin(id),
  type text,
  qty bigint not null check (qty > 0),
  tujuan text not null default 'Barrel',
  catatan text,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  primary key (tanggal, mesin_id)
);
comment on table press_kirim is 'Out to Barrel: qty hasil Press yang dikirim ke Barrel per MC per hari (mengurangi stok Press).';

alter table press_stok_awal enable row level security;
alter table press_kirim enable row level security;
