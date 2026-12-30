-- Molding: nomor MC disesuaikan dengan daftar mesin pabrik (MC02-MC16, tanpa MC01 dan MC11)
-- dan tipe mesin disimpan di mesin.jenis. Ditambah master type part Molding.
-- Belum ada data Molding saat migrasi ini dibuat, jadi kode cukup diganti.

update mesin set kode = 'tmp-' || kode where proses = 'molding';

update mesin m set kode = v.baru, jenis = v.jenis, diubah_oleh = 'Setup Molding', diubah_pada = now()
from (values
  ('tmp-MC01', 'MC02', 'SE18DU'),
  ('tmp-MC02', 'MC03', 'M18'),
  ('tmp-MC03', 'MC04', 'SE18DU'),
  ('tmp-MC04', 'MC05', 'M18'),
  ('tmp-MC05', 'MC06', 'SE18DU SL'),
  ('tmp-MC06', 'MC07', 'iM18'),
  ('tmp-MC07', 'MC08', 'SE18DUZ'),
  ('tmp-MC08', 'MC09', 'iM18'),
  ('tmp-MC09', 'MC10', 'SE18DUZ'),
  ('tmp-MC10', 'MC12', 'SE18DU'),
  ('tmp-MC11', 'MC13', 'iM18'),
  ('tmp-MC12', 'MC14', 'SE18DUZ'),
  ('tmp-MC13', 'MC15', 'SE18DU'),
  ('tmp-MC14', 'MC16', 'SE18DUZ')
) as v(lama, baru, jenis)
where m.proses = 'molding' and m.kode = v.lama;

create table if not exists molding_type (
  kode text primary key,
  urut int not null default 0,
  aktif boolean not null default true,
  diinput_oleh text not null default 'Setup Molding',
  diinput_pada timestamptz not null default now()
);
comment on table molding_type is 'Master type part Molding (pilihan saat isi type per MC).';
alter table molding_type enable row level security;

insert into molding_type (kode, urut) values
  ('6900 T1X', 1), ('698 T1X', 2), ('605-4', 3), ('698', 4), ('608-X3', 5), ('EWC0608X', 6),
  ('ML 5009-5', 7), ('696T12ZZ', 8), ('698T85', 9), ('696-2-X2', 10), ('684T12L', 11)
on conflict (kode) do nothing;
