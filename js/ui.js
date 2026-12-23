// Composants d'interface partagés entre les pages.
import {
  html, raw, join, attr, state, branchById, money, fmtDate, fmtDateTime, fmtRel, initials,
  fmtElapsed, elapsedSince, expDuration,
  TIERS, STATUS, ROLES, DANGER, openModal, confirmBox, rpc, q, sb, toast, go, busy, toLocalInput, fromLocalInput,
  inBranch, branchesOf,
} from './core.js';
import { icon, star, sealArt, ornament } from './icons.js';

export const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#e2bd6b');

export function avatar(p, size = '', opts = {}) {
  if (!p) return html`<span class="avatar ${size}" style="--h:30">?</span>`;
  const b = p.branch ? branchById(p.branch) : null;
  const ring = opts.ring && b;
  const style = `--h:${Number(p.avatar_hue) || 0}${ring ? `;--c:${safeColor(b.color)}` : ''}`;
  return html`<span class="avatar ${size}${ring ? ' ring' : ''}" style="${style}" title="${p.display_name || ''}">${initials(p.display_name || p.username)}${
    opts.crown ? html`<span class="crown">${icon('crown')}</span>` : ''}</span>`;
}

export function who(p, { sub, link = true, size = 'sm', ring = false, crown = false } = {}) {
  if (!p) return html`<span class="who-line faint">${avatar(null, size)}<span class="name">Compte supprimé</span></span>`;
  const inner = html`${avatar(p, size, { ring, crown })}<span class="grow" style="min-width:0">
      <span class="name" style="display:block">${p.display_name || p.username}</span>
      ${sub ? html`<span class="sub" style="display:block">${sub}</span>` : ''}</span>`;
  return link ? html`<a class="who-line" href="#/casier/${p.id}">${inner}</a>` : html`<span class="who-line">${inner}</span>`;
}

export function avatars(list, max = 5) {
  const arr = list || [];
  return html`<span class="avatars">${join(arr.slice(0, max), (p) => avatar(p, 'xs'))}${
    arr.length > max ? html`<span class="more">+${arr.length - max}</span>` : ''}</span>`;
}

export function branchTag(id, label) {
  const b = branchById(id);
  if (!b) return html`<span class="branch-tag faint">Sans branche</span>`;
  return html`<span class="branch-tag" style="--c:${b.color}"><i class="gem"></i>${label || b.name}</span>`;
}
export function branchChip(id) {
  const b = branchById(id);
  if (!b) return '';
  return html`<span class="branch-chip" style="--c:${b.color}"><i class="gem"></i>${b.name}</span>`;
}
// Toutes les branches d'un membre, la principale en premier
export function branchTags(p, none = 'Aucune') {
  const list = branchesOf(p);
  if (!list.length) return html`<span class="faint small">${none}</span>`;
  return html`<span class="tag-list">${join(list, (id) => branchTag(id))}</span>`;
}

export function tierBadge(tier) {
  const t = TIERS[tier] || TIERS.mineure;
  let pips = '';
  for (let i = 0; i < t.pips; i++) pips += '<i></i>';
  return html`<span class="tier tier-${tier in TIERS ? tier : 'mineure'}"><span class="pips">${raw(pips)}</span>${t.label}</span>`;
}

export function statusBadge(s) {
  return html`<span class="status st-${s}"><i class="sdot"></i>${STATUS[s] || s}</span>`;
}

export function roleTag(role) {
  if (role === 'gerance') return html`<span class="role-tag gerance">${icon('crown', 'ico-sm')}Gérance</span>`;
  if (role === 'chef') return html`<span class="role-tag chef">${icon('shield', 'ico-sm')}Chef de branche</span>`;
  return html`<span class="role-tag">Membre</span>`;
}


export function dangerMeter(n, withLabel = true) {
  const d = Math.max(1, Math.min(5, Number(n) || 1));
  return html`<span class="row" style="gap:8px"><span class="danger-meter d${d}" role="img" aria-label="Danger ${d} sur 5"><i></i><i></i><i></i><i></i><i></i></span>${
    withLabel ? html`<span class="danger-label">${DANGER[d]}</span>` : ''}</span>`;
}

export function difficulty(n) {
  const d = Math.max(1, Math.min(5, Number(n) || 1));
  let s = '';
  for (let i = 1; i <= 5; i++) s += `<i class="${i <= d ? 'on' : ''}"></i>`;
  return html`<span class="diff" role="img" aria-label="Difficulté ${d} sur 5" title="Difficulté ${d}/5">${raw(s)}</span>`;
}

// En-tête de page : sur-titre, titre, filet orné, description, et un sceau gravé de l'icône de la page en fond
export function pageHead({ eyebrow, title, desc, actions, icon: ic }) {
  return html`<header class="page-head">
    ${ic ? html`<div class="ph-seal" aria-hidden="true">${sealArt(ic)}</div>` : ''}
    <div class="titles">
      ${eyebrow ? html`<div class="eyebrow">${eyebrow}</div>` : ''}
      <h1 class="page-title">${title}</h1>
      <span class="ph-orn" aria-hidden="true">${ornament()}</span>
      ${desc ? html`<p class="page-desc">${desc}</p>` : ''}
    </div>
    ${actions ? html`<div class="page-actions">${actions}</div>` : ''}
  </header>`;
}

