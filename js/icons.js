// Icônes au trait (24×24) et illustrations (ressources, coffre, médailles).
import { raw } from './core.js';

const P = {
  camp: '<path d="M2.5 20.5h19"/><path d="M12 3.5 3.8 20.5"/><path d="M12 3.5l8.2 17"/><path d="M8.8 20.5 12 13.5l3.2 7"/>',
  compass: '<circle cx="12" cy="12" r="8.75"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/>',
  locker: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 12h14M10 7.5h4M10 16.5h4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-6 6.5-6s5.9 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.4 14.6c1.7.9 2.8 2.9 3.1 5.4"/>',
  crate: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/><path d="m7.7 5.3 8.5 4.5"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6"/><path d="M5 12v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  key: '<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 9-9M16 7l2.5 2.5M13.5 9.5l2 2"/>',
  book: '<path d="M12 6.5C10.3 5 7.9 4.5 3.5 4.5v14c4.4 0 6.8.5 8.5 2 1.7-1.5 4.1-2 8.5-2v-14c-4.4 0-6.8.5-8.5 2z"/><path d="M12 6.5v14"/>',
  chart: '<path d="M3 20.5h18"/><rect x="5" y="11" width="3" height="7" rx="1"/><rect x="10.5" y="5.5" width="3" height="12.5" rx="1"/><rect x="16" y="13.5" width="3" height="4.5" rx="1"/>',
  crown: '<path d="M3.5 8 7.5 12l4.5-7 4.5 7 4-4-1.8 10.5H5.3z"/><path d="M5.5 21h13"/>',
  bell: '<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  'chev-r': '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  'chev-l': '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  'chev-d': '<path d="m5.5 9.5 6.5 6.5 6.5-6.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5"/>',
  logout: '<path d="M15 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3"/><path d="M10.5 16.5 6 12l4.5-4.5M6 12h10"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4 3.8-6.5 7.5-6.5s6.7 2.5 7.5 6.5"/>',
  'user-plus': '<circle cx="10" cy="8" r="3.8"/><path d="M3 20c.7-3.7 3.5-6 7-6 1.6 0 3 .5 4.2 1.3M18.5 14v6M15.5 17h6"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  edit: '<path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4.5 7h15M10 11v6M14 11v6"/><path d="M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7"/><path d="M9 7V4.5h6V7"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.6" cy="8.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.4" cy="15.4" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.4" cy="8.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.6" cy="15.4" r="1.2" fill="currentColor" stroke="none"/>',
  chest: '<path d="M3.5 10.5h17v8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M3.5 10.5V9a5 5 0 0 1 5-5h7a5 5 0 0 1 5 5v1.5"/><rect x="10" y="9" width="4" height="4.5" rx="1"/><path d="M8.5 4.3v6.2M15.5 4.3v6.2"/>',
  sparkle: '<path d="M12 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5z"/><path d="M18.5 15.5c.3 1.8 1 2.6 2.8 2.8-1.8.3-2.6 1-2.8 2.8-.3-1.8-1-2.6-2.8-2.8 1.8-.3 2.6-1 2.8-2.8z"/>',
  flag: '<path d="M5 21V4M5 4.5h11.5l-2 4 2 4H5"/>',
  'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
  'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
  'arrow-r': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.3"/>',
  feather: '<path d="M20 4c-7 0-12 4.5-13 12.5L5 20"/><path d="M20 4c0 7-4.5 12-12.5 13"/><path d="M8.5 15.5 14 10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  glyph: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M12 8.6l2.6 3.4-2.6 3.4-2.6-3.4z"/>',
  binoculars: '<circle cx="6.5" cy="15.5" r="3.6"/><circle cx="17.5" cy="15.5" r="3.6"/><path d="M10.1 15.5h3.8M4.2 12.6 6.4 5h3.3l.6 7.4M19.8 12.6 17.6 5h-3.3l-.6 7.4"/>',
  mountain: '<path d="M2.5 19.5 9 8l3.5 6 2.5-4 6.5 9.5z"/><path d="M7.4 10.8 9 12.2l1.7-1.4"/>',
  scroll: '<path d="M8 3.5h10.5a2 2 0 0 1 2 2V7h-4.5"/><path d="M16 5.5v13a2 2 0 0 1-2 2H6a2.5 2.5 0 0 1 0-5h7.5"/><path d="M8 3.5a2 2 0 0 0-2 2v10"/><path d="M9.5 9h4M9.5 12.5h4"/>',
  question: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.6M12 17v.3"/>',
  hourglass: '<path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 4 4.5 5.5 4.5 8.5s-4.5 4.5-4.5 8.5M16.5 3.5c0 4-4.5 5.5-4.5 8.5s4.5 4.5 4.5 8.5"/>',
  trophy: '<path d="M8 4.5h8v5a4 4 0 0 1-8 0z"/><path d="M8 6.5H4.5a3 3 0 0 0 3.6 4.2M16 6.5h3.5a3 3 0 0 1-3.6 4.2M12 13.5V17M8.5 20.5h7M9.6 20.5l.4-3.5h4l.4 3.5"/>',
  shield: '<path d="M12 3.5 5 6v5.5c0 4.5 3 7.7 7 9 4-1.3 7-4.5 7-9V6z"/>',
  receipt: '<path d="M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.5-1.5 1.5-2-1.5L6 20.5z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
  tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>',
  wallet: '<path d="M4 7.5h15a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 19 20H5.5A2 2 0 0 1 3.5 18V6a2 2 0 0 1 2-2H16"/><path d="M16.5 13.75h.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5S9.7 5.9 12 3.5z"/>',
  inbox: '<path d="M3.5 13.5 6 5h12l2.5 8.5v5A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M3.5 13.5h5l1 2h5l1-2h5"/>',
  megaphone: '<path d="M3.5 10v4h3l9 5V5l-9 5z"/><path d="M18.5 9a3.5 3.5 0 0 1 0 6M7 14l1.5 5.5"/>',
  activity: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  pinned: '<path d="M9 3.5h6l-1 5 3.5 3.5h-11L10 8.5z"/><path d="M12 12v8.5"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  play: '<path d="M7.5 4.8v14.4L19 12z"/>',
  back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  archive: '<rect x="3.5" y="4" width="17" height="4.5" rx="1"/><path d="M5 8.5v10A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-10M10 12.5h4"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  gem: '<path d="M6.5 4h11l3.5 5-9 11L3 9z"/><path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5"/>',
  list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12M4 6.5h.5M4 12h.5M4 17.5h.5"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.3 3.6-8 .6 1.6 1.6 2.7 2.7 3.2C11.5 7 12.6 4.6 14.8 3c-.2 2.6.6 4.4 2 6.2 1.3 1.6 2.2 3.4 2.2 5.6 0 3.6-3.1 6.2-7 6.2z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
  column: '<path d="M5 20.5h14M6.5 17.5h11M7.5 6.5h9M6 3.5h12l-1.5 3h-9z"/><path d="M8.7 6.5v11M12 6.5v11M15.3 6.5v11"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15"/>',
  pulse: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
  scale: '<path d="M12 4v16M7.5 20.5h9M5 7.5h14M5 7.5 2.5 13a2.8 2.8 0 0 0 5 0zM19 7.5 16.5 13a2.8 2.8 0 0 0 5 0z"/>',
  quill: '<path d="M20 4c-7 0-12 4.5-13 12.5L5 20"/><path d="M20 4c0 7-4.5 12-12.5 13"/><path d="M8.5 15.5 14 10"/>',
  dot: '<circle cx="12" cy="12" r="3" fill="currentColor"/>',
};

