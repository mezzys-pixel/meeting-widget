-- ============================================================
-- Milestone 3: the table for members' answers.
-- Run this once: Supabase dashboard > SQL Editor > paste > Run.
-- ============================================================

create table public.responses (
  event_id     text not null references public.events (id) on delete cascade,
  name_key     text not null,              -- the name in lower case, to recognise it again
  name         text not null check (char_length(name) between 1 and 30),
  icon         text not null,
  pin_salt     text not null,              -- random text mixed into the PIN scramble
  pin_hash     text not null,              -- scrambled PIN, never the real one
  time_zone    text not null,              -- the member's zone, for the fairest time later
  free_slots   integer[] not null default '{}',
  attempts     smallint not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (event_id, name_key)         -- one answer per name per event
);

-- Lock the table: browsers cannot read or write it directly
alter table public.responses enable row level security;
grant select, insert, update, delete on table public.responses to service_role;

-- Counts one PIN attempt BEFORE the PIN is checked. Returns false while locked.
-- Doing this inside the database means many guesses sent at once cannot
-- slip past the limit: 5 tries, then a 15 minute wait.
create function public.claim_pin_attempt(p_event text, p_name text)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  answer public.responses;
begin
  select * into answer from public.responses
    where event_id = p_event and name_key = p_name
    for update;                             -- others wait their turn
  if not found or answer.locked_until > now() then
    return false;
  end if;

  update public.responses
    set attempts = case when answer.attempts >= 4 then 0 else answer.attempts + 1 end,
        locked_until = case when answer.attempts >= 4 then now() + interval '15 minutes' end
    where event_id = p_event and name_key = p_name;
  return true;
end;
$$;

-- Only our server function may call it
revoke execute on function public.claim_pin_attempt (text, text) from public, anon, authenticated;
grant execute on function public.claim_pin_attempt (text, text) to service_role;