export function emptyState({ icon: ic = 'compass', title, text, action, small }) {
  return html`<div class="empty${small ? ' sm' : ''}"><div class="art">${icon(ic)}</div>
    ${title ? html`<h3>${title}</h3>` : ''}${text ? html`<p>${text}</p>` : ''}${action || ''}</div>`;
}

export function stat({ label, value, sub, icon: ic, hero, cls = '' }) {
  return html`<div class="card stat${hero ? ' hero' : ''} ${cls}">
    <div class="lbl">${ic ? icon(ic, 'ico-sm') : ''}${label}</div>
    <div class="val">${value}</div>
    ${sub ? html`<div class="sub">${sub}</div>` : ''}
  </div>`;
}

export const loading = (text = 'Chargement…') => html`<div class="loading"><div class="spinner"></div><span>${text}</span></div>`;

// retry : true pour le bouton « Réessayer », un texte pour un autre libellé, false pour aucun bouton.
export function errorView(message, retry = true) {
  const label = typeof retry === 'string' ? retry : 'Réessayer';
  return html`<div class="card"><div class="card-b">${emptyState({
    icon: 'alert', title: 'Impossible de charger la page', text: message,
    action: retry ? html`<button class="btn btn-outline" data-act="retry">${icon('refresh')}${label}</button>` : '',
  })}</div></div>`;
}

export function steps(status) {
  const order = ['ouverte', 'en_cours', 'terminee', 'cloturee'];
  const labels = ['Inscriptions', 'En route', 'Retour', 'Clôture'];
  const icons = ['users', 'compass', 'back', 'archive'];
  const idx = order.indexOf(status);
  return html`<div class="steps${status === 'annulee' ? ' cancelled' : ''}">${join(order, (s, i) => {
    const cls = status === 'cloturee' ? 'done' : i < idx ? 'done' : i === idx ? 'now' : '';
    return html`<div class="step ${cls}"><span class="bubble">${icon(cls === 'done' ? 'check' : icons[i])}</span><span>${labels[i]}</span></div>`;
  })}</div>`;
}

export function starInput(name, value) {
  const v = Number(value) || 0;
  let s = '';
  for (let i = 1; i <= 5; i++) {
    s += `<button type="button" class="${i <= v ? 'on' : ''}" data-star="${i}" aria-label="${i} sur 5">${star(true)}</button>`;
  }
  return html`<div class="star-input" data-stars="${name}">${raw(s)}<input type="hidden" name="${name}" value="${v || ''}"></div>`;
}
// À appeler dans une fenêtre ou une page contenant des starInput
export function wireStars(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-star]');
    if (!b) return;
    e.preventDefault();
    const box = b.closest('[data-stars]');
    const v = Number(b.dataset.star);
    const input = box.querySelector('input');
    const nv = Number(input.value) === v ? 0 : v;
    input.value = nv || '';
    box.querySelectorAll('[data-star]').forEach((x) => x.classList.toggle('on', Number(x.dataset.star) <= nv));
  });
}

// ───────────────────────── Cartes d'expédition ─────────────────────────
export function expCard(e, { showJoin = true } = {}) {
  // En cours : chrono en direct, à la seconde (voir startChronos).
  const when = e.status === 'en_cours' && e.started_at
    ? html`Sur le terrain depuis <span class="tnum" data-since="${e.started_at}">${fmtElapsed(elapsedSince(e.started_at))}</span>`
    : e.status === 'ouverte' ? (e.scheduled_at ? `Prévue le ${fmtDateTime(e.scheduled_at)}` : `Lancée ${fmtRel(e.created_at)}`)
      : e.ended_at ? `Rentrée le ${fmtDate(e.ended_at)}` : fmtDate(e.created_at);
  const canJoin = showJoin && !e.joined && (e.status === 'ouverte' || e.status === 'en_cours')
    && !(e.max_participants && e.count >= e.max_participants)
    && !(e.restricted && e.branch && state.me && !inBranch(e.branch));
  const full = e.max_participants && e.count >= e.max_participants;
  return html`<article class="exp t-${e.tier}${e.joined ? ' joined' : ''}" data-act="open-exp" data-id="${e.id}" tabindex="0" role="link" aria-label="${e.title}">
    <div class="emb">${icon(e.kind === 'quotidienne' ? 'dice' : e.tier === 'legendaire' ? 'sparkle' : 'compass')}</div>
    <div style="min-width:0">
      <div class="t"><span class="no">n°${e.num}</span><b>${e.title}</b></div>
      <div class="meta">
        ${e.location_name ? html`<span>${icon('pin', 'ico-sm')}${e.location_name}</span>` : ''}
        <span${e.status === 'en_cours' ? ' class="gold"' : ''}>${icon('clock', 'ico-sm')}${when}</span>
        ${e.duration_minutes != null && (e.status === 'terminee' || e.status === 'cloturee') ? html`<span>${icon('hourglass', 'ico-sm')}${expDuration(e)}</span>` : ''}
        ${e.branch ? branchTag(e.branch, e.restricted ? `Réservée ${branchById(e.branch)?.name || ''}` : null) : ''}
        ${e.riddles ? html`<span>${icon('key', 'ico-sm')}${e.riddles_solved}/${e.riddles} ${e.riddles > 1 ? 'énigmes' : 'énigme'}</span>` : ''}
        ${e.trials ? html`<span>${icon('flame', 'ico-sm')}${e.trials_done}/${e.trials} ${e.trials > 1 ? 'épreuves' : 'épreuve'}</span>` : ''}
        ${e.chest_opened ? html`<span class="gold">${icon('chest', 'ico-sm')}Coffre ouvert</span>` : ''}
        ${e.loot_value ? html`<span>${icon('coins', 'ico-sm')}${money(e.loot_value)}</span>` : ''}
      </div>
    </div>
    <div class="side">
      <div class="row-wrap" style="justify-content:flex-end">${tierBadge(e.tier)}${statusBadge(e.status)}</div>
      <div class="row" style="justify-content:flex-end">
        ${avatars(e.members, 5)}
        <span class="xsmall faint tnum">${e.count}${e.max_participants ? `/${e.max_participants}` : ''}</span>
        ${e.joined ? html`<span class="mine">${icon('check', 'ico-sm')}Inscrit·e</span>`
          : canJoin ? html`<button class="btn btn-gold btn-xs" data-act="join-exp" data-id="${e.id}">${icon('plus', 'ico-sm')}Je participe</button>`
            : full && e.status === 'ouverte' ? html`<span class="badge plain">Complète</span>` : ''}
      </div>
    </div>
  </article>`;
}

