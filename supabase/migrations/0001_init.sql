-- LUMÉ BEAUTY: schema, availability and atomic booking.
-- The same file runs on Supabase and on the embedded local Postgres (PGlite).
-- Times are minutes from local midnight (Almaty, UTC+5), so no timezone maths leaks into slots.

create extension if not exists btree_gist;

create table categories (
  id text primary key,
  name jsonb not null,
  description jsonb not null default '{}',
  image text not null default '',
  sort int not null default 0,
  active boolean not null default true
);

create table services (
  id text primary key,
  category_id text not null references categories(id) on delete restrict,
  name jsonb not null,
  description jsonb not null default '{}',
  price int not null check (price >= 0),
  price_from boolean not null default false,
  duration_min int not null check (duration_min between 5 and 720),
  image text not null default '',
  popular boolean not null default false,
  active boolean not null default true,
  sort int not null default 0
);
create index on services (category_id);

create table masters (
  id text primary key,
  name jsonb not null,
  role jsonb not null default '{}',
  bio jsonb not null default '{}',
  experience_years int not null default 0 check (experience_years between 0 and 70),
  photo text not null default '',
  active boolean not null default true,
  sort int not null default 0
);

create table master_services (
  master_id text not null references masters(id) on delete cascade,
  service_id text not null references services(id) on delete cascade,
  primary key (master_id, service_id)
);
create index on master_services (service_id);

create table portfolio_categories (
  id text primary key,
  name jsonb not null,
  sort int not null default 0
);

create table portfolio (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references portfolio_categories(id) on delete restrict,
  master_id text references masters(id) on delete set null,
  title jsonb not null,
  description jsonb not null default '{}',
  image text not null,
  width int not null default 1200,
  height int not null default 1500,
  featured boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on portfolio (master_id);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  body jsonb not null,
  service jsonb not null default '{}',
  is_demo boolean not null default false,
  active boolean not null default true,
  sort int not null default 0
);

-- master_id null = salon-wide default
create table weekly_schedule (
  id uuid primary key default gen_random_uuid(),
  master_id text references masters(id) on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  is_working boolean not null default true,
  start_min int not null default 600,
  end_min int not null default 1260,
  break_start int,
  break_end int,
  unique nulls not distinct (master_id, weekday),
  check (start_min >= 0 and end_min <= 1440 and start_min < end_min),
  check ((break_start is null) = (break_end is null)),
  check (break_start is null or (break_start < break_end))
);

-- master_id null = the whole salon is closed
create table time_off (
  id uuid primary key default gen_random_uuid(),
  master_id text references masters(id) on delete cascade,
  date_from date not null,
  date_to date not null,
  reason text not null default '',
  check (date_from <= date_to)
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001),
  created_at timestamptz not null default now(),
  customer_name text not null check (length(customer_name) between 2 and 80),
  phone text not null check (phone ~ '^\+[0-9]{10,15}$'),
  comment text not null default '' check (length(comment) <= 600),
  service_id text references services(id) on delete set null,
  service_name text not null,
  master_id text references masters(id) on delete set null,
  master_name text not null,
  price int not null,
  date date not null,
  start_min int not null,
  end_min int not null check (end_min > start_min),
  status text not null default 'new' check (status in ('new', 'confirmed', 'completed', 'cancelled', 'no_show')),
  locale text not null default 'ru',
  idempotency_key uuid not null unique,
  sheet_synced_at timestamptz,
  sheet_error text,
  -- The hard guarantee: one master can never hold two overlapping active bookings.
  constraint bookings_no_overlap exclude using gist (
    master_id with =, date with =, int4range(start_min, end_min) with &&
  ) where (status in ('new', 'confirmed', 'completed'))
);
create index on bookings (date, start_min);
create index on bookings (phone);

create function local_now() returns timestamp language sql stable as
$$ select (now() at time zone 'UTC') + interval '5 hours' $$;

