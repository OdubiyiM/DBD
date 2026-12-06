-- Rollback Migration 003
revoke select, update on table public.request_notifications from service_role;
