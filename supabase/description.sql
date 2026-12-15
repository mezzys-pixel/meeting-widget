-- ============================================================
-- Adds the optional short description to events.
-- Run this once, BEFORE deploying the newest function:
-- Supabase dashboard > SQL Editor > paste > Run.
-- Running it twice does no harm, and saved events are kept.
-- ============================================================

alter table public.events
  add column if not exists description text;
