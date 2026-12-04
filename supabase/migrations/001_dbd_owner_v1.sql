-- DBD Owner Dashboard V1.0 — Initial Schema & Strict Owner-Only RLS
-- Target: Supabase PostgreSQL 15+
-- Currency: NGN (integer kobo only)
-- Timestamps: UTC timestamptz (rendered as Africa/Lagos in UI)

create extension if not exists pgcrypto;

-- 1. Owner Allowlist (mirrored with server OWNER_ALLOWLIST_EMAILS)
create table if not exists public.owner_allowlist (
  email text primary key check (email = lower(trim(email)) and position('@' in email) > 1),
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.is_dbd_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.owner_allowlist oa
    where oa.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2. Inquiries (public submission or manual owner intake)
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  idempotency_key text unique,
  source text not null default 'website_form' check (source in ('website_form', 'owner_manual', 'whatsapp_note', 'other')),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'converted', 'closed')),
  business_name text not null,
  contact_name text not null,
  contact_info text not null,
  plan_id text not null,
  existing_url text,
  target_date date,
  desired_features jsonb not null default '[]'::jsonb,
  brief text not null,
  owner_notes text not null default '',
  converted_client_id uuid,
  converted_project_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. Clients
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  contact_name text not null,
  email text,
  phone text,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. Projects (one converted project max per inquiry via unique FK)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  inquiry_id uuid unique references public.inquiries(id) on delete set null,
  client_id uuid not null references public.clients(id) on delete restrict,
  title text not null,
  stage text not null default 'agreed' check (stage in ('agreed', 'in_progress', 'review', 'completed', 'on_hold', 'cancelled')),
  approved_quote_kobo bigint not null check (approved_quote_kobo >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  scope_summary text not null default '',
  next_action text not null default '',
  due_date date,
  mode text not null default 'test' check (mode in ('test', 'live')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.inquiries
  drop constraint if exists inquiries_converted_client_fk,
  add constraint inquiries_converted_client_fk foreign key (converted_client_id) references public.clients(id) on delete set null,
  drop constraint if exists inquiries_converted_project_fk,
  add constraint inquiries_converted_project_fk foreign key (converted_project_id) references public.projects(id) on delete set null;

-- 5. Invoices (Invoice-First Ledger, NGN integer kobo)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  project_id uuid references public.projects(id) on delete set null,
  client_id uuid not null references public.clients(id) on delete restrict,
  quote_ref text not null,
  payment_stage text not null check (payment_stage in ('deposit', 'balance', 'full', 'other')),
  stage_label text not null,
  currency text not null default 'NGN' check (currency = 'NGN'),
  amount_due_kobo bigint not null check (amount_due_kobo > 0),
  amount_paid_kobo bigint not null default 0 check (amount_paid_kobo >= 0),
  balance_kobo bigint not null check (balance_kobo >= 0 and amount_paid_kobo + balance_kobo = amount_due_kobo),
  status text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'void', 'failed', 'abandoned', 'overdue', 'refunded', 'mismatch')),
  owner_approved boolean not null default true,
  frozen_at timestamptz,
  issued_at timestamptz,
  due_date date,
  paystack_request_code text unique,
  hosted_invoice_url text,
  access_token_hash text,
  mode text not null default 'test' check (mode in ('test', 'live')),
  note text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. Invoice Line Items
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  sort_order int not null default 0,
  name text not null,
  description text not null default '',
  quantity int not null check (quantity > 0),
  unit_amount_kobo bigint not null check (unit_amount_kobo >= 0),
  line_total_kobo bigint not null check (line_total_kobo >= 0 and line_total_kobo = quantity * unit_amount_kobo)
);

-- 7. Verified Payments & Explicit Refunds
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  provider text not null default 'paystack',
  provider_reference text not null unique,
  request_code text,
  status text not null check (status in ('pending', 'succeeded', 'failed', 'cancelled', 'refunded', 'mismatch')),
  amount_kobo bigint not null check (amount_kobo >= 0),
  refunded_kobo bigint not null default 0 check (refunded_kobo >= 0 and refunded_kobo <= amount_kobo),
  currency text not null default 'NGN' check (currency = 'NGN'),
  mode text not null default 'test' check (mode in ('test', 'live')),
  verification_source text not null default '',
  gateway_response text not null default '',
  verified_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

-- 8. Immutable Branded Receipts (1 receipt per verified payment)
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  mode text not null default 'test' check (mode in ('test', 'live')),
  issued_at timestamptz not null default timezone('utc', now()),
  snapshot jsonb not null
);

create or replace function public.prevent_receipt_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Receipts are immutable once issued.';
end;
$$;

drop trigger if exists trg_receipts_immutable on public.receipts;
create trigger trg_receipts_immutable
before update or delete on public.receipts
for each row execute function public.prevent_receipt_mutation();

