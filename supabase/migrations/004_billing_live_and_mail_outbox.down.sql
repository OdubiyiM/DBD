-- Rollback Migration 004
drop function if exists public.claim_billing_email(uuid, text, text);
drop table if exists public.billing_email_outbox;
drop table if exists public.payment_attempts;
