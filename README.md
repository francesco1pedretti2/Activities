# Sito prenotazioni (HTML + CSS + JS + Supabase)

## 1. Supabase
1. **SQL Editor** → incolla `schema.sql` → Run (si può rieseguire).
2. **Authentication → Users**: gli account dei due titolari devono già esistere (creati con "Auto Confirm User").
3. **Authentication → Sign In / Providers → Email**: "Allow new users to sign up" ATTIVO e "Confirm email" DISATTIVO
   (così i clienti si registrano senza ricevere email, che il servizio gratuito di Supabase non invia a indirizzi esterni).
4. **Project Settings → API Keys**: copia la chiave *Publishable* (mai la Secret).

## 2. Configura
`config.js`: inserisci la chiave, il nome dell'attività, le email dei titolari (uguali a `is_owner()` in `schema.sql`).

## 3. Prova in locale
`python3 -m http.server 8000` → http://localhost:8000 (anche dal telefono, sulla stessa rete Wi‑Fi: http://IP-DEL-PC:8000).

## 4. Pubblica su GitHub Pages
Repository → carica i file → Settings → Pages → *Deploy from a branch* → `main` / root.

## Come funziona
- Tutti vedono il calendario, ma solo come "Occupato": descrizioni e dati personali li vedono solo i titolari (e ogni cliente i propri).
- Chi ha un account preme **+**, sceglie giorno e orario liberi, inserisce nome e cognome e descrizione: la richiesta resta "In attesa".
- I titolari vedono le richieste con email e dettagli e decidono: **Conferma** o **Rifiuta**. I titolari con **+** aggiungono i propri impegni.
- Ogni impegno o appuntamento confermato ha il pulsante **Google Calendar**, che lo aggiunge al calendario Google con un tocco.
- Gli orari sono quelli del browser di chi usa il sito.

## Notifiche (facoltativo)
Esegui `notifiche.sql` dopo `schema.sql` e installa l'app gratuita **ntfy** (Android/iPhone): iscriviti al canale indicato nel file.
Ricevi un avviso per ogni nuova richiesta, per le cancellazioni dei clienti e un promemoria 1 ora prima.
**Non caricare `notifiche.sql` su GitHub**: contiene il canale segreto.