const STAR = '<path d="m12 3.2 2.65 5.4 5.95.86-4.3 4.2 1.02 5.92L12 16.8l-5.32 2.8 1.02-5.93-4.3-4.19 5.95-.87z"/>';

export function icon(name, cls = 'ico') {
  const body = P[name] || P.dot;
  return raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`);
}

export function star(on = true) {
  return raw(`<svg class="${on ? '' : 'off'}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${STAR}</svg>`);
}

export function stars(n, cls = '') {
  const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  let s = '';
  for (let i = 1; i <= 5; i++) s += String(star(i <= v));
  return raw(`<span class="stars ${cls}" role="img" aria-label="${v} sur 5">${s}</span>`);
}

export const BRANCH_ICON = { arcanes: 'glyph', vestiges: 'feather', rayonnement: 'sun', exploration: 'binoculars' };
export const branchIcon = (id, cls = 'ico') => icon(BRANCH_ICON[id] || 'gem', cls);

// Grand emblème de branche, cerclé
export function branchEmblem(id) {
  const body = P[BRANCH_ICON[id] || 'gem'];
  return raw(`<svg class="emblem" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="32" cy="32" r="30" stroke-width="1"/><circle cx="32" cy="32" r="25" stroke-width=".6" stroke-dasharray="1.5 3"/>
    <g transform="translate(14 14) scale(1.5)" stroke-width="1.1">${body}</g></svg>`);
}

// ───────────────────────── Dégradés partagés ─────────────────────────
// Un seul <svg> de définitions, inséré une fois dans la page (jamais en display:none).
export function defsSprite() {
  return raw(`<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="ra-ch" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4ecff"/><stop offset=".45" stop-color="#6fb0ff"/><stop offset="1" stop-color="#4b3fd6"/></linearGradient>
    <linearGradient id="ra-ch2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef7ff"/><stop offset="1" stop-color="#9fcbff"/></linearGradient>
    <radialGradient id="ra-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8fc4ff" stop-opacity=".7"/><stop offset="1" stop-color="#8fc4ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="ra-fe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a8580"/><stop offset=".6" stop-color="#55504b"/><stop offset="1" stop-color="#36322e"/></linearGradient>
    <linearGradient id="ra-ti" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f6fb"/><stop offset=".5" stop-color="#a9bccd"/><stop offset="1" stop-color="#5f7387"/></linearGradient>
    <linearGradient id="ra-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#f0c35a"/><stop offset="1" stop-color="#b07a1f"/></linearGradient>
    <linearGradient id="ra-co" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4541"/><stop offset="1" stop-color="#151311"/></linearGradient>
    <linearGradient id="ra-re" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".55" stop-color="#e08a1e"/><stop offset="1" stop-color="#9a4a0b"/></linearGradient>
    <linearGradient id="ra-bo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b07a4a"/><stop offset="1" stop-color="#6e4526"/></linearGradient>
    <linearGradient id="ra-bo2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d2a4"/><stop offset="1" stop-color="#c99a62"/></linearGradient>
    <linearGradient id="ra-lfe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a958f"/><stop offset="1" stop-color="#4b4743"/></linearGradient>
    <linearGradient id="ra-lti" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3ebf3"/><stop offset="1" stop-color="#7f94a8"/></linearGradient>
    <linearGradient id="ra-lor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdc7d"/><stop offset="1" stop-color="#c08a26"/></linearGradient>
    <linearGradient id="ra-pe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6b47c"/><stop offset=".55" stop-color="#b37440"/><stop offset="1" stop-color="#6f4122"/></linearGradient>
    <linearGradient id="ra-cu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd2ad"/><stop offset=".45" stop-color="#e2864b"/><stop offset="1" stop-color="#8a3a17"/></linearGradient>
    <linearGradient id="ra-sac" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6cb98"/><stop offset=".55" stop-color="#b48a55"/><stop offset="1" stop-color="#76532f"/></linearGradient>
    <linearGradient id="ra-bp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a80bd"/><stop offset=".55" stop-color="#2b5189"/><stop offset="1" stop-color="#1b3561"/></linearGradient>
    <linearGradient id="ra-bp2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a5288"/><stop offset=".4" stop-color="#7aa8dc"/><stop offset="1" stop-color="#1d3a66"/></linearGradient>
    <linearGradient id="ra-pa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4e4bd"/><stop offset=".6" stop-color="#dcbc82"/><stop offset="1" stop-color="#b78d4e"/></linearGradient>
    <linearGradient id="ra-pa2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9803f"/><stop offset=".4" stop-color="#ecd29c"/><stop offset="1" stop-color="#8f6630"/></linearGradient>
    <linearGradient id="ra-t1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8d3cd"/><stop offset="1" stop-color="#6f6a65"/></linearGradient>
    <linearGradient id="ra-t2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8c99a"/><stop offset=".5" stop-color="#c47f45"/><stop offset="1" stop-color="#7d4318"/></linearGradient>
    <linearGradient id="ra-t3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c6d2dd"/><stop offset="1" stop-color="#7f93a7"/></linearGradient>
    <linearGradient id="ra-t4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2bd"/><stop offset=".5" stop-color="#ebc157"/><stop offset="1" stop-color="#a8741c"/></linearGradient>
    <linearGradient id="ra-t5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0d4ff"/><stop offset=".5" stop-color="#8f72f2"/><stop offset="1" stop-color="#4b3fd6"/></linearGradient>
    <linearGradient id="ra-ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a77a48"/><stop offset="1" stop-color="#6b4a2b"/></linearGradient>
    <linearGradient id="ch-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a33"/><stop offset="1" stop-color="#4e301b"/></linearGradient>
    <linearGradient id="ch-wood2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c6a3e"/><stop offset="1" stop-color="#5d3920"/></linearGradient>
    <linearGradient id="ch-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".5" stop-color="#e2bd6b"/><stop offset="1" stop-color="#9a7230"/></linearGradient>
    <radialGradient id="ch-shine" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="md-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".5" stop-color="#e2bd6b"/><stop offset="1" stop-color="#a8792f"/></linearGradient>
    <linearGradient id="md-rib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b2a3f"/><stop offset="1" stop-color="#5a1726"/></linearGradient>
    <linearGradient id="lk-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a3f35"/><stop offset="1" stop-color="#241d17"/></linearGradient>
  </defs></svg>`);
}

