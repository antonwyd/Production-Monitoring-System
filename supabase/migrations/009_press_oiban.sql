-- Press: stok per lot & oiban (1 oiban = 1 kemasan hasil MC, mis. 12.000 pcs).
-- Hasil MC per hari tetap di hasil_harian; kirim ke Barrel tetap dijumlahkan ke press_kirim
-- supaya stok per MC, dashboard dan laporan tetap sama.
create table if not exists press_oiban (
  id bigint generated always as identity primary key,
  tanggal date not null,
  mesin_id bigint not null references mesin(id),
  item text not null,
  item_id text,
  lot text not null,
  oiban integer not null check (oiban > 0),
  qty integer not null check (qty > 0),
  kirim_tanggal date,
  kirim_oleh text,
  kirim_pada timestamptz,
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  unique (item, lot, oiban)
);
create index if not exists press_oiban_tanggal on press_oiban (tanggal, mesin_id);
create index if not exists press_oiban_stok on press_oiban (item, lot) where kirim_tanggal is null;
comment on table press_oiban is 'Stok Press per oiban: item, lot, oiban, qty, MC & tanggal produksi; kirim_tanggal terisi = sudah dikirim ke Barrel.';
alter table press_oiban enable row level security;
