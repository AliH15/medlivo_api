-- Phase 6: Doctors, Availability, Reviews tables and Role-Based Access Control (RLS)

create table if not exists public.doctors (
  id text primary key,
  user_id uuid null references public.users(id) on delete set null,
  full_name text not null,
  specialty text not null,
  qualification text not null,
  experience_years integer not null default 1 check (experience_years >= 0),
  consultation_fee_pkr integer not null default 2000 check (consultation_fee_pkr >= 0),
  clinic_name text not null,
  clinic_address text not null,
  city text not null default 'Lahore',
  rating numeric(2,1) not null default 5.0 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0 check (review_count >= 0),
  image_url text null,
  about text not null default '',
  languages text[] not null default array['English', 'Urdu']::text[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.availability (
  id uuid primary key default gen_random_uuid(),
  doctor_id text not null references public.doctors(id) on delete cascade,
  available_date date not null,
  time_slots text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (doctor_id, available_date)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  doctor_id text not null references public.doctors(id) on delete cascade,
  patient_id uuid null references public.users(id) on delete set null,
  patient_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  verified_visit boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctors_user_id on public.doctors(user_id);
create index if not exists idx_doctors_specialty on public.doctors(specialty);
create index if not exists idx_availability_doctor_date on public.availability(doctor_id, available_date);
create index if not exists idx_reviews_doctor_id on public.reviews(doctor_id);

-- Enable RLS
alter table public.doctors enable row level security;
alter table public.availability enable row level security;
alter table public.reviews enable row level security;

-- Public read for active doctors, availability, and reviews
drop policy if exists "doctors_public_read" on public.doctors;
create policy "doctors_public_read"
  on public.doctors for select
  using (is_active = true);

drop policy if exists "availability_public_read" on public.availability;
create policy "availability_public_read"
  on public.availability for select
  using (true);

drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read"
  on public.reviews for select
  using (true);

-- Helper to check current user's role safely
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid();
$$;

-- Doctors can manage their own profile & availability
drop policy if exists "doctors_update_own" on public.doctors;
create policy "doctors_update_own"
  on public.doctors for update
  to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin')
  with check (user_id = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "availability_manage_own_doctor" on public.availability;
create policy "availability_manage_own_doctor"
  on public.availability for all
  to authenticated
  using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.doctors d
      where d.id = availability.doctor_id and d.user_id = auth.uid()
    )
  )
  with check (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.doctors d
      where d.id = availability.doctor_id and d.user_id = auth.uid()
    )
  );

-- Doctors can view & update appointments assigned to them; Admins can manage all
drop policy if exists "appointments_select_doctor_or_admin" on public.appointments;
create policy "appointments_select_doctor_or_admin"
  on public.appointments for select
  to authenticated
  using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.doctors d
      where d.id = appointments.doctor_id and d.user_id = auth.uid()
    )
  );

drop policy if exists "appointments_update_doctor_or_admin" on public.appointments;
create policy "appointments_update_doctor_or_admin"
  on public.appointments for update
  to authenticated
  using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.doctors d
      where d.id = appointments.doctor_id and d.user_id = auth.uid()
    )
  )
  with check (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.doctors d
      where d.id = appointments.doctor_id and d.user_id = auth.uid()
    )
  );

-- Admins can read all users and manage doctors
drop policy if exists "users_admin_select_all" on public.users;
create policy "users_admin_select_all"
  on public.users for select
  to authenticated
  using (public.current_user_role() = 'admin');

drop policy if exists "doctors_admin_manage" on public.doctors;
create policy "doctors_admin_manage"
  on public.doctors for all
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
