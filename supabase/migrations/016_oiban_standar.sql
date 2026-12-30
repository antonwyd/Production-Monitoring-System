-- Standar packing: pcs per oiban per item (Press & Molding). Dipakai Input Harian supaya qty otomatis.
create table if not exists oiban_standar (
  item text primary key,
  qty integer,
  diubah_oleh text not null default 'Import standar packing 30 Des',
  diubah_pada timestamptz not null default now()
);
alter table oiban_standar enable row level security;

insert into oiban_standar (item, qty) values
('625-H D1',24000),('625-H D2',12000),('626B-H D1',20000),('626B-H D2',10000),
('627-H D1',21600),('627-H D2',10800),('627-J D1',21600),('627-J D2',10800),
('628-J D1',18000),('628-J D2',9000),('629-J D1',12000),('629-J D2',6000),
('6800-J D1',9000),('6800-J D2',3000),('6801-J D1',3000),('6801-J D2',3000),
('6802-H D1',3000),('6802-H D2',3000),('6803-J D1',2100),('6803-J D2',2100),
('6900-J D1',18000),('6900-J D2',9000),('6901-J D1',3150),('6901-J D2',3150),
('6902-J D1',3300),('6902-J D2',3300),('6903-J D1',null),('6903-J D2',null),
('698-J D1',13500),('698-J D2',13500),('699-J D1',10000),('699-J D2',10000),
('608-JCL-D1',24000),('608-JCL-D2',12000),('B8-133-J D1',21600),('B8-133-J D2',10800),
('688A-H D1',6000),('688A-H D2',6000),('695-H D1',30000),('695-H D2',30000),
('608T1X',7000),('696T12ZZ',6000),('6900T1X',6000),('698T1X',8000),('6800T1X',10500),
('695T1X',30000),('B10-98T1X-1',4900),('629T1X',4200),('B10-100T1X-1',4500),('6902T1X',1300),
('695T12',6000),('629T85',4200),('GD 6001T1X-2',3000),('GD 6001T1XL',3000),('GD 6002T1XL',2100),
('GD 6200T1X',2200),('GD 6200T1XL',2200),('GD 6201T1XL',1800),('GD 6201T1X',1800),
('GD 6201T12',1800),('GD 6201T85L',1800),('GD+18BSC05AT12',2800),('GD 6002T1X',2100),
('GD+B15-70T1XGR',1750)
on conflict (item) do nothing;
