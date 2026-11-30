create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  lifetime_access boolean not null default false,
  stripe_customer_id text,
  purchased_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.transcripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  segments jsonb not null,
  time_offset numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transcripts_user_updated_idx on public.transcripts(user_id, updated_at desc);

alter table public.profiles enable row level security;
alter table public.transcripts enable row level security;

create policy "Read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "Read own transcripts" on public.transcripts for select to authenticated using (user_id = (select auth.uid()));
create policy "Insert own transcripts with access" on public.transcripts for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.profiles where id = (select auth.uid()) and lifetime_access));
create policy "Update own transcripts with access" on public.transcripts for update to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.profiles where id = (select auth.uid()) and lifetime_access))
  with check (user_id = (select auth.uid()));
create policy "Delete own transcripts" on public.transcripts for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.create_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.create_profile();
