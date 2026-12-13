-- Bank sync through Enable Banking (PSD2). The Edge Function `bank` writes links,
-- accounts and fetched transactions with the service role; members of the household
-- read them, choose which budget each account feeds, and mark transactions as added.

create table if not exists public.bank_links (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null,
  aspsp_name text not null,
  aspsp_country text not null default 'FR',
  state text unique,
  session_id text,
  valid_until timestamptz,
  status text not null default 'pending', -- pending | active | expired | revoked | error
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

-- One row per real bank account (identified by IBAN, so a joint account linked by
-- both partners, or re-linked after the consent expires, stays the same row).
create table if not exists public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  account_key text not null,           -- IBAN, or the bank's account uid when there is none
  uid text,                            -- Enable Banking account uid for the current link
  link_id uuid references public.bank_links(id) on delete set null,
  name text,
  iban_tail text,
  currency text,
  target text not null default 'none', -- none | household | member
  target_user_id uuid,
  start_date date not null default '2026-01-01',
  synced_until date,
  created_at timestamptz not null default now(),
  unique (household_id, account_key)
);

create table if not exists public.bank_transactions (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.bank_accounts(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  tx_key text not null,
  booking_date date not null,
  amount numeric not null,             -- app convention: positive = spent, negative = received
  label text not null,
  bank_cat text,
  consumed_at timestamptz,             -- set once the transaction is in a budget
  created_at timestamptz not null default now(),
  unique (account_id, tx_key)
);
create index if not exists bank_transactions_pending on public.bank_transactions (household_id) where consumed_at is null;

alter table public.bank_links enable row level security;
alter table public.bank_accounts enable row level security;
alter table public.bank_transactions enable row level security;

create policy "members read bank links" on public.bank_links for select
  using (household_id in (select household_id from public.household_members where user_id = auth.uid()));
create policy "members read bank accounts" on public.bank_accounts for select
  using (household_id in (select household_id from public.household_members where user_id = auth.uid()));
create policy "members set account budget" on public.bank_accounts for update
  using (household_id in (select household_id from public.household_members where user_id = auth.uid()))
  with check (household_id in (select household_id from public.household_members where user_id = auth.uid()));
create policy "members read bank transactions" on public.bank_transactions for select
  using (household_id in (select household_id from public.household_members where user_id = auth.uid()));
create policy "members mark bank transactions added" on public.bank_transactions for update
  using (household_id in (select household_id from public.household_members where user_id = auth.uid()))
  with check (household_id in (select household_id from public.household_members where user_id = auth.uid()));

-- Members may only change which budget an account feeds and from when; everything else
-- is written by the Edge Function.
revoke update on public.bank_accounts from authenticated, anon;
grant update (target, target_user_id, start_date) on public.bank_accounts to authenticated;
revoke update on public.bank_transactions from authenticated, anon;
grant update (consumed_at) on public.bank_transactions to authenticated;
revoke insert, delete on public.bank_links, public.bank_accounts, public.bank_transactions from authenticated, anon;

-- Nightly sync: pg_cron calls the Edge Function with a token only the database knows.
create extension if not exists pg_net;
create extension if not exists pg_cron;
create table if not exists public.bank_cron (id int primary key default 1 check (id = 1), token text not null default encode(gen_random_bytes(24), 'hex'));
alter table public.bank_cron enable row level security;
revoke all on public.bank_cron from authenticated, anon;
insert into public.bank_cron (id) values (1) on conflict do nothing;
select cron.schedule('bank-sync-nightly', '17 3 * * *', $$select net.http_post(
  url := 'https://qixfytwxesdrzoecpjga.supabase.co/functions/v1/bank',
  headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select token from public.bank_cron)),
  body := '{"action":"sync_all"}'::jsonb, timeout_milliseconds := 120000)$$);

-- Who is on the other side of each bank line (name and IBAN), when the bank sends it.
-- Used to recognise transfers between the household's own accounts and savings accounts.
alter table public.bank_transactions add column if not exists counterparty_name text;
alter table public.bank_transactions add column if not exists counterparty_iban text;
-- Accounts synced before these columns existed re-read their history once to fill them.
alter table public.bank_accounts add column if not exists details_backfilled boolean not null default false;
