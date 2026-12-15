-- Rapporto di lavoro della maestranza (da UNILAV o idoneita sanitaria)
alter table public.maestranze add column if not exists datore text default '';
alter table public.maestranze add column if not exists appartenenza text default '';
