-- ============================================================
-- The database table for events.
-- Run this once: Supabase dashboard > SQL Editor > paste > Run.
-- ============================================================

create table public.events (
  id              text primary key,          -- the code in the member link
  name            text not null check (char_length(name) between 1 and 80),
  admin_key_hash  text not null,             -- scrambled admin key, never the real one
  theme           text not null check (theme in ('green', 'blue', 'amber', 'gray')),
  start_date      date not null,
  end_date        date not null check (end_date >= start_date),
  day_start       smallint not null check (day_start between 0 and 23),
  day_end         smallint not null check (day_end between 1 and 24 and day_end > day_start),
  city            text not null,             -- for example "Cebu"
  time_zone       text not null,             -- for example "Asia/Manila"
  meeting_minutes smallint not null check (meeting_minutes in (30, 60, 90)),
  work_start      smallint,                  -- empty when work hours are not used
  work_end        smallint,
  suggested_from  integer,                   -- quarter-hour slot numbers, optional
  suggested_to    integer,
  created_at      timestamptz not null default now()
);

-- Lock the table. With row level security on and no "policies",
-- browsers cannot read or write it directly.
alter table public.events enable row level security;

-- Only our own server function (which uses the secret key) may touch it.
grant select, insert, update, delete on table public.events to service_role;
