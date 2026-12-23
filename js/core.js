// Noyau : connexion Supabase, gabarits HTML sûrs, formats, toasts, fenêtres.
import { SUPABASE_URL, SUPABASE_KEY, EMAIL_DOMAIN } from './config.js';
import { icon } from './icons.js';

// Pour tester sur une autre base sans toucher au fichier de config :
// localStorage.setItem('archeo:config', JSON.stringify({ url, key }))
const override = (() => {
  try { return JSON.parse(localStorage.getItem('archeo:config') || 'null'); } catch { return null; }
})();

export const CONFIG = {
  url: (override && override.url) || SUPABASE_URL,
  key: (override && override.key) || SUPABASE_KEY,
  domain: EMAIL_DOMAIN,
};

export const sb = window.supabase.createClient(CONFIG.url, CONFIG.key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'archeo-auth' },
  realtime: { params: { eventsPerSecond: 5 } },
});

// État partagé de l'application
export const state = {
  session: null,
  me: null,
  settings: null,
  branches: [],
  unread: 0,
  pending: 0,
  toClose: 0,
  canManageStock: false,
};

export const branchById = (id) => state.branches.find((b) => b.id === id) || null;
// Branches souhaitées à l'inscription : la liste, ou l'ancien champ seul.
export const wishesOf = (p) => (p && Array.isArray(p.branch_wishes) && p.branch_wishes.length ? p.branch_wishes
  : (p && p.branch_wish ? [p.branch_wish] : []));
export const isGerance = () => state.me && state.me.role === 'gerance' && state.me.status === 'actif';
// Toutes les branches d'un membre, la principale en premier.
export const branchesOf = (p) => {
  if (!p) return [];
  const rest = (Array.isArray(p.branches) ? p.branches : []).filter((b) => b && b !== p.branch);
  return p.branch ? [p.branch, ...rest] : rest;
};
export const inBranch = (id) => isGerance() || branchesOf(state.me).includes(id);
// Un chef dirige sa branche principale ; dans ses autres branches il est membre.
export const isChefOf = (id) => isGerance() || (state.me && state.me.role === 'chef' && state.me.branch === id);

// ───────────────────────── Gabarits HTML ─────────────────────────
// Tout ce qui vient de la base est échappé par défaut. raw() marque du HTML déjà sûr.
class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(String(s == null ? '' : s));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC[c]);
function val(v) {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(val).join('');
  return esc(v);
}
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += val(values[i]) + strings[i + 1];
  return new Raw(out);
}
export const join = (items, fn) => raw((items || []).map((x, i) => val(fn(x, i))).join(''));
export const attr = (cond, name, value = '') => (cond ? raw(value === '' ? ` ${name}` : ` ${name}="${esc(value)}"`) : '');

// ───────────────────────── Formats ─────────────────────────
const tz = () => (state.settings && state.settings.timezone) || 'Europe/Paris';
const nf = new Intl.NumberFormat('fr-FR');
export const num = (n) => nf.format(Math.round(Number(n || 0)));
export const currency = () => (state.settings && state.settings.currency) || 'Ryō';
export const money = (n) => `${num(n)} ${currency()}`;
export const signed = (n) => (Number(n) > 0 ? '+' : Number(n) < 0 ? '−' : '') + num(Math.abs(Number(n || 0)));
export const pct = (n) => `${num(n)} %`;
export const plural = (n, one, many) => `${num(n)} ${Math.abs(Number(n)) > 1 ? many : one}`;
// « de Ren », « d'Aoi » : élision devant une voyelle
export const deN = (name) => (/^[aeiouyàâäéèêëîïôöùûü]/i.test(String(name || '').trim()) ? `d'${name}` : `de ${name}`);

