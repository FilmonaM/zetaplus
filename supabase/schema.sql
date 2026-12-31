-- Run in the Supabase SQL Editor as the project owner.
create table if not exists public.zetaplus_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
alter table public.zetaplus_progress enable row level security;
revoke all on public.zetaplus_progress from anon, authenticated;
grant select, insert, update on public.zetaplus_progress to authenticated;

drop policy if exists "Read own progress" on public.zetaplus_progress;
create policy "Read own progress" on public.zetaplus_progress
for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Insert own progress" on public.zetaplus_progress;
create policy "Insert own progress" on public.zetaplus_progress
for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Update own progress" on public.zetaplus_progress;
create policy "Update own progress" on public.zetaplus_progress
for update to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
