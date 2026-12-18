// Liste des expéditions, avec filtres et recherche.
import { html, join, rpc, bind, debounce } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, expCard, expHandlers, emptyState, openLaunchModal, loading } from '../ui.js';

const FILTERS = [
  ['actives', 'En cours'],
  ['retour', 'Au retour'],
  ['cloturees', 'Clôturées'],
  ['quotidiennes', 'Du jour'],
  ['miennes', 'Les miennes'],
  ['annulees', 'Annulées'],
  ['toutes', 'Toutes'],
];
const EMPTY = {
  actives: ['Aucune expédition en cours', "Lance-en une : elle s'affichera ici et dans les casiers des participants."],
  retour: ['Aucune expédition à clôturer', 'Les expéditions rentrées attendent ici leur compte-rendu et leur clôture.'],
  cloturees: ['Aucune expédition clôturée', "Une expédition clôturée a versé son butin dans l'entrepôt."],
  quotidiennes: ["Pas encore d'expédition du jour", "Le lieu est tiré au sort en jeu, puis l'expédition du jour se lance depuis le Quartier général."],
  miennes: ["Tu n'as encore participé à rien", 'Inscris-toi à une expédition : elle sera rangée dans ton casier.'],
  annulees: ['Aucune expédition annulée', ''],
  toutes: ['Aucune expédition', 'Le registre est vide pour le moment.'],
};

export async function render(ctx) {
  const f = FILTERS.some(([k]) => k === ctx.query.get('f')) ? ctx.query.get('f') : 'actives';
  let search = ctx.query.get('q') || '';
  const list = await rpc('list_expeditions', { p_filter: f, p_search: search, p_limit: 120 });

  const listMarkup = (items) => (items.length
    ? html`<div class="exp-list">${join(items, (e) => expCard(e))}</div>`
    : html`<div class="card"><div class="card-b">${emptyState({
      icon: 'compass', title: search ? 'Aucun résultat' : EMPTY[f][0],
      text: search ? `Rien ne correspond à « ${search} » dans ce filtre.` : EMPTY[f][1],
      action: f === 'actives' && !search ? html`<button class="btn btn-gold" data-act="launch">${icon('plus')}Lancer une expédition</button>` : '',
    })}</div></div>`);

  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'compass',
      eyebrow: 'Registre des sorties',
      title: 'Expéditions',
      desc: "Chaque expédition rejoint le casier de ses participants avec sa durée, le butin rapporté et l'avis du chef d'expédition.",
      actions: html`<button class="btn btn-gold" data-act="launch">${icon('plus')}Lancer une expédition</button>`,
    })}
    <div class="toolbar">
      <div class="seg" role="tablist" aria-label="Filtre">${join(FILTERS, ([k, l]) => html`<a href="#/expeditions?f=${k}" class="${k === f ? 'on' : ''}" role="tab" aria-selected="${k === f}">${l}</a>`)}</div>
      <label class="search"><span class="sr-only">Rechercher</span>${icon('search')}<input class="input" type="search" placeholder="Nom, lieu ou numéro" value="${search}" data-input="search"></label>
    </div>
    <div data-list>${listMarkup(list)}</div>`);

  const box = ctx.root.querySelector('[data-list]');
  const runSearch = debounce(async (value) => {
    search = value.trim();
    const qs = new URLSearchParams({ f });
    if (search) qs.set('q', search);
    history.replaceState(null, '', `#/expeditions?${qs}`);
    box.innerHTML = String(loading(''));
    try {
      const items = await rpc('list_expeditions', { p_filter: f, p_search: search, p_limit: 120 });
      box.innerHTML = String(listMarkup(items));
    } catch (e) {
      box.innerHTML = String(html`<p class="muted">${e.message}</p>`);
    }
  }, 350);

  bind(ctx.root, {
    ...expHandlers(ctx.refresh),
    launch: () => openLaunchModal(),
    search: (el) => runSearch(el.value),
  });
}
