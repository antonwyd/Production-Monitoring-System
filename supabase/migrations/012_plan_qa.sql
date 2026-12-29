-- Plan QA lapis 2 (Eksekusi Plan per hari per section). Plan Awal QA tetap di Sheet tab "Plan Bulanan"
-- supaya laporan QA yang berjalan tidak berubah. Diisi hanya oleh PPIC (lihat src/lib/qa/planQa.ts).
create table if not exists plan_qa_eksekusi (
  tanggal date not null,
  section text not null,             -- key SECTIONS di src/lib/monthly.ts, mis. senbetsu-iron
  plan_pcs numeric not null check (plan_pcs >= 0),
  alasan text not null,              -- "Kategori — catatan"
  diubah_oleh text,
  diubah_pada timestamptz default now(),
  primary key (section, tanggal)
);
alter table plan_qa_eksekusi enable row level security;
