-- SafetyTrader – Verbali di sopralluogo della direzione lavori (30/12/2026)
-- Solo aggiunte: i verbali del CSE e le altre tabelle non cambiano. Numerazione propria per cantiere.

create table if not exists public.verbali_dl (
  id uuid primary key default gen_random_uuid(),
  cantiere_id uuid not null references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  numero integer not null check (numero > 0),
  data date not null,
  stato text not null default 'bozza' check (stato in ('bozza', 'emesso')),
  dati jsonb not null default '{}'::jsonb,
  documento jsonb,
  firme jsonb not null default '{}'::jsonb,
  invio jsonb,
  versione integer not null default 1,
  riaperture integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  emesso_at timestamptz,
  unique (cantiere_id, numero)
);
create unique index if not exists verbali_dl_una_bozza_idx on public.verbali_dl (cantiere_id) where stato = 'bozza';
create index if not exists verbali_dl_user_idx on public.verbali_dl (user_id);

-- testo e firmatari di prima, quando un verbale firmato viene riaperto
create table if not exists public.verbali_dl_riaperture (
  id uuid primary key default gen_random_uuid(),
  verbale_id uuid not null references public.verbali_dl (id) on delete cascade,
  cantiere_id uuid not null references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  riaperto_at timestamptz not null default now(),
  emesso_at timestamptz,
  data date not null,
  documento jsonb,
  firme jsonb not null default '{}'::jsonb -- nome, ruolo, data e ora; senza il disegno della firma
);
create index if not exists verbali_dl_riaperture_verbale_idx on public.verbali_dl_riaperture (verbale_id);
create index if not exists verbali_dl_riaperture_cantiere_idx on public.verbali_dl_riaperture (cantiere_id);
create index if not exists verbali_dl_riaperture_user_idx on public.verbali_dl_riaperture (user_id);

alter table public.verbali_dl enable row level security;
alter table public.verbali_dl_riaperture enable row level security;
revoke all on public.verbali_dl, public.verbali_dl_riaperture from anon, authenticated;
grant select, update, delete on public.verbali_dl to authenticated;
grant select on public.verbali_dl_riaperture to authenticated;

drop policy if exists "Users read own verbali dl" on public.verbali_dl;
create policy "Users read own verbali dl" on public.verbali_dl for select to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = (select auth.uid())));
drop policy if exists "Users update own verbali dl" on public.verbali_dl;
create policy "Users update own verbali dl" on public.verbali_dl for update to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = (select auth.uid())));
-- si elimina solo una bozza mai firmata
drop policy if exists "Users delete own draft verbali dl" on public.verbali_dl;
create policy "Users delete own draft verbali dl" on public.verbali_dl for delete to authenticated
  using (stato = 'bozza' and riaperture = 0
    and exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = (select auth.uid())));
drop policy if exists "Users read own verbali dl riaperture" on public.verbali_dl_riaperture;
create policy "Users read own verbali dl riaperture" on public.verbali_dl_riaperture for select to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = (select auth.uid())));

-- Il testo firmato non cambia più: dopo la prima firma si aggiungono solo firme e invio.
create or replace function public.verbali_dl_blocca()
returns trigger language plpgsql set search_path = '' as $$
declare
  k text;
  emette boolean := coalesce(current_setting('safetytrader.dl_emissione', true), '') = old.id::text;
  riapre boolean := coalesce(current_setting('safetytrader.dl_riapertura', true), '') = old.id::text;
