// Démarrage, coquille (menu, barre du haut), navigation, notifications, temps réel.
import {
  sb, state, html, raw, join, toast, go, rpc, q, isGerance, inBranch, fmtRel, debounce, modalOpen, friendly,
  AppError, bind, branchById, wishesOf, branchesOf, syncClock, startChronos,
} from './core.js';
import { icon, defsSprite, ornament } from './icons.js';
import { avatar, openLaunchModal, loading, errorView, roleLabel, safeColor } from './ui.js';
import { introReady, whenIntroDone, animateIn, initLantern } from './fx.js';

// Le site a démarré : index.html ne recharge plus la page sur une erreur de module.
window.ARCHEO_STARTED = true;

const app = document.getElementById('app');
document.body.insertAdjacentHTML('afterbegin', String(defsSprite()));

const UUID = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
const ROUTES = [
  { re: /^\/qg$/, page: 'dashboard', title: 'Quartier général', nav: 'qg' },
  { re: /^\/expeditions$/, page: 'expeditions', title: 'Expéditions', nav: 'expeditions' },
  { re: new RegExp(`^/expedition/${UUID}$`), page: 'expedition', title: 'Expédition', nav: 'expeditions', parent: ['Expéditions', '#/expeditions'] },
  { re: /^\/planning$/, page: 'planning', title: 'Planning', nav: 'planning' },
  { re: /^\/casier$/, page: 'locker', title: 'Mon casier', nav: 'casier' },
  { re: new RegExp(`^/casier/${UUID}$`), page: 'locker', title: 'Casier', nav: 'membres', parent: ['Membres', '#/membres'] },
  { re: /^\/membres$/, page: 'members', title: 'Membres', nav: 'membres' },
  { re: /^\/demandes$/, page: 'requests', title: 'Demandes', nav: 'demandes' },
  { re: /^\/nouveautes$/, page: 'news', title: 'Nouveautés', nav: 'nouveautes' },
  { re: /^\/entrepot$/, page: 'stock', title: 'Entrepôt', nav: 'entrepot' },
  { re: /^\/tresorerie$/, page: 'treasury', title: 'Trésorerie', nav: 'tresorerie' },
  { re: /^\/atlas$/, page: 'atlas', title: 'Atlas des lieux', nav: 'atlas' },
  { re: /^\/codex$/, page: 'codex', title: 'Énigmes et épreuves', nav: 'codex' },
  { re: /^\/archives$/, page: 'archives', title: 'Archives', nav: 'archives' },
  { re: new RegExp(`^/archives/ecrire(?:/${UUID})?$`), page: 'chronicle-edit', title: 'Écrire une chronique', nav: 'archives', parent: ['Archives', '#/archives'] },
  { re: new RegExp(`^/archives/${UUID}$`), page: 'chronicle', title: 'Chronique', nav: 'archives', parent: ['Archives', '#/archives'] },
  { re: /^\/branche\/(arcanes|vestiges|rayonnement|exploration)$/, page: 'branch', title: 'Branche', nav: (m) => `b-${m[1]}` },
  { re: /^\/stats$/, page: 'stats', title: 'Statistiques', nav: 'stats' },
  { re: /^\/gerance(?:\/(inscriptions|membres|roles|paie|tresorerie|ressources|parametres|journal|systeme))?$/, page: 'admin', title: 'Gérance', nav: 'gerance' },
  { re: /^\/profil$/, page: 'profile', title: 'Mon profil', nav: '' },
];

let view = null;
let navToken = 0;
let current = null;
let channel = null;
let timers = [];
let stalePill = null;

// ───────────────────────── Mises à jour du site ─────────────────────────
// Un onglet ouvert avant une mise en ligne garde en mémoire les fichiers qu'il a déjà chargés.
// S'il charge ensuite une page de la nouvelle version, les deux versions ne s'accordent pas
// (« does not provide an export named … ») : on recharge alors tout le site, une fois.
const BUILT_AT = Date.parse(document.lastModified);
const MODULE_ERROR = /dynamically imported module|Importing a module script failed|does not provide an export|import not found|Importing binding name|indirect export/i;
let updateWaiting = false;

