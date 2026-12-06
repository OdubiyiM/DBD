-- Migration 003: Minimal service_role privileges on public.request_notifications
-- Resolves post-SMTP tracking errors ("permission denied for table request_notifications")
-- Idempotent. Leaves RLS enabled and existing policies unchanged; zero anon/authenticated grants.

grant select, update on table public.request_notifications to service_role;