begin
  if new.id <> old.id or new.cantiere_id <> old.cantiere_id or new.user_id <> old.user_id
     or new.numero <> old.numero or new.created_at <> old.created_at then
    raise exception 'Numero e cantiere del verbale non si modificano';
  end if;
  if new.riaperture <> old.riaperture and not riapre then
    raise exception 'Lo storico del verbale non si modifica';
  end if;
  if old.stato = 'bozza' then
    if new.stato = 'emesso' and not emette then raise exception 'Il verbale si blocca solo con la firma'; end if;
    if new.stato = 'bozza' and (new.documento is not null or new.emesso_at is not null
       or new.firme <> '{}'::jsonb or new.invio is not null) then
      raise exception 'Una bozza non può avere firme o invio';
    end if;
  elsif new.stato = 'bozza' and riapre then
    if old.invio is not null or new.data <> old.data or new.dati <> old.dati or new.documento is not null
       or new.emesso_at is not null or new.firme <> '{}'::jsonb or new.invio is not null then
      raise exception 'Riapertura non valida';
    end if;
  else
    if new.stato <> old.stato or new.data <> old.data or new.dati <> old.dati
       or new.documento is distinct from old.documento or new.emesso_at is distinct from old.emesso_at then
      raise exception 'Il verbale è firmato: il testo non si modifica';
    end if;
    for k in select jsonb_object_keys(old.firme) loop
      if new.firme -> k is distinct from old.firme -> k then raise exception 'Una firma apposta non si modifica'; end if;
    end loop;
    if old.invio is not null and new.invio is distinct from old.invio then raise exception 'L''invio è già registrato'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.verbali_dl_blocca() from public, anon, authenticated;
drop trigger if exists verbali_dl_blocca on public.verbali_dl;
create trigger verbali_dl_blocca before update on public.verbali_dl
  for each row execute function public.verbali_dl_blocca();

-- Numero progressivo dal database. p_numero vale solo per il primo verbale del cantiere.
create or replace function public.verbale_dl_nuovo(p_cantiere uuid, p_data date, p_dati jsonb, p_numero integer default null)
returns public.verbali_dl language plpgsql security definer set search_path = '' as $$
declare r public.verbali_dl; n integer;
begin
  perform 1 from public.cantieri c where c.id = p_cantiere and c.user_id = auth.uid() for update;
  if not found then raise exception 'Cantiere non trovato'; end if;
  select max(s.numero) + 1 into n from public.verbali_dl s where s.cantiere_id = p_cantiere;
  insert into public.verbali_dl (cantiere_id, user_id, numero, data, dati)
    values (p_cantiere, auth.uid(), coalesce(n, p_numero, 1), p_data, coalesce(p_dati, '{}'::jsonb)) returning * into r;
  return r;
end $$;

-- Prima firma: il testo si congela.
create or replace function public.verbale_dl_emetti(p_id uuid, p_versione integer, p_data date, p_dati jsonb, p_documento jsonb)
returns public.verbali_dl language plpgsql security definer set search_path = '' as $$
declare r public.verbali_dl;
begin
  select s.* into r from public.verbali_dl s join public.cantieri c on c.id = s.cantiere_id
    where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then raise exception 'Verbale non trovato'; end if;
  if r.stato <> 'bozza' then raise exception 'Il verbale è già firmato'; end if;
  if r.versione <> p_versione then raise exception 'La bozza è stata modificata su un altro dispositivo'; end if;
  if jsonb_typeof(p_documento) is distinct from 'object' or jsonb_typeof(p_documento -> 'sez') is distinct from 'array' then
    raise exception 'Il testo del verbale è vuoto';
  end if;
  perform set_config('safetytrader.dl_emissione', p_id::text, true);
  update public.verbali_dl s set stato = 'emesso', data = p_data, dati = p_dati, documento = p_documento,
    emesso_at = now(), versione = s.versione + 1 where s.id = p_id returning s.* into r;
  perform set_config('safetytrader.dl_emissione', '', true);
  return r;
end $$;

