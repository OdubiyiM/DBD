-- Migration 004: Paystack Payment Attempts (Initialize/Verify), Gated Live/Test Settlement RPC,
-- and Durable Billing Email Outbox (Invoice & Receipt PDF Delivery Tracking)
-- Additive on top of 001–003. Safe and idempotent.

-- 1. Payment Attempts (binds server-initialized Paystack tx references to specific invoices & modes)
create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  provider text not null default 'paystack',
  provider_reference text not null unique,
  access_code text,
  authorization_url text,
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  mode text not null check (mode in ('test', 'live')),
  customer_email text not null,
  status text not null default 'initialized' check (status in ('initialized', 'succeeded', 'failed', 'abandoned', 'cancelled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_payment_attempts_invoice_created
  on public.payment_attempts (invoice_id, created_at desc);

alter table public.payment_attempts enable row level security;

drop policy if exists owner_read_payment_attempts on public.payment_attempts;
create policy owner_read_payment_attempts
  on public.payment_attempts
  for select
  to authenticated
  using (public.is_dbd_owner());

grant select, insert, update on table public.payment_attempts to service_role;

-- 2. Durable Billing Email Outbox (deduplicated invoice & receipt PDF email delivery)
create table if not exists public.billing_email_outbox (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  email_type text not null check (email_type in ('invoice', 'receipt')),
  recipient_email text not null,
  status text not null check (status in ('sending', 'sent', 'failed')),
  ambiguous_delivery boolean not null default false,
  attempts integer not null default 0 check (attempts >= 0),
  provider_message_id text,
  last_error text,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (invoice_id, email_type)
);

create index if not exists idx_billing_email_outbox_status_updated
  on public.billing_email_outbox (status, updated_at desc);

alter table public.billing_email_outbox enable row level security;

drop policy if exists owner_read_billing_email_outbox on public.billing_email_outbox;
create policy owner_read_billing_email_outbox
  on public.billing_email_outbox
  for select
  to authenticated
  using (public.is_dbd_owner());

grant select, insert, update on table public.billing_email_outbox to service_role;

-- Atomic Claim RPC for invoice & receipt email delivery
create or replace function public.claim_billing_email(
  p_invoice_id uuid,
  p_email_type text,
  p_recipient_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.billing_email_outbox%rowtype;
begin
  if p_email_type not in ('invoice', 'receipt') then
    return jsonb_build_object(
      'claimed', false,
      'status', 'failed',
      'ambiguous_delivery', false,
      'attempts', 0,
      'error', 'invalid_email_type'
    );
  end if;

  insert into public.billing_email_outbox (
    invoice_id,
    email_type,
    recipient_email,
    status,
    ambiguous_delivery,
    attempts,
    claimed_at
  ) values (
    p_invoice_id,
    p_email_type,
    p_recipient_email,
    'sending',
    false,
    1,
    timezone('utc', now())
  )
  on conflict (invoice_id, email_type) do nothing
  returning * into v_row;

  if found then
    return jsonb_build_object(
      'claimed', true,
      'status', v_row.status,
      'ambiguous_delivery', v_row.ambiguous_delivery,
      'attempts', v_row.attempts
    );
  end if;

  select * into v_row
  from public.billing_email_outbox
  where invoice_id = p_invoice_id
    and email_type = p_email_type
  for update;

  if not found then
    return jsonb_build_object(
      'claimed', false,
      'status', 'failed',
      'ambiguous_delivery', true,
      'attempts', 0
    );
  end if;

  if v_row.status = 'failed' and v_row.ambiguous_delivery = false then
    update public.billing_email_outbox
    set
      status = 'sending',
      attempts = v_row.attempts + 1,
      recipient_email = p_recipient_email,
      claimed_at = timezone('utc', now()),
      updated_at = timezone('utc', now())
    where id = v_row.id
    returning * into v_row;

    return jsonb_build_object(
      'claimed', true,
      'status', v_row.status,
      'ambiguous_delivery', false,
      'attempts', v_row.attempts
    );
  end if;

  return jsonb_build_object(
    'claimed', false,
    'status', v_row.status,
    'ambiguous_delivery', v_row.ambiguous_delivery,
    'attempts', v_row.attempts,
    'message_id', v_row.provider_message_id,
    'last_error', v_row.last_error
  );
end;
$$;

revoke all on function public.claim_billing_email(uuid, text, text) from public;
revoke all on function public.claim_billing_email(uuid, text, text) from anon;
revoke all on function public.claim_billing_email(uuid, text, text) from authenticated;
grant execute on function public.claim_billing_email(uuid, text, text) to service_role;

-- 3. Update settle_paystack_invoice RPC to support mode-isolated 'test' AND 'live' settlement atomically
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
  if p_mode not in ('test', 'live') then
    return jsonb_build_object('ok', false, 'error', 'invalid_mode');
  end if;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'invoice_not_found');
  end if;

  if v_invoice.mode <> p_mode then
    return jsonb_build_object('ok', false, 'error', 'mode_mismatch');
  end if;

  if v_invoice.status = 'void' or v_invoice.status = 'draft' then
    return jsonb_build_object('ok', false, 'error', 'invoice_not_payable');
  end if;

  insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
  values (p_event_key, 'paystack', p_verification_source, p_invoice_id, p_mode, 'processed')
  on conflict (event_key) do nothing;

  select * into v_existing_payment
  from public.payments
  where provider_reference = p_provider_reference
     or (invoice_id = p_invoice_id and status = 'succeeded')
  limit 1;

  if found then
    select receipt_number into v_existing_receipt from public.receipts where payment_id = v_existing_payment.id limit 1;
    update public.payment_attempts
    set status = 'succeeded', updated_at = timezone('utc', now())
    where invoice_id = p_invoice_id and provider_reference = p_provider_reference;

    return jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'payment_id', v_existing_payment.id,
      'receipt_number', v_existing_receipt
    );
  end if;

  if p_amount_kobo <> v_invoice.amount_due_kobo then
    update public.invoices
      set status = 'mismatch', updated_at = timezone('utc', now())
      where id = p_invoice_id;
    return jsonb_build_object('ok', false, 'error', 'amount_mismatch');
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

  update public.payment_attempts
  set status = 'succeeded', updated_at = timezone('utc', now())
  where invoice_id = p_invoice_id and provider_reference = p_provider_reference;

  return jsonb_build_object(
    'ok', true,
    'deduplicated', false,
    'payment_id', v_payment_id,
    'receipt_number', p_receipt_number
  );
end;
$$;

revoke all on function public.settle_paystack_invoice(text, uuid, text, text, bigint, text, text, text, timestamptz, text, jsonb) from public;
revoke all on function public.settle_paystack_invoice(text, uuid, text, text, bigint, text, text, text, timestamptz, text, jsonb) from anon;
revoke all on function public.settle_paystack_invoice(text, uuid, text, text, bigint, text, text, text, timestamptz, text, jsonb) from authenticated;
grant execute on function public.settle_paystack_invoice(text, uuid, text, text, bigint, text, text, text, timestamptz, text, jsonb) to service_role;