function reloadForUpdate() {
  if (navigator.onLine === false) return false;
  try {
    if (Date.now() - (Number(sessionStorage.getItem('archeo:update')) || 0) < 60000) return false;
    sessionStorage.setItem('archeo:update', String(Date.now()));
  } catch { return false; }
  location.reload();
  return true;
}

async function loadPage(name) {
  try {
    return await import(`./pages/${name}.js`);
  } catch (e) {
    if (!(e && (e.name === 'SyntaxError' || MODULE_ERROR.test(String(e.message))))) throw e;
    if (reloadForUpdate()) return new Promise(() => {});
    const err = new AppError(navigator.onLine === false
      ? 'La connexion a coupé pendant le chargement de la page. Vérifie ta connexion, puis recharge la page.'
      : "Le site vient d'être mis à jour. Recharge la page pour continuer.");
    err.reload = true;
    throw err;
  }
}

// La page d'accueil porte la date de la mise en ligne : si le serveur en a une plus récente,
// la prochaine navigation recharge le site au lieu de mélanger les versions.
async function checkForUpdate() {
  if (updateWaiting || Number.isNaN(BUILT_AT) || navigator.onLine === false) return;
  try {
    const res = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' });
    const at = Date.parse(res.headers.get('last-modified') || '');
    if (res.ok && at - BUILT_AT >= 1000) updateWaiting = true;
  } catch { /* hors ligne : on réessaiera */ }
}
setInterval(() => { if (document.visibilityState === 'visible') checkForUpdate(); }, 5 * 60 * 1000);
window.addEventListener('pageshow', (e) => { if (e.persisted) checkForUpdate(); });

// ───────────────────────── Démarrage ─────────────────────────
async function boot() {
  const { data } = await sb.auth.getSession();
  state.session = data.session;
  sb.auth.onAuthStateChange((event, session) => {
    state.session = session;
    if (event === 'SIGNED_OUT') setTimeout(() => showAuth(), 0);
  });
  if (!state.session) return showAuth();
  return enter();
}

// Profil et réglages ; l'heure du serveur qui vient avec cale les chronos des expéditions.
async function fetchMe() {
  const sentAt = Date.now();
  const me = await rpc('get_me');
  if (me && me.now) syncClock(me.now, sentAt, Date.now());
  return me;
}

export async function enter() {
  let me;
  try {
    me = await fetchMe();
  } catch (e) {
    return showFatal(e instanceof AppError ? e.message : friendly(e));
  }
  if (!me) {
    return showStatus({
      title: 'Profil introuvable',
      text: "Ce compte existe dans Supabase mais n'a pas de profil. Il a sans doute été créé avant l'installation de la base. Demande à la Gérance de le supprimer dans Supabase (Authentication → Users), puis recrée-le.",
    });
  }
  applyMe(me);
  if (state.me.status !== 'actif') return showMemberStatus();
  mountShell();
  startLive();
  // L'animation d'ouverture s'efface quand la première page est prête
  route().then(introReady, introReady).then(showNewsOnce);
  return undefined;
}

// Nouveautés : la fenêtre s'ouvre une seule fois à l'arrivée sur le site, après l'animation d'ouverture,
// s'il y a des nouveautés pas encore vues. Une fois fermée, elles comptent comme lues.
let newsShownFor = null;
function showNewsOnce() {
  const me = state.me;
  if (!me || !state.newsUnseen || newsShownFor === me.id) return;
  newsShownFor = me.id;
  if (location.hash.startsWith('#/nouveautes')) return;
  whenIntroDone(() => setTimeout(() => {
    if (!document.getElementById('shell')) return;
    import('./pages/news.js')
      .then((m) => m.openNewsWindow({ onSeen: () => { state.newsUnseen = 0; updateBadges(); } }))
      .catch(() => { /* elle s'ouvrira à la prochaine arrivée */ });
  }, 450));
}

