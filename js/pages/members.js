// Annuaire des membres, par branche.
import { html, join, rpc, state, bind, num, hours, fmtRel, branchById, branchesOf } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, avatar, roleTag, branchTag, emptyState, safeColor } from '../ui.js';

const inB = (m, id) => branchesOf(m).includes(id);

export async function render(ctx) {
  const all = await rpc('get_members');
  let filter = ctx.query.get('b') || 'toutes';
  let search = '';
  const active = all.filter((m) => m.status === 'actif');
  const former = all.filter((m) => m.status === 'ancien');
  const counts = Object.fromEntries(state.branches.map((b) => [b.id, active.filter((m) => inB(m, b.id)).length]));

  const card = (m) => {
    const b = m.branch ? branchById(m.branch) : null;
    const online = m.last_seen_at && Date.now() - new Date(m.last_seen_at) < 15 * 60000;
    return html`<a class="member" href="#/casier/${m.id}" style="--c:${safeColor(b ? b.color : '#e2bd6b')}">
      <div class="top">
        <span style="position:relative">${avatar(m, 'md', { ring: !!b, crown: m.role === 'gerance' })}${online ? html`<span class="online" title="En ligne"></span>` : ''}</span>
        <div style="min-width:0"><h3>${m.display_name}</h3><div class="grade">${m.grade || '@' + m.username}</div></div>
      </div>
      <div class="row-wrap">${branchesOf(m).length ? join(branchesOf(m), (id) => branchTag(id)) : branchTag(null)}${m.role !== 'membre' ? roleTag(m.role) : ''}</div>
      ${m.bio ? html`<p class="bio">${m.bio}</p>` : ''}
      <div class="nums">
        <div><b>${num(m.expeditions)}</b><span>expéditions</span></div>
        <div><b>${num(m.month)}</b><span>ce mois</span></div>
        <div><b>${hours(m.minutes)}</b><span>heures</span></div>
      </div>
      <div class="xsmall faint">${online ? 'En ligne' : m.last_seen_at ? `Vu ${fmtRel(m.last_seen_at)}` : 'Jamais connecté·e'}</div>
    </a>`;
  };

  const list = () => {
    const pool = filter === 'anciens' ? former : active.filter((m) => filter === 'toutes' || inB(m, filter));
    const s = search.toLowerCase();
    const items = s ? pool.filter((m) => `${m.display_name} ${m.username} ${m.grade}`.toLowerCase().includes(s)) : pool;
    return items.length ? html`<div class="member-grid">${join(items, card)}</div>`
      : html`<div class="card"><div class="card-b">${emptyState({ icon: 'users', title: 'Personne ici', text: search ? 'Aucun membre ne correspond à la recherche.' : 'Aucun membre dans ce groupe pour le moment.' })}</div></div>`;
  };

  ctx.root.innerHTML = String(html`
    ${pageHead({ icon: 'users', eyebrow: 'La section', title: 'Membres', desc: `${num(active.length)} membres actifs répartis dans les quatre branches. Ouvre une fiche pour voir le casier.` })}
    <div class="toolbar">
      <div class="seg" role="tablist">
        <button class="${filter === 'toutes' ? 'on' : ''}" data-act="f" data-f="toutes">Toutes <span class="n">${active.length}</span></button>
        ${join(state.branches, (b) => html`<button class="${filter === b.id ? 'on' : ''}" data-act="f" data-f="${b.id}"><i class="gem" style="--c:${safeColor(b.color)};width:8px;height:8px;margin:0 2px"></i>${b.name} <span class="n">${counts[b.id] || 0}</span></button>`)}
        ${former.length ? html`<button class="${filter === 'anciens' ? 'on' : ''}" data-act="f" data-f="anciens">Anciens <span class="n">${former.length}</span></button>` : ''}
      </div>
      <label class="search"><span class="sr-only">Rechercher</span>${icon('search')}<input class="input" type="search" placeholder="Nom ou grade" data-input="search"></label>
    </div>
    <div data-list>${list()}</div>`);

  const box = ctx.root.querySelector('[data-list]');
  bind(ctx.root, {
    f: (el) => {
      filter = el.dataset.f;
      ctx.root.querySelectorAll('[data-act="f"]').forEach((x) => x.classList.toggle('on', x === el));
      box.innerHTML = String(list());
    },
    search: (el) => { search = el.value.trim(); box.innerHTML = String(list()); },
  });
}
