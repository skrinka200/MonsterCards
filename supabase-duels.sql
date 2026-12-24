-- Friend duels. Run this whole file once in Supabase: SQL Editor -> New query -> Run.
-- Anonymous sign-ins must be enabled (Authentication -> Providers).

create table if not exists public.duels (
  code text primary key,
  host_id uuid not null,
  host_name text not null,
  host_team jsonb not null,
  guest_id uuid,
  guest_name text,
  guest_team jsonb,
  seed integer not null,
  created_at timestamptz not null default now()
);
-- No direct access: players only go through the functions below.
alter table public.duels enable row level security;
revoke all on public.duels from anon, authenticated;

create or replace function public.duel_check_team(p_team jsonb) returns void
language plpgsql immutable set search_path = public as $$
begin
  if p_team is null or jsonb_typeof(p_team) <> 'array' or jsonb_array_length(p_team) not between 1 and 3
     or length(p_team::text) > 1000 then
    raise exception 'Invalid team';
  end if;
end $$;

create or replace function public.duel_create(p_name text, p_team jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  perform public.duel_check_team(p_team);
  delete from public.duels where created_at < now() - interval '1 hour' or (host_id = auth.uid() and guest_id is null);
  loop
    new_code := '';
    for i in 1..5 loop
      new_code := new_code || substr(letters, 1 + floor(random() * length(letters))::int, 1);
    end loop;
    exit when not exists (select 1 from public.duels where code = new_code);
  end loop;
  insert into public.duels(code, host_id, host_name, host_team, seed)
  values (new_code, auth.uid(), left(coalesce(p_name, 'Trainer'), 16), p_team, floor(random() * 2000000000)::int);
  return new_code;
end $$;

create or replace function public.duel_join(p_code text, p_name text, p_team jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.duels%rowtype;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  perform public.duel_check_team(p_team);
  select * into d from public.duels
    where code = upper(p_code) and created_at > now() - interval '1 hour' for update;
  if not found then raise exception 'Room not found'; end if;
  if d.host_id = auth.uid() then raise exception 'This is your own room'; end if;
  if d.guest_id is not null then raise exception 'Room is full'; end if;
  update public.duels set guest_id = auth.uid(), guest_name = left(coalesce(p_name, 'Trainer'), 16), guest_team = p_team
    where code = d.code returning * into d;
  return to_jsonb(d) - 'host_id' - 'guest_id';
end $$;

create or replace function public.duel_get(p_code text) returns jsonb
language sql security definer set search_path = public as $$
  select to_jsonb(d) - 'host_id' - 'guest_id' from public.duels d
  where d.code = upper(p_code) and auth.uid() in (d.host_id, d.guest_id)
    and (d.guest_id is not null or d.created_at > now() - interval '1 hour')
$$;

create or replace function public.duel_cancel(p_code text) returns void
language sql security definer set search_path = public as $$
  delete from public.duels where code = upper(p_code) and host_id = auth.uid() and guest_id is null
$$;

revoke all on function public.duel_check_team(jsonb), public.duel_create(text, jsonb), public.duel_join(text, text, jsonb),
  public.duel_get(text), public.duel_cancel(text) from public, anon;
grant execute on function public.duel_create(text, jsonb), public.duel_join(text, text, jsonb),
  public.duel_get(text), public.duel_cancel(text) to authenticated;