function applyMe(me) {
  state.me = me.profile;
  state.settings = me.settings;
  state.branches = me.branches || [];
  state.unread = Number(me.unread || 0);
  state.pending = Number(me.pending || 0);
  state.toClose = Number(me.to_close || 0);
  state.toValidate = Number(me.to_validate || 0);
  state.newsUnseen = Number(me.news_unseen || 0);
  state.canManageStock = !!me.can_manage_stock;
  document.title = state.settings?.section_name || 'Section Archéologique';
}

async function refreshMe() {
  try {
    const me = await fetchMe();
    if (!me) return;
    const sign = (p) => `${p.role}|${branchesOf(p).join(',')}|${p.status}|${p.display_name}|${p.avatar_hue}|${p.grade || ''}`;
    const before = state.me ? sign(state.me) : '';
    applyMe(me);
    const after = sign(state.me);
    if (state.me.status !== 'actif') { stopLive(); showMemberStatus(); return; }
    if (before !== after && document.getElementById('shell')) { mountShell(); route(); return; }
    updateBadges();
  } catch { /* réseau : on réessaiera */ }
}
export { refreshMe };

function showFatal(message, { reload = false } = {}) {
  app.innerHTML = String(html`<div class="status-screen"><div class="status-card">
    <img src="assets/emblem.svg" alt="">
    <h1>${reload ? 'Chargement impossible' : 'Connexion impossible'}</h1>
    <p>${message}</p>
    <div class="actions">
      <button class="btn btn-gold" data-act="retry">${icon('refresh')}${reload ? 'Recharger la page' : 'Réessayer'}</button>
      <button class="btn btn-ghost" data-act="logout">${icon('logout')}Se déconnecter</button>
    </div></div></div>`);
  bind(app.firstElementChild, { retry: () => (reload ? location.reload() : enter()), logout: () => logout() });
  animateIn(app.querySelector('.status-card'));
  introReady();
}

function showStatus({ title, text, extra, poll }) {
  app.innerHTML = String(html`<div class="status-screen"><div class="status-card">
    <img src="assets/emblem.svg" alt="">
    <h1>${title}</h1>
    <p>${text}</p>
    ${extra || ''}
    <div class="actions">
      <button class="btn btn-outline" data-act="retry">${icon('refresh')}Actualiser</button>
      <button class="btn btn-ghost" data-act="logout">${icon('logout')}Se déconnecter</button>
    </div></div></div>`);
  bind(app.firstElementChild, { retry: () => enter(), logout: () => logout() });
  animateIn(app.querySelector('.status-card'));
  introReady();
  if (poll) {
    const t = setInterval(async () => {
      if (!document.body.contains(app.firstElementChild) || !state.session) { clearInterval(t); return; }
      try {
        const me = await fetchMe();
        if (me && me.profile.status === 'actif') { clearInterval(t); toast('Ton inscription est validée. Bienvenue dans la section !'); enter(); }
      } catch { /* on réessaie */ }
    }, 20000);
    timers.push(t);
  }
}

function showMemberStatus() {
  const p = state.me;
  const wishes = wishesOf(p).map(branchById).filter(Boolean);
  if (p.status === 'en_attente') {
    showStatus({
      title: 'Inscription envoyée',
      text: `Bienvenue, ${p.display_name}. Le chef d'une branche que tu as choisie, ou la Gérance, doit valider ton inscription. Cette page s'ouvrira toute seule dès que ce sera fait.`,
      extra: wishes.length ? html`<div class="wish-line"><span class="small muted">${wishes.length > 1 ? 'Branches souhaitées' : 'Branche souhaitée'}</span>
        ${join(wishes, (b) => html`<span class="branch-chip" style="--c:${safeColor(b.color)}"><i class="gem"></i>${b.name}</span>`)}</div>` : '',
      poll: true,
    });
  } else if (p.status === 'refuse') {
    showStatus({ title: 'Inscription refusée', text: "Ton inscription n'a pas été validée. Tu peux contacter la Gérance en jeu pour en parler." });
  } else if (p.status === 'suspendu') {
    showStatus({ title: 'Compte suspendu', text: "Ton accès au registre est suspendu par la Gérance. Contacte-la en jeu pour en savoir plus." });
  } else {
    showStatus({ title: 'Ancien membre', text: "Ton compte est archivé comme ancien membre : ton casier reste dans le registre, mais l'accès est fermé." });
  }
}

