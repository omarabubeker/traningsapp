-- Ramadan-läget (bara native-appen). Läget slås på av användaren själv, för ett år i taget:
-- ramadan_year är det islamiska år (t.ex. 1448) läget gäller för, så att det stängs av sig
-- självt när månaden är slut. ramadan_offset flyttar start och slut en dag (som den egna
-- moskén). ramadan_asked är året då appen senast frågade, så att rutan bara visas en gång.
alter table public.profile add column if not exists ramadan_year smallint;
alter table public.profile add column if not exists ramadan_offset smallint not null default 0
  check (ramadan_offset between -1 and 1);
alter table public.profile add column if not exists ramadan_asked smallint;
