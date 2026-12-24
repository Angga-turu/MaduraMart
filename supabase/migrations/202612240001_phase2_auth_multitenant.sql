-- MaduraMart Phase 2: profiles, organizations, stores, memberships, 7-day trial, RLS.
-- Jalankan sekali melalui Supabase Dashboard > SQL Editor > New query.
begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  owner_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 100),
  base_currency char(3) not null default 'IDR',
  timezone text not null default 'Asia/Jakarta',
  created_at timestamptz not null default now()
);

create table if not exists public.store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','supervisor','cashier')),
  created_at timestamptz not null default now(),
  unique (store_id, user_id)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references public.stores(id) on delete cascade,
  plan_code text not null default 'trial',
  status text not null default 'trialing'
    check (status in ('trialing','active','past_due','grace_period','expired','canceled')),
  trial_starts_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '7 days'),
  current_period_starts_at timestamptz,
  current_period_ends_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists store_members_user_id_idx on public.store_members(user_id);
create index if not exists stores_organization_id_idx on public.stores(organization_id);
create index if not exists subscriptions_store_id_idx on public.subscriptions(store_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_store_member(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.store_members sm
    where sm.store_id = p_store_id and sm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_store_manager(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.store_members sm
    where sm.store_id = p_store_id
      and sm.user_id = (select auth.uid())
      and sm.role in ('owner','admin')
  );
$$;

create or replace function public.create_first_store(p_store_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_store_id uuid;
  v_name text := trim(coalesce(p_store_name, ''));
begin
  if v_user_id is null then
    raise exception 'Anda harus login terlebih dahulu.';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Nama toko harus terdiri dari 2 sampai 100 karakter.';
  end if;
  if exists (select 1 from public.store_members where user_id = v_user_id) then
    raise exception 'Akun ini sudah memiliki toko. Hubungi pemilik organisasi untuk akses tambahan.';
  end if;

  insert into public.organizations(name, owner_user_id)
  values (v_name, v_user_id)
  returning id into v_org_id;

  insert into public.stores(organization_id, name, base_currency, timezone)
  values (v_org_id, v_name, 'IDR', 'Asia/Jakarta')
  returning id into v_store_id;

  insert into public.store_members(store_id, user_id, role)
  values (v_store_id, v_user_id, 'owner');

  insert into public.subscriptions(store_id, plan_code, status, trial_starts_at, trial_ends_at)
  values (v_store_id, 'trial', 'trialing', now(), now() + interval '7 days');

  return v_store_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self" on public.profiles
for select to authenticated using (id = (select auth.uid()));
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
for update to authenticated using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "organizations_select_members" on public.organizations;
create policy "organizations_select_members" on public.organizations
for select to authenticated using (
  exists (
    select 1 from public.stores s
    join public.store_members sm on sm.store_id = s.id
    where s.organization_id = organizations.id and sm.user_id = (select auth.uid())
  )
);

drop policy if exists "stores_select_members" on public.stores;
create policy "stores_select_members" on public.stores
for select to authenticated using (public.is_store_member(id));

drop policy if exists "stores_update_managers" on public.stores;
create policy "stores_update_managers" on public.stores
for update to authenticated using (public.is_store_manager(id))
with check (public.is_store_manager(id));

drop policy if exists "store_members_select_self_or_manager" on public.store_members;
create policy "store_members_select_self_or_manager" on public.store_members
for select to authenticated using (
  user_id = (select auth.uid()) or public.is_store_manager(store_id)
);

drop policy if exists "subscriptions_select_members" on public.subscriptions;
create policy "subscriptions_select_members" on public.subscriptions
for select to authenticated using (public.is_store_member(store_id));

revoke all on public.organizations from anon, authenticated;
revoke all on public.stores from anon, authenticated;
revoke all on public.store_members from anon, authenticated;
revoke all on public.subscriptions from anon, authenticated;
revoke all on public.profiles from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, updated_at) on public.profiles to authenticated;
grant select on public.organizations to authenticated;
grant select, update (name, base_currency, timezone) on public.stores to authenticated;
grant select on public.store_members to authenticated;
grant select on public.subscriptions to authenticated;
revoke execute on function public.create_first_store(text) from public, anon;
revoke execute on function public.is_store_member(uuid) from public, anon;
revoke execute on function public.is_store_manager(uuid) from public, anon;
grant execute on function public.create_first_store(text) to authenticated;
grant execute on function public.is_store_member(uuid) to authenticated;
grant execute on function public.is_store_manager(uuid) to authenticated;

commit;
