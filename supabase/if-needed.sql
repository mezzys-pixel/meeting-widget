-- ============================================================
-- Adds the "If needed" times to members' answers.
-- Run this once, AFTER responses.sql:
-- Supabase dashboard > SQL Editor > paste > Run.
-- Running it twice does no harm, and saved answers are kept.
-- ============================================================

alter table public.responses
  add column if not exists if_needed_slots integer[] not null default '{}';
