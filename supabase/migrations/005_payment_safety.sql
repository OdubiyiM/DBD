-- Migration 005: Database-Atomic Single-Active Checkout Attempt Reservation,
-- Strict Attempt Binding, and Safe Settlement Conflict / Duplicate Charge Detection
-- Additive on top of 001–004. Idempotent and service_role gated.

-- 1. Expand payment_attempts statuses & audit error field
alter table public.payment_attempts
  add column if not exists last_error text;

do $$
declare
  v_con record;
begin
  for v_con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'payment_attempts'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%status%'
  loop
    execute format('alter table public.payment_attempts drop constraint %I', v_con.conname);
  end loop;
end;
$$;

alter table public.payment_attempts
  add constraint chk_payment_attempts_status
  check (status in ('initializing', 'initialized', 'ambiguous', 'succeeded', 'failed', 'abandoned', 'cancelled'));

-- Enforce at most ONE active/non-terminal checkout attempt per invoice at the DB level.
-- Only authoritative terminal nonpayable states ('failed', 'cancelled') vacate the slot.
-- 'abandoned' is intentionally retained as blocking until reconciled or authoritatively terminated.
create unique index if not exists uq_payment_attempts_one_active_per_invoice
  on public.payment_attempts (invoice_id)
  where status in ('initializing', 'initialized', 'ambiguous', 'abandoned', 'succeeded');

-- 2. Service-role-only atomic reservation RPC (reserves durable ref BEFORE calling Paystack)
create or replace function public.reserve_payment_attempt(
  p_invoice_id uuid,
  p_provider_reference text,
  p_amount_kobo bigint,
  p_mode text,
  p_customer_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.invoices%rowtype;
  v_existing_attempt public.payment_attempts%rowtype;
  v_existing_paid public.payments%rowtype;
  v_created public.payment_attempts%rowtype;
begin
  if p_mode not in ('test', 'live') then
    return jsonb_build_object('ok', false, 'action', 'invalid', 'error', 'invalid_mode');
  end if;

  if p_amount_kobo is null or p_amount_kobo <= 0 then
    return jsonb_build_object('ok', false, 'action', 'invalid', 'error', 'invalid_amount');
  end if;

  select * into v_invoice
  from public.invoices
  where id = p_invoice_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'action', 'not_found', 'error', 'invoice_not_found');
  end if;

  if not v_invoice.owner_approved or v_invoice.status in ('draft', 'void', 'refunded', 'mismatch') then
    return jsonb_build_object('ok', false, 'action', 'not_payable', 'error', 'invoice_not_payable');
  end if;

  if v_invoice.status = 'paid' or v_invoice.balance_kobo <= 0 then
    return jsonb_build_object('ok', false, 'action', 'already_paid', 'error', 'invoice_already_paid');
  end if;

  if v_invoice.mode <> p_mode then
    return jsonb_build_object('ok', false, 'action', 'conflict', 'error', 'mode_mismatch');
  end if;

  if v_invoice.currency <> 'NGN' or v_invoice.amount_due_kobo <> p_amount_kobo then
    return jsonb_build_object('ok', false, 'action', 'conflict', 'error', 'amount_or_currency_mismatch');
  end if;

  select * into v_existing_paid
  from public.payments
  where invoice_id = p_invoice_id
    and status = 'succeeded'
  limit 1;

  if found then
    return jsonb_build_object('ok', false, 'action', 'already_paid', 'error', 'invoice_already_paid');
  end if;

  select * into v_existing_attempt
  from public.payment_attempts
  where invoice_id = p_invoice_id
    and status in ('initializing', 'initialized', 'ambiguous', 'abandoned', 'succeeded')
  limit 1
  for update;

  if found then
    if v_existing_attempt.status = 'succeeded' then
      return jsonb_build_object(
        'ok', false,
        'action', 'already_paid',
        'error', 'invoice_already_paid',
        'attempt', row_to_json(v_existing_attempt)
      );
    end if;

    if v_existing_attempt.status = 'initialized'
       and v_existing_attempt.authorization_url is not null
       and length(trim(v_existing_attempt.authorization_url)) > 0 then
      return jsonb_build_object(
        'ok', true,
        'action', 'reuse_initialized',
        'attempt', row_to_json(v_existing_attempt)
      );
    end if;

    return jsonb_build_object(
      'ok', false,
      'action', 'pending',
      'error',
        case
          when v_existing_attempt.status = 'ambiguous' then 'attempt_ambiguous_pending_reconciliation'
          when v_existing_attempt.status = 'abandoned' then 'attempt_abandoned_pending_reconciliation'
          else 'attempt_in_progress'
        end,
      'attempt', row_to_json(v_existing_attempt)
    );
  end if;

  insert into public.payment_attempts (
    invoice_id,
    provider,
    provider_reference,
    access_code,
    authorization_url,
    amount_kobo,
    currency,
    mode,
    customer_email,
    status,
    last_error
  ) values (
    p_invoice_id,
    'paystack',
    p_provider_reference,
    null,
    null,
    p_amount_kobo,
    'NGN',
    p_mode,
    p_customer_email,
    'initializing',
    null
  )
  returning * into v_created;

  return jsonb_build_object(
    'ok', true,
    'action', 'reserved',
    'attempt', row_to_json(v_created)
  );
