const sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const STATO = { richiesto: 'In attesa', confermato: 'Confermato', rifiutato: 'Rifiutato' };

let me = null, isOwner = false, wantAdd = false, loaded = false, editing = null;
let events = new Map(), view = new Date(), sel = dk(new Date());
view.setDate(1);
const today = new Date(); today.setHours(0, 0, 0, 0);

let toastTimer;
function say(text) {
  const m = $('#msg'); m.textContent = text; m.hidden = !text;
  clearTimeout(toastTimer); if (text) toastTimer = setTimeout(() => m.hidden = true, 6000);
}

async function load() {
  const from = today.toISOString(), m = new Map();
  const pub = await sb.from('public_events').select('*').gte('fine', from).limit(2000);
  if (pub.error) { say('Impossibile caricare il calendario. Riprova più tardi.'); return; }
  pub.data.forEach(r => m.set(r.id, r));
  if (me) {   // titolari: tutto; clienti: solo i propri (lo decide il database)
    const own = await sb.from('events').select('*').gte('fine', from).limit(2000);
    if (!own.error) own.data.forEach(r => m.set(r.id, { ...r, full: true }));
  }
  events = m; loaded = true; render();
}

const confirmed = e => !e.full || e.stato === 'confermato';

function btn(label, fn, cls) { const b = el('button', 'sm ' + (cls || ''), label); b.onclick = fn; return b; }

function rowEl(e, withDate) {
  const s = new Date(e.inizio), f = new Date(e.fine);
  const r = el('div', 'ev ' + (e.tipo === 'impegno' ? 'imp' : 'app'));
  if (!e.full) r.classList.add('busy');
  const when = withDate ? s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' : '';
  r.append(el('div', 'time', `${when}${hm(s)}–${hm(f)}`));
  const b = el('div', 'body');
  if (e.tipo === 'impegno') {
    b.append(el('strong', null, e.full ? e.descrizione : 'Occupato'));
    if (e.full && e.origine === 'google') b.append(el('div', 'sub', 'Da Google Calendar: modificalo lì'));
  }
  else if (e.full) {
    b.append(el('strong', null, isOwner ? `${e.nome} · ${e.email}` : 'Il tuo appuntamento'));
    b.append(el('div', 'sub', e.descrizione));
    b.append(el('span', 'badge ' + e.stato, STATO[e.stato]));
  } else b.append(el('strong', null, 'Occupato'));
  r.append(b);
  const a = el('div', 'acts');
  if (isOwner && e.tipo === 'appuntamento' && e.stato === 'richiesto') {
    a.append(btn('Conferma', () => setStato(e, 'confermato'), 'ok'), btn('Rifiuta', () => setStato(e, 'rifiutato')));
  }
  if (e.full && e.origine !== 'google') {
    if (isOwner || (e.tipo === 'appuntamento' && e.stato === 'richiesto')) a.append(btn('Modifica', () => openNew(e)));
    if (isOwner || e.tipo === 'appuntamento') a.append(btn(isOwner ? 'Elimina' : 'Annulla', () => remove(e)));
  }
  if (e.full && !isOwner && e.tipo === 'appuntamento' && e.stato === 'confermato') {   // aggiungi a Google Calendar
    const fmt = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const titolo = e.tipo === 'impegno' ? e.descrizione : (isOwner ? `${e.nome}: ${e.descrizione}` : `Appuntamento: ${e.descrizione}`);
    const g = el('a', 'btn', 'Aggiungi al mio Google Calendar');
    g.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titolo) +
      '&dates=' + fmt(s) + '/' + fmt(f) + (isOwner && e.email ? '&details=' + encodeURIComponent(e.email) : '');
    g.target = '_blank'; g.rel = 'noopener'; a.append(g);
  }
  if (a.children.length) r.append(a);
  return r;
}