async function showAuth() {
  stopLive();
  state.me = null;
  let mod;
  try {
    mod = await loadPage('auth');
  } catch (e) {
    showFatal(e instanceof AppError ? e.message : friendly(e), { reload: true });
    return;
  }
  try {
    await mod.renderAuth(app, { onLoggedIn: () => enter() });
    animateIn(app.querySelector('.auth-art'), { max: 8 });
    animateIn(app.querySelector('.auth-side'), { max: 2 });
  } finally {
    introReady();
  }
}

export async function logout() {
  stopLive();
  try { await sb.auth.signOut(); } catch { /* hors ligne */ }
  state.session = null;
  state.me = null;
  if (location.hash !== '#/qg') history.replaceState(null, '', '#/qg');
  showAuth();
}

// ───────────────────────── Coquille ─────────────────────────
function navLink(href, key, ic, label, badge = '') {
  return html`<a href="${href}" data-nav="${key}">${icon(ic)}<span>${label}</span>${badge}</a>`;
}

function mountShell() {
  const me = state.me;
  const s = state.settings || {};
  app.innerHTML = String(html`<div class="shell" id="shell">
    <aside class="sidebar" id="sidebar" aria-label="Menu">
      <a class="brand" href="#/qg">
        <img src="assets/emblem.svg" alt="">
        <div style="min-width:0"><div class="brand-name">${s.section_name || 'Section Archéologique'}</div><div class="brand-sub">Registre de la section</div></div>
      </a>
      <nav class="nav">
        ${navLink('#/qg', 'qg', 'camp', 'Quartier général')}
        ${navLink('#/expeditions', 'expeditions', 'compass', 'Expéditions', raw('<span class="count" data-badge="toClose" hidden></span>'))}
        ${navLink('#/planning', 'planning', 'calendar', 'Planning')}
        ${navLink('#/casier', 'casier', 'locker', 'Mon casier')}
        ${navLink('#/membres', 'membres', 'users', 'Membres')}
        ${navLink('#/demandes', 'demandes', 'swap', 'Demandes', raw('<span class="count" data-badge="toValidate" hidden></span>'))}
        ${navLink('#/nouveautes', 'nouveautes', 'sparkle', 'Nouveautés', raw('<span class="count" data-badge="newsUnseen" hidden></span>'))}
      </nav>
      <div class="nav-label">Richesses</div>
      <nav class="nav">
        ${navLink('#/entrepot', 'entrepot', 'crate', 'Entrepôt')}
        ${navLink('#/tresorerie', 'tresorerie', 'coins', 'Trésorerie')}
      </nav>
      <div class="nav-label">Savoir</div>
      <nav class="nav">
        ${navLink('#/atlas', 'atlas', 'map', 'Atlas des lieux')}
        ${navLink('#/codex', 'codex', 'key', 'Énigmes et épreuves')}
        ${navLink('#/archives', 'archives', 'book', 'Archives')}
        ${navLink('#/stats', 'stats', 'chart', 'Statistiques')}
      </nav>
      <div class="nav-label">Branches</div>
      <nav class="nav">
        ${join(state.branches, (b) => {
          const ok = inBranch(b.id);
          return html`<a href="#/branche/${b.id}" data-nav="b-${b.id}" class="${ok ? '' : 'locked'}" style="--c:${safeColor(b.color)}"${raw(ok ? '' : ' title="Réservée aux membres de la branche"')}>
            <i class="gem"></i><span>${b.name}</span>${ok ? (branchesOf(me).includes(b.id) ? html`<span class="count soft">la tienne</span>` : '') : icon('lock', 'lock')}</a>`;
        })}
      </nav>
      ${isGerance() ? html`<div class="nav-label">Direction</div>
      <nav class="nav">${navLink('#/gerance', 'gerance', 'crown', 'Gérance', raw('<span class="count" data-badge="pending" hidden></span>'))}</nav>` : ''}
      <div class="side-foot">
        <div class="me-card">
          <a href="#/profil" class="row grow" style="min-width:0">${avatar(me, 'sm', { ring: true })}
            <span class="who"><b>${me.display_name}</b><span>${roleLabel(me)}</span></span></a>
          <button class="btn btn-ghost btn-icon btn-sm" data-act="logout" aria-label="Se déconnecter" title="Se déconnecter">${icon('logout')}</button>
        </div>
      </div>
    </aside>
    <div class="scrim" data-act="close-nav"></div>
    <div class="main">
      <header class="topbar">
        <button class="btn btn-ghost btn-icon menu-btn" data-act="open-nav" aria-label="Ouvrir le menu">${icon('menu')}</button>
        <nav class="crumbs" id="crumbs" aria-label="Fil d'Ariane"></nav>
        <div class="top-actions">
          <button class="btn btn-gold launch-btn" data-act="launch" title="Lancer une expédition">${icon('plus')}<span class="launch-label">Lancer une expédition</span></button>
          <button class="btn btn-ghost btn-icon bell" data-act="notifs" aria-label="Notifications" aria-haspopup="true">${icon('bell')}<span class="dot" data-badge="unread" hidden></span></button>
          <button class="btn btn-ghost btn-icon" data-act="me-menu" aria-label="Mon compte">${avatar(me, 'sm')}</button>
        </div>
      </header>
      <main class="view" id="view" tabindex="-1"></main>
      <footer class="colophon">
        <span class="orn">${ornament()}</span>
        <img src="assets/emblem.svg" alt="" width="30" height="30">
        <p>${s.section_name || 'Section Archéologique'}<span>Registre de la section</span></p>
      </footer>
    </div>
  </div>`);
  initLantern();
  view = document.getElementById('view');
  const shell = document.getElementById('shell');
  bind(shell, {
    logout: () => logout(),
    'open-nav': () => shell.classList.add('nav-open'),
    'close-nav': () => shell.classList.remove('nav-open'),
    launch: () => openLaunchModal(),
    notifs: (el) => toggleNotifs(el),
    'me-menu': (el) => openMeMenu(el),
  });
  shell.querySelector('#sidebar').addEventListener('click', (e) => {
    if (e.target.closest('a')) shell.classList.remove('nav-open');
  });
  updateBadges();
}

