-- Invio dei verbali per email: registro di ogni invio e copia esatta del PDF spedito. Solo aggiunte.
-- Il registro lo scrive il server; dal browser si legge soltanto.
create table if not exists public.verbali_invii (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  cantiere_id uuid not null references public.cantieri (id) on delete cascade,
  tipo text not null check (tipo in ('cse', 'dl')),
  verbale_id uuid not null,
  numero integer not null,
  a text[] not null check (cardinality(a) between 1 and 20),
  cc text[] not null default '{}',
  copia_a text,
  oggetto text not null,
  testo text not null,
  file text not null,
  nome_file text not null,
  stato text not null default 'in_corso' check (stato in ('in_corso', 'inviata', 'errore')),
  esito text, -- ultimo stato di consegna comunicato dal servizio di posta
  servizio_id text,
  errore text,
  created_at timestamptz not null default now(),
  inviata_at timestamptz
);
create index if not exists verbali_invii_verbale_idx on public.verbali_invii (verbale_id, created_at desc);
create index if not exists verbali_invii_cantiere_idx on public.verbali_invii (cantiere_id, created_at desc);
create index if not exists verbali_invii_utente_idx on public.verbali_invii (user_id, created_at desc);
alter table public.verbali_invii enable row level security;
revoke all on public.verbali_invii from anon, authenticated;
grant select on public.verbali_invii to authenticated;
drop policy if exists "Users read own verbali invii" on public.verbali_invii;
create policy "Users read own verbali invii" on public.verbali_invii
  for select to authenticated using (user_id = (select auth.uid()));

-- Copie spedite: archivio privato. Percorso: utente/cantiere/verbale/invio.pdf
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('verbali-inviati', 'verbali-inviati', false, 26214400, array['application/pdf']) on conflict (id) do nothing;

-- vero se il percorso è dell'utente e il verbale è suo ed è firmato
create or replace function public.verbale_inviabile(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_nome, '/', 1) = auth.uid()::text and exists (
    select 1 from public.cantieri c
    where c.id::text = split_part(p_nome, '/', 2) and c.user_id = auth.uid() and (
      exists (select 1 from public.sopralluoghi s where s.id::text = split_part(p_nome, '/', 3) and s.cantiere_id = c.id and s.stato = 'emesso')
      or exists (select 1 from public.verbali_dl s where s.id::text = split_part(p_nome, '/', 3) and s.cantiere_id = c.id and s.stato = 'emesso')))
$$;
-- vero se il cantiere non esiste più: le copie rimaste si possono togliere
create or replace function public.verbale_inviato_orfano(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_nome, '/', 1) = auth.uid()::text
    and not exists (select 1 from public.cantieri c where c.id::text = split_part(p_nome, '/', 2))
$$;
revoke all on function public.verbale_inviabile(text) from public, anon;
revoke all on function public.verbale_inviato_orfano(text) from public, anon;
grant execute on function public.verbale_inviabile(text) to authenticated;
grant execute on function public.verbale_inviato_orfano(text) to authenticated;

-- si aggiungono e si leggono; una copia spedita non si sostituisce
drop policy if exists "verbali_inviati_select" on storage.objects;
create policy "verbali_inviati_select" on storage.objects for select to authenticated
  using (bucket_id = 'verbali-inviati' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "verbali_inviati_insert" on storage.objects;
create policy "verbali_inviati_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'verbali-inviati' and public.verbale_inviabile(name));
drop policy if exists "verbali_inviati_delete" on storage.objects;
create policy "verbali_inviati_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'verbali-inviati' and public.verbale_inviato_orfano(name));