// ───────────────────────── Ressources ─────────────────────────
// Lingot vu de trois quarts : face avant, dessus (avec le poinçon) et bout droit.
const ingot = ({ front, top, side, edge, stamp, extra = '' }) => `<ellipse cx="23.5" cy="38.8" rx="20" ry="3.2" fill="#000" opacity=".3"/>
    <path d="M4 36.5h30l-4-13H9z" fill="${front}"/>
    <path d="M9 23.5h21l5.5-5H14.5z" fill="${top}"/>
    <path d="M34 36.5l9-8-7.5-10-5.5 5z" fill="${side}"/>
    <path d="M14.9 22.25h12l2.7-2.5h-12z" fill="none" stroke="${stamp}" stroke-width="1" stroke-linejoin="round"/>
    <path d="M9.6 23.5h19.8" stroke="${edge}" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>
    <path d="M12 35.5h3.5l2.6-11H15z" fill="#fff" opacity=".14"/>
    <path d="M4.6 36.5h28.8" stroke="#000" stroke-width="1" stroke-linecap="round" opacity=".18"/>${extra}`;

const RES = {
  chakra: `<ellipse cx="24" cy="25" rx="20" ry="16" fill="url(#ra-glow)"/>
    <ellipse cx="24" cy="39" rx="15" ry="3.2" fill="#000" opacity=".3"/>
    <path d="M7 33.5 13.5 21h21L41 33.5z" fill="url(#ra-ch)"/>
    <path d="M13.5 21h21l-3.2-5.2H16.7z" fill="url(#ra-ch2)"/>
    <path d="M7 33.5h34l-1.6 3H8.6z" fill="#3a2fb0"/>
    <path d="M19.5 27.6c1.4-2.8 6-3 7.4-.3 1.2 2.4-1.3 4.6-3.8 3.4-1.7-.8-1.5-2.9 0-3.1" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>
    <path d="M15.4 20.4 17 17.2" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
    <circle cx="36" cy="12" r="1.4" fill="#cfe6ff"/><circle cx="11" cy="15" r="1" fill="#cfe6ff" opacity=".8"/>`,
  fer: `<ellipse cx="24" cy="39.5" rx="15" ry="3" fill="#000" opacity=".3"/>
    <path d="M9 30.5 12.5 17 22 10.5 33.5 13l5.5 10.5-3 11.5-15 3.5z" fill="url(#ra-fe)"/>
    <path d="M22 10.5 33.5 13l-7.5 7-11-1.5z" fill="#9d9690" opacity=".55"/>
    <path d="M26 20l13 3.5M15 18.5l-6 12M26 20l-5 18" stroke="#2a2623" stroke-width="1" opacity=".55"/>
    <circle cx="19" cy="26" r="2.2" fill="#b4542b"/><circle cx="30" cy="28.5" r="1.7" fill="#c8643a"/>
    <circle cx="24" cy="32.5" r="1.3" fill="#a34a25"/><circle cx="31.5" cy="19.5" r="1.2" fill="#c8643a"/>
    <circle cx="15" cy="23" r="1" fill="#d4774a"/>`,
  titane: `<ellipse cx="24" cy="40" rx="14" ry="3" fill="#000" opacity=".3"/>
    <path d="M16 38 11 22l7-12 5 14z" fill="url(#ra-ti)"/>
    <path d="M23 24 18 10l9-4 5 16z" fill="#dfe8f1"/>
    <path d="M23 24 32 22l6 9-6 7H16z" fill="url(#ra-ti)"/>
    <path d="M27 6l5 16 6 9" fill="none" stroke="#6b7f93" stroke-width="1"/>
    <path d="M18 10l5 14 9-2" fill="none" stroke="#ffffff" stroke-width="1" opacity=".7"/>
    <path d="M13.5 22.5 18 12" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>`,
  or: `<ellipse cx="24" cy="38.5" rx="15" ry="3.2" fill="#000" opacity=".3"/>
    <path d="M10 28.5c-1.5-6 2.5-11.5 8-13 2-3.5 7.5-4.5 11-2 5.5.5 9 5.5 8 11 2 4-1 9.5-6 10-4 3-11 3-15 .5-3.5.2-6-3-6-6.5z" fill="url(#ra-or)"/>
    <path d="M17 18.5c2-2.5 6-3.5 9-2.3" fill="none" stroke="#fffbe6" stroke-width="2" stroke-linecap="round" opacity=".9"/>
    <circle cx="30" cy="22" r="1.6" fill="#fff6d0"/>
    <path d="M14 30c3 2 7 2.5 10 1.5M27 31.5c2.5-.5 5-2 6-4.5" fill="none" stroke="#9a6a17" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
    <path d="M37 9.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#fff3c4"/>`,
  charbon: `<ellipse cx="24" cy="39.5" rx="16" ry="3" fill="#000" opacity=".35"/>
    <path d="M6 33l3-9 8-4 7 3 1 10-9 4z" fill="url(#ra-co)"/>
    <path d="M22 26l5-10 9-2 6 7-2 10-11 4z" fill="url(#ra-co)"/>
    <path d="M27 16l9-2 6 7-8 1z" fill="#57514b" opacity=".8"/>
    <path d="M9 24l8-4 7 3-8 2z" fill="#57514b" opacity=".8"/>
    <path d="M30 27.5c1.5-1 3-.5 3.5 1M14 30c1-1 2.6-.8 3.2.4" fill="none" stroke="#ff8a3d" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="33" cy="22" r="1" fill="#ffb067"/>`,
  resine: `<ellipse cx="24" cy="40.5" rx="11" ry="2.6" fill="#000" opacity=".3"/>
    <path d="M24 5c4.5 7 12 14.5 12 22.5a12 12 0 0 1-24 0C12 19.5 19.5 12 24 5z" fill="url(#ra-re)"/>
    <path d="M24 5c4.5 7 12 14.5 12 22.5a12 12 0 0 1-6.5 10.7C33 34 33 25 24 5z" fill="#8a3f08" opacity=".35"/>
    <path d="M18 23c.5-3.5 2.5-7 4.5-9.5" fill="none" stroke="#fff3d1" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
    <circle cx="19" cy="30" r="1.6" fill="#ffe7b0" opacity=".85"/>
    <path d="M27 31c-1 1.8-2.6 2.8-4.5 3" fill="none" stroke="#5c2a05" stroke-width="1" stroke-linecap="round" opacity=".5"/>`,
  bois: `<ellipse cx="24" cy="40" rx="17" ry="3" fill="#000" opacity=".3"/>
    <path d="M6 33.5 30 24l4 8.5-24 9.5z" fill="url(#ra-bo)"/>
    <ellipse cx="32" cy="28.2" rx="4.6" ry="4.6" transform="rotate(-22 32 28.2)" fill="url(#ra-bo2)" stroke="#8a5a33" stroke-width="1"/>
    <circle cx="32" cy="28.2" r="2.4" fill="none" stroke="#a8743f" stroke-width=".9"/>
    <path d="M10 22 34 12.5l4 8.5-24 9.5z" fill="url(#ra-bo)"/>
    <ellipse cx="36" cy="16.7" rx="4.6" ry="4.6" transform="rotate(-22 36 16.7)" fill="url(#ra-bo2)" stroke="#8a5a33" stroke-width="1"/>
    <circle cx="36" cy="16.7" r="2.4" fill="none" stroke="#a8743f" stroke-width=".9"/>
    <path d="M14 26.5l14-5.5M10 37l12-4.7" stroke="#4e301b" stroke-width="1" stroke-linecap="round" opacity=".6"/>
    <path d="M22 13.5l2.5 3" stroke="#6e8a3a" stroke-width="1.6" stroke-linecap="round"/><path d="M24.5 16.5c1.5-1.4 3.4-1.4 4.4-.4-1.4 1.2-3 1.3-4.4.4z" fill="#7da046"/>`,
  'lingot-fer': ingot({ front: 'url(#ra-lfe)', top: '#bdb7b0', side: '#3a3632', edge: '#ddd7cf', stamp: '#77716b' }),
  'lingot-titane': ingot({ front: 'url(#ra-lti)', top: '#f5f8fb', side: '#5d7186', edge: '#ffffff', stamp: '#9fb3c6',
    extra: '<path d="M37.2 23.2l2.6 3.4" stroke="#e9f2fb" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>' }),
  'lingot-or': ingot({ front: 'url(#ra-lor)', top: '#fff0b5', side: '#9a6a17', edge: '#fffbe6', stamp: '#d8a540',
    extra: '<path d="M40 6.5l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1z" fill="#fff3c4"/><circle cx="35.5" cy="12.5" r="1" fill="#fff3c4" opacity=".8"/>' }),
  // Peau tannée, étendue à plat
  peau: `<ellipse cx="24" cy="41" rx="15" ry="2.6" fill="#000" opacity=".3"/>
    <path d="M24 6.5c1.8 0 3 .5 3.3 1.7l.7 2.3c1.8.3 3.6.1 5-.5l4.5-3.2c1.3-.4 2.1.8 1.5 2L35.5 14c.9 3.5 1.1 7 .5 10-.4 2.5-.8 4-1 4.6l4 3.4c.8 1 0 3.4-1.2 3l-5.3-2.5c-1.5 1.1-2.9 2.1-3.7 2.7l-3.4 4.4c-.5 1-2.3 1-2.8 0l-3.4-4.4c-.8-.6-2.2-1.6-3.7-2.7L10.2 35c-1.2.4-2-2-1.2-3l4-3.4c-.2-.6-.6-2.1-1-4.6-.6-3-.4-6.5.5-10L9 8.8c-.6-1.2.2-2.4 1.5-2l4.5 3.2c1.4.6 3.2.8 5 .5l.7-2.3c.3-1.2 1.5-1.7 3.3-1.7z" fill="url(#ra-pe)"/>
    <ellipse cx="24" cy="23.5" rx="8" ry="10" fill="#6f4122" opacity=".22"/>
    <path d="M24 12v22" stroke="#5b3318" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>
    <path d="M17.5 17.5c-1 2.2-1.3 4.6-1 7" fill="none" stroke="#f6d2a2" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>
    <path d="M28 16.5l1.8.6M29 21.5l1.8.4M28.6 26.5l1.7.2" stroke="#5b3318" stroke-width="1" stroke-linecap="round" opacity=".5"/>`,
  // Minerai de cuivre, avec des taches de vert-de-gris
  cuivre: `<ellipse cx="24" cy="39.5" rx="16" ry="3" fill="#000" opacity=".3"/>
    <path d="M8 31l3-12 8-7 11-1 8 6 2 11-5 8-15 2z" fill="url(#ra-cu)"/>
    <path d="M11 19l8-7 11-1 8 6-11 4z" fill="#ffe0c6" opacity=".45"/>
    <path d="M27 21l11-4 2 11-5 8z" fill="#7a3011" opacity=".35"/>
    <path d="M27 21l-4 16.5M11 19l16 2" stroke="#6e2a0e" stroke-width="1" opacity=".45"/>
    <path d="M13 26.5c1.6-1.4 3.8-1.2 4.6.4.7 1.6-1 3.2-2.9 2.8-1.6-.3-2.6-1.9-1.7-3.2z" fill="#3fa58a"/>
    <circle cx="31" cy="28.5" r="1.7" fill="#58c0a0"/><circle cx="21" cy="32.5" r="1.2" fill="#3a957d"/>
    <circle cx="33.5" cy="19.5" r="1" fill="#6fd0b0"/>
    <path d="M14.5 18.5l5-4.5" stroke="#fff4e8" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>`,
  // Sac de voleur : toile nouée par une corde, avec une boucle pour le porter
  sac: `<ellipse cx="24" cy="41" rx="14.5" ry="2.8" fill="#000" opacity=".32"/>
    <path d="M21.2 13.6c-1.4-6.4 7-6.4 5.6 0" fill="none" stroke="#d8b679" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M18.6 19c-5.6 2.4-9.6 7.6-9.2 13.4.3 4.6 4.6 7.4 14.6 7.4s14.3-2.8 14.6-7.4c.4-5.8-3.6-11-9.2-13.4z" fill="url(#ra-sac)"/>
    <path d="M16.6 11.8c2.2 1.7 4.6 2.2 7.4 2.2s5.2-.5 7.4-2.2l-1.6 5.6c-1.6 1-10 1-11.6 0z" fill="#c9a46c"/>
    <path d="M18 17.2c2.2 1.2 9.8 1.2 12 0l.4 2.4c-2.4 1.4-10.4 1.4-12.8 0z" fill="#e3c98f"/>
    <path d="M19.6 17.8l1 2M22.6 18.3l.8 2M25.6 18.3l.8 2M28.6 17.8l.8 1.8" stroke="#8c6a3a" stroke-width=".9" stroke-linecap="round"/>
    <path d="M20 21.5c-2 4.6-2.6 9.4-1.6 14M28 21.5c2 4.6 2.6 9.4 1.6 14" fill="none" stroke="#6b4a29" stroke-width="1.1" stroke-linecap="round" opacity=".45"/>
    <path d="M13.2 27c-1 2.6-1 5 .2 7" fill="none" stroke="#f6e3bb" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
    <path d="M30.6 19.4c3.4 1.6 5.4 4.6 5.8 8.4" fill="none" stroke="#5b3a1f" stroke-width="2" stroke-linecap="round"/>
    <rect x="25.5" y="29" width="7" height="6" rx="1" transform="rotate(-8 29 32)" fill="#8f6a3e" stroke="#e3c98f" stroke-width=".8" stroke-dasharray="1.2 1"/>`,
  generic: `<ellipse cx="24" cy="40" rx="15" ry="3" fill="#000" opacity=".3"/>
    <rect x="9" y="13" width="30" height="25" rx="2.5" fill="url(#ra-ge)"/>
    <path d="M9 21.5h30M9 29.5h30" stroke="#4a321d" stroke-width="1.2"/>
    <path d="M9 13l30 25M39 13 9 38" stroke="#4a321d" stroke-width="1.2" opacity=".5"/>
    <rect x="9" y="13" width="30" height="25" rx="2.5" fill="none" stroke="#c79a62" stroke-width="1.2"/>`,
};
// ───────────────────────── Plans ─────────────────────────
// Clé d'icône : plan-<pièce>-t<tier> (ex. plan-botte-t3). Le dessin de la pièce est tracé sur un plan
// roulé (papier bleu, parchemin pour le plan ancien) et le sceau de couleur porte le tier.
const PLAN_GLYPH = {
  botte: '<path d="M8.5 3.5h6v9l5 2.3c1.2.55 1.8 1.5 1.8 2.8v2.4H6.3v-4.8l2.2-2.7z"/><path d="M8.5 6.6h6M6.3 17.9h15"/><path d="M12.4 8.9l2.1.5M12.4 10.9l2.1.5" opacity=".7"/>',
  gant: '<path d="M7.6 21v-6.4l-2.9-3.1a1.15 1.15 0 0 1 1.7-1.6l1.7 1.7V5.2a.95.95 0 0 1 1.9 0v5.3V4a.95.95 0 0 1 1.9 0v6.5V4.8a.95.95 0 0 1 1.9 0v5.9V6.6a.95.95 0 0 1 1.9 0v8.2c0 2.1-.9 3.7-2.2 4.7V21z"/><path d="M7.6 18.4h5.9"/>',
  haut: '<path d="M8.5 3.5 4.5 5.4 2.8 11.2l3.1 1.1.9-3.2v11.4h10.4V9.1l.9 3.2 3.1-1.1-1.7-5.8-4-1.9c-.6 1.5-1.9 2.5-3.5 2.5S9.1 5 8.5 3.5z"/><path d="M12 6v14.5M6.8 16.3h10.4" opacity=".7"/>',
  bas: '<path d="M6.2 3.5h11.6l1.4 17h-4.6l-2.3-10.6h-.6l-2.3 10.6H4.8z"/><path d="M6.1 6.3h11.8M12 6.3v3.6" opacity=".8"/>',
  bague: '<circle cx="12" cy="14.4" r="5.8"/><circle cx="12" cy="14.4" r="3.9" opacity=".6"/><path d="M9.6 8.8 10.8 6.1h2.4l1.2 2.7L12 10.4z"/><path d="M18 3.6l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="currentColor" stroke="none"/>',
  collier: '<path d="M4.5 4.2c.4 6.2 3.6 9.9 7.5 9.9s7.1-3.7 7.5-9.9" stroke-dasharray="1.7 1.3"/><path d="M12 14.1v1.7"/><path d="M12 15.8l2.6 2.8-2.6 3.2-2.6-3.2z"/>',
  boucle: '<path d="M10.2 5.4a1.9 1.9 0 1 1 2.8 1.7c-.7.4-1 .8-1 1.5"/><circle cx="12" cy="13.2" r="4.5"/><path d="M12 17.7v1.1"/><path d="M12 18.8l1.7 1.9-1.7 2.2-1.7-2.2z"/>',
  ancien: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="5.3" stroke-dasharray="1.2 1.5"/><path d="M12 3.8v16.4M3.8 12h16.4" opacity=".45"/><path d="M12 6.9l4.4 7.6H7.6z"/><circle cx="12" cy="12.1" r="1.1" fill="currentColor" stroke="none"/>',
  plan: '<circle cx="12" cy="4.9" r="1.6"/><path d="M11.3 6.4 7 20.2M12.7 6.4 17 20.2M8.7 15.2h6.6"/><path d="M5 18.4a8 8 0 0 0 14 0" opacity=".55"/>',
};
const TIER_INK = { 1: '#2a2622', 2: '#3b1d08', 3: '#22303d', 4: '#4a3208', 5: '#ffffff' };
const planSeal = (t) => `<circle cx="37.4" cy="36.6" r="6.7" fill="url(#ra-t${Math.min(5, Math.max(1, t))})" stroke="#000" stroke-opacity=".4" stroke-width=".8"/>
    <circle cx="37.4" cy="36.6" r="5" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".6"/>
    <text x="37.4" y="38.95" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-size="6.6" font-weight="700" letter-spacing="-.2" fill="${TIER_INK[Math.min(5, Math.max(1, t))]}">T${t}</text>`;
