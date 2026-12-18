// Énigmes et épreuves : la liste que la section complète au fil des expéditions, avec les solutions trouvées.
import { html, join, attr, rpc, state, bind, isGerance, plural } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState, riddleItem, riddleHandlers, spoilerKeys } from '../ui.js';

const TYPES = [['', 'Tout'], ['enigme', 'Énigmes'], ['epreuve', 'Épreuves']];
const STATES = [['', 'Toutes'], ['ouvertes', 'À résoudre ou à réussir'], ['faites', 'Déjà résolues ou réussies']];

export async function render(ctx) {
  const data = await rpc('get_codex');
  const all = data.riddles.map((r) => ({ ...r, kind: r.kind === 'epreuve' ? 'epreuve' : 'enigme' }));
  const me = state.me;
  const ger = isGerance();
  const qType = ctx.query.get('type');
  let kind = qType === 'epreuves' ? 'epreuve' : qType === 'enigmes' ? 'enigme' : '';
  let status = '';
  let place = ctx.query.get('lieu') || '';
  let search = '';

  const count = (k) => all.filter((r) => !k || r.kind === k).length;
  const riddles = count('enigme');
  const trials = count('epreuve');
  const done = all.filter((r) => r.solved).length;

  const list = () => {
    let items = all;
    if (kind) items = items.filter((r) => r.kind === kind);
    if (status === 'ouvertes') items = items.filter((r) => !r.solved);
    if (status === 'faites') items = items.filter((r) => r.solved);
    if (place) items = items.filter((r) => r.location_id === place);
    const s = search.toLowerCase();
    if (s) items = items.filter((r) => `${r.title} ${r.question} ${r.answer} ${r.notes} ${r.location_name || ''}`.toLowerCase().includes(s));
    if (items.length) {
      return html`<div class="stack">${join(items, (r) => riddleItem(r, { canDelete: (r.author && r.author.id === me.id) || ger }))}</div>`;
    }
    return html`<div class="card"><div class="card-b">${emptyState({
      icon: kind === 'epreuve' ? 'flame' : 'key',
      title: all.length ? 'Rien ici' : 'La liste est vide',
      text: all.length
        ? 'Change de filtre ou de recherche.'
        : "Ajoute chaque énigme et chaque épreuve au fur et à mesure, avec la solution quand vous l'avez trouvée. Celles notées pendant une expédition arrivent ici toutes seules.",
      action: all.length ? '' : html`<button class="btn btn-gold" data-act="riddle-add" data-kind="enigme">${icon('plus')}Ajouter une énigme</button>`,
    })}</div></div>`;
  };

  const usedPlaces = data.locations.filter((l) => all.some((r) => r.location_id === l.id));
  if (place && !usedPlaces.some((l) => l.id === place)) place = '';
  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'key',
      eyebrow: 'Mémoire des coffres',
      title: 'Énigmes et épreuves',
      desc: all.length
        ? `${plural(riddles, 'énigme', 'énigmes')} et ${plural(trials, 'épreuve', 'épreuves')} notées, dont ${plural(done, 'résolue ou réussie', 'résolues ou réussies')}. Relis la liste avant de repartir sur un lieu déjà visité.`
        : 'La section garde ici la trace de chaque énigme et de chaque épreuve rencontrées en jeu, avec leur solution.',
      actions: html`<button class="btn btn-gold" data-act="riddle-add" data-kind="enigme">${icon('plus')}Ajouter une énigme</button>
        <button class="btn btn-outline" data-act="riddle-add" data-kind="epreuve">${icon('plus')}Ajouter une épreuve</button>`,
    })}
    <div class="toolbar">
      <div class="seg">${join(TYPES, ([k, label]) => html`<button class="${kind === k ? 'on' : ''}" data-act="kind" data-k="${k}">${label} <span class="n">${count(k)}</span></button>`)}</div>
      <select class="select input-sm" style="width:auto;max-width:240px" data-change="status" aria-label="Statut">
        ${join(STATES, ([k, label]) => html`<option value="${k}">${label}</option>`)}</select>
      ${usedPlaces.length ? html`<select class="select input-sm" style="width:auto;max-width:240px" data-change="place" aria-label="Lieu">
        <option value="">Tous les lieux</option>${join(usedPlaces, (l) => html`<option value="${l.id}"${attr(place === l.id, 'selected')}>${l.name}</option>`)}</select>` : ''}
      <label class="search"><span class="sr-only">Rechercher</span>${icon('search')}<input class="input" type="search" placeholder="Nom, texte ou solution" data-input="search"></label>
    </div>
    <div data-list>${list()}</div>`);

  const box = ctx.root.querySelector('[data-list]');
  const redraw = () => { box.innerHTML = String(list()); };
  bind(ctx.root, {
    kind: (el) => {
      kind = el.dataset.k;
      ctx.root.querySelectorAll('[data-act="kind"]').forEach((x) => x.classList.toggle('on', x === el));
      redraw();
    },
    status: (el) => { status = el.value; redraw(); },
    place: (el) => { place = el.value; redraw(); },
    search: (el) => { search = el.value.trim(); redraw(); },
    ...riddleHandlers({ list: all, refresh: ctx.refresh, locations: data.locations, members: data.members }),
  });
  spoilerKeys(ctx.root);
}
