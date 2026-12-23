-- Barrel: menit kerja per hari dan lost time terencana (prepare + 5S).
-- Menit per M/c = (menit_hari - loss_terencana) / plan_mc_hari. Kakei: (480-30)/150 = 3 menit; Jiki: (480-70)/82 = 5 menit.
alter table barel_bulan add column if not exists menit_hari numeric default 480;
alter table barel_bulan add column if not exists loss_terencana numeric;
comment on column barel_bulan.menit_hari is 'Menit kerja normal per hari (480)';
comment on column barel_bulan.loss_terencana is 'Lost time terencana per hari: prepare + 5S (menit)';
update barel_bulan set menit_hari = 480, loss_terencana = case line when 'kakei' then 30 when 'jiki' then 70 end where loss_terencana is null;
