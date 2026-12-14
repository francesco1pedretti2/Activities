-- SINCRONIZZAZIONE GOOGLE CALENDAR: eseguire DOPO schema.sql. Si può rieseguire.
-- NON caricare questo file su GitHub: contiene i codici segreti dei due calendari.

create table if not exists public.feed_tokens (email text primary key, token text not null);
alter table public.feed_tokens enable row level security;   -- nessuna policy: illeggibile dal sito

insert into public.feed_tokens (email, token) values
  ('pedrettiaurora08@gmail.com', 'BMX_OT37JDVu4e83jW7hpjLa8O8sskZGCB2hys4IDZg'),
  ('francy.ped10@gmail.com', 'mFnw7dht0fk7nKYpreUn_9pKAJZoax9nTGngjqfBroQ')
on conflict (email) do update set token = excluded.token;

-- Restituisce gli eventi per UN titolare: tutti gli appuntamenti confermati + i suoi impegni personali
create or replace function public.feed_eventi(p_token text)
returns table (id uuid, inizio timestamptz, fine timestamptz, titolo text, dettagli text)
language sql security definer set search_path = public as $$
  select e.id, e.inizio, e.fine,
    case when e.tipo = 'impegno' then e.descrizione else e.nome || ' – ' || e.descrizione end,
    case when e.tipo = 'impegno' then 'Impegno personale (sito prenotazioni)'
         else 'Prenotazione dal sito. Contatto: ' || e.email end
  from public.feed_tokens t
  join public.events e on e.stato = 'confermato'
   and e.fine >= now() - interval '1 day' and e.inizio <= now() + interval '180 days'
   and (e.tipo = 'appuntamento' or lower(e.email) = lower(t.email))
  where t.token = p_token
$$;
