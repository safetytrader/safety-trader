-- SafetyTrader – Verifica approfondita POS (14/12/2026)
-- 1) PSC legato al cantiere (testo per pagina, usato per le voci g1/h1 e la coerenza col PSC)
-- 2) Storico delle verifiche POS: esiti per voce proposti dall'IA e confermati dal CSE

begin;

create table if not exists public.cantiere_psc (
  cantiere_id uuid primary key references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_name text not null,
  revisione text,
  page_count integer not null default 0,
  pages jsonb not null default '[]'::jsonb,
  uploaded_at timestamptz not null default now()
);

alter table public.cantiere_psc enable row level security;

drop policy if exists "Users manage own cantiere psc" on public.cantiere_psc;
create policy "Users manage own cantiere psc"
  on public.cantiere_psc
  for all
  to authenticated
  using (
    exists (
      select 1 from public.cantieri c
      where c.id = cantiere_psc.cantiere_id and c.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.cantieri c
      where c.id = cantiere_psc.cantiere_id and c.user_id = auth.uid()
    )
  );

create table if not exists public.pos_verifiche (
  id uuid primary key default gen_random_uuid(),
  impresa_id uuid not null references public.imprese (id) on delete cascade,
  cantiere_id uuid references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  ruolo text not null check (ruolo in ('cse', 'affidataria')),
  stato text not null default 'bozza' check (stato in ('bozza', 'confermata')),
  pos_file_name text,
  pos_page_count integer,
  psc_file_name text,
  items jsonb not null default '{}'::jsonb,
  esito_proposto text,
  esito text,
  sintesi text,
  team jsonb not null default '{}'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  model text,
  cost_eur numeric(12, 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confermata_at timestamptz
);

create index if not exists pos_verifiche_impresa_idx on public.pos_verifiche (impresa_id, created_at desc);

alter table public.pos_verifiche enable row level security;

drop policy if exists "Users manage own pos verifiche" on public.pos_verifiche;
create policy "Users manage own pos verifiche"
  on public.pos_verifiche
  for all
  to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.imprese i
      join public.cantieri c on c.id = i.cantiere_id
      where i.id = pos_verifiche.impresa_id and c.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.imprese i
      join public.cantieri c on c.id = i.cantiere_id
      where i.id = pos_verifiche.impresa_id and c.user_id = auth.uid()
    )
  );

commit;

-- Verifica
select c.relname as tabella,
       case when c.relrowsecurity then 'RLS attiva' else 'RLS NON attiva' end as rls,
       (select count(*) from pg_policy p where p.polrelid = c.oid) as policy
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('cantiere_psc', 'pos_verifiche');
