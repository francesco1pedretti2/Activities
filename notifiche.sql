-- NOTIFICHE: eseguire DOPO schema.sql (SQL Editor > Run). Si può rieseguire.
-- NON caricare questo file su GitHub: contiene il "canale segreto" delle notifiche.
-- Le notifiche arrivano sul telefono con l'app gratuita ntfy, iscrivendosi al canale: prenota-c3e528a67d61ce553966

create extension if not exists pg_net;
create extension if not exists pg_cron;   -- se dà errore: Database > Extensions > attiva "pg_cron", poi rilancia

alter table public.events add column if not exists promemoria_inviato boolean not null default false;

create or replace function public.ntfy(titolo text, testo text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://ntfy.sh/',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('topic', 'prenota-c3e528a67d61ce553966', 'title', titolo, 'message', testo, 'priority', 4)
  );
exception when others then null;   -- una notifica fallita non deve mai bloccare una prenotazione
end $$;
revoke execute on function public.ntfy(text, text) from public, anon, authenticated;

-- Nuova richiesta di appuntamento
create or replace function public.notifica_nuova_richiesta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'appuntamento' and new.stato = 'richiesto' then
    perform public.ntfy('Nuova richiesta di appuntamento',
      new.nome || ' · ' || to_char(new.inizio at time zone 'Europe/Rome', 'DD/MM HH24:MI') || '–' ||
      to_char(new.fine at time zone 'Europe/Rome', 'HH24:MI') || E'\n' || new.descrizione);
  end if;
  return new;
end $$;
drop trigger if exists trg_notifica_richiesta on public.events;
create trigger trg_notifica_richiesta after insert on public.events
  for each row execute function public.notifica_nuova_richiesta();

-- Cliente che annulla il proprio appuntamento
create or replace function public.notifica_annullamento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.tipo = 'appuntamento' and old.stato in ('richiesto', 'confermato') and auth.uid() = old.user_id then
    perform public.ntfy('Appuntamento annullato dal cliente',
      old.nome || ' · ' || to_char(old.inizio at time zone 'Europe/Rome', 'DD/MM HH24:MI'));
  end if;
  return old;
end $$;
drop trigger if exists trg_notifica_annullamento on public.events;
create trigger trg_notifica_annullamento after delete on public.events
  for each row execute function public.notifica_annullamento();

-- Promemoria: 1 ora prima di impegni e appuntamenti confermati (controllo ogni 5 minuti)
create or replace function public.invia_promemoria() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select * from public.events
           where stato = 'confermato' and not promemoria_inviato
             and inizio > now() and inizio <= now() + interval '1 hour' loop
    perform public.ntfy('Promemoria: tra meno di un’ora',
      to_char(r.inizio at time zone 'Europe/Rome', 'HH24:MI') || ' · ' ||
      case when r.tipo = 'impegno' then r.descrizione else r.nome || ' – ' || r.descrizione end);
    update public.events set promemoria_inviato = true where id = r.id;
  end loop;
end $$;
revoke execute on function public.invia_promemoria() from public, anon, authenticated;

do $$ begin perform cron.unschedule('promemoria'); exception when others then null; end $$;
select cron.schedule('promemoria', '*/5 * * * *', 'select public.invia_promemoria()');
