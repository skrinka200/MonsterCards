-- Run this once in Supabase Dashboard > SQL Editor.
create table if not exists public.trade_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  player_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  player_name text not null default 'Trainer',
  coins integer not null default 0 check (coins >= 0),
  created_at timestamptz not null default now()
);
alter table public.trade_wallets add column if not exists player_code text;
update public.trade_wallets set player_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) where player_code is null;
alter table public.trade_wallets alter column player_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
alter table public.trade_wallets alter column player_code set not null;
create unique index if not exists trade_wallets_player_code on public.trade_wallets(player_code);

create table if not exists public.trade_listings (
  id bigint generated always as identity primary key,
  seller_id uuid not null references auth.users(id) on delete cascade,
  seller_name text not null,
  card jsonb not null,
  price integer not null check (price between 1 and 1000000),
  created_at timestamptz not null default now(),
  status text not null default 'listed' check (status in ('listed','sold','cancelled')),
  buyer_id uuid references auth.users(id),
  sold_at timestamptz
);
create index if not exists trade_listings_active on public.trade_listings (created_at desc) where status = 'listed';

alter table public.trade_wallets enable row level security;
alter table public.trade_listings enable row level security;
drop policy if exists "Read active trade listings" on public.trade_listings;
create policy "Read active trade listings" on public.trade_listings for select to authenticated using (status = 'listed' or seller_id = auth.uid());
drop policy if exists "Read own trade wallet" on public.trade_wallets;
create policy "Read own trade wallet" on public.trade_wallets for select to authenticated using (user_id = auth.uid());
revoke all on public.trade_wallets from anon, authenticated;
revoke all on public.trade_listings from anon, authenticated;
grant select on public.trade_wallets, public.trade_listings to authenticated;
grant usage, select on sequence public.trade_listings_id_seq to authenticated;

create or replace function public.trade_initialize(p_name text, p_coins integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare result integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.trade_wallets(user_id, player_name, coins)
  values(auth.uid(), left(coalesce(nullif(trim(p_name), ''), 'Trainer'), 16), greatest(0, least(coalesce(p_coins,0), 1000000)))
  on conflict(user_id) do nothing;
  select coins into result from public.trade_wallets where user_id = auth.uid();
  return result;
end $$;

create or replace function public.trade_balance()
returns integer language sql security definer set search_path = '' as $$
  select coins from public.trade_wallets where user_id = auth.uid()
$$;

create or replace function public.trade_my_code()
returns text language sql security definer set search_path = '' as $$
  select player_code from public.trade_wallets where user_id = auth.uid()
$$;

create or replace function public.trade_transfer(p_recipient text, p_amount integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare receiver uuid; sender_balance integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 1000000 then raise exception 'Amount must be from 1 to 1000000'; end if;
  select user_id into receiver from public.trade_wallets where player_code = upper(trim(p_recipient)) for update;
  if receiver is null then raise exception 'Account code not found'; end if;
  if receiver = auth.uid() then raise exception 'You cannot send coins to yourself'; end if;
  select coins into sender_balance from public.trade_wallets where user_id = auth.uid() for update;
  if sender_balance is null then raise exception 'Trade account is not ready'; end if;
  if sender_balance < p_amount then raise exception 'Not enough trade coins'; end if;
  update public.trade_wallets set coins = coins - p_amount where user_id = auth.uid();
  update public.trade_wallets set coins = coins + p_amount where user_id = receiver;
  return sender_balance - p_amount;
end $$;

create or replace function public.trade_list(p_card jsonb, p_price integer, p_name text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare new_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_price < 1 or p_price > 1000000 then raise exception 'Price must be from 1 to 1000000'; end if;
  if jsonb_typeof(p_card) <> 'object' or not (p_card ? 'sp' and p_card ? 'finish' and p_card ? 'lvl') then raise exception 'Invalid card'; end if;
  if not exists(select 1 from public.trade_wallets where user_id = auth.uid()) then raise exception 'Trade account is not ready'; end if;
  insert into public.trade_listings(seller_id, seller_name, card, price)
  values(auth.uid(), left(coalesce(nullif(trim(p_name), ''), 'Trainer'), 16), p_card, p_price) returning id into new_id;
  return new_id;
end $$;

create or replace function public.trade_buy(p_listing bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare item public.trade_listings%rowtype; buyer_coins integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into item from public.trade_listings where id = p_listing and status = 'listed' for update;
  if not found then raise exception 'This listing is no longer available'; end if;
  if item.seller_id = auth.uid() then raise exception 'You cannot buy your own card'; end if;
  perform 1 from public.trade_wallets where user_id = item.seller_id for update;
  select coins into buyer_coins from public.trade_wallets where user_id = auth.uid() for update;
  if buyer_coins is null then raise exception 'Trade account is not ready'; end if;
  if buyer_coins < item.price then raise exception 'Not enough trade coins'; end if;
  update public.trade_wallets set coins = coins - item.price where user_id = auth.uid();
  update public.trade_wallets set coins = coins + item.price where user_id = item.seller_id;
  update public.trade_listings set status = 'sold', buyer_id = auth.uid(), sold_at = now() where id = item.id;
  return jsonb_build_object('card', item.card, 'price', item.price);
end $$;

create or replace function public.trade_cancel(p_listing bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.trade_listings set status = 'cancelled'
    where id = p_listing and seller_id = auth.uid() and status = 'listed';
  return found;
end $$;

revoke all on function public.trade_initialize(text, integer) from public;
revoke all on function public.trade_balance() from public;
revoke all on function public.trade_my_code() from public;
revoke all on function public.trade_transfer(text, integer) from public;
revoke all on function public.trade_list(jsonb, integer, text) from public;
revoke all on function public.trade_buy(bigint) from public;
revoke all on function public.trade_cancel(bigint) from public;
grant execute on function public.trade_initialize(text, integer), public.trade_balance(), public.trade_my_code(), public.trade_transfer(text, integer), public.trade_list(jsonb, integer, text), public.trade_buy(bigint), public.trade_cancel(bigint) to authenticated;
