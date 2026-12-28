-- Riapertura di un verbale firmato ma non ancora inviato.
-- Torna in bozza con lo stesso numero; le firme decadono e testo e firmatari di prima restano nello storico.

alter table public.sopralluoghi add column if not exists riaperture integer not null default 0;
-- punti aperti com'erano prima dell'emissione, per rimetterli a posto se il verbale si riapre
alter table public.sopralluoghi add column if not exists punti_prima jsonb;

create table if not exists public.sopralluogo_riaperture (
  id uuid primary key default gen_random_uuid(),
  sopralluogo_id uuid not null references public.sopralluoghi (id) on delete cascade,
  cantiere_id uuid not null references public.cantieri (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  riaperto_at timestamptz not null default now(),
  emesso_at timestamptz,
  data date not null,
  documento jsonb,
  intestazione jsonb,
  firme jsonb not null default '{}'::jsonb, -- nome, ruolo, data e ora; senza il disegno della firma
  mancata_firma jsonb
);
create index if not exists sopralluogo_riaperture_idx on public.sopralluogo_riaperture (sopralluogo_id);
create index if not exists sopralluogo_riaperture_cantiere_idx on public.sopralluogo_riaperture (cantiere_id);
alter table public.sopralluogo_riaperture enable row level security;
revoke all on public.sopralluogo_riaperture from anon, authenticated;
grant select on public.sopralluogo_riaperture to authenticated;
drop policy if exists "Users read own sopralluogo riaperture" on public.sopralluogo_riaperture;
create policy "Users read own sopralluogo riaperture" on public.sopralluogo_riaperture
  for select to authenticated
  using (exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));

-- Un verbale già firmato una volta non si elimina, nemmeno dopo la riapertura.
drop policy if exists "Users delete own draft sopralluoghi" on public.sopralluoghi;
create policy "Users delete own draft sopralluoghi" on public.sopralluoghi
  for delete to authenticated
  using (stato = 'bozza' and riaperture = 0
    and exists (select 1 from public.cantieri c where c.id = cantiere_id and c.user_id = auth.uid()));

create or replace function public.sopralluoghi_blocca()
returns trigger language plpgsql set search_path = '' as $$
declare
  k text;
  emette boolean := coalesce(current_setting('safetytrader.emissione', true), '') = old.id::text;
  riapre boolean := coalesce(current_setting('safetytrader.riapertura', true), '') = old.id::text;
begin
  if new.id <> old.id or new.cantiere_id <> old.cantiere_id or new.user_id <> old.user_id
     or new.numero <> old.numero or new.created_at <> old.created_at then
    raise exception 'Numero e cantiere del verbale non si modificano';
  end if;
  if (new.riaperture <> old.riaperture and not riapre)
     or (new.punti_prima is distinct from old.punti_prima and not riapre and not emette) then
    raise exception 'Lo storico del verbale non si modifica';
  end if;
  if old.stato = 'bozza' then
    if new.stato = 'emesso' and not emette then
      raise exception 'Il verbale si emette solo con la funzione di emissione';
    end if;
    if new.stato = 'bozza' and (new.documento is not null or new.intestazione is not null or new.emesso_at is not null
       or new.firme <> '{}'::jsonb or new.mancata_firma is not null or new.invio is not null) then
      raise exception 'Una bozza non può avere firme o invio';
    end if;
  elsif new.stato = 'bozza' and riapre then
    if old.invio is not null or new.data <> old.data or new.bozza <> old.bozza or new.documento is not null
       or new.intestazione is not null or new.emesso_at is not null or new.firme <> '{}'::jsonb
       or new.mancata_firma is not null or new.invio is not null then
      raise exception 'Riapertura non valida';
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

-- Emissione: come prima, in più ricorda i punti aperti com'erano.
create or replace function public.sopralluogo_emetti(
  p_id uuid, p_versione integer, p_data date, p_bozza jsonb, p_documento jsonb, p_intestazione jsonb,
  p_nuovi jsonb, p_aggiornati jsonb)