-- 9. Idempotent Webhook / Verification Event Deduplication
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  provider text not null default 'paystack',
  event_type text not null,
  invoice_id uuid references public.invoices(id) on delete set null,
  mode text not null default 'test' check (mode in ('test', 'live')),
  status text not null default 'processed',
  processed_at timestamptz not null default timezone('utc', now())
);

-- 10. Owner Audit Activity Events
create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- Useful Indexes
create index if not exists idx_inquiries_status_created on public.inquiries (status, created_at desc);
create index if not exists idx_projects_stage on public.projects (stage, created_at desc);
create index if not exists idx_invoices_status_issued on public.invoices (status, issued_at desc);
create index if not exists idx_payments_status_verified on public.payments (status, verified_at desc);
create index if not exists idx_activity_created on public.activity_events (created_at desc);

-- Atomic Paystack Invoice Settlement RPC
create or replace function public.settle_paystack_invoice(
  p_event_key text,
  p_invoice_id uuid,
  p_provider_reference text,
  p_request_code text,
  p_amount_kobo bigint,
  p_mode text,
  p_verification_source text,
  p_gateway_response text,
  p_verified_at timestamptz,
  p_receipt_number text,
  p_receipt_snapshot jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.invoices%rowtype;
  v_existing_payment public.payments%rowtype;
  v_payment_id uuid;
  v_existing_receipt text;
begin
  if p_mode <> 'test' then
    return jsonb_build_object('ok', false, 'error', 'live_mode_blocked');
  end if;

  insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
  values (p_event_key, 'paystack', p_verification_source, p_invoice_id, p_mode, 'processed')
  on conflict (event_key) do nothing;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'invoice_not_found');
  end if;

  if v_invoice.status = 'void' then
    return jsonb_build_object('ok', false, 'error', 'invoice_void');
  end if;

  if p_amount_kobo <> v_invoice.amount_due_kobo then
    update public.invoices
      set status = 'mismatch', updated_at = timezone('utc', now())
      where id = p_invoice_id;
    return jsonb_build_object('ok', false, 'error', 'amount_mismatch');
  end if;

  select * into v_existing_payment
  from public.payments
  where provider_reference = p_provider_reference
     or (invoice_id = p_invoice_id and status = 'succeeded')
  limit 1;

  if found then
    select receipt_number into v_existing_receipt from public.receipts where payment_id = v_existing_payment.id limit 1;
    return jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'payment_id', v_existing_payment.id,
      'receipt_number', v_existing_receipt
    );
  end if;

  insert into public.payments (
    invoice_id, provider, provider_reference, request_code, status,
    amount_kobo, refunded_kobo, currency, mode, verification_source, gateway_response, verified_at
  ) values (
    p_invoice_id, 'paystack', p_provider_reference, p_request_code, 'succeeded',
    p_amount_kobo, 0, 'NGN', p_mode, p_verification_source, coalesce(p_gateway_response, ''), coalesce(p_verified_at, timezone('utc', now()))
  ) returning id into v_payment_id;

  insert into public.receipts (receipt_number, invoice_id, payment_id, mode, issued_at, snapshot)
  values (p_receipt_number, p_invoice_id, v_payment_id, p_mode, coalesce(p_verified_at, timezone('utc', now())), p_receipt_snapshot);

  update public.invoices
  set
    status = 'paid',
    amount_paid_kobo = amount_due_kobo,
    balance_kobo = 0,
    frozen_at = coalesce(frozen_at, timezone('utc', now())),
    updated_at = timezone('utc', now())
  where id = p_invoice_id;

  return jsonb_build_object(
    'ok', true,
    'deduplicated', false,
    'payment_id', v_payment_id,
    'receipt_number', p_receipt_number
  );
end;
$$;

-- Strict Row-Level Security: NO anonymous public read/write on any table
alter table public.owner_allowlist enable row level security;
alter table public.inquiries enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.payment_events enable row level security;
alter table public.activity_events enable row level security;

drop policy if exists owner_all_allowlist on public.owner_allowlist;
create policy owner_all_allowlist on public.owner_allowlist for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_inquiries on public.inquiries;
create policy owner_all_inquiries on public.inquiries for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_clients on public.clients;
create policy owner_all_clients on public.clients for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_projects on public.projects;
create policy owner_all_projects on public.projects for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_invoices on public.invoices;
create policy owner_all_invoices on public.invoices for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_invoice_items on public.invoice_items;
create policy owner_all_invoice_items on public.invoice_items for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_payments on public.payments;
create policy owner_all_payments on public.payments for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_read_receipts on public.receipts;
create policy owner_read_receipts on public.receipts for select to authenticated using (public.is_dbd_owner());

drop policy if exists owner_all_payment_events on public.payment_events;
create policy owner_all_payment_events on public.payment_events for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());

drop policy if exists owner_all_activity_events on public.activity_events;
create policy owner_all_activity_events on public.activity_events for all to authenticated using (public.is_dbd_owner()) with check (public.is_dbd_owner());
