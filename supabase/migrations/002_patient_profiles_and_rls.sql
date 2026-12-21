-- Phase 5: User profiles, auth sync trigger, and Row Level Security (RLS)

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text not null default '',
  city text not null default 'Lahore',
  role text not null default 'patient'
    check (role in ('patient', 'doctor', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'patient'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- Enable RLS on protected tables
alter table public.users enable row level security;
alter table public.appointments enable row level security;

-- Patients can read and update only their own profile (without escalating role)
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
  on public.users for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
  on public.users for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select u.role from public.users u where u.id = auth.uid()));

-- Patients can read only their own appointments
drop policy if exists "appointments_select_own_patient" on public.appointments;
create policy "appointments_select_own_patient"
  on public.appointments for select
  to authenticated
  using (auth.uid() = patient_id);

-- Patients can cancel only their own Pending/Confirmed appointments
drop policy if exists "appointments_cancel_own_patient" on public.appointments;
create policy "appointments_cancel_own_patient"
  on public.appointments for update
  to authenticated
  using (auth.uid() = patient_id and status in ('Pending', 'Confirmed'))
  with check (auth.uid() = patient_id and status = 'Cancelled');
