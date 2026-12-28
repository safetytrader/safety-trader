-- SafetyTrader – Modulo sopralluoghi: verbali di coordinamento e sopralluogo (28/12/2026)
-- Solo aggiunte: nessuna tabella o colonna esistente viene modificata.
-- 1) studio: logo e recapiti dell'intestazione   2) dati del cantiere per i verbali
-- 3) verbali   4) punti aperti che tornano nel verbale successivo   5) archivio privato delle foto

begin;

-- 1. Intestazione dello studio, una per utente
create table if not exists public.sopralluoghi_studio (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dati jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Persone, imprese aggiunte a mano, affidataria, commessa e committente
create table if not exists public.sopralluoghi_cantiere (
  cantiere_id uuid primary key references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dati jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Verbali
create table if not exists public.sopralluoghi (
  id uuid primary key default gen_random_uuid(),
  cantiere_id uuid not null references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  numero integer not null check (numero > 0),
  data date not null,
  stato text not null default 'bozza' check (stato in ('bozza', 'emesso')),
  bozza jsonb not null default '{}'::jsonb,
  documento jsonb,
  intestazione jsonb,
  firme jsonb not null default '{}'::jsonb,
  mancata_firma jsonb,
  invio jsonb,
  versione integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  emesso_at timestamptz,
  unique (cantiere_id, numero)
);
-- una sola bozza aperta per cantiere
create unique index if not exists sopralluoghi_una_bozza_idx on public.sopralluoghi (cantiere_id) where stato = 'bozza';

-- 4. Punti aperti
create table if not exists public.sopralluogo_punti (
  cantiere_id uuid not null references public.cantieri (id) on delete cascade,
  codice text not null,
  sopralluogo_id uuid not null references public.sopralluoghi (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dati jsonb not null,
  chiuso_nel_numero integer,
  created_at timestamptz not null default now(),
  primary key (cantiere_id, codice)
);

-- Accesso: ognuno vede solo i propri cantieri, come nel resto dell'app
alter table public.sopralluoghi_studio enable row level security;
alter table public.sopralluoghi_cantiere enable row level security;
alter table public.sopralluoghi enable row level security;
alter table public.sopralluogo_punti enable row level security;

drop policy if exists "Users manage own sopralluoghi studio" on public.sopralluoghi_studio;
create policy "Users manage own sopralluoghi studio" on public.sopralluoghi_studio
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Users manage own sopralluoghi cantiere" on public.sopralluoghi_cantiere;
create policy "Users manage own sopralluoghi cantiere" on public.sopralluoghi_cantiere
  for all to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()))
  with check (user_id = auth.uid()
    and exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));

-- I verbali si creano e si emettono solo con le funzioni qui sotto: dal browser si leggono,
-- si aggiornano (nei limiti del controllo "blocca") e si elimina la sola bozza.
drop policy if exists "Users read own sopralluoghi" on public.sopralluoghi;
create policy "Users read own sopralluoghi" on public.sopralluoghi
  for select to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));
drop policy if exists "Users update own sopralluoghi" on public.sopralluoghi;
create policy "Users update own sopralluoghi" on public.sopralluoghi
  for update to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));
drop policy if exists "Users delete own draft sopralluoghi" on public.sopralluoghi;
create policy "Users delete own draft sopralluoghi" on public.sopralluoghi
  for delete to authenticated
  using (stato = 'bozza'
    and exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));

drop policy if exists "Users read own sopralluogo punti" on public.sopralluogo_punti;
create policy "Users read own sopralluogo punti" on public.sopralluogo_punti
  for select to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));