function updateBadges() {
  const set = (key, n) => {
    document.querySelectorAll(`[data-badge="${key}"]`).forEach((el) => {
      el.hidden = !n;
      el.textContent = n > 99 ? '99+' : String(n);
    });
  };
  set('unread', state.unread);
  set('pending', state.pending);
  set('toClose', state.toClose);
  set('toValidate', state.toValidate);
  set('newsUnseen', state.newsUnseen);
}

function setCrumbs(title, parent) {
  const c = document.getElementById('crumbs');
  if (!c) return;
  c.innerHTML = String(parent
    ? html`<a href="${parent[1]}">${parent[0]}</a><span class="sep">${icon('chev-r', 'ico-sm')}</span><b>${title}</b>`
    : html`<b>${title}</b>`);
}

// ───────────────────────── Navigation ─────────────────────────
function match(path) {
  for (const r of ROUTES) {
    const m = path.match(r.re);
    if (m) return { r, m };
  }
  return null;
}

async function route({ silent = false } = {}) {
  if (!view || !state.me) return;
  hideStale();
  const raw0 = location.hash.replace(/^#/, '') || '/qg';
  const [path, qs] = raw0.split('?');
  const found = match(path);
  if (!found) { history.replaceState(null, '', '#/qg'); route(); return; }
  const { r, m } = found;
  const token = ++navToken;
  const navKey = typeof r.nav === 'function' ? r.nav(m) : r.nav;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
  if (!silent) {
    setCrumbs(r.title, r.parent);
    view.innerHTML = String(loading());
  }
  const root = document.createElement('div');
  let ctx = null;
  try {
    const mod = await loadPage(r.page);
    ctx = {
      params: m.slice(1),
      query: new URLSearchParams(qs || ''),
      root,
      silent,
      setTitle: (t, parent) => { if (token === navToken) setCrumbs(t, parent || r.parent); },
      refresh: () => route({ silent: true }),
      isCurrent: () => token === navToken,
    };
    await mod.render(ctx);
  } catch (e) {
    const reload = Boolean(e && e.reload);
    root.innerHTML = String(errorView(e instanceof AppError ? e.message : friendly(e), reload ? 'Recharger la page' : true));
    bind(root, { retry: () => (reload ? location.reload() : route()) });
  }
  if (token !== navToken) return;
  const y = window.scrollY;
  view.replaceChildren(root);
  current = { page: r.page, ctx };
  startChronos();
  if (silent) window.scrollTo(0, y);
  else {
    root.classList.add('view-enter');
    animateIn(root);
    window.scrollTo(0, 0);
  }
}
export { route };

window.addEventListener('hashchange', () => {
  closeFloating();
  if (updateWaiting && reloadForUpdate()) return;
  if (state.me && state.me.status === 'actif' && view) route();
});

// ───────────────────────── Notifications ─────────────────────────
const NOTIF_ICON = {
  expedition: 'compass', depart: 'play', cloture: 'archive', annulation: 'ban', participant: 'user-plus',
  commandement: 'flag', avis: 'sparkle', salaire: 'wallet', annonce: 'megaphone', chronique: 'book',
  inscription: 'user-plus', candidature: 'user-plus', bienvenue: 'unlock', branche: 'gem', role: 'shield', logistique: 'inbox', casier: 'locker',
  demande: 'inbox', membre: 'user', stock: 'crate', planning: 'calendar', info: 'bell',
};
let floating = null;

function closeFloating() {
  if (floating) { floating.remove(); floating = null; }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && floating && !modalOpen()) closeFloating(); });
