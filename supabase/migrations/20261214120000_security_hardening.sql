-- SafetyTrader – messa in sicurezza regole di accesso (14/12/2026)
-- Esito della verifica RLS: tutte le tabelle hanno RLS attiva, ma restavano tre falle.

begin;

-- 1. Profili: nessuna modifica diretta dal browser.
--    Il policy profiles_update_own era ancora attivo sul database (la migrazione
--    20250529120000_profiles_rls_lockdown non risulta applicata): un utente loggato
--    poteva modificare la propria riga, compresi status, role, plan e credito AI.
--    I dati anagrafici passano già da /api/profile/personal (service role).
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

-- 2. Log crediti AI: li scrive solo il server (lib/logAiCredit.ts, service role).
--    Via i permessi di INSERT dal browser e il SELECT duplicato.
drop policy if exists "Authenticated users can insert own AI credit logs" on public.ai_credit_logs;
drop policy if exists "Users can insert their own AI credit logs" on public.ai_credit_logs;
drop policy if exists "Users can view their own AI credit logs" on public.ai_credit_logs;
-- resta: "Authenticated users can view own AI credit logs" (SELECT solo righe proprie)

-- 3. Vista riepilogo crediti: senza security_invoker girava con i permessi del
--    proprietario e ignorava l'RLS, quindi ogni utente poteva leggere i totali di tutti.
alter view public.v_ai_credit_summary set (security_invoker = true);

commit;

-- Verifica
select 'policy' as tipo, tablename as tabella, policyname as nome, cmd as operazione
from pg_policies
where schemaname = 'public' and tablename in ('profiles', 'ai_credit_logs')
union all
select 'vista', 'v_ai_credit_summary', coalesce(array_to_string(reloptions, ', '), 'nessuna opzione'), '-'
from pg_class where relname = 'v_ai_credit_summary'
union all
select 'profili', coalesce(role, '-') || ' / ' || coalesce(status, '-'), count(*)::text, '-'
from public.profiles group by role, status
order by 1, 2, 3;
