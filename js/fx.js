// Mouvements du site : fin de l'animation d'ouverture, entrée des pages en cascade,
// chiffres qui défilent, lueur de lanterne qui suit la souris sur les cartes.
// Rien ne bouge si l'appareil demande moins d'animations.

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────────────────────── Ouverture ─────────────────────────
const MIN_INTRO = 2300; // durée minimale de l'animation, en millisecondes
const intro = document.getElementById('intro');
let introDone = !intro || !intro.isConnected;
let appReady = false;
const afterIntro = [];

export function whenIntroDone(fn) {
  if (introDone) fn();
  else afterIntro.push(fn);
}

function finishIntro() {
  if (introDone) return;
  introDone = true;
  const root = document.documentElement;
  root.classList.remove('intro-on');
  root.classList.add('reveal');
  setTimeout(() => root.classList.remove('reveal'), 1400);
  afterIntro.splice(0).forEach((fn) => { try { fn(); } catch { /* sans effet sur le site */ } });
  if (intro && intro.isConnected) {
    intro.classList.add('out');
    setTimeout(() => intro.remove(), 900);
  }
}

if (!introDone) {
  const skip = () => {
    intro.classList.add('skip');
    if (appReady) finishIntro();
  };
  intro.addEventListener('pointerdown', skip);
  document.addEventListener('keydown', skip, { once: true });
}

// Le site appelle ceci dès que son premier écran est affiché (connexion, page ou message).
export function introReady() {
  if (introDone || appReady) return;
  appReady = true;
  if (!intro || !intro.isConnected) { finishIntro(); return; }
  if (intro.classList.contains('skip')) { finishIntro(); return; }
  const left = MIN_INTRO - (performance.now() - (window.__introT0 || 0));
  if (left <= 0) finishIntro();
  else setTimeout(finishIntro, left);
}

// Si le site met du temps à répondre, l'ouverture affiche « Ouverture du registre… »
if (!introDone) {
  setTimeout(() => { if (!appReady && intro.isConnected) intro.classList.add('wait'); }, MIN_INTRO + 200);
}

// ───────────────────────── Entrée des pages ─────────────────────────
// Les blocs de la page montent un par un, puis les lignes de chaque carte.
const GROUPS = '.grid, .res-grid, .stack, .stack-lg, .exp-list, .auth-branches, .org-grid, .member-grid, .place-grid';
const ROWS = '.list > li, .feed > li, .exp-list > .exp, tbody > tr, .mini-stock > a, .agenda > a, .rank > li, .tiles > .rtile';

export function animateIn(root, { max = 18 } = {}) {
  if (!root || calm()) return;
  const blocks = [];
  const visit = (el, depth) => {
    for (const c of el.children) {
      if (blocks.length >= max) return;
      if (c.hidden || c.tagName === 'SCRIPT' || c.tagName === 'DIALOG' || c.tagName === 'TEMPLATE') continue;
      if (depth < 2 && c.matches(GROUPS)) visit(c, depth + 1);
      else blocks.push(c);
    }
  };
  visit(root, 0);
  blocks.forEach((b, i) => {
    const d = Math.min(i, 12) * 55;
    b.style.setProperty('--rd', `${d}ms`);
    b.classList.add('rise');
    let j = 0;
    for (const row of b.querySelectorAll(ROWS)) {
      if (j >= 8) break;
      if (row.hidden || row.closest('.rise-sm')) continue;
      row.style.setProperty('--rd', `${d + 150 + j * 40}ms`);
      row.classList.add('rise-sm');
      j += 1;
    }
  });
  whenIntroDone(() => countUp(root));
}

// ───────────────────────── Chiffres qui défilent ─────────────────────────
const NUM = /\d{1,3}(?:[\s\u00a0\u202f]\d{3})+|\d+/;

function countUp(root) {
  if (calm()) return;
  root.querySelectorAll('.stat .val, [data-count]').forEach((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !NUM.test(node.nodeValue)) node = walker.nextNode();
    if (!node) return;
    const text = node.nodeValue;
    const m = text.match(NUM);
    const after = text.slice(m.index + m[0].length);
    if (/^[.,]\d/.test(after)) return; // décimaux : on laisse tel quel
    const target = Number(m[0].replace(/\D/g, ''));
    if (!Number.isFinite(target) || target < 10) return;
    const sep = (m[0].match(/[\s\u00a0\u202f]/) || ['\u202f'])[0];
    const fmt = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
    const before = text.slice(0, m.index);
    const host = el.closest('.rise');
    const delay = host ? parseFloat(host.style.getPropertyValue('--rd')) || 0 : 0;
    const t0 = performance.now() + delay + 120;
    const dur = 1100;
    node.nodeValue = before + fmt(0) + after;
    const step = (now) => {
      if (!node.isConnected) return;
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      const e = 1 - (1 - k) ** 3;
      node.nodeValue = k >= 1 ? text : before + fmt(Math.round(target * e)) + after;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ───────────────────────── Lueur de lanterne ─────────────────────────
// Une lumière chaude suit la souris sur les cartes (ordinateurs seulement).
let lantern = false;
export function initLantern() {
  if (lantern || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  lantern = true;
  let ev = null;
  let raf = 0;
  const apply = () => {
    raf = 0;
    const el = ev && ev.target instanceof Element ? ev.target.closest('.card, .res, .exp') : null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${Math.round(ev.clientX - r.left)}px`);
    el.style.setProperty('--my', `${Math.round(ev.clientY - r.top)}px`);
  };
  document.addEventListener('pointermove', (e) => {
    ev = e;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
}
