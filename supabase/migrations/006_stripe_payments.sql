-- Add Stripe payment tracking columns to public.appointments

alter table public.appointments
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'paid', 'refunded')),
  add column if not exists stripe_session_id text null;

create index if not exists idx_appointments_stripe_session_id
  on public.appointments (stripe_session_id);