function planArt(piece, tier) {
  const old = piece === 'ancien';
  const glyph = PLAN_GLYPH[piece] || PLAN_GLYPH.plan;
  const at = tier ? 'translate(14.3 11.6) scale(.85)' : 'translate(15.3 12.8) scale(.85)';
  const sheet = old
    ? `<path d="M11 7.5h27.2l1.3 3.1-1.1 3.4 1.2 3.6-1 3.3 1.1 3.9-1.2 3.4 1 3.2-.9 3.6H11z" fill="url(#ra-pa)"/>
      <circle cx="31.5" cy="14.5" r="3.6" fill="#8a5a2b" opacity=".13"/><circle cx="18" cy="31" r="2.6" fill="#8a5a2b" opacity=".1"/>
      <rect x="6.5" y="6" width="6" height="34" rx="3" fill="url(#ra-pa2)"/>
      <ellipse cx="9.5" cy="6.6" rx="2.9" ry="1.2" fill="#f6e4bb"/>`
    : `<path d="M11 7.5h27.5a1.5 1.5 0 0 1 1.5 1.5v28.5a1.5 1.5 0 0 1-1.5 1.5H11z" fill="url(#ra-bp)"/>
      <path d="M16 8v30.5M21 8v30.5M26 8v30.5M31 8v30.5M36 8v30.5M11.5 13h28M11.5 18h28M11.5 23h28M11.5 28h28M11.5 33h28" stroke="#cfe3ff" stroke-width=".5" opacity=".16"/>
      <rect x="13.6" y="10" width="24" height="26.5" rx="1" fill="none" stroke="#cfe3ff" stroke-width=".7" opacity=".4"/>
      <rect x="6.5" y="6" width="6" height="34" rx="3" fill="url(#ra-bp2)"/>
      <ellipse cx="9.5" cy="6.6" rx="2.9" ry="1.2" fill="#a9cbf0"/>`;
  const ink = old ? '#5d3a1a' : '#eef6ff';
  return `<ellipse cx="24" cy="41.6" rx="17" ry="2.8" fill="#000" opacity=".3"/>
    <g transform="rotate(-4 24 24)">${sheet}
      <path d="M8.3 9v28" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".35"/>
      <g transform="${at}" fill="${ink}" fill-opacity="${old ? '.08' : '.12'}" stroke="${ink}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" style="color:${ink}">${glyph}</g>
    </g>${tier ? planSeal(tier) : ''}`;
}
const PLAN_ART = new Map();
const planKey = (key) => /^plan(?:-([a-z]+))?(?:-t([1-9]))?$/.exec(String(key || ''));