-- Riapertura: solo l'ultimo verbale del cantiere e solo se non è stato inviato.
create or replace function public.verbale_dl_riapri(p_id uuid, p_versione integer)
returns public.verbali_dl language plpgsql security definer set search_path = '' as $$
declare r public.verbali_dl;
begin
  perform 1 from public.cantieri c
    where c.id = (select s.cantiere_id from public.verbali_dl s where s.id = p_id) and c.user_id = auth.uid() for update;
  if not found then raise exception 'Verbale non trovato'; end if;
  select s.* into r from public.verbali_dl s where s.id = p_id for update;
  if not found then raise exception 'Verbale non trovato'; end if;
  if r.stato <> 'emesso' then raise exception 'Il verbale è già in bozza'; end if;
  if r.invio is not null then raise exception 'Il verbale è già stato inviato: si corregge con un nuovo verbale'; end if;
  if r.versione <> p_versione then raise exception 'Il verbale è cambiato su un altro dispositivo: ricarica la pagina'; end if;
  if exists (select 1 from public.verbali_dl s where s.cantiere_id = r.cantiere_id and s.numero > r.numero) then
    raise exception 'C''è già un verbale successivo: questo non si riapre';
  end if;
  insert into public.verbali_dl_riaperture (verbale_id, cantiere_id, user_id, emesso_at, data, documento, firme)
    values (r.id, r.cantiere_id, auth.uid(), r.emesso_at, r.data, r.documento,
      (select coalesce(jsonb_object_agg(f.key, case when jsonb_typeof(f.value) = 'object' then f.value - 's' else f.value end), '{}'::jsonb)
         from jsonb_each(r.firme) f));
  perform set_config('safetytrader.dl_riapertura', p_id::text, true);
  update public.verbali_dl s set stato = 'bozza', documento = null, emesso_at = null, firme = '{}'::jsonb,
    riaperture = s.riaperture + 1, versione = s.versione + 1 where s.id = p_id returning s.* into r;
  perform set_config('safetytrader.dl_riapertura', '', true);
  return r;
end $$;

revoke all on function public.verbale_dl_nuovo(uuid, date, jsonb, integer) from public, anon;
revoke all on function public.verbale_dl_emetti(uuid, integer, date, jsonb, jsonb) from public, anon;
revoke all on function public.verbale_dl_riapri(uuid, integer) from public, anon;
grant execute on function public.verbale_dl_nuovo(uuid, date, jsonb, integer) to authenticated;
grant execute on function public.verbale_dl_emetti(uuid, integer, date, jsonb, jsonb) to authenticated;
grant execute on function public.verbale_dl_riapri(uuid, integer) to authenticated;

-- Foto: archivio privato. Percorso: utente/cantiere/verbale/foto.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('verbali-dl', 'verbali-dl', false, 8388608, array['image/jpeg']) on conflict (id) do nothing;

create or replace function public.verbale_dl_foto_modificabile(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_nome, '/', 1) = auth.uid()::text and exists (
    select 1 from public.verbali_dl s join public.cantieri c on c.id = s.cantiere_id
    where s.id::text = split_part(p_nome, '/', 3) and s.cantiere_id::text = split_part(p_nome, '/', 2)
      and c.user_id = auth.uid() and s.stato = 'bozza')
$$;
create or replace function public.verbale_dl_foto_orfana(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_nome, '/', 1) = auth.uid()::text
    and not exists (select 1 from public.verbali_dl s where s.id::text = split_part(p_nome, '/', 3))
$$;
revoke all on function public.verbale_dl_foto_modificabile(text) from public, anon;
revoke all on function public.verbale_dl_foto_orfana(text) from public, anon;
grant execute on function public.verbale_dl_foto_modificabile(text) to authenticated;
grant execute on function public.verbale_dl_foto_orfana(text) to authenticated;

drop policy if exists "verbali_dl_foto_select" on storage.objects;
create policy "verbali_dl_foto_select" on storage.objects for select to authenticated
  using (bucket_id = 'verbali-dl' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "verbali_dl_foto_insert" on storage.objects;
create policy "verbali_dl_foto_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'verbali-dl' and public.verbale_dl_foto_modificabile(name));
drop policy if exists "verbali_dl_foto_update" on storage.objects;
create policy "verbali_dl_foto_update" on storage.objects for update to authenticated
  using (bucket_id = 'verbali-dl' and public.verbale_dl_foto_modificabile(name))
  with check (bucket_id = 'verbali-dl' and public.verbale_dl_foto_modificabile(name));
drop policy if exists "verbali_dl_foto_delete" on storage.objects;
create policy "verbali_dl_foto_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'verbali-dl' and (public.verbale_dl_foto_modificabile(name) or public.verbale_dl_foto_orfana(name)));