create function free_slots(p_service text, p_master text, p_date date, p_step int, p_lead_min int)
returns table (master_id text, start_min int) language sql stable as $$
  with svc as (
    select id, duration_min from services where id = p_service and active
  ), candidates as (
    select m.id from masters m
    join master_services ms on ms.master_id = m.id
    join svc on svc.id = ms.service_id
    where m.active and (p_master is null or m.id = p_master)
      and not exists (
        select 1 from time_off t
        where (t.master_id = m.id or t.master_id is null) and p_date between t.date_from and t.date_to)
  ), hours as (
    select c.id, h.* from candidates c
    cross join lateral (
      select w.is_working, w.start_min as s, w.end_min as e, w.break_start as bs, w.break_end as be
      from weekly_schedule w
      where w.weekday = extract(isodow from p_date)::int and (w.master_id = c.id or w.master_id is null)
      order by w.master_id nulls last limit 1
    ) h
    where h.is_working
  )
  select h.id, g.t
  from hours h cross join svc
  cross join lateral generate_series(h.s, h.e - svc.duration_min, p_step) as g(t)
  where (h.bs is null or g.t + svc.duration_min <= h.bs or g.t >= h.be)
    and p_date + make_interval(mins => g.t) >= local_now() + make_interval(mins => p_lead_min)
    and not exists (
      select 1 from bookings b
      where b.master_id = h.id and b.date = p_date and b.status in ('new', 'confirmed', 'completed')
        and int4range(b.start_min, b.end_min) && int4range(g.t, g.t + svc.duration_min))
$$;

-- Checks and inserts in one transaction. Raises: DUPLICATE, TOO_MANY, BAD_SERVICE, BAD_DATE, SLOT_TAKEN.
create function create_booking(
  p_key uuid, p_service text, p_master text, p_date date, p_start int,
  p_name text, p_phone text, p_comment text, p_locale text,
  p_step int, p_lead_min int, p_horizon_days int
) returns uuid language plpgsql as $$
declare
  v_id uuid;
  v_svc services;
  v_master masters;
begin
  -- a retried request returns the booking it already made
  select id into v_id from bookings where idempotency_key = p_key;
  if found then return v_id; end if;

  -- serialise requests from one phone, so duplicates cannot race each other
  perform pg_advisory_xact_lock(hashtext('booking:' || p_phone));
  select id into v_id from bookings where idempotency_key = p_key;
  if found then return v_id; end if;

  select * into v_svc from services where id = p_service and active;
  if not found then raise exception 'BAD_SERVICE'; end if;
  if p_date < local_now()::date or p_date > local_now()::date + p_horizon_days then
    raise exception 'BAD_DATE';
  end if;

  if exists (select 1 from bookings where phone = p_phone and date = p_date and status in ('new', 'confirmed')
             and int4range(start_min, end_min) && int4range(p_start, p_start + v_svc.duration_min)) then
    raise exception 'DUPLICATE';
  end if;
  if (select count(*) from bookings where phone = p_phone and status in ('new', 'confirmed')
      and date >= local_now()::date) >= 5 then
    raise exception 'TOO_MANY';
  end if;

  -- free masters for that minute, least busy first; a lost race falls through to the next one
  for v_master in
    select m.* from free_slots(p_service, p_master, p_date, p_step, p_lead_min) f
    join masters m on m.id = f.master_id
    where f.start_min = p_start
    order by (select count(*) from bookings b where b.master_id = m.id and b.date = p_date and b.status <> 'cancelled'), m.sort
  loop
    begin
      insert into bookings (idempotency_key, customer_name, phone, comment, locale, service_id, service_name,
                            master_id, master_name, price, date, start_min, end_min)
      values (p_key, p_name, p_phone, p_comment, p_locale, v_svc.id, coalesce(v_svc.name->>p_locale, v_svc.name->>'ru'),
              v_master.id, coalesce(v_master.name->>p_locale, v_master.name->>'ru'), v_svc.price, p_date, p_start, p_start + v_svc.duration_min)
      returning id into v_id;
      return v_id;
    exception when exclusion_violation then
      continue;
    end;
  end loop;
  raise exception 'SLOT_TAKEN';
end $$;

-- Only the server (table owner) may touch data: RLS on, no public policies.
do $$
declare t text;
begin
  foreach t in array array['categories','services','masters','master_services','portfolio_categories','portfolio',
                           'reviews','weekly_schedule','time_off','bookings'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  revoke execute on function create_booking(uuid, text, text, date, int, text, text, text, text, int, int, int) from public;
  revoke execute on function free_slots(text, text, date, int, int) from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function create_booking(uuid, text, text, date, int, text, text, text, text, int, int, int) from anon, authenticated;
    revoke execute on function free_slots(text, text, date, int, int) from anon, authenticated;
  end if;
  -- public bucket for photos uploaded in the admin panel
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
  end if;
end $$;