export const RESOURCE_ICONS = [
  ['chakra', 'Chakra métal'], ['fer', 'Minerai'], ['titane', 'Titane'], ['or', 'Or'],
  ['lingot-fer', 'Lingot de fer'], ['lingot-titane', 'Lingot de titane'], ['lingot-or', "Lingot d'or"],
  ['charbon', 'Charbon'], ['resine', 'Résine'], ['bois', 'Bois'], ['peau', 'Peau'], ['cuivre', 'Cuivre'], ['sac', 'Sac'],
  ['plan-ancien', 'Plan ancien'], ['plan-botte', 'Plan de botte'], ['plan-gant', 'Plan de gant'], ['plan-haut', 'Plan de haut'],
  ['plan-bas', 'Plan de bas'], ['plan-bague', 'Plan de bague'], ['plan-collier', 'Plan de collier'], ['plan-boucle', 'Plan de boucle'],
  ['plan', 'Autre plan'],
  ['generic', 'Caisse'],
];
// Icône de plan sans le tier (plan-botte-t3 → plan-botte), pour le choix d'icône
export const planBase = (key) => String(key || '').replace(/-t[1-9]$/, '');
export function resArt(key, cls = 'res-art') {
  let body = RES[key];
  if (!body) {
    const m = planKey(key);
    if (m) {
      if (!PLAN_ART.has(key)) PLAN_ART.set(key, planArt(m[1] || 'plan', m[2] ? Number(m[2]) : 0));
      body = PLAN_ART.get(key);
    }
  }
  return raw(`<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${body || RES.generic}</svg>`);
}

