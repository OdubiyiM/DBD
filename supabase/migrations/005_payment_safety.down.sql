-- Rollback Migration 005: Payment Safety

drop function if exists public.complete_payment_attempt_init(uuid, text, text, text, text, text);
drop function if exists public.reserve_payment_attempt(uuid, text, bigint, text, text);
drop index if exists public.uq_payment_attempts_one_active_per_invoice;
alter table public.payment_attempts drop constraint if exists chk_payment_attempts_status;
alter table public.payment_attempts drop column if exists last_error;
