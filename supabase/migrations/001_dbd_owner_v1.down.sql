-- Rollback for 001_dbd_owner_v1.sql
-- Warning: Destructive to DBD Owner V1 tables. Export CSV/SQL backup before running.

drop function if exists public.settle_paystack_invoice(text, uuid, text, text, bigint, text, text, text, timestamptz, text, jsonb);
drop trigger if exists trg_receipts_immutable on public.receipts;
drop function if exists public.prevent_receipt_mutation();

drop table if exists public.activity_events cascade;
drop table if exists public.payment_events cascade;
drop table if exists public.receipts cascade;
drop table if exists public.payments cascade;
drop table if exists public.invoice_items cascade;
drop table if exists public.invoices cascade;
drop table if exists public.projects cascade;

alter table if exists public.inquiries drop constraint if exists inquiries_converted_client_fk;
alter table if exists public.inquiries drop constraint if exists inquiries_converted_project_fk;

drop table if exists public.clients cascade;
drop table if exists public.inquiries cascade;
drop function if exists public.is_dbd_owner();
drop table if exists public.owner_allowlist cascade;
