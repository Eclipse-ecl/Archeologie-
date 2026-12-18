// Archives : chroniques écrites par les Vestiges.
import { html, join, rpc, bind, fmtDate, fmtRel } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState, who, tierBadge } from '../ui.js';

export const excerpt = (body, n = 320) => {
  const t = String(body || '').replace(/^#+\s*/gm, '').replace(/^>\s*/gm, '').replace(/^\s*(-{3,}|\*{3,})\s*$/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(\S.*?)\*/g, '$1').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, '')}…` : t;
};

export async function render(ctx) {
  const d = await rpc('get_archives');
  const published = d.chronicles.filter((c) => c.status === 'publiee');
  const drafts = d.chronicles.filter((c) => c.status === 'brouillon');
  let tab = ctx.query.get('t') === 'brouillons' && drafts.length ? 'brouillons' : 'publiees';

  const card = (c) => html`<a class="chron${c.status === 'brouillon' ? ' draft' : ''}" href="#/archives/${c.id}">
    <div class="row-wrap">${c.status === 'brouillon' ? html`<span class="badge warn">${icon('edit', 'ico-sm')}Brouillon</span>` : ''}
      ${c.expedition ? html`${tierBadge(c.expedition.tier)}<span class="badge plain">${icon('compass', 'ico-sm')}Expédition n°${c.expedition.num}${c.expedition.location_name ? ` · ${c.expedition.location_name}` : ''}</span>` : ''}</div>
    <h3>${c.title}</h3>
    <p class="excerpt">${excerpt(c.body) || 'Page encore blanche.'}</p>
    <div class="meta">${who(c.author, { size: 'xs', link: false })}<span>${c.status === 'publiee' ? fmtDate(c.published_at) : `Modifié ${fmtRel(c.updated_at)}`}</span></div>
  </a>`;

  const list = () => {
    const items = tab === 'brouillons' ? drafts : published;
    return items.length ? html`<div class="chron-list">${join(items, card)}</div>`
      : html`<div class="card"><div class="card-b">${emptyState({
        icon: 'book', title: tab === 'brouillons' ? 'Aucun brouillon' : 'Les archives sont vides',
        text: d.can_write ? "Raconte la première expédition : chaque chronique publiée est annoncée à toute la section." : "La branche Vestiges y écrira l'histoire de la section.",
        action: d.can_write ? html`<a class="btn btn-gold" href="#/archives/ecrire">${icon('feather')}Écrire une chronique</a>` : '',
      })}</div></div>`;
  };

  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'book',
      eyebrow: 'Vestiges',
      title: 'Archives de la section',
      desc: "L'histoire de la section, écrite par la branche Vestiges, expédition après expédition.",
      actions: d.can_write ? html`<a class="btn btn-gold" href="#/archives/ecrire">${icon('feather')}Écrire une chronique</a>` : '',
    })}
    ${d.can_write || drafts.length ? html`<div class="toolbar"><div class="seg">
      <button class="${tab === 'publiees' ? 'on' : ''}" data-act="tab" data-t="publiees">Publiées <span class="n">${published.length}</span></button>
      <button class="${tab === 'brouillons' ? 'on' : ''}" data-act="tab" data-t="brouillons">Brouillons <span class="n">${drafts.length}</span></button>
    </div></div>` : ''}
    <div data-list>${list()}</div>`);

  const box = ctx.root.querySelector('[data-list]');
  bind(ctx.root, {
    tab: (el) => { tab = el.dataset.t; ctx.root.querySelectorAll('[data-act="tab"]').forEach((x) => x.classList.toggle('on', x === el)); box.innerHTML = String(list()); },
  });
}
