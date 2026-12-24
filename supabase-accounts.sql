-- Accounts and cloud saves. Run this whole file once in Supabase: SQL Editor -> New query -> Run.
-- Authentication -> Sign In / Providers -> Email: keep Email enabled and turn "Confirm email" OFF.

create table if not exists public.game_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.game_saves enable row level security;
drop policy if exists "Read own game save" on public.game_saves;
create policy "Read own game save" on public.game_saves for select to authenticated using (user_id = auth.uid());
revoke all on public.game_saves from anon, authenticated;
grant select on public.game_saves to authenticated;

-- p_rev is the revision the device last saw. Returns the new revision,
-- or null when another device saved in the meantime.
create or replace function public.game_save(p_data jsonb, p_rev bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare result bigint;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 2000000 then raise exception 'Invalid save'; end if;
  if p_rev = 0 then
    insert into public.game_saves(user_id, data) values (auth.uid(), p_data)
    on conflict (user_id) do nothing returning rev into result;
  else
    update public.game_saves set data = p_data, rev = rev + 1, updated_at = now()
    where user_id = auth.uid() and rev = p_rev returning rev into result;
  end if;
  return result;
end $$;
revoke all on function public.game_save(jsonb, bigint) from public;
grant execute on function public.game_save(jsonb, bigint) to authenticated;
