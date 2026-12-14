-- Supabase > SQL Editor > New query > incolla tutto > Run. Si può rieseguire senza errori.
-- (Opzionale, solo se non ti servono più i dati di prova della versione precedente:)
-- drop view if exists public.busy_slots; drop table if exists public.appointments;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  email text not null default lower(auth.jwt() ->> 'email'),
  tipo text not null check (tipo in ('impegno','appuntamento')),
  stato text not null default 'richiesto' check (stato in ('richiesto','confermato','rifiutato')),
  nome text not null check (char_length(nome) between 1 and 100),
  descrizione text not null check (char_length(descrizione) between 1 and 500),
  inizio timestamptz not null,
  fine timestamptz not null,
  created_at timestamptz not null default now(),
  check (fine > inizio and fine - inizio <= interval '12 hours'),
  -- due appuntamenti confermati non possono sovrapporsi
  exclude using gist (tstzrange(inizio, fine) with &&) where (tipo = 'appuntamento' and stato = 'confermato')
);
alter table public.events enable row level security;

-- Titolari: le due email autorizzate
create or replace function public.is_owner() returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in ('pedrettiaurora08@gmail.com', 'francy.ped10@gmail.com')
$$;

-- Un cliente non può richiedere un orario già occupato (controllo anche su dati che non può leggere)
create or replace function public.check_overlap() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'appuntamento' and exists (
    select 1 from public.events e
    where e.stato = 'confermato' and e.id <> new.id and tstzrange(e.inizio, e.fine) && tstzrange(new.inizio, new.fine)
  ) then raise exception 'Orario non disponibile' using errcode = '23P01'; end if;
  return new;
end $$;
drop trigger if exists trg_check_overlap on public.events;
create trigger trg_check_overlap before insert on public.events for each row execute function public.check_overlap();

drop policy if exists "titolari gestiscono tutto" on public.events;
create policy "titolari gestiscono tutto" on public.events for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists "clienti vedono i propri" on public.events;
create policy "clienti vedono i propri" on public.events for select to authenticated using (user_id = auth.uid());

drop policy if exists "clienti richiedono" on public.events;
create policy "clienti richiedono" on public.events for insert to authenticated
  with check (tipo = 'appuntamento' and stato = 'richiesto' and user_id = auth.uid()
              and email = lower(auth.jwt() ->> 'email') and inizio > now());

drop policy if exists "clienti annullano" on public.events;
create policy "clienti annullano" on public.events for delete to authenticated
  using (user_id = auth.uid() and tipo = 'appuntamento');

-- Vista pubblica: SOLO gli orari occupati (impegni e appuntamenti confermati), mai descrizioni o dati personali
drop view if exists public.public_events;
create view public.public_events as
  select id, inizio, fine, tipo
  from public.events where stato = 'confermato';
grant select on public.public_events to anon, authenticated;

-- Tempo reale: avvisa i browser aperti che il calendario è cambiato (il messaggio non contiene dati)
create or replace function public.notifica_cambio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin perform realtime.send('{}'::jsonb, 'cambio', 'calendario', false); exception when others then null; end;
  return null;
end $$;
drop trigger if exists trg_cambio on public.events;
create trigger trg_cambio after insert or update or delete on public.events
  for each statement execute function public.notifica_cambio();