document.addEventListener('mousedown', (e) => {
  if (floating && !floating.contains(e.target) && !e.target.closest('[data-act="notifs"], [data-act="me-menu"]')) closeFloating();
});

async function toggleNotifs() {
  if (floating && floating.classList.contains('notif-panel')) { closeFloating(); return; }
  closeFloating();
  const panel = document.createElement('div');
  panel.className = 'notif-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Notifications');
  panel.innerHTML = String(html`<header><h3>Notifications</h3>
    <div class="row"><button class="btn btn-ghost btn-xs" data-act="read-all">${icon('check', 'ico-sm')}Tout marquer lu</button>
    <button class="btn btn-ghost btn-icon btn-xs" data-act="close" aria-label="Fermer">${icon('x', 'ico-sm')}</button></div></header>
    <div class="notif-list">${loading('')}</div>`);
  document.body.appendChild(panel);
  floating = panel;
  bind(panel, {
    close: () => closeFloating(),
    'read-all': async () => {
      await rpc('mark_notifications_read').catch(() => {});
      state.unread = 0;
      updateBadges();
      fillNotifs(panel);
    },
    open: async (el) => {
      const id = el.dataset.id;
      const link = el.dataset.link;
      if (el.classList.contains('unread')) {
        await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
        state.unread = Math.max(0, state.unread - 1);
        updateBadges();
      }
      closeFloating();
      if (link && link.startsWith('#/')) go(link);
    },
    del: async (el, ev) => {
      ev.stopPropagation();
      await sb.from('notifications').delete().eq('id', el.dataset.id);
      const row = el.closest('.notif');
      if (row && row.classList.contains('unread')) { state.unread = Math.max(0, state.unread - 1); updateBadges(); }
      if (row) row.remove();
    },
  });
  fillNotifs(panel);
}

async function fillNotifs(panel) {
  const list = panel.querySelector('.notif-list');
  try {
    const rows = await q(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(40));
    if (!panel.isConnected) return;
    list.innerHTML = String(rows.length ? join(rows, (n) => html`<div class="notif${n.read_at ? '' : ' unread'}" data-act="open" data-id="${n.id}" data-link="${n.link}" tabindex="0">
        <span class="n-ico">${icon(NOTIF_ICON[n.kind] || 'bell')}</span>
        <div style="min-width:0"><b>${n.title}</b>${n.body ? html`<p>${n.body}</p>` : ''}<time>${fmtRel(n.created_at)}</time></div>
        <button class="btn btn-ghost btn-icon btn-xs del" data-act="del" data-id="${n.id}" aria-label="Supprimer">${icon('x', 'ico-sm')}</button>
      </div>`) : html`<div class="empty sm"><div class="art">${icon('bell')}</div><h3>Rien de neuf</h3><p>Les nouvelles expéditions, avis et salaires arriveront ici.</p></div>`);
  } catch (e) {
    list.innerHTML = String(html`<p class="muted" style="padding:16px">${friendly(e)}</p>`);
  }
}

