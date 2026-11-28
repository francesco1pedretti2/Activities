-- Esegui questo script in Supabase: SQL Editor > New query > Run
-- Si può rieseguire più volte senza errori (non cancella i dati esistenti).
-- Sostituisci TUA_EMAIL@esempio.it con l'email del tuo account titolare (2 punti).

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  slot_start timestamptz not null unique,          -- "unique" impedisce le doppie prenotazioni
  nome text not null check (char_length(nome) between 1 and 100),
  contatto text check (char_length(contatto) <= 150),
  note text check (char_length(note) <= 500),
  tipo text not null default 'prenotato' check (tipo in ('prenotato','blocco')),
  created_at timestamptz not null default now(),
  check (tipo = 'blocco' or contatto is not null)
);

alter table public.appointments enable row level security;

-- I visitatori possono SOLO creare prenotazioni future (non leggere, modificare o cancellare)
drop policy if exists "visitatori prenotano" on public.appointments;
create policy "visitatori prenotano" on public.appointments
  for insert to anon
  with check (tipo = 'prenotato' and slot_start > now());

-- Solo il titolare (identificato dall'email) può vedere e gestire tutto
drop policy if exists "titolare gestisce tutto" on public.appointments;
create policy "titolare gestisce tutto" on public.appointments
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'TUA_EMAIL@esempio.it')
  with check ((auth.jwt() ->> 'email') = 'TUA_EMAIL@esempio.it');

-- Vista pubblica: mostra solo QUALI orari sono occupati, mai i dati delle persone
create or replace view public.busy_slots as
  select slot_start from public.appointments;

grant select on public.busy_slots to anon, authenticated;