returns public.sopralluoghi language plpgsql security definer set search_path = '' as $$
declare r public.sopralluoghi; x jsonb; prima jsonb;
begin
  select s.* into r from public.sopralluoghi s join public.cantieri c on c.id = s.cantiere_id
    where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then raise exception 'Verbale non trovato'; end if;
  if r.stato <> 'bozza' then raise exception 'Il verbale è già emesso'; end if;
  if r.versione <> p_versione then raise exception 'La bozza è stata modificata su un altro dispositivo'; end if;
  if jsonb_typeof(p_documento) is distinct from 'array' or jsonb_array_length(p_documento) = 0 then
    raise exception 'Il testo del verbale è vuoto';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('codice', p.codice, 'dati', p.dati)), '[]'::jsonb) into prima
    from public.sopralluogo_punti p
    where p.cantiere_id = r.cantiere_id and p.chiuso_nel_numero is null
      and p.codice in (select e ->> 'codice' from jsonb_array_elements(coalesce(p_aggiornati, '[]'::jsonb)) e);

  perform set_config('safetytrader.emissione', p_id::text, true);
  update public.sopralluoghi s set stato = 'emesso', data = p_data, bozza = p_bozza, documento = p_documento,
    intestazione = coalesce(p_intestazione, '{}'::jsonb), emesso_at = now(), punti_prima = prima, versione = s.versione + 1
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

-- Riapertura: solo l'ultimo verbale del cantiere e solo se non è stato inviato. Tutto o niente.
create or replace function public.sopralluogo_riapri(p_id uuid, p_versione integer)
returns public.sopralluoghi language plpgsql security definer set search_path = '' as $$
declare r public.sopralluoghi;
begin
  -- blocca il cantiere: nessun nuovo sopralluogo può nascere nel frattempo
  perform 1 from public.cantieri c
    where c.id = (select s.cantiere_id from public.sopralluoghi s where s.id = p_id) and c.user_id = auth.uid() for update;
  if not found then raise exception 'Verbale non trovato'; end if;
  select s.* into r from public.sopralluoghi s where s.id = p_id for update;
  if not found then raise exception 'Verbale non trovato'; end if;
  if r.stato <> 'emesso' then raise exception 'Il verbale è già in bozza'; end if;
  if r.invio is not null then raise exception 'Il verbale è già stato inviato: si corregge con un nuovo verbale'; end if;
  if r.versione <> p_versione then raise exception 'Il verbale è cambiato su un altro dispositivo: ricarica la pagina'; end if;
  if exists (select 1 from public.sopralluoghi s where s.cantiere_id = r.cantiere_id and s.numero > r.numero) then
    raise exception 'C''è già un sopralluogo successivo: questo verbale non si riapre';
  end if;

  insert into public.sopralluogo_riaperture
      (sopralluogo_id, cantiere_id, user_id, emesso_at, data, documento, intestazione, firme, mancata_firma)
    values (r.id, r.cantiere_id, auth.uid(), r.emesso_at, r.data, r.documento, r.intestazione,
      (select coalesce(jsonb_object_agg(f.key, case when jsonb_typeof(f.value) = 'object' then f.value - 's' else f.value end), '{}'::jsonb)
         from jsonb_each(r.firme) f),
      r.mancata_firma);

  delete from public.sopralluogo_punti p where p.sopralluogo_id = r.id;
  update public.sopralluogo_punti p set chiuso_nel_numero = null
    where p.cantiere_id = r.cantiere_id and p.chiuso_nel_numero = r.numero;
  update public.sopralluogo_punti p set dati = e -> 'dati'
    from jsonb_array_elements(coalesce(r.punti_prima, '[]'::jsonb)) e
    where p.cantiere_id = r.cantiere_id and p.codice = e ->> 'codice';

  perform set_config('safetytrader.riapertura', p_id::text, true);
  update public.sopralluoghi s set stato = 'bozza', documento = null, intestazione = null, emesso_at = null,
    firme = '{}'::jsonb, mancata_firma = null, punti_prima = null, riaperture = s.riaperture + 1, versione = s.versione + 1
    where s.id = p_id returning s.* into r;
  perform set_config('safetytrader.riapertura', '', true);
  return r;
end $$;
revoke all on function public.sopralluogo_riapri(uuid, integer) from public, anon;
grant execute on function public.sopralluogo_riapri(uuid, integer) to authenticated;