// Gestionnaires communs pour les cartes d'expédition
export function expHandlers(refresh) {
  return {
    'open-exp': (el, ev) => {
      if (ev.target.closest('[data-act="join-exp"], a')) return;
      go(`#/expedition/${el.dataset.id}`);
    },
    'join-exp': async (el, ev) => {
      ev.stopPropagation();
      await busy(el, async () => {
        await rpc('join_expedition', { p_id: el.dataset.id });
        toast('Inscription enregistrée : elle apparaît dans ton casier.');
        if (refresh) await refresh();
      });
    },
  };
}

// Clavier : Entrée ouvre une carte cliquable
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const el = e.target.closest && e.target.closest('[data-act="open-exp"]');
  if (el && e.target === el) el.click();
});

// ───────────────────────── Lancer / modifier une expédition ─────────────────────────
async function loadLocations() {
  try {
    return await q(sb.from('locations').select('id,name,region,danger').order('name'));
  } catch {
    return [];
  }
}

function expeditionForm(e, locations) {
  const s = state.settings || {};
  const split = (share) => {
    if (share == null) return '';
    const eco = s.economy_pct != null ? Math.max(0, Math.min(Number(s.economy_pct), 100 - Number(share))) : null;
    return `${share} % du butin aux participants${eco != null ? `, ${eco} % à l'économie` : ''}`;
  };
  const tiers = [
    ['mineure', 'Mineure', split(s.share_mineure)],
    ['majeure', 'Majeure', split(s.share_majeure)],
    ['legendaire', 'Légendaire', split(s.share_legendaire)],
  ];
  const tier = (e && e.tier) || 'mineure';
  const knownLoc = e && e.location_id;
  const freeLoc = e && !e.location_id && e.location_name;
  return html`
    <div class="form">
      <div class="field">
        <label for="f-title">Nom de l'expédition</label>
        <input class="input" id="f-title" name="title" maxlength="90" required placeholder="Ex. Fouille des ruines de l'Est" value="${(e && e.title) || ''}">
      </div>
      <div class="field">
        <span class="label">Rang</span>
        <div class="choice-grid">${join(tiers, ([v, l, sub]) => html`
          <label class="choice"><input type="radio" name="tier" value="${v}"${attr(v === tier, 'checked')}>
            <span>${tierBadge(v)}</span><span class="c-sub">${sub}</span></label>`)}
        </div>
        <span class="hint">Le rang fixe la part du butin qui revient aux participants. Une autre part va à l'économie, et la section garde le reste.</span>
      </div>
      <div class="form-row">
        <div class="field">
          <label for="f-loc">Lieu</label>
          <select class="select" id="f-loc" name="location_id">
            <option value="">Lieu non précisé</option>
            ${join(locations, (l) => html`<option value="${l.id}"${attr(knownLoc === l.id, 'selected')}>${l.name}${l.region ? ` (${l.region})` : ''}</option>`)}
            <option value="__free"${attr(freeLoc, 'selected')}>Autre lieu (saisie libre)</option>
          </select>
        </div>
        <div class="field" data-free-loc${attr(!freeLoc, 'hidden')}>
          <label for="f-locname">Nom du lieu</label>
          <input class="input" id="f-locname" name="location_name" maxlength="120" value="${freeLoc ? e.location_name : ''}" placeholder="Ex. Grotte du Nord">
        </div>
      </div>
      <div class="form-row">
        <div class="field">
          <label for="f-branch">Branche</label>
          <select class="select" id="f-branch" name="branch">
            <option value="">Toute la section</option>
            ${join(state.branches, (b) => html`<option value="${b.id}"${attr(e ? e.branch === b.id : false, 'selected')}>${b.name}</option>`)}
          </select>
        </div>
        <div class="field">
          <label for="f-max">Places (vide = illimité)</label>
          <input class="input" id="f-max" name="max" type="number" min="1" max="200" inputmode="numeric" data-num value="${(e && e.max_participants) || ''}">
        </div>
      </div>
      <label class="check"><input type="checkbox" name="restricted"${attr(e && e.restricted, 'checked')}><span><b>Réservée aux membres de la branche choisie</b><br>Les autres membres verront l'expédition sans pouvoir s'inscrire.</span></label>
      <div class="field">
        <label for="f-when">Départ prévu (facultatif)</label>
        <input class="input" id="f-when" name="scheduled_at" type="datetime-local" value="${toLocalInput(e && e.scheduled_at)}">
      </div>
      <div class="field">
        <label for="f-desc">Objectif, consignes, matériel</label>
        <textarea class="textarea" id="f-desc" name="description" maxlength="4000" placeholder="Ce qu'on cherche, qui fait quoi, ce qu'il faut emporter…">${(e && e.description) || ''}</textarea>
      </div>
    </div>`;
}

