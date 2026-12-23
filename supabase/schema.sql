-- =====================================================================
--  Planbord: tabellen in hetzelfde Supabase-project als de aquarium-app.
--  Alles begint met pb_. Accounts komen uit aq_members (zelfde inlog).
--  Opnieuw draaien kan: bestaande gegevens blijven staan.
-- =====================================================================
create table if not exists pb_settings (
  id         int primary key default 1 check (id = 1),
  kid_email  text references aq_members(email) on update cascade on delete set null,
  kid_name   text not null default 'kanjer',
  ochtend    time not null default '06:00',   -- vanaf wanneer het dagdeel "nu" is
  middag     time not null default '12:00',
  avond      time not null default '17:30',
  texts      jsonb not null default '{}'      -- eigen teksten uit het beheer
);

create table if not exists pb_pictos (
  id     uuid primary key default gen_random_uuid(),
  name   text not null check (length(name) between 1 and 40),
  art    text,                                -- naam van een tekening uit js/pictos.js
  emoji  text check (emoji is null or length(emoji) <= 16),
  image  text check (image is null or (image like 'data:image/%' and length(image) < 200000)),
  scene  text not null default 'duim',        -- animatie uit js/scenes.js
  sort   int not null default 0,
  active boolean not null default true
);

create table if not exists pb_items (
  id        uuid primary key default gen_random_uuid(),
  picto_id  uuid references pb_pictos(id),
  note      text check (note is null or length(note) <= 80),
  part      text not null check (part in ('ochtend','middag','avond')),
  at        time,
  day       date,                             -- eenmalig: op deze dag
  days      int[],                            -- elke week: 0=zo .. 6=za
  from_day  date not null default aq_today(),
  until_day date,
  skip      date[] not null default '{}',     -- losse dagen die overgeslagen worden
  tick      boolean not null default true,    -- kan afgevinkt worden
  aq_task   text,                             -- gekoppelde taak in de aquarium-app
  sort      int not null default 0,
  created_at timestamptz not null default now(),
  check (picto_id is not null or note is not null),
  check ((day is null) <> (days is null))
);

create table if not exists pb_done (
  item_id uuid not null references pb_items(id) on delete cascade,
  day     date not null,
  done_at timestamptz not null default now(),
  done_by text,
  primary key (item_id, day)
);
create table if not exists pb_moods (
  day date primary key,
  mood text not null check (mood in ('blij','gaat','boos')),
  set_at timestamptz not null default now()
);
create table if not exists pb_days (
  day date primary key,
  title text not null check (length(title) between 1 and 40)
);

-- Alleen het kind van dit bord en de beheerders mogen erbij
create or replace function pb_may() returns boolean
language sql stable security definer set search_path = public as $$
  select aq_is_admin() or exists (select 1 from pb_settings where kid_email = aq_email() and aq_email() <> '')
$$;

-- Magneet verschuiven
create or replace function pb_toggle(p_item uuid, p_day date, p_done boolean) returns void
language plpgsql security definer set search_path = public as $$
declare it pb_items; c record;
begin
  if not pb_may() then raise exception 'Dit bord is niet van jou'; end if;
  if p_day > aq_today() then raise exception 'Deze dag is nog niet begonnen'; end if;
  if p_day < aq_today() - 7 and not aq_is_admin() then raise exception 'Deze dag is al te lang voorbij'; end if;
  select * into it from pb_items where id = p_item and tick;
  if not found then raise exception 'Deze magneet bestaat niet meer'; end if;
  if p_done then
    insert into pb_done (item_id, day, done_by) values (p_item, p_day, aq_my_name()) on conflict do nothing;
  else
    delete from pb_done where item_id = p_item and day = p_day;
  end if;
  -- Gekoppeld aan de aquarium-app? Dan daar vandaag ook afvinken of terugzetten
  if it.aq_task is not null and p_day = aq_today() then
    if p_done then
      if exists (select 1 from aq_tasks where id = it.aq_task and active) then perform aq_complete(it.aq_task); end if;
    else
      for c in select id from aq_completions where task_id = it.aq_task and done_on = p_day loop perform aq_undo(c.id); end loop;
    end if;
  end if;
end $$;

-- Elke keuze van het gevoel, zodat beheer ziet wanneer het veranderde (leeg = weggehaald)
create table if not exists pb_mood_log (
  id bigint generated always as identity primary key,
  day date not null,
  mood text check (mood in ('blij','gaat','boos')),
  set_at timestamptz not null default now(),
  set_by text
);
create index if not exists pb_mood_log_day on pb_mood_log (day);
alter table pb_mood_log enable row level security;
drop policy if exists "beheer leest" on pb_mood_log;
create policy "beheer leest" on pb_mood_log for select to authenticated using (aq_is_admin());
revoke all on pb_mood_log from anon, authenticated;
grant select on pb_mood_log to authenticated;

-- Stemming van de dag (null = weghalen)
create or replace function pb_mood(p_day date, p_mood text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not pb_may() then raise exception 'Dit bord is niet van jou'; end if;
  if p_day > aq_today() or p_day < aq_today() - 7 then raise exception 'Dat kan alleen voor deze week'; end if;
  if p_mood is null then delete from pb_moods where day = p_day;
  else insert into pb_moods (day, mood) values (p_day, p_mood)
       on conflict (day) do update set mood = excluded.mood, set_at = now();
  end if;
  insert into pb_mood_log (day, mood, set_by) values (p_day, p_mood, aq_my_name());
end $$;

do $$ declare t text; begin
  foreach t in array array['pb_settings','pb_pictos','pb_items','pb_done','pb_moods','pb_days'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "lezen" on %I', t);
    execute format('create policy "lezen" on %I for select to authenticated using (pb_may())', t);
    execute format('drop policy if exists "beheer" on %I', t);
    execute format('create policy "beheer" on %I for all to authenticated using (aq_is_admin()) with check (aq_is_admin())', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

revoke execute on function pb_may(), pb_toggle(uuid,date,boolean), pb_mood(date,text) from public, anon;
grant execute on function pb_may(), pb_toggle(uuid,date,boolean), pb_mood(date,text) to authenticated;

-- ---------- Startset ----------
insert into pb_settings (id) values (1) on conflict do nothing;
insert into pb_pictos (name, art, scene, sort)
select * from (values
  ('Vissen voeren','vissen','vissen',1), ('Douchen','douchen','douchen',2), ('Huiswerk','huiswerk','huiswerk',3),
  ('Tas inpakken','tas','tas',4), ('Scouting','scouting','scouting',5), ('School','school','school',6),
  ('Tanden poetsen','tanden','tanden',7), ('Aankleden','aankleden','aankleden',8), ('Eten','eten','eten',9),
  ('Slapen','slapen','slapen',10), ('Opruimen','opruimen','opruimen',11), ('Buiten spelen','buiten','buiten',12),
  ('Gamen','gamen','duim',13), ('Bezoek','bezoek','samen',14), ('Op pad','auto','duim',15), ('Feest','feest','feest',16)
) v(name, art, scene, sort) where not exists (select 1 from pb_pictos);

-- Live meekijken: een verplaatsing is meteen op alle apparaten te zien
do $$ declare t text; begin
  foreach t in array array['pb_settings','pb_pictos','pb_items','pb_done','pb_moods','pb_days','aq_completions'] loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
