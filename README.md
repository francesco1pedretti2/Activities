# Sito prenotazioni (HTML + CSS + JS + Supabase)

## 1. Configura Supabase
1. Crea un progetto su https://supabase.com.
2. **SQL Editor** → incolla `schema.sql` (cambia `TUA_EMAIL@esempio.it` con la tua email, in 2 punti) → Run.
3. **Authentication → Users → Add user**: crea il tuo account titolare (stessa email di prima).
4. **Authentication → Sign In / Providers**: disattiva "Allow new users to sign up".
5. **Project Settings → API**: copia *Project URL* e la chiave *anon public*.

## 2. Configura il sito
Apri `config.js` e inserisci URL e anon key, nome attività, orari e giorni.
Non usare mai la chiave `service_role` nel sito.

## 3. Prova in locale
```
python3 -m http.server 8000
```
poi apri http://localhost:8000

## 4. Pubblica su GitHub Pages
1. Crea un repository e carica tutti i file (tranne `README.md` e `schema.sql`, se vuoi).
2. **Settings → Pages** → Source: *Deploy from a branch* → `main` / root.
3. Il sito sarà su `https://TUO-UTENTE.github.io/NOME-REPO/`. (Dominio personalizzato: stessa pagina, sezione *Custom domain*.)

## Note
- Gli orari usano il fuso del browser di chi visita: va bene se i clienti sono in Italia.
- I visitatori vedono solo gli orari occupati; nomi e contatti li legge solo il tuo account.