function openMeMenu(btn) {
  if (floating && floating.classList.contains('menu-pop')) { closeFloating(); return; }
  closeFloating();
  const r = btn.getBoundingClientRect();
  const m = document.createElement('div');
  m.className = 'menu-pop';
  m.style.top = `${r.bottom + 8}px`;
  m.style.right = `${Math.max(12, window.innerWidth - r.right)}px`;
  m.innerHTML = String(html`
    <div style="padding:10px 12px 8px">${avatar(state.me, 'md')}<div style="margin-top:8px;font-weight:700">${state.me.display_name}</div>
      <div class="xsmall faint">@${state.me.username} · ${roleLabel(state.me)}</div></div>
    <hr>
    <a href="#/casier">${icon('locker')}Mon casier</a>
    <a href="#/profil">${icon('user')}Mon profil</a>
    ${isGerance() ? html`<a href="#/gerance">${icon('crown')}Gérance</a>` : ''}
    <hr>
    <button data-act="logout">${icon('logout')}Se déconnecter</button>`);
  document.body.appendChild(m);
  floating = m;
  bind(m, { logout: () => { closeFloating(); logout(); } });
  m.addEventListener('click', (e) => { if (e.target.closest('a')) closeFloating(); });
}

// ───────────────────────── Temps réel ─────────────────────────
const LIVE_TABLES = ['expeditions', 'expedition_participants', 'expedition_loot', 'riddles', 'resources', 'treasury',
  'notifications', 'posts', 'profiles', 'supply_requests', 'planning'];

function isTyping() {
  const a = document.activeElement;
  return !!(a && view && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}

const softRefresh = debounce(() => {
  if (!view || !state.me) return;
  if (modalOpen() || isTyping() || (current && current.page === 'chronicle-edit')) { showStale(); return; }
  route({ silent: true });
}, 900);

function showStale() {
  if (stalePill) return;
  stalePill = document.createElement('button');
  stalePill.className = 'stale-pill';
  stalePill.innerHTML = String(html`${icon('refresh', 'ico-sm')}Du nouveau : actualiser la page`);
  stalePill.addEventListener('click', () => { hideStale(); route({ silent: true }); });
  document.body.appendChild(stalePill);
}
function hideStale() {
  if (stalePill) { stalePill.remove(); stalePill = null; }
}

const badgeRefresh = debounce(() => refreshMe(), 700);

function startLive() {
  stopLive();
  try {
    channel = sb.channel('archeo-live');
    for (const t of LIVE_TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, (payload) => {
        if (t === 'notifications') { badgeRefresh(); return; }
        if (t === 'profiles') {
          const row = payload.new && payload.new.id ? payload.new : payload.old;
          if (row && row.id === state.me.id) badgeRefresh();
          if (current && (current.page === 'admin' || current.page === 'members')) softRefresh();
          return;
        }
        if (t === 'expeditions' || t === 'expedition_participants') badgeRefresh();
        softRefresh();
      });
    }
    channel.subscribe();
  } catch { /* le temps réel est un bonus : la page reste utilisable */ }
  sb.rpc('touch').then(() => {}, () => {});
  timers.push(setInterval(() => refreshMe(), 60000));
  timers.push(setInterval(() => { sb.rpc('touch').then(() => {}, () => {}); }, 10 * 60000));
}

function stopLive() {
  timers.forEach((t) => clearInterval(t));
  timers = [];
  if (channel) { try { sb.removeChannel(channel); } catch { /* rien */ } channel = null; }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkForUpdate();
  if (state.me && state.me.status === 'actif') refreshMe();
});

boot().catch((e) => showFatal(friendly(e)));