-- Il testo firmato non cambia più. Dopo l'emissione si aggiungono solo firme, mancata firma e invio.
create or replace function public.sopralluoghi_blocca()
returns trigger language plpgsql set search_path = '' as $$
declare k text;
begin
  if new.id <> old.id or new.cantiere_id <> old.cantiere_id or new.user_id <> old.user_id
     or new.numero <> old.numero or new.created_at <> old.created_at then
    raise exception 'Numero e cantiere del verbale non si modificano';
  end if;
  if old.stato = 'bozza' then
    if new.stato = 'emesso' and coalesce(current_setting('safetytrader.emissione', true), '') <> old.id::text then
      raise exception 'Il verbale si emette solo con la funzione di emissione';
    end if;
    if new.stato = 'bozza' and (new.documento is not null or new.intestazione is not null or new.emesso_at is not null
       or new.firme <> '{}'::jsonb or new.mancata_firma is not null or new.invio is not null) then
      raise exception 'Una bozza non può avere firme o invio';
    end if;
  else
    if new.stato <> old.stato or new.data <> old.data or new.bozza <> old.bozza
       or new.documento is distinct from old.documento or new.intestazione is distinct from old.intestazione
       or new.emesso_at is distinct from old.emesso_at then
      raise exception 'Il verbale è emesso: il testo non si modifica';
    end if;
    for k in select jsonb_object_keys(old.firme) loop
      if new.firme -> k is distinct from old.firme -> k then
        raise exception 'Una firma apposta non si modifica';
      end if;
    end loop;
    if old.invio is not null and (new.invio is distinct from old.invio or new.mancata_firma is distinct from old.mancata_firma) then
      raise exception 'L''invio è già registrato';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists sopralluoghi_blocca on public.sopralluoghi;
create trigger sopralluoghi_blocca before update on public.sopralluoghi
  for each row execute function public.sopralluoghi_blocca();

-- Numero progressivo assegnato dal database. p_numero vale solo per il primo verbale del cantiere.
create or replace function public.sopralluogo_nuovo(p_cantiere uuid, p_data date, p_numero integer default null)
returns public.sopralluoghi language plpgsql security definer set search_path = '' as $$
declare r public.sopralluoghi; n integer;
begin
  perform 1 from public.cantieri c where c.id = p_cantiere and c.user_id = auth.uid() for update;
  if not found then raise exception 'Cantiere non trovato'; end if;
  select max(s.numero) + 1 into n from public.sopralluoghi s where s.cantiere_id = p_cantiere;
  insert into public.sopralluoghi (cantiere_id, user_id, numero, data)
    values (p_cantiere, auth.uid(), coalesce(n, p_numero, 1), p_data) returning * into r;
  return r;
end $$;

-- Emissione: congela il testo, chiude i punti risolti e apre quelli nuovi. Tutto o niente.
create or replace function public.sopralluogo_emetti(
  p_id uuid, p_versione integer, p_data date, p_bozza jsonb, p_documento jsonb, p_intestazione jsonb,
  p_nuovi jsonb, p_aggiornati jsonb)
returns public.sopralluoghi language plpgsql security definer set search_path = '' as $$
declare r public.sopralluoghi; x jsonb;
begin
  select s.* into r from public.sopralluoghi s join public.cantieri c on c.id = s.cantiere_id
    where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then raise exception 'Verbale non trovato'; end if;
  if r.stato <> 'bozza' then raise exception 'Il verbale è già emesso'; end if;
  if r.versione <> p_versione then raise exception 'La bozza è stata modificata su un altro dispositivo'; end if;
  if jsonb_typeof(p_documento) is distinct from 'array' or jsonb_array_length(p_documento) = 0 then
    raise exception 'Il testo del verbale è vuoto';
  end if;

  perform set_config('safetytrader.emissione', p_id::text, true);
  update public.sopralluoghi s set stato = 'emesso', data = p_data, bozza = p_bozza, documento = p_documento,
    intestazione = coalesce(p_intestazione, '{}'::jsonb), emesso_at = now(), versione = s.versione + 1
    where s.id = p_id returning s.* into r;
  perform set_config('safetytrader.emissione', '', true);

  for x in select * from jsonb_array_elements(coalesce(p_aggiornati, '[]'::jsonb)) loop
    update public.sopralluogo_punti p set dati = x -> 'dati',
      chiuso_nel_numero = case when (x ->> 'chiuso')::boolean then r.numero else null end
      where p.cantiere_id = r.cantiere_id and p.codice = x ->> 'codice' and p.chiuso_nel_numero is null;
    if not found then raise exception 'Punto aperto non trovato: %', x ->> 'codice'; end if;
  end loop;
  insert into public.sopralluogo_punti (cantiere_id, codice, sopralluogo_id, user_id, dati)
    select r.cantiere_id, e ->> 'codice', r.id, auth.uid(), e -> 'dati'
    from jsonb_array_elements(coalesce(p_nuovi, '[]'::jsonb)) e;
  return r;
