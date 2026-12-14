-- Colonna maestranze: lavori in quota / DPI III categoria (scadenza come PLE, 5 anni)
alter table public.maestranze add column if not exists quota text default '';
