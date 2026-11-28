const sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const slotKey = d => `${dayKey(d)}_${pad(d.getHours())}`;

let busy = new Map();           // "AAAA-MM-GG_HH" -> riga del database
let isOwner = false;
let view = new Date(); view.setDate(1);
let selDay = null, selHour = null;
const today = new Date(); today.setHours(0, 0, 0, 0);

const hours = () => Array.from({ length: CONFIG.fine - CONFIG.inizio }, (_, i) => CONFIG.inizio + i);
const bookable = d => d >= today && CONFIG.giorni.includes(d.getDay());
const slotDate = (day, h) => new Date(`${day}T${pad(h)}:00:00`);

function say(text, ok) {
  const m = $('#msg'); m.textContent = text || ''; m.className = 'msg' + (ok ? ' ok' : ''); m.hidden = !text;
}

async function loadBusy() {
  const from = today.toISOString();
  const { data, error } = isOwner
    ? await sb.from('appointments').select('*').gte('slot_start', from).order('slot_start').limit(1000)
    : await sb.from('busy_slots').select('slot_start').gte('slot_start', from).limit(1000);
  if (error) { say('Impossibile caricare il calendario. Riprova più tardi.'); return; }
  busy = new Map(data.map(r => [slotKey(new Date(r.slot_start)), r]));
  render();
}

function render() {
  $('#mese').textContent = view.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  const g = $('#cal'); g.replaceChildren();
  ['L', 'M', 'M', 'G', 'V', 'S', 'D'].forEach(x => {
    const e = document.createElement('div'); e.className = 'dow'; e.textContent = x; g.append(e);
  });
  const offset = (view.getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) { const e = document.createElement('div'); e.className = 'pad'; g.append(e); }
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  for (let n = 1; n <= days; n++) {
    const dt = new Date(view.getFullYear(), view.getMonth(), n), k = dayKey(dt);
    const b = document.createElement('button'); b.className = 'day'; b.textContent = n;
    if (!bookable(dt)) { b.classList.add('off'); b.disabled = true; }
    else {
      const free = hours().filter(h => !busy.has(`${k}_${pad(h)}`)).length;
      const s = document.createElement('small'); s.textContent = free ? `${free} liberi` : 'completo';
      b.append(s); if (!free) b.classList.add('full');
    }
    if (selDay === k) b.classList.add('sel');
    b.onclick = () => { selDay = k; selHour = null; say(''); render(); };
    g.append(b);
  }
  renderSlots(); renderOwner();
}

function renderSlots() {
  const box = $('#slots'); box.replaceChildren();
  $('#form').hidden = selHour === null || isOwner;
  $('#blk').disabled = !(isOwner && selHour !== null);
  if (!selDay) { $('#gtit').textContent = 'Seleziona un giorno'; return; }
  $('#gtit').textContent = new Date(selDay + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  hours().forEach(h => {
    const row = busy.get(`${selDay}_${pad(h)}`);
    const b = document.createElement('button'); b.className = 'slot';
    b.textContent = `${pad(h)}:00 – ${pad(h + 1)}:00`;
    if (row && !isOwner) { b.classList.add('busy'); b.disabled = true; }
    else {
      if (row) { b.classList.add('mine'); b.textContent += row.tipo === 'blocco' ? ' (bloccato)' : ' (prenotato)'; }
      if (selHour === h) b.classList.add('sel');
      b.onclick = () => { selHour = h; say(''); renderSlots(); };
    }
    box.append(b);
  });
}

function renderOwner() {
  $('#own').hidden = !isOwner; if (!isOwner) return;
  const l = $('#list'); l.replaceChildren();
  const h = document.createElement('h3'); h.textContent = 'Prossimi impegni'; l.append(h);
  const rows = [...busy.values()].filter(r => r.tipo === 'prenotato');
  if (!rows.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Nessuna prenotazione.'; l.append(p); }
  rows.forEach(r => {
    const d = new Date(r.slot_start), el = document.createElement('div'); el.className = 'row';
    const t = document.createElement('div');   // textContent: i dati dei visitatori non sono mai HTML
    t.textContent = `${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} ${pad(d.getHours())}:00 · ${r.nome} · ${r.contatto}${r.note ? ' · ' + r.note : ''}`;
    const x = document.createElement('button'); x.textContent = 'Annulla';
    x.onclick = async () => {
      if (!confirm('Annullare questa prenotazione?')) return;
      const { error } = await sb.from('appointments').delete().eq('id', r.id);
      if (error) say('Operazione non riuscita.'); else loadBusy();
    };
    el.append(t, x); l.append(el);
  });
}

$('#form').onsubmit = async e => {
  e.preventDefault();
  const nome = $('#n').value.trim(), contatto = $('#c').value.trim(), note = $('#t').value.trim();
  if (!nome || !contatto) { say('Inserisci nome e un recapito.'); return; }
  $('#go').disabled = true;
  const { error } = await sb.from('appointments').insert({
    slot_start: slotDate(selDay, selHour).toISOString(), nome, contatto, note: note || null, tipo: 'prenotato'
  });
  $('#go').disabled = false;
  if (error) {
    say(error.code === '23505' ? 'Questo orario è appena stato occupato, scegline un altro.' : 'Non è stato possibile prenotare. Riprova tra poco.');
  } else {
    say(`Appuntamento confermato per il ${new Date(selDay + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} alle ${pad(selHour)}:00.`, true);
    e.target.reset(); selHour = null;
  }
  loadBusy();
};

$('#blk').onclick = async () => {
  const row = busy.get(`${selDay}_${pad(selHour)}`);
  const { error } = row
    ? (row.tipo === 'blocco' ? await sb.from('appointments').delete().eq('id', row.id) : { error: { message: 'prenotato' } })
    : await sb.from('appointments').insert({ slot_start: slotDate(selDay, selHour).toISOString(), nome: 'Impegno personale', tipo: 'blocco' });
  if (error) say(row && row.tipo === 'prenotato' ? 'Per liberare una prenotazione usa "Annulla" nell’elenco.' : 'Operazione non riuscita.');
  else loadBusy();
};

// ---- Accesso titolare ----
$('#btnAuth').onclick = async () => {
  if (isOwner) { await sb.auth.signOut(); return; }
  $('#lmsg').hidden = true; $('#login').showModal();
};
$('#lcancel').onclick = () => $('#login').close();
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.auth.signInWithPassword({ email: $('#le').value.trim(), password: $('#lp').value });
  if (error) { const m = $('#lmsg'); m.textContent = 'Credenziali non valide.'; m.hidden = false; return; }
  $('#login').close();
};
sb.auth.onAuthStateChange((_ev, session) => {
  isOwner = !!session;
  $('#btnAuth').textContent = isOwner ? 'Esci' : 'Area titolare';
  selHour = null; loadBusy();
});

$('#nome').textContent = CONFIG.nome; document.title = `${CONFIG.nome} – Prenotazioni`;
$('#prev').onclick = () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render(); };
$('#next').onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render(); };
render(); loadBusy();
setInterval(loadBusy, 30000);   // aggiorna gli orari occupati ogni 30 secondi