function readExpeditionForm(d) {
  const free = d.location_id === '__free';
  return {
    p_title: d.title,
    p_tier: d.tier || 'mineure',
    p_location_id: free || !d.location_id ? null : d.location_id,
    p_location_name: free ? d.location_name || '' : '',
    p_branch: d.branch || null,
    p_restricted: !!d.restricted,
    p_description: d.description || '',
    p_scheduled_at: fromLocalInput(d.scheduled_at),
    p_max: d.max ? Math.round(d.max) : null,
  };
}

function wireLocation(dlg, selector = '#f-loc') {
  const sel = dlg.querySelector(selector);
  const free = dlg.querySelector('[data-free-loc]');
  if (!sel || !free) return;
  sel.addEventListener('change', () => {
    free.hidden = sel.value !== '__free';
    if (!free.hidden) free.querySelector('input').focus();
  });
}

export async function openLaunchModal(preset = null) {
  const locations = await loadLocations();
  openModal({
    title: 'Lancer une expédition',
    icon: 'compass',
    wide: true,
    body: expeditionForm(preset, locations),
    submit: 'Lancer',
    onMount: wireLocation,
    onSubmit: async (form, d) => {
      const args = readExpeditionForm(d);
      if (!args.p_title || args.p_title.length < 2) throw new Error("Donne un nom à l'expédition.");
      if (args.p_restricted && !args.p_branch) throw new Error("Choisis la branche à qui l'expédition est réservée.");
      const id = await rpc('create_expedition', args);
      toast('Expédition lancée : toute la section a été prévenue.');
      go(`#/expedition/${id}`);
    },
  });
}

// Expédition du jour : le lieu est tiré au sort en jeu, on le note ici pour prévenir la section.
export async function openDailyLaunchModal() {
  const locations = await loadLocations();
  openModal({
    title: "Lancer l'expédition du jour",
    icon: 'compass',
    body: html`<div class="form">
      <p class="muted small">Note le lieu tiré au sort en jeu. Toute la section est prévenue et chacun peut s'inscrire.</p>
      ${locations.length ? html`<div class="field">
        <label for="d-loc">Lieu tiré au sort</label>
        <select class="select" id="d-loc" name="location_id">
          <option value="">Choisir le lieu</option>
          ${join(locations, (l) => html`<option value="${l.id}">${l.name}${l.region ? ` (${l.region})` : ''}</option>`)}
          <option value="__free">Autre lieu, pas encore dans l'Atlas</option>
        </select>
      </div>` : ''}
      <div class="field" data-free-loc${attr(locations.length > 0, 'hidden')}>
        <label for="d-locname">${locations.length ? 'Nom du lieu' : 'Lieu tiré au sort'}</label>
        <input class="input" id="d-locname" name="location_name" maxlength="120" placeholder="Ex. Temple englouti">
      </div>
      <div class="field">
        <label for="d-desc">Consignes (facultatif)</label>
        <textarea class="textarea" id="d-desc" name="description" maxlength="4000" placeholder="Heure du départ, matériel, qui mène…"></textarea>
      </div>
    </div>`,
    submit: "Lancer l'expédition du jour",
    onMount: (dlg) => wireLocation(dlg, '#d-loc'),
    onSubmit: async (form, d) => {
      const free = !locations.length || d.location_id === '__free';
      const name = String(d.location_name || '').trim();
      if (!free && !d.location_id) throw new Error('Choisis le lieu tiré au sort en jeu.');
      if (free && name.length < 2) throw new Error('Indique le lieu tiré au sort en jeu.');
      const res = await rpc('launch_daily', {
        p_location_id: free ? null : d.location_id,
        p_location_name: free ? name : '',
        p_description: d.description || '',
      });
      toast(res.existing
        ? `L'expédition du jour était déjà lancée : ${res.location_name}.`
        : `Expédition du jour lancée : ${res.location_name}. Toute la section est prévenue.`);
      go(`#/expedition/${res.id}`);
    },
  });
}

export async function openEditExpeditionModal(e, onDone) {
  const locations = await loadLocations();
  openModal({
    title: `Modifier l'expédition n°${e.num}`,
    icon: 'edit',
    wide: true,
    body: expeditionForm(e, locations),
    onMount: wireLocation,
    onSubmit: async (form, d) => {
      const a = readExpeditionForm(d);
      if (!a.p_title || a.p_title.length < 2) throw new Error("Donne un nom à l'expédition.");
      if (a.p_restricted && !a.p_branch) throw new Error("Choisis la branche à qui l'expédition est réservée.");
      await rpc('update_expedition', { p_id: e.id, ...a });
      toast('Expédition mise à jour.');
      if (onDone) await onDone();
    },
  });
}

