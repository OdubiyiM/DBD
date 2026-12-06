-- DBD Website Request Notification Delivery Tracking & Atomic Claim RPC
-- Migration 002 (additive on top of 001_dbd_owner_v1.sql)
-- Service-role backend writes notification state; public anon has zero access.

create table if not exists public.request_notifications (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null unique references public.inquiries(id) on delete cascade,
  inquiry_reference text not null,
  status text not null check (status in ('sending', 'sent', 'failed')),
  ambiguous_delivery boolean not null default false,
  attempts integer not null default 0 check (attempts >= 0),
  recipient_email text not null,
  provider_message_id text,
  last_error text,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_request_notifications_status_updated
  on public.request_notifications (status, updated_at desc);

alter table public.request_notifications enable row level security;

drop policy if exists owner_read_request_notifications on public.request_notifications;
create policy owner_read_request_notifications
  on public.request_notifications
  for select
  to authenticated
  using (public.is_dbd_owner());

-- Atomic claim RPC preventing duplicate sends across concurrent retries
create or replace function public.claim_request_notification(
  p_inquiry_id uuid,
  p_inquiry_reference text,
  p_recipient_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.request_notifications%rowtype;
begin
  insert into public.request_notifications (
    inquiry_id,
    inquiry_reference,
    status,
    ambiguous_delivery,
    attempts,
    recipient_email,
    claimed_at
  ) values (
    p_inquiry_id,
    p_inquiry_reference,
    'sending',
    false,
    1,
    p_recipient_email,
    timezone('utc', now())
  )
  on conflict (inquiry_id) do nothing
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
  from public.request_notifications
  where inquiry_id = p_inquiry_id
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
    update public.request_notifications
    set
      status = 'sending',
      attempts = v_row.attempts + 1,
      recipient_email = p_recipient_email,
      claimed_at = timezone('utc', now()),
      updated_at = timezone('utc', now())
    where inquiry_id = p_inquiry_id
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

revoke all on function public.claim_request_notification(uuid, text, text) from public;
revoke all on function public.claim_request_notification(uuid, text, text) from anon;
revoke all on function public.claim_request_notification(uuid, text, text) from authenticated;
grant execute on function public.claim_request_notification(uuid, text, text) to service_role;
