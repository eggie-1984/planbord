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
  aq_task   text,                             -- 'zelf:alles' = na het aquarium zelf schuiven; 'zie:alles' of 'zie:<taak>' = schuift vanzelf
  sort      double precision not null default 0,   -- volgorde binnen een dagdeel; bij gelijk telt de tijd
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
  day date not null,
  part text not null check (part in ('ochtend','middag','avond','dag')),
  mood text not null check (mood in ('blij','gaat','boos')),
  set_at timestamptz not null default now(),
  primary key (day, part)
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
declare it pb_items;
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
end $$;

-- Elke keuze van het gevoel, zodat beheer ziet wanneer het veranderde (leeg = weggehaald)
create table if not exists pb_mood_log (
  id bigint generated always as identity primary key,
  day date not null,
  part text not null check (part in ('ochtend','middag','avond','dag')),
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

-- Gevoel per dagdeel of van de hele dag (null = weghalen)
create or replace function pb_mood(p_day date, p_mood text, p_part text default 'dag') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not pb_may() then raise exception 'Dit bord is niet van jou'; end if;
  if p_day > aq_today() or p_day < aq_today() - 7 then raise exception 'Dat kan alleen voor deze week'; end if;
  if p_mood is null then delete from pb_moods where day = p_day and part = p_part;
  else insert into pb_moods (day, part, mood) values (p_day, p_part, p_mood)
       on conflict (day, part) do update set mood = excluded.mood, set_at = now();
  end if;
  insert into pb_mood_log (day, part, mood, set_by) values (p_day, p_part, p_mood, aq_my_name());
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

revoke execute on function pb_may(), pb_toggle(uuid,date,boolean), pb_mood(date,text,text) from public, anon;
grant execute on function pb_may(), pb_toggle(uuid,date,boolean), pb_mood(date,text,text) to authenticated;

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

-- Beheer: iets op het bord verslepen naar een ander dagdeel of een andere dag.
-- p_mode: 'keer' = alleen deze keer, 'dag' = voortaan op deze weekdag, 'alles' = alle dagen van deze magneet
create or replace function pb_move(p_item uuid, p_day date, p_to date, p_part text, p_at time, p_mode text) returns void
language plpgsql set search_path = public as $$
declare it pb_items; nieuw uuid; wd int := extract(dow from p_day); wd2 int := extract(dow from p_to); delta int := p_to - p_day;
begin
  if not aq_is_admin() then raise exception 'Alleen beheer kan dit verplaatsen'; end if;
  select * into it from pb_items where id = p_item for update;
  if not found then raise exception 'Deze magneet bestaat niet meer'; end if;

  if it.day is not null then
    update pb_items set day = p_to, from_day = p_to, part = p_part, at = p_at where id = p_item;
    if p_to > aq_today() then delete from pb_done where item_id = p_item;
    else update pb_done set day = p_to where item_id = p_item; end if;

  elsif p_mode = 'alles' or (p_mode = 'dag' and delta = 0 and cardinality(it.days) = 1) then
    update pb_items set part = p_part, at = p_at where id = p_item;

  elsif p_mode = 'keer' then
    insert into pb_items (picto_id, note, part, at, day, from_day, tick, aq_task, sort)
      values (it.picto_id, it.note, p_part, p_at, p_to, p_to, it.tick, it.aq_task, it.sort) returning id into nieuw;
    update pb_items set skip = array_append(skip, p_day) where id = p_item;
    if p_to > aq_today() then delete from pb_done where item_id = p_item and day = p_day;
    else update pb_done set item_id = nieuw, day = p_to where item_id = p_item and day = p_day; end if;

  elsif p_mode = 'dag' then
    -- Wat al geweest is blijft staan zoals het was
    if it.from_day <= p_day - 7 then
      insert into pb_items (picto_id, note, part, at, days, from_day, until_day, skip, tick, aq_task, sort)
        values (it.picto_id, it.note, it.part, it.at, array[wd], it.from_day, p_day - 1, it.skip, it.tick, it.aq_task, it.sort) returning id into nieuw;
      update pb_done set item_id = nieuw where item_id = p_item and day < p_day and extract(dow from day) = wd;
    end if;
    if cardinality(it.days) = 1 then
      nieuw := p_item;
      update pb_items set days = array[wd2], part = p_part, at = p_at, from_day = p_to, skip = '{}', until_day = case when until_day < p_to then p_to else until_day end where id = p_item;
    else
      insert into pb_items (picto_id, note, part, at, days, from_day, until_day, skip, tick, aq_task, sort)
        values (it.picto_id, it.note, p_part, p_at, array[wd2], p_to, case when it.until_day < p_to then p_to else it.until_day end, case when delta = 0 then it.skip else '{}' end, it.tick, it.aq_task, it.sort) returning id into nieuw;
      update pb_items set days = array_remove(days, wd) where id = p_item;
    end if;
    delete from pb_done where item_id = p_item and day >= p_day and extract(dow from day) = wd and day + delta > aq_today();
    update pb_done set item_id = nieuw, day = day + delta where item_id = p_item and day >= p_day and extract(dow from day) = wd;
  else raise exception 'Onbekende keuze';
  end if;
end $$;
revoke execute on function pb_move(uuid, date, date, text, time, text) from public, anon;
grant execute on function pb_move(uuid, date, date, text, time, text) to authenticated;

-- Iets van elke week op één dag anders maken: die dag wordt een los ding, de andere dagen blijven zoals ze zijn
create or replace function pb_edit_day(p_item uuid, p_day date, p_row jsonb) returns void
language plpgsql set search_path = public as $$
declare it pb_items; nieuw uuid; naar date := coalesce((p_row->>'day')::date, p_day);
begin
  if not aq_is_admin() then raise exception 'Alleen beheer kan dit aanpassen'; end if;
  select * into it from pb_items where id = p_item for update;
  if not found then raise exception 'Deze magneet bestaat niet meer'; end if;
  if it.days is null or p_day = any(it.skip) or not (extract(dow from p_day)::int = any(it.days)) then raise exception 'Deze dag is al los aangepast. Ververs de pagina.'; end if;
  insert into pb_items (picto_id, note, part, at, day, from_day, tick, aq_task, sort)
    values ((p_row->>'picto_id')::uuid, p_row->>'note', p_row->>'part', (p_row->>'at')::time, naar, naar, (p_row->>'tick')::boolean, p_row->>'aq_task', it.sort) returning id into nieuw;
  update pb_items set skip = array_append(skip, p_day) where id = p_item;
  if naar > aq_today() then delete from pb_done where item_id = p_item and day = p_day;
  else update pb_done set item_id = nieuw, day = naar where item_id = p_item and day = p_day; end if;
end $$;
revoke execute on function pb_edit_day(uuid, date, jsonb) from public, anon;
grant execute on function pb_edit_day(uuid, date, jsonb) to authenticated;

-- Opmerking bij het gevoel, per dagdeel of voor de hele dag
create table if not exists pb_notes (
  day date not null,
  part text not null check (part in ('ochtend','middag','avond','dag','dagboek')),      -- dagboek = zijn eigen verhaal van die dag
  note text not null check (length(note) between 1 and case when part = 'dagboek' then 5000 else 500 end),
  set_at timestamptz not null default now(),
  set_by text,
  primary key (day, part)
);
alter table pb_notes enable row level security;
drop policy if exists "lezen" on pb_notes;
create policy "lezen" on pb_notes for select to authenticated using (pb_may());
revoke all on pb_notes from anon, authenticated;
grant select on pb_notes to authenticated;
create or replace function pb_note(p_day date, p_part text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare tekst text := left(btrim(coalesce(p_note, '')), case when p_part = 'dagboek' then 5000 else 500 end);
begin
  if not pb_may() then raise exception 'Dit bord is niet van jou'; end if;
  if p_day > aq_today() or p_day < aq_today() - 7 then raise exception 'Dat kan alleen voor deze week'; end if;
  if tekst = '' then delete from pb_notes where day = p_day and part = p_part;
  else insert into pb_notes (day, part, note, set_by) values (p_day, p_part, tekst, aq_my_name())
       on conflict (day, part) do update set note = excluded.note, set_at = now(), set_by = excluded.set_by;
  end if;
end $$;
revoke execute on function pb_note(date, text, text) from public, anon;
grant execute on function pb_note(date, text, text) to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pb_notes') then
    alter publication supabase_realtime add table public.pb_notes;
  end if;
end $$;

-- Meekijkers: zien het planbord in beheer, maar kunnen niets veranderen en komen niet in het aquarium.
-- Toevoegen en verwijderen gaat via Instellingen in beheer (Edge Function pb-viewers in Supabase).
create table if not exists pb_viewers (
  email text primary key check (email = lower(email)),
  name text not null check (length(name) between 1 and 40),
  own_account boolean not null default false,
  created_at timestamptz not null default now()
);
alter table pb_viewers enable row level security;
revoke all on pb_viewers from anon, authenticated;
create or replace function pb_viewer() returns text
language sql stable security definer set search_path = public as $$
  select name from pb_viewers where email = aq_email() and aq_email() <> ''
$$;
create or replace function pb_sees() returns boolean
language sql stable security definer set search_path = public as $$
  select pb_may() or pb_viewer() is not null
$$;
do $$ declare t text; begin
  foreach t in array array['pb_settings','pb_pictos','pb_items','pb_done','pb_moods','pb_days','pb_notes'] loop
    execute format('drop policy if exists "lezen" on %I', t);
    execute format('create policy "lezen" on %I for select to authenticated using (pb_sees())', t);
  end loop;
end $$;
drop policy if exists "beheer leest" on pb_mood_log;
create policy "beheer leest" on pb_mood_log for select to authenticated using (aq_is_admin() or pb_viewer() is not null);
create or replace function pb_aq_done(p_from date, p_to date)
returns table(task_id text, done_on date, done_at timestamptz, done_by_name text, prev_due date, prev_override date)
language sql stable security definer set search_path = public as $$
  select c.task_id::text, c.done_on, c.done_at, c.done_by_name, c.prev_due, c.prev_override
  from aq_completions c where pb_sees() and c.done_on between p_from and p_to
$$;
create or replace function pb_aq_tasks()
returns table(id text, title text, kind text, days int[], due_date date, due_override date, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id::text, t.title, t.kind::text, t.days::int[], t.due_date, t.due_override, t.created_at
  from aq_tasks t where pb_sees() and t.active
$$;
revoke execute on function pb_viewer(), pb_sees(), pb_aq_done(date,date), pb_aq_tasks() from public, anon;
grant execute on function pb_viewer(), pb_sees(), pb_aq_done(date,date), pb_aq_tasks() to authenticated;

-- Herinnering aan het einde van de dag, als er nog magneten op ✗ staan
alter table pb_settings add column if not exists remind_on boolean not null default true;
alter table pb_settings add column if not exists remind_at time not null default '18:34';
create table if not exists pb_push_subs (
  endpoint text primary key,
  sub jsonb not null,
  email text not null,
  created_at timestamptz not null default now()
);
create table if not exists pb_reminders (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  at time not null,
  test boolean not null default false,
  title text,
  body text,                                  -- leeg = alles was klaar, er is niets verstuurd
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create unique index if not exists pb_reminders_een_keer on pb_reminders (day, at) where not test;
alter table pb_push_subs enable row level security;
alter table pb_reminders enable row level security;
revoke all on pb_push_subs, pb_reminders from anon, authenticated;

-- Wat staat er vandaag nog open?
create or replace function pb_open_today() returns text[]
language sql stable security definer set search_path = public as $$
  with open_aq as (
    select t.id::text as id from aq_tasks t
    where t.active and (case when t.kind = 'dagelijks' then extract(dow from aq_today())::int = any(t.days) else coalesce(t.due_override, t.due_date) <= aq_today() end)
      and not exists (select 1 from aq_completions c where c.task_id = t.id and c.done_on = aq_today())
  )
  select coalesce(array_agg(coalesce(p.name, i.note) order by array_position(array['ochtend','middag','avond'], i.part), i.sort, i.at nulls last), '{}')
  from pb_items i left join pb_pictos p on p.id = i.picto_id
  where i.tick and not aq_today() = any(coalesce(i.skip, '{}'))
    and (i.day = aq_today() or (i.day is null and extract(dow from aq_today())::int = any(i.days) and aq_today() >= i.from_day and (i.until_day is null or aq_today() <= i.until_day)))
    and not exists (select 1 from pb_done d where d.item_id = i.id and d.day = aq_today())
    and not (coalesce(i.aq_task, '') = 'zie:alles' and not exists (select 1 from open_aq) and exists (select 1 from aq_completions c where c.done_on = aq_today()))
    and not (coalesce(i.aq_task, '') like 'zie:%' and exists (select 1 from aq_completions c where c.done_on = aq_today() and 'zie:' || c.task_id = i.aq_task))
$$;
create or replace function pb_send_reminder(p_test boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s pb_settings; nu time := (now() at time zone 'Europe/Amsterdam')::time; over text[]; nr uuid;
begin
  select * into s from pb_settings where id = 1;
  if not p_test and (not s.remind_on or nu < s.remind_at or nu - s.remind_at > interval '10 minutes') then return; end if;
  over := pb_open_today();
  insert into pb_reminders (day, at, test, title, body) values (aq_today(), s.remind_at, p_test,
    replace(coalesce(nullif(s.texts->>'herinner', ''), 'Hoi {naam}! Er staat nog iets op je planbord.'), '{naam}', s.kid_name),
    case when cardinality(over) > 0 then array_to_string(over, ', ') when p_test then 'Dit is een test. De meldingen werken.' end)
  on conflict (day, at) where not test do nothing returning id into nr;
  if nr is null or (cardinality(over) = 0 and not p_test) then return; end if;
  perform net.http_post(url := 'https://gxwdpdsjfrkmhkezknfm.supabase.co/functions/v1/pb-reminders',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('id', nr));
end $$;
revoke execute on function pb_open_today(), pb_send_reminder(boolean) from public, anon, authenticated;

-- Aanzetten kan alleen met het account van het bord
create or replace function pb_save_sub(p_sub jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from pb_settings where kid_email = aq_email() and aq_email() <> '') then raise exception 'Meldingen zijn er alleen voor het account van het bord'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://' then raise exception 'Ongeldige aanmelding'; end if;
  insert into pb_push_subs (endpoint, sub, email) values (p_sub->>'endpoint', p_sub, aq_email())
  on conflict (endpoint) do update set sub = excluded.sub, email = excluded.email;
end $$;
-- Voor beheer: op hoeveel apparaten staan de meldingen aan, en een testmelding
create or replace function pb_push_count() returns int
language sql stable security definer set search_path = public as $$
  select case when aq_is_admin() then (select count(*)::int from pb_push_subs p join pb_settings s on s.kid_email = p.email) end
$$;
create or replace function pb_remind_test() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not aq_is_admin() then raise exception 'Alleen beheer kan dit'; end if;
  perform pb_send_reminder(true);
end $$;
revoke execute on function pb_save_sub(jsonb), pb_push_count(), pb_remind_test() from public, anon;
grant execute on function pb_save_sub(jsonb), pb_push_count(), pb_remind_test() to authenticated;
-- Elke minuut kijken of het tijd is (werkt met pg_cron en pg_net; versturen doet de Edge Function pb-reminders)
select cron.schedule('pb-herinnering', '* * * * *', 'select public.pb_send_reminder(false)');

-- Robot vertelt bij het openen wat er nog moet, en de herinnering kijkt ook naar het gevoel
alter table pb_settings add column if not exists speak_on boolean not null default true;
alter table pb_settings add column if not exists remind_mood boolean not null default true;

-- Welk gevoel van vandaag is nog leeg? Alleen wat hij nu al kan kiezen; iets opschrijven telt ook
create or replace function pb_open_moods() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(x.n order by x.nr), '{}')
  from pb_settings s, lateral (values (1, 'ochtend', 'ochtend', s.ochtend), (2, 'middag', 'middag', s.middag), (3, 'avond', 'avond', s.avond), (4, 'dag', 'hele dag', time '00:00')) x(nr, part, n, vanaf)
  where s.id = 1 and (now() at time zone 'Europe/Amsterdam')::time >= x.vanaf
    and not exists (select 1 from pb_moods m where m.day = aq_today() and m.part = x.part)
    and not exists (select 1 from pb_notes o where o.day = aq_today() and o.part = x.part)
$$;
create or replace function pb_send_reminder(p_test boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s pb_settings; nu time := (now() at time zone 'Europe/Amsterdam')::time; over text[] := '{}'; leeg text[] := '{}'; tekst text; nr uuid;
begin
  select * into s from pb_settings where id = 1;
  if not p_test and (not (s.remind_on or s.remind_mood) or nu < s.remind_at or nu - s.remind_at > interval '10 minutes') then return; end if;
  if s.remind_on then over := pb_open_today(); end if;
  if s.remind_mood then leeg := pb_open_moods(); end if;
  tekst := nullif(concat_ws(E'\n',
    case when cardinality(over) > 0 then case when cardinality(leeg) > 0 then 'Nog doen: ' else '' end || array_to_string(over, ', ') end,
    case when cardinality(leeg) > 0 then 'Gevoel invullen: ' || array_to_string(leeg, ', ') end), '');
  insert into pb_reminders (day, at, test, title, body) values (aq_today(), s.remind_at, p_test,
    replace(case when cardinality(over) = 0 and cardinality(leeg) > 0
      then coalesce(nullif(s.texts->>'gevoelmeld', ''), 'Hoi {naam}! Vul je nog in hoe je je voelt?')
      else coalesce(nullif(s.texts->>'herinner', ''), 'Hoi {naam}! Er staat nog iets op je planbord.') end, '{naam}', s.kid_name),
    coalesce(tekst, case when p_test then 'Dit is een test. De meldingen werken.' end))
  on conflict (day, at) where not test do nothing returning id into nr;
  if nr is null or (tekst is null and not p_test) then return; end if;
  perform net.http_post(url := 'https://gxwdpdsjfrkmhkezknfm.supabase.co/functions/v1/pb-reminders',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('id', nr));
end $$;
revoke execute on function pb_open_moods(), pb_send_reminder(boolean) from public, anon, authenticated;