// ───────────────────────── Coffre (expédition du jour) ─────────────────────────
export function chestArt(open = false) {
  const lid = open
    ? `<g><path d="M30 64 40 22c1-4 4-6 8-6h72c4 0 7 2 8 6l10 42z" fill="url(#ch-wood2)" opacity=".95" transform="translate(0 -8) skewX(-4)"/>
         <path d="M33 56 41 24h86l8 32" fill="none" stroke="url(#ch-gold)" stroke-width="4" transform="translate(0 -8) skewX(-4)"/></g>
       <ellipse cx="84" cy="70" rx="58" ry="20" fill="url(#ch-shine)"/>
       <g fill="url(#ch-gold)"><ellipse cx="66" cy="72" rx="9" ry="3.6"/><ellipse cx="84" cy="69" rx="9" ry="3.6"/><ellipse cx="102" cy="72" rx="9" ry="3.6"/><ellipse cx="75" cy="66" rx="8" ry="3.2"/><ellipse cx="94" cy="65.5" rx="8" ry="3.2"/></g>
       <path d="M84 40l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill="#fff3c4"/>
       <path d="M118 46l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z" fill="#fff3c4" opacity=".85"/>`
    : `<path d="M22 74V58c0-18 14-30 32-30h60c18 0 32 12 32 30v16z" fill="url(#ch-wood2)"/>
       <path d="M22 66h124" stroke="#3b2414" stroke-width="2" opacity=".6"/>
       <path d="M52 29v45M116 29v45" stroke="url(#ch-gold)" stroke-width="7"/>
       <path d="M22 58c0-18 14-30 32-30h60c18 0 32 12 32 30" fill="none" stroke="url(#ch-gold)" stroke-width="4"/>`;
  return raw(`<svg class="chest-art${open ? ' open' : ''}" viewBox="0 0 168 150" aria-hidden="true" focusable="false">
    <ellipse cx="84" cy="138" rx="66" ry="8" fill="#000" opacity=".4"/>
    ${lid}
    <rect x="22" y="74" width="124" height="60" rx="6" fill="url(#ch-wood)"/>
    <path d="M22 96h124M22 116h124" stroke="#2f1c10" stroke-width="2" opacity=".5"/>
    <path d="M52 74v60M116 74v60" stroke="url(#ch-gold)" stroke-width="7"/>
    <rect x="22" y="74" width="124" height="60" rx="6" fill="none" stroke="url(#ch-gold)" stroke-width="4"/>
    <rect x="72" y="70" width="24" height="28" rx="4" fill="url(#ch-gold)" stroke="#6b4a17" stroke-width="1.5"/>
    <circle cx="84" cy="81" r="3.6" fill="#2a1a08"/><path d="M84 83v8" stroke="#2a1a08" stroke-width="3" stroke-linecap="round"/>
    <circle cx="30" cy="126" r="2" fill="#ffe7a3"/><circle cx="138" cy="126" r="2" fill="#ffe7a3"/>
    <circle cx="30" cy="82" r="2" fill="#ffe7a3"/><circle cx="138" cy="82" r="2" fill="#ffe7a3"/>
  </svg>`);
}