export function fmtDate(d, opts = {}) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('fr-FR', { timeZone: tz(), day: 'numeric', month: 'short', year: 'numeric', ...opts });
}
export function fmtDay(d) {
  if (!d) return '';
  const dt = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00Z') : new Date(d);
  return dt.toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
}
export function fmtDateTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleString('fr-FR', { timeZone: tz(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function fmtTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('fr-FR', { timeZone: tz(), hour: '2-digit', minute: '2-digit' });
}
export function dayParts(d) {
  const dt = new Date(d);
  return {
    day: dt.toLocaleDateString('fr-FR', { timeZone: tz(), day: '2-digit' }),
    month: dt.toLocaleDateString('fr-FR', { timeZone: tz(), month: 'short' }).replace('.', ''),
  };
}
export function fmtRel(d) {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  const fut = diff < 0;
  const s = Math.abs(diff);
  let txt;
  if (s < 45) return fut ? 'dans un instant' : "à l'instant";
  if (s < 3600) txt = `${Math.round(s / 60)} min`;
  else if (s < 86400) txt = `${Math.round(s / 3600)} h`;
  else if (s < 86400 * 7) { const n = Math.round(s / 86400); txt = `${n} jour${n > 1 ? 's' : ''}`; }
  else return fmtDate(d);
  return fut ? `dans ${txt}` : `il y a ${txt}`;
}
export function fmtDuration(min) {
  if (min == null) return '?';
  const m = Math.round(Number(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

// ───────────────────────── Chronos en direct ─────────────────────────
// Décalage avec l'horloge du serveur, mesuré à chaque get_me : tout le monde voit le même chrono,
// même si l'heure de son téléphone n'est pas juste.
let clockOffset = 0;
export function syncClock(serverIso, sentAt, receivedAt) {
  const t = Date.parse(serverIso);
  if (!Number.isFinite(t) || receivedAt - sentAt > 4000) return;
  clockOffset = t - (sentAt + receivedAt) / 2;
}
export const serverNow = () => Date.now() + clockOffset;

const pad2 = (n) => String(n).padStart(2, '0');
function splitElapsed(ms) {
  const t = Math.max(0, Math.floor(Number(ms) / 1000)) || 0;
  return { h: Math.floor(t / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}
// « 1 h 05 min 12 s », « 4 min 09 s », « 37 s »
export function fmtElapsed(ms) {
  const { h, m, s } = splitElapsed(ms);
  if (h) return `${h} h ${pad2(m)} min ${pad2(s)} s`;
  if (m) return `${m} min ${pad2(s)} s`;
  return `${s} s`;
}
// La même chose en grands chiffres (fiche de l'expédition). Que des nombres : pas d'échappement à faire.
export function chronoMarkup(ms) {
  const { h, m, s } = splitElapsed(ms);
  // w2 : deux chiffres sur une largeur fixe, pour que le chrono ne tremble pas à chaque seconde
  return `${h ? `<b>${h}</b><i>h</i>` : ''}${h ? `<b class="w2">${pad2(m)}</b>` : `<b>${m}</b>`}<i>min</i><b class="w2">${pad2(s)}</b><i>s</i>`;
}
// Temps écoulé depuis une date, à afficher tout de suite (le chrono prend le relais ensuite).
export const elapsedSince = (iso) => serverNow() - Date.parse(iso);

// Durée d'une expédition rentrée : à la seconde quand le chrono du site l'a mesurée,
// en minutes quand elle a été saisie ou corrigée à la main.
export function expDuration(e) {
  if (!e || e.duration_minutes == null) return '';
  const ms = e.started_at && e.ended_at ? Date.parse(e.ended_at) - Date.parse(e.started_at) : NaN;
  if (ms > 0 && ms % 60000 !== 0 && Math.max(1, Math.round(ms / 60000)) === Number(e.duration_minutes)) return fmtElapsed(ms);
  return fmtDuration(e.duration_minutes);
}

// Tout élément [data-since] affiche le temps écoulé depuis sa date et avance tout seul, sans recharger.
// data-chrono="rich" : grands chiffres. Le compteur s'arrête quand plus aucun chrono n'est affiché.
const chronoShown = new WeakMap();
let chronoTimer = 0;
function paintChronos() {
  const els = document.querySelectorAll('[data-since]');
  const now = serverNow();
  els.forEach((el) => {
    const since = Date.parse(el.dataset.since);
    if (!Number.isFinite(since)) return;
    const rich = el.dataset.chrono === 'rich';
    const out = rich ? chronoMarkup(now - since) : fmtElapsed(now - since);
    if (chronoShown.get(el) === out) return;
    chronoShown.set(el, out);
    if (rich) el.innerHTML = out; else el.textContent = out;
  });
  return els.length > 0;
}
export function startChronos() {
  if (!paintChronos() || chronoTimer) return;
  chronoTimer = setInterval(() => {
    if (!paintChronos()) { clearInterval(chronoTimer); chronoTimer = 0; }
  }, 250);
}

export const hours = (min) => {
  const h = Number(min || 0) / 60;
  return h >= 10 ? num(h) : (Math.round(h * 10) / 10).toLocaleString('fr-FR');
};
export const initials = (name) => {
  const parts = String(name || '?').trim().split(/[\s._-]+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] || '?').slice(0, 2);
  return s.toUpperCase();
};
// Valeur pour un <input type="datetime-local"> dans le fuseau de l'appareil
export function toLocalInput(d) {
  if (!d) return '';
  const dt = new Date(d);
  const off = dt.getTimezoneOffset();
  return new Date(dt.getTime() - off * 60000).toISOString().slice(0, 16);
}
export function fromLocalInput(v) {
  if (!v) return null;
  const dt = new Date(v);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

// ───────────────────────── Libellés ─────────────────────────
export const TIERS = {
  mineure: { label: 'Mineure', pips: 1 },
  majeure: { label: 'Majeure', pips: 2 },
  legendaire: { label: 'Légendaire', pips: 3 },
};
export const STATUS = {
  ouverte: 'Inscriptions ouvertes',
  en_cours: 'En cours',
  terminee: 'De retour',
  cloturee: 'Clôturée',
  annulee: 'Annulée',
};
export const ROLES = { membre: 'Membre', chef: 'Chef de branche', gerance: 'Gérance' };
export const MEMBER_STATUS = { en_attente: 'En attente', actif: 'Actif', suspendu: 'Suspendu', ancien: 'Ancien', refuse: 'Refusé' };
export const MOVE_KIND = {
  expedition: 'Butin', vente: 'Vente', depot: 'Dépôt', retrait: 'Retrait', ajustement: 'Ajustement', annulation: 'Annulation',
};
export const TREASURY_KIND = {
  vente: 'Vente', salaires: 'Salaires', economie: 'Économie', depense: 'Dépense', apport: 'Apport',
  ajustement: 'Ajustement', annulation: 'Annulation',
};
export const REQUEST_STATUS = { ouverte: 'Ouverte', en_cours: 'En cours', livree: 'Livrée', refusee: 'Refusée' };
export const DANGER = ['', 'Sûr', 'Calme', 'Risqué', 'Dangereux', 'Mortel'];

// ───────────────────────── Erreurs et appels ─────────────────────────
export function friendly(err) {
  const msg = String((err && (err.message || err.error_description || err.msg)) || err || '');
  const code = err && err.code;
  // Fichiers de deux versions du site mélangés (onglet ouvert avant une mise à jour).
  if (/dynamically imported module|Importing a module script failed|does not provide an export|import not found|Importing binding name|indirect export/i.test(msg)) {
    return "Le site vient d'être mis à jour. Recharge la page pour continuer.";
  }
  if (/Failed to fetch|NetworkError|Load failed|fetch failed/i.test(msg)) {
    return "Impossible de joindre Supabase. Vérifie ta connexion internet, ou que le projet Supabase n'est pas en pause.";
  }
  if (code === 'PGRST202' || /Could not find the function/i.test(msg)) {
    return "La base n'est pas installée ou pas à jour : lance supabase/installation.sql dans l'éditeur SQL de Supabase.";
  }
  if (code === 'PGRST204' || code === '42703' || /Could not find the '.*' column|column .* does not exist/i.test(msg)) {
    return "La base n'est pas installée ou pas à jour : lance supabase/installation.sql dans l'éditeur SQL de Supabase.";
  }
  if (code === '42P01' || /relation .* does not exist/i.test(msg)) {
    return "Tables introuvables : lance supabase/installation.sql dans l'éditeur SQL de Supabase.";
  }
  if (/JWT expired|invalid JWT|jwt/i.test(msg)) return 'Ta session a expiré : reconnecte-toi.';
  if (code === '42501' || /permission denied|row-level security/i.test(msg)) return "Tu n'as pas les droits pour cette action.";
  if (code === '23505' || /duplicate key/i.test(msg)) return 'Cet élément existe déjà.';
  if (code === '23514' || /violates check constraint/i.test(msg)) return 'Une des valeurs saisies est invalide.';
  if (code === '23503' || /foreign key/i.test(msg)) return 'Cet élément est encore utilisé ailleurs.';
  if (code === '22P02') return 'Une valeur saisie a un format invalide.';
  return msg || 'Une erreur est survenue.';
}

export class AppError extends Error {}

export async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args || {});
  if (error) throw new AppError(friendly(error));
  return data;
}

export async function q(promise) {
  const { data, error } = await promise;
  if (error) throw new AppError(friendly(error));
  return data;
}

// ───────────────────────── Toasts ─────────────────────────
export function toast(message, kind = 'ok', ms = 4200) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
  el.innerHTML = String(html`${icon(kind === 'err' ? 'alert' : kind === 'info' ? 'sparkle' : 'check')}<div>${message}</div>`);
  box.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  }, kind === 'err' ? Math.max(ms, 6500) : ms);
}

// Exécute une action en affichant l'attente sur le bouton et l'erreur en toast
export async function busy(btn, fn, okMessage) {
  if (btn && btn.classList.contains('busy')) return undefined;
  if (btn) { btn.classList.add('busy'); btn.disabled = true; }
  try {
    const out = await fn();
    if (okMessage) toast(okMessage);
    return out;
  } catch (e) {
    toast(e instanceof AppError ? e.message : friendly(e), 'err');
    return undefined;
  } finally {
    if (btn && btn.isConnected) { btn.classList.remove('busy'); btn.disabled = false; }
  }
}

// ───────────────────────── Fenêtres ─────────────────────────
let openCount = 0;
export const modalOpen = () => openCount > 0;

/**
 * Ouvre une fenêtre. body : HTML (Raw). Si onSubmit est fourni, le contenu est un formulaire :
 * onSubmit(form, data) peut renvoyer false pour garder la fenêtre ouverte, ou lever une erreur
 * (affichée dans la fenêtre).
 */
export function openModal({ title, icon: ic, body, submit, cancel = 'Annuler', danger, wide, xwide, onSubmit, onMount, footLeft, noFooter, onClose, closeLabel }) {
  const dlg = document.createElement('dialog');
  dlg.className = `modal${wide ? ' wide' : ''}${xwide ? ' xwide' : ''}`;
  const footer = noFooter ? '' : html`
    <div class="modal-f">
      ${footLeft ? html`<div class="left">${footLeft}</div>` : ''}
      <button type="button" class="btn ${!onSubmit && closeLabel ? 'btn-gold' : 'btn-ghost'}" data-close>${onSubmit ? cancel : closeLabel || 'Fermer'}</button>
      ${onSubmit ? html`<button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-gold'}" data-submit>${submit || 'Enregistrer'}</button>` : ''}
    </div>`;
  dlg.innerHTML = String(html`
    <div class="modal-h">
      <h3>${ic ? icon(ic) : ''}<span>${title}</span></h3>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Fermer">${icon('x')}</button>
    </div>
    <form class="modal-form" novalidate>
      <div class="modal-b">
        <div class="form-error" role="alert"></div>
        ${body}
      </div>
      ${footer}
    </form>`);
  document.body.appendChild(dlg);
  openCount++;
  const form = dlg.querySelector('form');
  const errBox = dlg.querySelector('.form-error');
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    openCount = Math.max(0, openCount - 1);
    try { dlg.close(); } catch { /* déjà fermée */ }
    dlg.remove();
    if (onClose) onClose();
  };
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { e.preventDefault(); close(); }
    else if (e.target === dlg) close();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!onSubmit) return;
    errBox.classList.remove('show');
    const btn = form.querySelector('[data-submit]');
    if (btn && btn.classList.contains('busy')) return;
    if (btn) { btn.classList.add('busy'); btn.disabled = true; }
    try {
      const res = await onSubmit(form, formData(form), { close, error: showError });
      if (res !== false) close();
    } catch (err) {
      showError(err instanceof AppError ? err.message : friendly(err));
    } finally {
      if (btn && btn.isConnected) { btn.classList.remove('busy'); btn.disabled = false; }
    }
  });
  function showError(m) {
    errBox.textContent = m;
    errBox.classList.add('show');
    errBox.scrollIntoView({ block: 'nearest' });
  }
  dlg.showModal();
  const first = form.querySelector('[autofocus], input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select');
  if (first && !('noAutofocus' in (first.dataset || {}))) setTimeout(() => first.focus(), 30);
  if (onMount) onMount(dlg, { close, error: showError });
  startChronos();
  return { el: dlg, close, error: showError };
}

export function confirmBox({ title, text, confirm = 'Confirmer', danger = false, icon: ic = 'alert' }) {
  return new Promise((resolve) => {
    let ok = false;
    openModal({
      title,
      icon: ic,
      body: html`<p class="muted">${text}</p>`,
      submit: confirm,
      danger,
      onSubmit: () => { ok = true; },
      onClose: () => resolve(ok),
    });
  });
}

// Lit un formulaire en objet (cases à cocher -> booléens, data-num -> nombres)
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') { out[el.name] = el.checked; continue; }
    if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; continue; }
    let v = el.value;
    if (el.dataset.num !== undefined) v = v === '' ? null : Number(String(v).replace(/\s/g, '').replace(',', '.'));
    else if (typeof v === 'string') v = v.trim();
    out[el.name] = v;
  }
  return out;
}

// ───────────────────────── Montage des pages ─────────────────────────
// Branche les gestionnaires data-act (clic), data-change (changement) et data-input (saisie)
export function bind(root, handlers) {
  root.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const fn = handlers[t.dataset.act];
    if (fn) { ev.preventDefault(); fn(t, ev); }
  });
  root.addEventListener('change', (ev) => {
    const t = ev.target.closest('[data-change]');
    if (!t || !root.contains(t)) return;
    const fn = handlers[t.dataset.change];
    if (fn) fn(t, ev);
  });
  root.addEventListener('input', (ev) => {
    const t = ev.target.closest('[data-input]');
    if (!t || !root.contains(t)) return;
    const fn = handlers[t.dataset.input];
    if (fn) fn(t, ev);
  });
  root.addEventListener('submit', (ev) => {
    const f = ev.target.closest('form[data-form]');
    if (!f || !root.contains(f)) return;
    ev.preventDefault();
    const fn = handlers[`form:${f.dataset.form}`];
    if (fn) fn(f, formData(f), ev);
  });
}

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export const go = (hash) => {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
};

// Identifiant tapé → identifiant enregistré : « Reika Gambe » devient « reika.gambe »
// (accents retirés, espaces remplacés par un point, minuscules)
export const normalizeLogin = (u) => String(u || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
export const usernameToEmail = (u) => `${normalizeLogin(u)}@${CONFIG.domain}`;
