-- Phase 4: Appointments table, unique active-slot constraint, and atomic booking RPC

create extension if not exists pgcrypto;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  appointment_code text not null unique,
  doctor_id text not null,
  doctor_name text not null,
  specialty text not null,
  clinic_address text not null,
  consultation_fee_pkr integer not null check (consultation_fee_pkr >= 0),
  patient_id uuid null,
  patient_name text not null,
  patient_phone text not null,
  patient_email text not null,
  appointment_date date not null,
  appointment_time text not null,
  status text not null default 'Pending'
    check (status in ('Pending', 'Confirmed', 'Cancelled', 'Completed')),
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate bookings for the same doctor, date, and time when not cancelled
create unique index if not exists idx_appointments_unique_active_slot
  on public.appointments (doctor_id, appointment_date, appointment_time)
  where status <> 'Cancelled';

create index if not exists idx_appointments_code
  on public.appointments (appointment_code);

create index if not exists idx_appointments_patient_id
  on public.appointments (patient_id);

-- Atomic booking function executed inside a PostgreSQL transaction
create or replace function public.book_appointment_atomic(
  p_doctor_id text,
  p_doctor_name text,
  p_specialty text,
  p_clinic_address text,
  p_consultation_fee_pkr integer,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text,
  p_appointment_date date,
  p_appointment_time text,
  p_notes text default null,
  p_patient_id uuid default null
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_created public.appointments;
begin
  -- Generate unique appointment code (MED-XXXXXX)
  v_code := 'MED-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.appointments (
    appointment_code,
    doctor_id,
    doctor_name,
    specialty,
    clinic_address,
    consultation_fee_pkr,
    patient_id,
    patient_name,
    patient_phone,
    patient_email,
    appointment_date,
    appointment_time,
    status,
    notes
  )
  values (
    v_code,
    p_doctor_id,
    p_doctor_name,
    p_specialty,
    p_clinic_address,
    p_consultation_fee_pkr,
    p_patient_id,
    p_patient_name,
    p_patient_phone,
    lower(trim(p_patient_email)),
    p_appointment_date,
    p_appointment_time,
    'Pending',
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning * into v_created;

  return v_created;
exception
  when unique_violation then
    raise exception 'SLOT_ALREADY_BOOKED'
      using errcode = '23505',
            detail = 'This appointment slot has already been reserved.';
end;
$$;