export function coinsArt() {
  return raw(`<svg class="coins" viewBox="0 0 200 150" aria-hidden="true" focusable="false">
    <g fill="url(#ch-gold)" stroke="#7a5418" stroke-width="1.5">
      <ellipse cx="70" cy="128" rx="44" ry="13"/><ellipse cx="70" cy="116" rx="44" ry="13"/><ellipse cx="70" cy="104" rx="44" ry="13"/>
      <ellipse cx="70" cy="92" rx="44" ry="13"/><ellipse cx="140" cy="130" rx="40" ry="12"/><ellipse cx="140" cy="119" rx="40" ry="12"/>
      <ellipse cx="140" cy="108" rx="40" ry="12"/><ellipse cx="110" cy="70" rx="38" ry="12" transform="rotate(-12 110 70)"/>
    </g>
    <ellipse cx="70" cy="92" rx="30" ry="7" fill="none" stroke="#fff3c4" stroke-width="1.5" opacity=".6"/>
  </svg>`);
}

export function lockerArt() {
  return raw(`<svg class="locker-door" viewBox="0 0 92 110" aria-hidden="true" focusable="false">
    <rect x="6" y="4" width="80" height="102" rx="8" fill="url(#lk-metal)" stroke="#5a4a3b" stroke-width="2"/>
    <rect x="14" y="12" width="64" height="86" rx="5" fill="none" stroke="#e2bd6b" stroke-opacity=".35" stroke-width="1.5"/>
    <path d="M26 24h40M26 30h40M26 36h40" stroke="#e2bd6b" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>
    <rect x="62" y="52" width="8" height="18" rx="3" fill="url(#ch-gold)"/>
    <rect x="30" y="80" width="32" height="10" rx="2" fill="#120d0a" stroke="#e2bd6b" stroke-opacity=".35"/>
  </svg>`);
}

export function ornament() {
  return raw(`<svg viewBox="0 0 120 14" aria-hidden="true"><path d="M0 7h46M74 7h46" stroke="currentColor" stroke-width="1"/><path d="M60 1.5 65.5 7 60 12.5 54.5 7z" fill="currentColor"/><circle cx="50" cy="7" r="1.6" fill="currentColor"/><circle cx="70" cy="7" r="1.6" fill="currentColor"/></svg>`);
}

// Médaille : disque doré + ruban + icône
export function medalArt(iconName, ribbon = '#8b2a3f') {
  const body = P[iconName] || P.sparkle;
  return raw(`<svg class="m-art" viewBox="0 0 54 54" aria-hidden="true" focusable="false">
    <path d="M17 2h9l4 16h-9zM37 2h-9l-4 16h9z" fill="${ribbon}" opacity=".9"/>
    <circle cx="27" cy="33" r="18" fill="url(#md-gold)" stroke="#7a5418" stroke-width="1.5"/>
    <circle cx="27" cy="33" r="13.5" fill="none" stroke="#fff3c4" stroke-opacity=".55" stroke-width="1" stroke-dasharray="1.4 2.2"/>
    <g transform="translate(18 24) scale(.75)" fill="none" stroke="#3a2608" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body}</g>
  </svg>`);
}

// ───────────────────────── Sceau des en-têtes de page ─────────────────────────
// Médaillon au trait : lunette graduée, anneau pointillé et l'icône de la page au centre.
let TICKS = '';
for (let i = 0; i < 48; i++) {
  const a = (i * 7.5 * Math.PI) / 180;
  const r1 = i % 6 === 0 ? 47 : 51;
  const p = (r) => `${(60 + r * Math.sin(a)).toFixed(1)} ${(60 - r * Math.cos(a)).toFixed(1)}`;
  TICKS += `M${p(r1)}L${p(55)}`;
}
export function sealArt(name = 'compass') {
  const body = P[name] || P.compass;
  return raw(`<svg class="seal-art" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <circle cx="60" cy="60" r="58" stroke-width="1"/>
    <g class="sa-ring"><path d="${TICKS}" stroke-width="1"/><circle cx="60" cy="60" r="43" stroke-width=".8" stroke-dasharray="1.4 3.6"/></g>
    <circle cx="60" cy="60" r="36.5" stroke-width=".9" opacity=".7"/>
    <path d="M60 1.5l3 6h-6zM60 118.5l3-6h-6zM1.5 60l6 3v-6zM118.5 60l-6 3v-6z" fill="currentColor" stroke="none"/>
    <g class="sa-ico" transform="translate(42 42) scale(1.5)" stroke-width="1.1">${body}</g>
  </svg>`);
}

