-- PDCA v2: prioritas, banyak action plan, Check terukur (sebelum/sesudah), Act lengkap,
-- persetujuan Plan & Close, siklus PDCA, histori status, arahan Top Management dengan tindak lanjut.
-- Semua perubahan HANYA menambah kolom/tabel (tidak menghapus / mengubah data lama).

alter table masalah add column if not exists prioritas text not null default 'Medium'
  check (prioritas in ('Critical','High','Medium','Low'));
alter table masalah add column if not exists siklus int not null default 1;
alter table masalah add column if not exists plan_disetujui_oleh text;
alter table masalah add column if not exists plan_disetujui_pada timestamptz;
alter table masalah add column if not exists do_bukti text;
alter table masalah add column if not exists check_sebelum text;
alter table masalah add column if not exists check_sesudah text;
alter table masalah add column if not exists check_nilai_sebelum numeric;
alter table masalah add column if not exists check_nilai_sesudah numeric;
alter table masalah add column if not exists check_satuan text;
alter table masalah add column if not exists act_sop text;
alter table masalah add column if not exists act_pencegahan text;

create table if not exists masalah_tindakan (
  id bigint generated always as identity primary key,
  masalah_id bigint not null references masalah(id) on delete cascade,
  urut int not null default 1,
  tindakan text not null,
  pic text,
  target date,
  status text not null default 'Belum' check (status in ('Belum','Proses','Selesai')),
  bukti text,
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now(),
  diubah_oleh text,
  diubah_pada timestamptz
);
create index if not exists masalah_tindakan_m on masalah_tindakan(masalah_id, urut);
alter table masalah_tindakan enable row level security;

alter table masalah_catatan add column if not exists jenis text not null default 'catatan'
  check (jenis in ('catatan','arahan','status'));
alter table masalah_catatan add column if not exists jabatan text;
alter table masalah_catatan add column if not exists tindak_lanjut text
  check (tindak_lanjut in ('Belum','Sudah'));
alter table masalah_catatan add column if not exists tindak_lanjut_isi text;
alter table masalah_catatan add column if not exists tindak_lanjut_oleh text;
alter table masalah_catatan add column if not exists tindak_lanjut_pada timestamptz;

-- Data lama: arahan dari Top Management & catatan status ditandai sesuai jenisnya.
update masalah_catatan set jenis = 'arahan', jabatan = coalesce(jabatan, 'Top Management'), tindak_lanjut = coalesce(tindak_lanjut, 'Belum')
  where peran = 'Top Management' and jenis = 'catatan';
update masalah_catatan set jenis = 'status' where jenis = 'catatan' and (isi like 'Status diubah%' or isi like 'Dibuka lagi%');

-- Data lama: plan satu kolom dipindah menjadi action plan pertama (kolom lama tetap ada).
insert into masalah_tindakan (masalah_id, urut, tindakan, pic, target, status, dibuat_oleh)
select m.id, 1, m.plan_tindakan, m.pic, m.target_selesai,
       case when m.do_pelaksanaan is not null and m.do_pelaksanaan <> '' then 'Selesai' else 'Belum' end,
       coalesce(m.diubah_oleh, m.dibuat_oleh)
from masalah m
where m.plan_tindakan is not null and m.plan_tindakan <> ''
  and not exists (select 1 from masalah_tindakan t where t.masalah_id = m.id);
-- Masalah lama yang sudah lewat tahap Plan dianggap Plan-nya sudah disetujui.
update masalah set plan_disetujui_oleh = coalesce(diubah_oleh, dibuat_oleh), plan_disetujui_pada = coalesce(diubah_pada, dibuat_pada)
  where plan_disetujui_oleh is null and do_pelaksanaan is not null and do_pelaksanaan <> '';