end $$;

revoke all on function public.sopralluogo_nuovo(uuid, date, integer) from public, anon;
revoke all on function public.sopralluogo_emetti(uuid, integer, date, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.sopralluogo_nuovo(uuid, date, integer) to authenticated;
grant execute on function public.sopralluogo_emetti(uuid, integer, date, jsonb, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- 5. Foto: archivio privato. Percorso: utente/cantiere/verbale/foto.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('sopralluoghi', 'sopralluoghi', false, 8388608, array['image/jpeg'])
  on conflict (id) do nothing;

-- vero se il percorso è dell'utente e il verbale è suo e ancora in bozza
create or replace function public.sopralluogo_foto_modificabile(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_nome, '/', 1) = auth.uid()::text and exists (
    select 1 from public.sopralluoghi s join public.cantieri c on c.id = s.cantiere_id
    where s.id::text = split_part(p_nome, '/', 3) and s.cantiere_id::text = split_part(p_nome, '/', 2)
      and c.user_id = auth.uid() and s.stato = 'bozza')
$$;
-- vero se il verbale non esiste più (bozza o cantiere eliminati): i file rimasti si possono togliere
create or replace function public.sopralluogo_foto_orfana(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_nome, '/', 1) = auth.uid()::text
    and not exists (select 1 from public.sopralluoghi s where s.id::text = split_part(p_nome, '/', 3))
$$;
revoke all on function public.sopralluogo_foto_modificabile(text) from public, anon;
revoke all on function public.sopralluogo_foto_orfana(text) from public, anon;
grant execute on function public.sopralluogo_foto_modificabile(text) to authenticated;
grant execute on function public.sopralluogo_foto_orfana(text) to authenticated;

drop policy if exists "sopralluoghi_foto_select" on storage.objects;
create policy "sopralluoghi_foto_select" on storage.objects for select to authenticated
  using (bucket_id = 'sopralluoghi' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "sopralluoghi_foto_insert" on storage.objects;
create policy "sopralluoghi_foto_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'sopralluoghi' and public.sopralluogo_foto_modificabile(name));
drop policy if exists "sopralluoghi_foto_update" on storage.objects;
create policy "sopralluoghi_foto_update" on storage.objects for update to authenticated
  using (bucket_id = 'sopralluoghi' and public.sopralluogo_foto_modificabile(name))
  with check (bucket_id = 'sopralluoghi' and public.sopralluogo_foto_modificabile(name));
drop policy if exists "sopralluoghi_foto_delete" on storage.objects;
create policy "sopralluoghi_foto_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'sopralluoghi' and (public.sopralluogo_foto_modificabile(name) or public.sopralluogo_foto_orfana(name)));

commit;

-- Verifica: quattro tabelle con RLS attiva e l'archivio privato
select c.relname as nome, case when c.relrowsecurity then 'RLS attiva' else 'RLS NON attiva' end as esito,
       (select count(*) from pg_policy p where p.polrelid = c.oid) as regole
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'sopralluog%'
union all
select 'archivio ' || id, case when public then 'PUBBLICO' else 'privato' end, 4 from storage.buckets where id = 'sopralluoghi'
order by 1;