end;
$$;

revoke all on function public.reserve_payment_attempt(uuid, text, bigint, text, text) from public;
revoke all on function public.reserve_payment_attempt(uuid, text, bigint, text, text) from anon;
revoke all on function public.reserve_payment_attempt(uuid, text, bigint, text, text) from authenticated;
grant execute on function public.reserve_payment_attempt(uuid, text, bigint, text, text) to service_role;

-- 3. Service-role-only completion RPC for an in-flight initializing attempt
create or replace function public.complete_payment_attempt_init(
  p_attempt_id uuid,
  p_provider_reference text,
  p_status text,
  p_access_code text,
  p_authorization_url text,
  p_last_error text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.payment_attempts%rowtype;
begin
  if p_status not in ('initialized', 'ambiguous', 'failed') then
    return jsonb_build_object('ok', false, 'error', 'invalid_target_status');
  end if;

  update public.payment_attempts
  set
    status = p_status,
    access_code = case when p_status = 'initialized' then p_access_code else access_code end,
    authorization_url = case when p_status = 'initialized' then p_authorization_url else authorization_url end,
    last_error = case when p_status = 'initialized' then null else left(coalesce(p_last_error, ''), 240) end,
    updated_at = timezone('utc', now())
  where id = p_attempt_id
    and provider_reference = p_provider_reference
    and status = 'initializing'
  returning * into v_updated;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'attempt_not_initializing');
  end if;

  return jsonb_build_object('ok', true, 'attempt', row_to_json(v_updated));
end;
$$;

revoke all on function public.complete_payment_attempt_init(uuid, text, text, text, text, text) from public;
revoke all on function public.complete_payment_attempt_init(uuid, text, text, text, text, text) from anon;
revoke all on function public.complete_payment_attempt_init(uuid, text, text, text, text, text) from authenticated;
grant execute on function public.complete_payment_attempt_init(uuid, text, text, text, text, text) to service_role;