// ───────── Énigmes et épreuves ─────────
export const RIDDLE_KINDS = {
  enigme: {
    label: 'Énigme', icon: 'key', done: 'Résolue', todo: 'Non résolue', by: 'Résolue par',
    text: "Texte de l'énigme", textPh: "Recopie l'énigme telle qu'elle était écrite",
    answer: 'Réponse', answerPh: "Laisse vide si personne n'a trouvé", reveal: 'Afficher la réponse',
    titlePh: "Ex. L'énigme du gardien", notesPh: "Indices, fausses pistes, où l'énigme était gravée…",
  },
  epreuve: {
    label: 'Épreuve', icon: 'flame', done: 'Réussie', todo: 'Pas encore réussie', by: 'Réussie par',
    text: "Description de l'épreuve", textPh: "Ce qu'il faut faire, les règles, les dangers",
    answer: 'Comment la réussir', answerPh: "La méthode qui a marché, ou laisse vide", reveal: 'Afficher la méthode',
    titlePh: 'Ex. Le pont des murmures', notesPh: 'Pièges, conseils, qui est le mieux placé pour la passer…',
  },
};
const kindOf = (r) => RIDDLE_KINDS[r && r.kind] || RIDDLE_KINDS.enigme;

export function riddleItem(r, { showPlace = true, canDelete = false } = {}) {
  const k = kindOf(r);
  const trial = r.kind === 'epreuve';
  return html`<article class="riddle${trial ? ' trial' : ''}${r.solved ? ' solved' : ''}">
    <div class="between" style="align-items:flex-start">
      <div class="row-wrap">
        <span class="badge kind ${trial ? 'k-trial' : 'k-riddle'}">${icon(k.icon, 'ico-sm')}${k.label}</span>
        ${r.solved ? html`<span class="badge good">${icon('check', 'ico-sm')}${k.done}${r.solver ? ` par ${r.solver.display_name}` : ''}</span>`
          : html`<span class="badge warn">${icon('question', 'ico-sm')}${k.todo}</span>`}
        ${difficulty(r.difficulty)}
        ${showPlace && r.location_name ? html`<span class="badge plain">${icon('pin', 'ico-sm')}${r.location_name}</span>` : ''}
        ${showPlace && r.expedition_id ? html`<a class="badge plain" href="#/expedition/${r.expedition_id}">${icon('compass', 'ico-sm')}Expédition n°${r.expedition_num}</a>` : ''}
      </div>
      <div class="row">
        ${r.can_edit ? html`<button class="btn btn-ghost btn-xs" data-act="riddle-toggle" data-id="${r.id}">${r.solved ? 'Rouvrir' : html`${icon('check', 'ico-sm')}${k.done}`}</button>
          <button class="btn btn-ghost btn-icon btn-xs" data-act="riddle-edit" data-id="${r.id}" aria-label="Modifier">${icon('edit', 'ico-sm')}</button>` : ''}
        ${canDelete ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="riddle-del" data-id="${r.id}" aria-label="Supprimer">${icon('trash', 'ico-sm')}</button>` : ''}
      </div>
    </div>
    ${r.title ? html`<h3 class="r-title">${r.title}</h3>` : ''}
    <p class="q">${r.question}</p>
    ${r.answer ? html`<div class="ans">${k.answer} : <span class="spoiler hide" data-act="reveal" data-label="${k.reveal}" tabindex="0" role="button">${r.answer}</span></div>`
      : html`<div class="ans faint">${trial ? 'Pas encore de méthode notée.' : 'Pas encore de réponse notée.'}</div>`}
    ${r.notes ? html`<p class="small muted pre">${r.notes}</p>` : ''}
    ${r.created_at ? html`<div class="xsmall faint">Notée ${r.author ? `par ${r.author.display_name} ` : ''}le ${fmtDate(r.created_at)}</div>` : ''}
  </article>`;
}

// expedition : l'énigme ou l'épreuve est notée pendant cette expédition (son lieu est celui de l'expédition).
export function openRiddleModal({ entry: r = null, kind = 'enigme', expedition = null, locations = [], members = [], onDone } = {}) {
  const me = state.me;
  const k0 = (r && r.kind) || (kind === 'epreuve' ? 'epreuve' : 'enigme');
  const linkedNum = expedition ? expedition.num : r && r.expedition_id ? r.expedition_num : null;
  const solver = r ? r.solved_by : members.some((m) => m.id === me.id) ? me.id : '';
  openModal({
    title: r ? `Modifier ${k0 === 'epreuve' ? "l'épreuve" : "l'énigme"}` : 'Ajouter une énigme ou une épreuve',
    icon: kindOf({ kind: k0 }).icon,
    wide: true,
    body: html`<div class="form">
      <div class="field"><span class="label">Type</span>
        <div class="choice-grid two">
          <label class="choice"><input type="radio" name="kind" value="enigme"${attr(k0 === 'enigme', 'checked')}>
            <span class="c-title">${icon('key', 'ico-sm')} Énigme</span><span class="c-sub">Une question à résoudre</span></label>
          <label class="choice"><input type="radio" name="kind" value="epreuve"${attr(k0 === 'epreuve', 'checked')}>
            <span class="c-title">${icon('flame', 'ico-sm')} Épreuve</span><span class="c-sub">Un obstacle, un combat, un défi à passer</span></label>
        </div>
      </div>
      <div class="field"><label for="r-t">Nom <span class="faint" data-k="opt">(facultatif)</span></label>
        <input class="input" id="r-t" name="title" maxlength="120" value="${r ? r.title : ''}"></div>
      <div class="field"><label for="r-q" data-k="text"></label>
        <textarea class="textarea" id="r-q" name="question" maxlength="3000" required>${r ? r.question : ''}</textarea></div>
      <div class="field"><label for="r-a" data-k="answer"></label>
        <textarea class="textarea" id="r-a" name="answer" maxlength="2000" rows="2">${r ? r.answer : ''}</textarea></div>
      <div class="form-row">
        <div class="field"><label for="r-l">Lieu</label>
          ${linkedNum ? html`<input class="input" id="r-l" value="${(expedition && expedition.location_name) || (r && r.location_name) || 'Lieu non précisé'}" disabled>
            <span class="hint">Lieu de l'expédition n°${linkedNum}.</span>`
          : html`<select class="select" id="r-l" name="location_id"><option value="">Lieu inconnu</option>
            ${join(locations, (l) => html`<option value="${l.id}"${attr(r ? r.location_id === l.id : false, 'selected')}>${l.name}</option>`)}</select>`}</div>
        <div class="field"><label for="r-d">Difficulté</label><select class="select" id="r-d" name="difficulty">
          ${join([1, 2, 3, 4, 5], (n) => html`<option value="${n}"${attr((r ? r.difficulty : 2) === n, 'selected')}>${n} / 5</option>`)}</select></div>
      </div>
      <div class="form-row">
        <label class="check" style="align-self:end;padding-bottom:10px"><input type="checkbox" name="solved"${attr(r ? r.solved : false, 'checked')}><span><b data-k="done"></b></span></label>
        <div class="field"><label for="r-s" data-k="by"></label>
          <select class="select" id="r-s" name="solved_by"><option value="">Personne en particulier</option>
            ${join(members, (m) => html`<option value="${m.id}"${attr(solver === m.id, 'selected')}>${m.display_name}</option>`)}</select></div>
      </div>
      <div class="field"><label for="r-n">Notes</label><textarea class="textarea" id="r-n" name="notes" maxlength="2000">${r ? r.notes : ''}</textarea></div>
    </div>`,
    submit: r ? 'Enregistrer' : 'Ajouter à la liste',
    onMount: (dlg) => {
      const apply = () => {
        const k = kindOf({ kind: dlg.querySelector('input[name="kind"]:checked')?.value });
        const set = (key, text) => dlg.querySelectorAll(`[data-k="${key}"]`).forEach((el) => { el.textContent = text; });
        set('text', k.text); set('answer', k.answer); set('done', k.done); set('by', k.by);
        set('opt', k === RIDDLE_KINDS.epreuve ? '' : '(facultatif)');
        dlg.querySelector('#r-t').placeholder = k.titlePh;
        dlg.querySelector('#r-q').placeholder = k.textPh;
        dlg.querySelector('#r-a').placeholder = k.answerPh;
        dlg.querySelector('#r-n').placeholder = k.notesPh;
      };
      dlg.querySelectorAll('input[name="kind"]').forEach((x) => x.addEventListener('change', apply));
      apply();
    },
    onSubmit: async (f, d) => {
      const kind2 = d.kind === 'epreuve' ? 'epreuve' : 'enigme';
      const trial = kind2 === 'epreuve';
      const title = String(d.title || '').trim();
      if (trial && title.length < 2) throw new Error("Donne un nom à l'épreuve.");
      if (!d.question || String(d.question).trim().length < 2) throw new Error(trial ? "Décris l'épreuve." : "Recopie l'énigme.");
      const row = {
        kind: kind2, title, question: d.question, answer: d.answer || '', notes: d.notes || '',
        difficulty: Number(d.difficulty) || 2, solved: !!d.solved, solved_by: d.solved ? d.solved_by || null : null,
      };
      if (!linkedNum) row.location_id = d.location_id || null;
      if (r) await q(sb.from('riddles').update(row).eq('id', r.id));
      else if (expedition) await q(sb.from('riddles').insert({ ...row, expedition_id: expedition.id, location_id: expedition.location_id || null }));
      else await q(sb.from('riddles').insert(row));
      const word = trial ? 'Épreuve' : 'Énigme';
      toast(r ? `${word} mise à jour.` : `${word} ajoutée à la liste des énigmes et épreuves.`);
      if (onDone) await onDone();
    },
  });
}

// Actions des cartes d'énigme et d'épreuve (liste complète ou page d'une expédition).
export function riddleHandlers({ list, refresh, locations = [], members = [], expedition = null }) {
  const find = (id) => list.find((r) => r.id === id);
  return {
    reveal: (el) => el.classList.toggle('hide'),
    'riddle-add': (el) => openRiddleModal({ kind: el.dataset.kind, expedition, locations, members, onDone: refresh }),
    'riddle-edit': (el) => openRiddleModal({ entry: find(el.dataset.id), expedition, locations, members, onDone: refresh }),
    'riddle-toggle': (el) => busy(el, async () => {
      const r = find(el.dataset.id);
      const solved = !r.solved;
      await q(sb.from('riddles').update({ solved, solved_by: solved ? state.me.id : null }).eq('id', r.id));
      const k = kindOf(r);
      toast(solved ? `${k.label} marquée comme ${k.done.toLowerCase()}.` : `${k.label} rouverte.`);
      await refresh();
    }),
    'riddle-del': async (el) => {
      const r = find(el.dataset.id);
      const trial = r.kind === 'epreuve';
      const ok = await confirmBox({
        title: trial ? "Supprimer l'épreuve ?" : "Supprimer l'énigme ?",
        text: r.expedition_id || expedition ? 'Elle disparaîtra de la liste et de son expédition.' : 'Elle disparaîtra de la liste.',
        confirm: 'Supprimer', danger: true,
      });
      if (!ok) return;
      await busy(el, async () => { await q(sb.from('riddles').delete().eq('id', r.id)); await refresh(); },
        trial ? 'Épreuve supprimée.' : 'Énigme supprimée.');
    },
  };
}

// Les réponses cachées s'ouvrent aussi au clavier.
export function spoilerKeys(root) {
  root.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.spoiler')) { ev.preventDefault(); ev.target.classList.toggle('hide'); }
  });
}

// Petit sélecteur de membres (liste + recherche)
export function memberSelect(name, members, { placeholder = 'Choisir un membre', required = true } = {}) {
  return html`<select class="select" name="${name}"${attr(required, 'required')}>
    <option value="">${placeholder}</option>
    ${join(members, (m) => html`<option value="${m.id}">${m.display_name}${m.branch ? ` · ${branchById(m.branch)?.name || ''}` : ''}</option>`)}
  </select>`;
}

export function roleLabel(p) {
  const parts = [];
  if (p.grade) parts.push(p.grade);
  else parts.push(ROLES[p.role] || 'Membre');
  const names = branchesOf(p).map((id) => branchById(id)?.name).filter(Boolean);
  if (names.length) parts.push(names.length > 2 ? `${names[0]} +${names.length - 1}` : names.join(' et '));
  return parts.join(' · ');
}

// ───────────────────────── Ressources : catégories, recherche, armoire à plans ─────────────────────────
export const RES_CATS = [
  { id: 'minerais', label: 'Minerais', art: 'fer' },
  { id: 'lingots', label: 'Lingots', art: 'lingot-or' },
  { id: 'materiaux', label: 'Matériaux', art: 'bois' },
  { id: 'plans', label: 'Plans', art: 'plan-ancien-t4' },
  { id: 'objets', label: 'Objets', art: 'sac' },
];
const CAT_IDS = RES_CATS.map((c) => c.id);
export const catLabel = (id) => (RES_CATS.find((c) => c.id === id) || RES_CATS[RES_CATS.length - 1]).label;

// Texte comparable : minuscules, sans accents ni apostrophes
export const normText = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/['’]/g, ' ').replace(/\s+/g, ' ').trim();

// Catégorie d'une ressource. Une base pas encore à jour n'a pas la colonne : on la devine comme le fait le script.
export function resCat(r) {
  if (r && CAT_IDS.includes(r.category)) return r.category;
  const n = normText(r && r.name);
  const i = String((r && r.icon) || '');
  if (n.startsWith('plan ') || i.startsWith('plan')) return 'plans';
  if (n.startsWith('lingot') || i.startsWith('lingot-')) return 'lingots';
  if (['chakra', 'fer', 'titane', 'or', 'cuivre'].includes(i)) return 'minerais';
  if (['charbon', 'resine', 'bois', 'peau'].includes(i)) return 'materiaux';
  return 'objets';
}
// Alerte de stock bas : réglée ressource par ressource, coupée par défaut pour les plans et les objets
export const lowAlertOn = (r) => (typeof r.low_alert === 'boolean' ? r.low_alert : !['plans', 'objets'].includes(resCat(r)));
export const unitLabel = (r, n) => (!r.unit || r.unit === 'unité' ? (Math.abs(Number(n)) > 1 ? 'unités' : 'unité') : r.unit);

// Texte où l'on cherche : le nom et la catégorie. Tous les mots tapés doivent y être (« botte t3 », « plan ancien »).
export const resHay = (r) => normText(`${r.name} ${catLabel(resCat(r))}`);
export function matcher(query) {
  const words = normText(query).split(' ').filter(Boolean);
  return (hay) => words.every((w) => String(hay || '').includes(w));
}
// Ressources rangées par catégorie, dans l'ordre de l'entrepôt
export const byCategory = (res) => RES_CATS.map((c) => ({ ...c, list: res.filter((r) => resCat(r) === c.id) })).filter((g) => g.list.length);

// Plan : pièce et tier lus dans le nom (« Plan de botte T3 », « Plan ancien T2 »)
export function planInfo(r) {
  const m = /^plan\s+(?:(?:de|du|des)\s+|d['’]\s*)?(.+?)\s+t\s*(\d+)$/i.exec(String((r && r.name) || '').trim());
  if (!m) return null;
  const key = normText(m[1]);
  const label = key === 'ancien' ? 'Plan ancien' : m[1].charAt(0).toUpperCase() + m[1].slice(1);
  return { key, label, tier: Number(m[2]) };
}
export const planTierTag = (t) => html`<span class="ptier t${Math.min(5, Math.max(1, Number(t) || 1))}">T${t}</span>`;

// Armoire à plans : une ligne par pièce, une colonne par tier. Un plan qui ne suit pas le modèle reste à part.
export function planBoard(plans) {
  const rows = new Map();
  const tiers = new Set();
  const others = [];
  for (const r of plans) {
    const p = planInfo(r);
    if (!p) { others.push(r); continue; }
    if (!rows.has(p.key)) {
      const ic = String(r.icon || '').startsWith('plan') ? String(r.icon).replace(/-t[1-9]$/, '') : `plan-${p.key.replace(/[^a-z]/g, '')}`;
      rows.set(p.key, { key: p.key, label: p.label, icon: ic, cells: new Map() });
    }
    const row = rows.get(p.key);
    if (row.cells.has(p.tier)) { others.push(r); continue; }
    row.cells.set(p.tier, r);
    tiers.add(p.tier);
  }
  return { rows: [...rows.values()], tiers: [...tiers].sort((a, b) => a - b), others };
}

// Liste déroulante des ressources, rangée par catégorie
export function resOptions(res, { selected, label = (r) => r.name, extra = () => '' } = {}) {
  return join(byCategory(res), (g) => html`<optgroup label="${g.label}">${join(g.list, (r) => html`<option value="${r.id}"${extra(r)}${attr(selected === r.id, 'selected')}>${label(r)}</option>`)}</optgroup>`);
}

// Recherche dans une fenêtre : les éléments [data-hay] qui ne correspondent pas se cachent (ou s'estompent
// dans l'armoire à plans), et un groupe [data-group] sans résultat disparaît.
export const resSearch = (placeholder = 'Chercher une ressource : fer, botte T3…') => html`<label class="search res-search"><span class="sr-only">Chercher une ressource</span>${icon('search')}<input class="input input-sm" type="search" enterkeyhint="search" autocomplete="off" placeholder="${placeholder}" data-res-q data-no-autofocus></label>`;
export function wireResSearch(root, onChange) {
  const input = root.querySelector('[data-res-q]');
  if (!input) return () => {};
  const apply = () => {
    const ok = matcher(input.value);
    root.querySelectorAll('[data-hay]').forEach((el) => {
      const hit = ok(el.dataset.hay);
      if (el.closest('.plan-grid')) el.classList.toggle('dim', !hit);
      else el.hidden = !hit;
    });
    root.querySelectorAll('.plan-grid tr[data-prow]').forEach((tr) => { tr.hidden = !tr.querySelector('[data-hay]:not(.dim)'); });
    root.querySelectorAll('[data-group]').forEach((g) => { g.hidden = !g.querySelector('[data-hay]:not([hidden]):not(.dim)'); });
    const none = root.querySelector('[data-res-none]');
    if (none) none.hidden = !!root.querySelector('[data-hay]:not([hidden]):not(.dim)');
    if (onChange) onChange();
  };
  input.addEventListener('input', apply);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.preventDefault();
    if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; apply(); }
  });
  return apply;
}

// ───────── Annonce à toute la section (QG et page Rayonnement) ─────────
// Publiée par la Gérance ou par Rayonnement ; chaque membre reçoit une notification.
export function openAnnounceModal({ canPin = false, onDone } = {}) {
  openModal({
    title: 'Annonce à toute la section',
    icon: 'megaphone',
    body: html`<div class="form">
      <div class="field"><label for="p-t">Titre</label><input class="input" id="p-t" name="title" maxlength="140" required></div>
      <div class="field"><label for="p-b">Message</label><textarea class="textarea" id="p-b" name="body" maxlength="5000"></textarea></div>
      ${canPin ? html`<label class="check"><input type="checkbox" name="pinned"><span><b>Épingler</b> en haut des annonces</span></label>` : ''}
      <p class="xsmall faint">L'annonce s'affiche au QG et chaque membre actif reçoit une notification.</p></div>`,
    submit: 'Publier',
    onSubmit: async (f, v) => {
      if (!v.title || v.title.length < 2) throw new Error('Donne un titre à ton annonce.');
      await q(sb.from('posts').insert({ branch: null, title: v.title, body: v.body || '', pinned: canPin && !!v.pinned }));
      toast('Annonce publiée : chaque membre a reçu une notification.');
      if (onDone) await onDone();
    },
  });
}

// ───────── Dates sans heure (« 2026-12-17 ») ─────────
// Affichées telles quelles, sans décalage de fuseau.
const sectionTz = () => (state.settings && state.settings.timezone) || 'Europe/Paris';
export const todayDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: sectionTz() }).format(new Date());
export function fmtDayShort(s) {
  if (!s) return '';
  return new Date(`${s}T12:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
}
// « aujourd'hui », « hier », « il y a 5 jours », puis la date
export function agoDay(s) {
  if (!s) return '';
  const n = Math.round((Date.parse(`${todayDay()}T12:00:00Z`) - Date.parse(`${s}T12:00:00Z`)) / 86400000);
  if (n <= 0) return "aujourd'hui";
  if (n === 1) return 'hier';
  if (n < 31) return `il y a ${n} jours`;
  return `le ${fmtDayShort(s)}`;
}