// ───────────────────────── Scène de nuit ─────────────────────────
// Le chantier de la section : lune, montagnes, colonnes et torii en ruine, fouille quadrillée,
// lanterne, échelle, pelle et tente. Dessin 800 × 520, la lumière vient de la lanterne à gauche.
let STARS = '';
{
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 58; i++) {
    const x = 800 * (0.12 + 0.88 * rnd() ** 0.75);
    const y = 10 + 270 * rnd() ** 1.25;
    const r = 0.5 + rnd() * 1.1;
    const o = (0.22 + rnd() * 0.6).toFixed(2);
    STARS += i % 11 === 0
      ? `<path d="M${x.toFixed(1)} ${(y - 3.2).toFixed(1)}l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z" opacity="${o}"/>`
      : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${o}"/>`;
  }
}
export function sceneArt(fit = 'xMidYMax meet') {
  return raw(`<svg class="scene-art" viewBox="0 0 800 520" preserveAspectRatio="${fit}" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="sc-moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f6e7c4" stop-opacity=".24"/><stop offset="1" stop-color="#f6e7c4" stop-opacity="0"/></radialGradient>
    <radialGradient id="sc-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc277" stop-opacity=".46"/><stop offset=".32" stop-color="#ff9a3c" stop-opacity=".16"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <linearGradient id="sc-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e231c"/><stop offset="1" stop-color="#18120e"/></linearGradient>
    <linearGradient id="sc-mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1612"/><stop offset="1" stop-color="#110d0a"/></linearGradient>
    <linearGradient id="sc-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#100b08"/><stop offset="1" stop-color="#090605"/></linearGradient>
    <radialGradient id="sc-pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb862" stop-opacity=".16"/><stop offset="1" stop-color="#ffb862" stop-opacity="0"/></radialGradient>
    <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d98b45" stop-opacity="0"/><stop offset=".75" stop-color="#d98b45" stop-opacity=".09"/><stop offset="1" stop-color="#d98b45" stop-opacity="0"/></linearGradient>
  </defs>
  <rect y="190" width="800" height="190" fill="url(#sc-sky)"/>
  <g fill="#f4ead6">${STARS}</g>
  <circle cx="650" cy="96" r="112" fill="url(#sc-moon)"/>
  <circle cx="650" cy="96" r="25" fill="#f3e4c2"/>
  <circle cx="641" cy="88" r="5.2" fill="#d9c59c" opacity=".55"/><circle cx="660" cy="104" r="3.6" fill="#d9c59c" opacity=".5"/><circle cx="656" cy="84" r="2.2" fill="#d9c59c" opacity=".45"/><circle cx="645" cy="107" r="1.8" fill="#d9c59c" opacity=".4"/>
  <path d="M0 352 46 330l46 12 58-40 54 22 48-26 60 22 50-30 58 24 52-12 60 26 70-34 50 20 50-26 60 28 38-14V520H0z" fill="url(#sc-far)"/>
  <path d="M150 302l54 22M252 298l60 22M362 290l58 24M602 294l50 20M702 288l60 28" fill="none" stroke="#f3e2bd" stroke-opacity=".1" stroke-width="1.3"/>
  <path d="M0 412c80-18 140-30 210-22s120 15 190 9 120-26 190-28 130 14 210 10v139H0z" fill="url(#sc-mid)"/>
  <g fill="#0f0b09">
    <rect x="140" y="330" width="14" height="60"/><rect x="135" y="325" width="24" height="7" rx="1"/><rect x="136" y="387" width="22" height="5" rx="1"/>
    <path d="M172 393v-37l4-5 3 4 4-7 3 6v39z"/>
    <rect x="204" y="377" width="14" height="16"/>
    <rect x="226" y="384" width="30" height="11" rx="2" transform="rotate(-7 241 389)"/>
  </g>
  <path d="M154 333v57M186 358v34M218 379v13" stroke="#f3e2bd" stroke-opacity=".15" stroke-width="1.4"/>
  <g transform="rotate(-3 597 372)">
    <g fill="#0f0b09">
      <path d="M545 296q52 12 104 0l-2 9q-50 12-100 0z"/>
      <rect x="555" y="313" width="84" height="6" rx="1"/>
      <rect x="594" y="304" width="6" height="10"/>
      <rect x="570" y="301" width="7" height="72"/><rect x="617" y="301" width="7" height="72"/>
    </g>
    <path d="M624 302v70M577 302v70M645 297l2 8" stroke="#f3e2bd" stroke-opacity=".16" stroke-width="1.2"/>
  </g>
  <path d="M0 470c120-18 220-24 330-18s140 10 230 4 160-16 240-10v74H0z" fill="url(#sc-near)"/>
  <path d="M690 451l40-47 42 47z" fill="#130e0b"/>
  <path d="M721 451l9-27 9 27z" fill="#ffb862" opacity=".42"/>
  <path d="M730 404l42 47" stroke="#f3e2bd" stroke-opacity=".12" stroke-width="1.2"/>
  <circle cx="344" cy="404" r="165" fill="url(#sc-lamp)"/>
  <ellipse cx="380" cy="470" rx="190" ry="30" fill="url(#sc-pool)"/>
  <path d="M358 459l164-2-14 46-136 2z" fill="#050302"/>
  <path d="M522 457l-14 46-9-1 13-44z" fill="#4c3119"/>
  <path d="M400 459v45M440 458v45M480 458v45M365 481h151" stroke="#e2bd6b" stroke-opacity=".38" stroke-width="1"/>
  <g fill="#a47c4a"><rect x="355" y="452" width="3" height="8" rx="1"/><rect x="520" y="450" width="3" height="8" rx="1"/><rect x="398" y="451" width="3" height="7" rx="1"/><rect x="438" y="450" width="3" height="7" rx="1"/><rect x="478" y="450" width="3" height="7" rx="1"/></g>
  <path d="M466 506l20-66M480 506l20-66" stroke="#5e412a" stroke-width="3" stroke-linecap="round"/>
  <path d="M470 492h14M474 478h14M478 464h14M482 450h14" stroke="#5e412a" stroke-width="2"/>
  <path d="M466 506l20-66" stroke="#e0a764" stroke-opacity=".35" stroke-width="1"/>
  <path d="M528 461q38-31 78 0z" fill="#1a120d"/>
  <path d="M528 461q18-16 34-20" fill="none" stroke="#d29a55" stroke-opacity=".38" stroke-width="1.5"/>
  <path d="M567 446l25-50" stroke="#6b4a2c" stroke-width="3" stroke-linecap="round"/>
  <path d="M586 397l11 5" stroke="#6b4a2c" stroke-width="3" stroke-linecap="round"/>
  <path d="M556 452l12-14 9 6-11 14z" fill="#8f8a84"/>
  <rect x="612" y="438" width="34" height="24" rx="2" fill="#24190f"/>
  <path d="M612 446h34M612 454h34" stroke="#110b07" stroke-width="1.5"/>
  <path d="M612.8 439v22" stroke="#d29a55" stroke-opacity=".38" stroke-width="1.5"/>
  <path d="M330 473v-85h15" fill="none" stroke="#2c1f15" stroke-width="3" stroke-linecap="round"/>
  <path d="M344 388v6" stroke="#2c1f15" stroke-width="1.5"/>
  <rect x="337" y="394" width="14" height="18" rx="3" fill="#ffd08a" stroke="#3b2a1a" stroke-width="2"/>
  <path d="M335 394h18M337 412h14" stroke="#3b2a1a" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="344" cy="403" r="3.2" fill="#fff5da"/>
</svg>`);
}
