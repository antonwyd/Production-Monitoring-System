-- Lot & oiban hasil Molding (seperti press_oiban). Qty hasil type = jumlah qty oiban.
create table if not exists molding_oiban (
  id bigint generated always as identity primary key,
  tanggal date not null,
  mesin_id bigint not null references mesin(id),
  type text not null,
  lot text not null,
  oiban integer not null check (oiban > 0),
  qty integer not null check (qty > 0),
  diinput_oleh text not null,
  diinput_pada timestamptz not null default now(),
  unique (type, lot, oiban)
);
create index if not exists molding_oiban_tanggal on molding_oiban (tanggal, mesin_id);
comment on table molding_oiban is 'Hasil Molding per oiban: type, lot, oiban, qty, MC & tanggal produksi.';
alter table molding_oiban enable row level security;
