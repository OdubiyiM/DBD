-- Rollback for 002_request_notifications.sql

drop function if exists public.claim_request_notification(uuid, text, text);
drop table if exists public.request_notifications cascade;