function render() {
  $('#nome').textContent = CONFIG.nome; $('#foot').textContent = `© ${new Date().getFullYear()} ${CONFIG.nome}`; document.title = `${CONFIG.nome} – Prenotazioni`;
  $('#mese').textContent = cap(view.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }));
  const byDay = new Map();
  events.forEach(e => { const k = dk(new Date(e.inizio)); (byDay.get(k) || byDay.set(k, []).get(k)).push(e); });
  const g = $('#cal'); g.replaceChildren();
  ['L', 'M', 'M', 'G', 'V', 'S', 'D'].forEach(x => g.append(el('div', 'dow', x)));
  for (let i = 0; i < (view.getDay() + 6) % 7; i++) g.append(el('div', 'pad'));
  const n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= n; d++) {
    const k = dk(new Date(view.getFullYear(), view.getMonth(), d)), list = byDay.get(k) || [];
    const b = el('button', 'day' + (k === dk(today) ? ' today' : '') + (k === sel ? ' sel' : ''), d);
    if (list.length) b.append(el('i', list.some(e => e.full && e.stato === 'richiesto' && isOwner) ? 'pend' : ''));
    b.onclick = () => { sel = k; render(); };
    g.append(b);
  }
  $('#gtit').textContent = cap(new Date(sel + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
  const ag = $('#agenda'); ag.replaceChildren();
  const day = (byDay.get(sel) || []).filter(e => e.full || confirmed(e)).sort((a, b) => a.inizio.localeCompare(b.inizio));
  if (!loaded) ag.append(el('p', 'empty', 'Caricamento…'));
  else if (!day.length) {
    const w = el('div', 'free'); w.append(el('strong', null, 'Giornata libera'), el('p', null, 'Nessun impegno: scegli tu l’orario che preferisci.'), btn(isOwner ? 'Aggiungi impegno' : 'Richiedi appuntamento', () => openNew(), 'primary'));
    ag.append(w);
  }
  day.forEach(e => ag.append(rowEl(e)));
  const pend = [...events.values()].filter(e => isOwner && e.full && e.tipo === 'appuntamento' && e.stato === 'richiesto').sort((a, b) => a.inizio.localeCompare(b.inizio));
  $('#pendCard').hidden = !isOwner; $('#pcount').textContent = pend.length || '';
  const p = $('#pend'); p.replaceChildren();
  if (!pend.length) p.append(el('p', 'empty', 'Nessuna richiesta in attesa.'));
  pend.forEach(e => p.append(rowEl(e, true)));
}

async function setStato(e, stato) {
  const { error } = await sb.from('events').update({ stato }).eq('id', e.id);
  if (error) say(error.code === '23P01' ? 'Si sovrappone a un altro appuntamento già confermato.' : 'Operazione non riuscita.');
  else say(stato === 'confermato' ? 'Appuntamento confermato.' : 'Richiesta rifiutata.');
  load();
}
async function remove(e) {
  if (!confirm('Eliminare questo elemento?')) return;
  const { error } = await sb.from('events').delete().eq('id', e.id);
  if (error) say('Operazione non riuscita.'); load();
}

// ---- Nuovo appuntamento / impegno ----
function openNew(arg) {
  const ed = arg && arg.inizio ? arg : null;
  if (!me) { wantAdd = true; openLogin('Per aggiungere un appuntamento devi accedere.'); return; }
  editing = ed;
  if (ed) {
    const s = new Date(ed.inizio), f = new Date(ed.fine);
    $('#fd').value = dk(s); $('#fi').value = hm(s); $('#ff').value = hm(f);
    $('#fn').value = ed.nome || ''; $('#fdesc').value = ed.descrizione || '';
  } else {
    const d = new Date(sel + 'T12:00') < today ? today : new Date(sel + 'T12:00');
    $('#fd').value = dk(d);
    let h = new Date(); h = dk(d) === dk(h) ? Math.min(h.getHours() + 1, 22) : 9;
    $('#fi').value = `${pad(h)}:00`; $('#ff').value = `${pad(h + 1)}:00`;
    $('#fn').value = ''; $('#fdesc').value = '';
  }
  $('#fd').min = dk(today);
  const imp = ed ? ed.tipo === 'impegno' : isOwner;
  $('#ntit').textContent = ed ? (imp ? 'Modifica impegno' : 'Modifica appuntamento') : (isOwner ? 'Nuovo impegno' : 'Nuovo appuntamento');
  $('#nhint').textContent = ed ? (isOwner ? '' : 'Puoi modificare la richiesta finché non viene confermata.')
    : (isOwner ? 'Gli altri vedranno solo che sei occupato, non il motivo.' : `Richiesta a nome di ${me.email}. Scegli l’orario che preferisci: ti confermeremo.`);
  $('#nwrap').hidden = imp; $('#nok').textContent = ed ? 'Salva' : (isOwner ? 'Aggiungi' : 'Invia richiesta');
  $('#dNew').showModal();
}
$('#fab').onclick = () => openNew();
$('#nx').onclick = () => $('#dNew').close();
$('#fi').onchange = () => { const [h, m] = $('#fi').value.split(':').map(Number); if (!isNaN(h)) $('#ff').value = `${pad(Math.min(h + 1, 23))}:${pad(m)}`; };
$('#fNew').onsubmit = async ev => {
  ev.preventDefault();
  const day = $('#fd').value, s = new Date(`${day}T${$('#fi').value}`), f = new Date(`${day}T${$('#ff').value}`);
  const nome = $('#fn').value.trim(), descrizione = $('#fdesc').value.trim();
  const fail = t => say(t);
  if (isNaN(s) || isNaN(f)) return fail('Compila giorno e orari.');
  if (f <= s) return fail('L’orario di fine deve essere dopo quello di inizio.');
  if (s <= new Date()) return fail('Scegli un orario nel futuro.');
  const needNome = !$('#nwrap').hidden;
  if (!descrizione || (needNome && !nome)) return fail(needNome ? 'Inserisci nome e cognome e la descrizione.' : 'Inserisci una descrizione.');
  if (!isOwner) {
    const c = [...events.values()].find(e => confirmed(e) && (!editing || e.id !== editing.id) && new Date(e.inizio) < f && new Date(e.fine) > s);
    if (c) return fail(`Orario occupato dalle ${hm(new Date(c.inizio))} alle ${hm(new Date(c.fine))}: scegline un altro.`);
  }
  $('#nok').disabled = true;
  const base = { inizio: s.toISOString(), fine: f.toISOString(), descrizione, ...(needNome ? { nome } : {}) };
  const { error } = editing
    ? await sb.from('events').update(base).eq('id', editing.id)
    : await sb.from('events').insert({ ...base, ...(isOwner ? { tipo: 'impegno', stato: 'confermato', nome: 'Titolare' } : { tipo: 'appuntamento', stato: 'richiesto' }) });
  $('#nok').disabled = false;
  if (error) return fail(error.code === '23P01' ? 'Quell’orario è già occupato: scegline un altro.' : 'Non è stato possibile salvare. Riprova tra poco.');
  $('#dNew').close(); sel = day; view = new Date(s.getFullYear(), s.getMonth(), 1);
  say(editing ? 'Modifiche salvate.' : isOwner ? 'Impegno aggiunto.' : 'Richiesta inviata! Qui vedi lo stato: è in attesa di conferma.');
  load();
};

// ---- Accesso ----
function openLogin(hint) {
  $('#lhint').textContent = hint || 'Accedi o crea un account per prenotare.';
  $('#lmsg').hidden = true; $('#dLogin').showModal();
}
const lerr = t => { const m = $('#lmsg'); m.textContent = t; m.hidden = !t; };
$('#btnAuth').onclick = async () => { if (me) await sb.auth.signOut(); else openLogin(); };
$('#lx').onclick = () => { wantAdd = false; $('#dLogin').close(); };
$('#fLogin').onsubmit = async ev => {
  ev.preventDefault();
  const { error } = await sb.auth.signInWithPassword({ email: $('#le').value.trim(), password: $('#lp').value });
  if (error) lerr('Email o password non corrette.');
};
$('#lsign').onclick = async () => {
  const email = $('#le').value.trim(), password = $('#lp').value;
  if (!email || password.length < 6) return lerr('Inserisci email e una password di almeno 6 caratteri.');
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return lerr(/registered/i.test(error.message) ? 'Esiste già un account con questa email: premi Accedi.' : 'Impossibile creare l’account: ' + error.message);
  if (!data.session) lerr('Account creato. Se non entri subito, controlla la tua email per confermare.');
};
sb.auth.onAuthStateChange((_ev, session) => {
  me = session ? session.user : null;
  isOwner = !!me && CONFIG.titolari.map(x => x.toLowerCase()).includes((me.email || '').toLowerCase());
  $('#btnAuth').textContent = me ? 'Esci' : 'Accedi';
  $('#chi').textContent = me ? me.email : '';
  $('#fab').lastElementChild.textContent = isOwner ? 'Nuovo impegno' : 'Prenota';
  if (me && $('#dLogin').open) $('#dLogin').close();
  setTimeout(() => { load(); if (me && wantAdd) { wantAdd = false; openNew(); } }, 0);
});

$('#prev').onclick = () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render(); };
$('#next').onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render(); };
render(); load();
// Tempo reale: il database avvisa tutti i browser aperti ad ogni modifica
let rt; const soon = () => { clearTimeout(rt); rt = setTimeout(load, 300); };
sb.channel('calendario').on('broadcast', { event: 'cambio' }, soon)
  .subscribe(st => $('#live').classList.toggle('on', st === 'SUBSCRIBED'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(load, 60000);   // rete di sicurezza