-- 4. Harden settle_paystack_invoice RPC:
--    - Reject references belonging to another invoice (via payments OR payment_attempts)
--    - Only deduplicate when BOTH invoice_id and provider_reference match
--    - Flag distinct successful payments on an already-paid invoice for reconciliation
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
  v_ref_attempt public.payment_attempts%rowtype;
  v_ref_payment public.payments%rowtype;
  v_other_success public.payments%rowtype;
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

  if not v_invoice.owner_approved then
    return jsonb_build_object('ok', false, 'error', 'invoice_not_approved');
  end if;

  if v_invoice.mode <> p_mode then
    return jsonb_build_object('ok', false, 'error', 'mode_mismatch');
  end if;

  if v_invoice.status in ('draft', 'void', 'refunded', 'mismatch') then
    return jsonb_build_object('ok', false, 'error', 'invoice_not_payable');
  end if;

  -- Reject if payment_attempts binds this reference to a different invoice or mode
  select * into v_ref_attempt
  from public.payment_attempts
  where provider_reference = p_provider_reference
  limit 1;

  if found and (v_ref_attempt.invoice_id <> p_invoice_id or v_ref_attempt.mode <> p_mode) then
    insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
    values (p_event_key || ':cross_attempt', 'paystack', p_verification_source, p_invoice_id, p_mode, 'conflict')
    on conflict (event_key) do nothing;

    insert into public.activity_events (actor_email, action, entity_type, entity_id, summary)
    values (
      'paystack-reconciliation',
      'payment.cross_invoice_reference_rejected',
      'invoice',
      v_invoice.invoice_number,
      'Rejected reference ' || p_provider_reference || ' bound to another invoice or mode.'
    );

    return jsonb_build_object('ok', false, 'error', 'reference_belongs_to_another_invoice');
  end if;

  -- Reject if payments already recorded this exact reference for a different invoice
  select * into v_ref_payment
  from public.payments
  where provider_reference = p_provider_reference
  limit 1;

  if found then
    if v_ref_payment.invoice_id <> p_invoice_id then
      insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
      values (p_event_key || ':cross_payment', 'paystack', p_verification_source, p_invoice_id, p_mode, 'conflict')
      on conflict (event_key) do nothing;

      insert into public.activity_events (actor_email, action, entity_type, entity_id, summary)
      values (
        'paystack-reconciliation',
        'payment.cross_invoice_reference_rejected',
        'invoice',
        v_invoice.invoice_number,
        'Rejected duplicate reference ' || p_provider_reference || ' already settled on another invoice.'
      );

      return jsonb_build_object('ok', false, 'error', 'reference_belongs_to_another_invoice');
    end if;

    -- Same invoice AND same provider_reference -> true idempotent replay
    select receipt_number into v_existing_receipt from public.receipts where payment_id = v_ref_payment.id limit 1;
    update public.payment_attempts
    set status = 'succeeded', updated_at = timezone('utc', now())
    where invoice_id = p_invoice_id and provider_reference = p_provider_reference;

    insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
    values (p_event_key, 'paystack', p_verification_source, p_invoice_id, p_mode, 'processed')
    on conflict (event_key) do nothing;

    return jsonb_build_object(
      'ok', true,
      'deduplicated', true,
      'payment_id', v_ref_payment.id,
      'receipt_number', v_existing_receipt
    );
  end if;

  -- Detect DISTINCT successful payment on an already-paid invoice (flag for reconciliation, never silently deduplicate!)
  select * into v_other_success
  from public.payments
  where invoice_id = p_invoice_id
    and status = 'succeeded'
    and provider_reference <> p_provider_reference
  limit 1;

  if found or v_invoice.status = 'paid' then
    insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
    values (p_event_key || ':reconcile:' || p_provider_reference, 'paystack', p_verification_source, p_invoice_id, p_mode, 'reconciliation_required')
    on conflict (event_key) do nothing;

    insert into public.activity_events (actor_email, action, entity_type, entity_id, summary)
    values (
      'paystack-reconciliation',
      'payment.duplicate_charge_reconciliation',
      'invoice',
      v_invoice.invoice_number,
      'Distinct successful payment ' || p_provider_reference || ' detected on already-settled invoice ' || v_invoice.invoice_number || '; flagged for owner reconciliation.'
    );

    return jsonb_build_object(
      'ok', false,
      'error', 'duplicate_payment_requires_reconciliation',
      'duplicate_charge', true,
      'existing_payment_id', v_other_success.id,
      'existing_reference', v_other_success.provider_reference,
      'conflicting_reference', p_provider_reference
    );
  end if;

  if p_amount_kobo <> v_invoice.amount_due_kobo then
    update public.invoices
      set status = 'mismatch', updated_at = timezone('utc', now())
      where id = p_invoice_id;
    return jsonb_build_object('ok', false, 'error', 'amount_mismatch');
  end if;

  insert into public.payment_events (event_key, provider, event_type, invoice_id, mode, status)
  values (p_event_key, 'paystack', p_verification_source, p_invoice_id, p_mode, 'processed')
  on conflict (event_key) do nothing;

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
