// Page d'une branche : réservée à ses membres (et à la Gérance).
import {
  html, join, attr, rpc, q, sb, state, bind, branchById, inBranch, toast, busy, confirmBox, openModal,
  fmtDateTime, fmtRel, fmtDuration, hours, money, num, plural, signed, MOVE_KIND,
} from '../core.js';
import { icon, branchEmblem, resArt } from '../icons.js';
import { who, avatar, expCard, expHandlers, emptyState, stat, dangerMeter, tierBadge, roleLabel, openLaunchModal } from '../ui.js';
import { requestRow, openHandleModal, openSaleModal, openMoveModal, openPricesModal } from './stock.js';
import { openReportModal } from './atlas.js';

function lockScreen(b) {
  const mine = state.me && state.me.branch ? branchById(state.me.branch) : null;
  return html`<div class="lock-screen"><div class="lock-card" style="--c:${b.color}">
    <div class="padlock">${icon('lock')}</div>
    <h2>Branche ${b.name}</h2>
    ${b.tagline ? html`<p class="gold" style="margin-top:6px">${b.tagline}</p>` : ''}
    <p>Cette page est réservée aux membres de ${b.name} et à la Gérance. Pour rejoindre la branche, adresse-toi à la Gérance.</p>
    <div class="row-wrap" style="justify-content:center;margin-top:22px">
      ${mine ? html`<a class="btn btn-gold" href="#/branche/${mine.id}">${icon('gem')}Aller chez ${mine.name}</a>` : ''}
      <a class="btn btn-ghost" href="#/qg">Retour au QG</a>
    </div>
  </div></div>`;
}

function openBranchModal(b, onDone) {
  openModal({
    title: `Présentation de ${b.name}`,
    icon: 'edit',
    body: html`<div class="form">
      <div class="field"><label for="b-t">Accroche</label><input class="input" id="b-t" name="tagline" maxlength="120" value="${b.tagline}"></div>
      <div class="field"><label for="b-d">Description</label><textarea class="textarea" id="b-d" name="description" maxlength="1500">${b.description}</textarea></div>
      <div class="field"><label for="b-m">Devise</label><input class="input" id="b-m" name="motto" maxlength="160" value="${b.motto}" placeholder="Ex. Ce qui est enfoui n'est pas perdu"></div>
    </div>`,
    onSubmit: async (f, v) => {
      await rpc('save_branch', { p_id: b.id, p_tagline: v.tagline || '', p_description: v.description || '', p_motto: v.motto || '' });
      const sb0 = branchById(b.id);
      if (sb0) Object.assign(sb0, { tagline: v.tagline || '', description: v.description || '', motto: v.motto || '' });
      toast('Présentation mise à jour.');
      await onDone();
    },
  });
}

function openPostModal(branch, post, canPin, onDone) {
  openModal({
    title: post ? 'Modifier le message' : `Message à ${branch.name}`,
    icon: 'megaphone',
    body: html`<div class="form">
      <div class="field"><label for="p-t">Titre</label><input class="input" id="p-t" name="title" maxlength="140" required value="${post ? post.title : ''}"></div>
      <div class="field"><label for="p-b">Message</label><textarea class="textarea" id="p-b" name="body" maxlength="5000">${post ? post.body : ''}</textarea></div>
      ${canPin ? html`<label class="check"><input type="checkbox" name="pinned"${attr(post && post.pinned, 'checked')}><span><b>Épingler</b> en haut du tableau</span></label>` : ''}
    </div>`,
    submit: post ? 'Enregistrer' : 'Publier',
    onSubmit: async (f, v) => {
      if (!v.title || v.title.length < 2) throw new Error('Donne un titre au message.');
      const row = { title: v.title, body: v.body || '' };
      if (canPin) row.pinned = !!v.pinned;
      if (post) await q(sb.from('posts').update(row).eq('id', post.id));
      else await q(sb.from('posts').insert({ ...row, branch: branch.id }));
      toast(post ? 'Message modifié.' : 'Message publié : la branche est prévenue.');
      await onDone();
    },
  });
}

// ───────────────────────── Modules propres à chaque branche ─────────────────────────
function arcanesModule(m) {
  const rows = m.yields || [];
  const max = Math.max(1, ...rows.map((y) => Number(y.value) || 0));
  return html`<section class="card">
    <div class="card-h"><h2>${icon('target')}Rendement des sites</h2><a class="link" href="#/atlas">Atlas ${icon('chev-r', 'ico-sm')}</a></div>
    <div class="card-b">
      <p class="small muted" style="margin-bottom:12px">Ce que chaque lieu a rapporté sur les expéditions clôturées. De quoi choisir où fouiller ensuite.</p>
      ${rows.length ? html`<div class="table-wrap"><table class="table stack">
        <thead><tr><th>Lieu</th><th>Danger</th><th class="num">Sorties</th><th class="num">Coffres</th><th class="num">Temps</th><th>Butin</th><th></th></tr></thead>
        <tbody>${join(rows, (y) => html`<tr>
          <td class="lead"><b>${y.name}</b>${y.region ? html`<div class="xsmall faint">${y.region}</div>` : ''}${y.top ? html`<div class="xsmall faint">Surtout : ${y.top}</div>` : ''}</td>
          <td data-label="Danger">${dangerMeter(y.danger, false)}</td>
          <td class="num" data-label="Sorties">${num(y.visits)}</td>
          <td class="num" data-label="Coffres">${num(y.chests)}</td>
          <td class="num" data-label="Temps">${y.minutes ? fmtDuration(y.minutes) : '0'}</td>
          <td data-label="Butin" style="min-width:150px"><div class="row" style="gap:10px"><div class="meter grow"><i style="width:${Math.round((Number(y.value) / max) * 100)}%"></i></div><b class="tnum nowrap">${money(y.value)}</b></div>
            ${y.last && y.visits ? html`<div class="xsmall faint">Dernière sortie ${fmtRel(y.last)}</div>` : html`<div class="xsmall faint">Jamais fouillé</div>`}</td>
          <td class="actions"><button class="btn btn-ghost btn-xs" data-act="launch-here" data-id="${y.location_id}">${icon('compass', 'ico-sm')}Y aller</button></td>
        </tr>`)}</tbody></table></div>`
        : emptyState({ icon: 'map', title: 'Aucun lieu', text: "Ajoute les sites de fouille dans l'Atlas pour suivre leur rendement.", small: true,
          action: html`<a class="btn btn-outline btn-sm" href="#/atlas">${icon('map', 'ico-sm')}Ouvrir l'Atlas</a>` })}
    </div>
  </section>`;
}

function vestigesModule(m) {
  return html`<div class="grid g-2 top">
    <section class="card">
      <div class="card-h"><h2>${icon('feather')}Expéditions à raconter</h2>${m.missing.length ? html`<span class="pill-num">${m.missing.length}</span>` : ''}</div>
      <div class="card-b">${m.missing.length ? html`<ul class="list">${join(m.missing, (e, i) => html`<li${attr(i >= 8, 'hidden')}>
          <div class="grow" style="min-width:0"><a href="#/expedition/${e.id}"><b>n°${e.num} · ${e.title}</b></a>
            <div class="xsmall faint">${e.location_name || 'Lieu non précisé'} · clôturée ${fmtRel(e.closed_at)}</div></div>
          ${tierBadge(e.tier)}
          <a class="btn btn-outline btn-xs" href="#/archives/ecrire?expedition=${e.id}">${icon('feather', 'ico-sm')}Écrire</a>
        </li>`)}</ul>
        ${m.missing.length > 8 ? html`<button class="btn btn-ghost btn-sm mt" data-act="more-missing">${icon('chev-d', 'ico-sm')}Afficher les ${m.missing.length - 8} plus anciennes</button>` : ''}`
        : emptyState({ icon: 'check', title: 'Tout est raconté', text: 'Chaque expédition clôturée a sa chronique.', small: true })}</div>
    </section>
    <section class="card">
      <div class="card-h"><h2>${icon('edit')}Brouillons en cours</h2><span class="xsmall faint">${plural(m.published, 'chronique publiée', 'chroniques publiées')}</span></div>
      <div class="card-b">${m.drafts.length ? html`<ul class="list">${join(m.drafts, (c) => html`<li>
          ${avatar(c.author, 'sm')}
          <div class="grow" style="min-width:0"><a href="#/archives/${c.id}"><b>${c.title}</b></a>
            <div class="xsmall faint">${c.author ? c.author.display_name : 'Auteur supprimé'} · modifié ${fmtRel(c.updated_at)}</div></div>
          <a class="btn btn-ghost btn-xs" href="#/archives/ecrire/${c.id}">${icon('edit', 'ico-sm')}Reprendre</a>
        </li>`)}</ul>`
        : emptyState({ icon: 'book', text: 'Aucun brouillon en cours.', small: true,
          action: html`<a class="btn btn-gold btn-sm" href="#/archives/ecrire">${icon('feather', 'ico-sm')}Écrire une chronique</a>` })}</div>
    </section>
  </div>`;
}

function rayonnementModule(m) {
  return html`<div class="grid g-2">
    <section class="card">
      <div class="card-h"><h2>${icon('inbox')}Demandes à traiter</h2>${m.requests.length ? html`<span class="badge warn">${m.requests.length}</span>` : ''}</div>
      <div class="card-b">${m.requests.length ? html`<ul class="list">${join(m.requests, (r) => requestRow(r, true))}</ul>`
        : emptyState({ icon: 'check', title: 'Rien en attente', text: 'Les demandes des membres arrivent ici.', small: true })}</div>
    </section>
    <section class="card">
      <div class="card-h"><h2>${icon('alert')}Stock bas</h2><span class="xsmall faint">Seuil : ${num(m.alert)}</span></div>
      <div class="card-b">${m.low_stock.length ? html`<ul class="list">${join(m.low_stock, (r) => html`<li>
          ${resArt(r.icon)}<b class="grow">${r.name}</b>
          <span class="badge ${r.quantity ? 'warn' : 'bad'}">${r.quantity ? `${num(r.quantity)} restant${r.quantity > 1 ? 's' : ''}` : 'Épuisé'}</span>
        </li>`)}</ul>`
        : emptyState({ icon: 'crate', title: 'Stock correct', text: "Aucune ressource sous le seuil d'alerte.", small: true })}</div>
    </section>
    <section class="card">
      <div class="card-h"><h2>${icon('activity')}Derniers mouvements</h2><a class="link" href="#/entrepot">Entrepôt ${icon('chev-r', 'ico-sm')}</a></div>
      <div class="card-b">${m.movements.length ? html`<ul class="list">${join(m.movements.slice(0, 8), (x) => html`<li>
          ${resArt(x.icon)}
          <div class="grow" style="min-width:0"><b>${x.resource}</b><div class="xsmall faint">${MOVE_KIND[x.kind] || x.kind} · ${x.actor ? x.actor.display_name : 'Système'} · ${fmtRel(x.created_at)}</div></div>
          <b class="tnum ${x.delta > 0 ? 'amount-pos' : 'amount-neg'}">${signed(x.delta)}</b>
        </li>`)}</ul>`
        : emptyState({ icon: 'crate', text: 'Aucun mouvement pour le moment.', small: true })}</div>
    </section>
    <section class="card">
      <div class="card-h"><h2>${icon('receipt')}Dernières ventes</h2><a class="link" href="#/tresorerie">Trésorerie ${icon('chev-r', 'ico-sm')}</a></div>
      <div class="card-b">${m.sales.length ? html`<ul class="list">${join(m.sales, (s) => html`<li${attr(s.cancelled_at, 'class', 'faint')}>
          <span class="pill-num">n°${s.num}</span>
          <div class="grow" style="min-width:0"><b>${s.buyer || 'Acheteur non précisé'}</b><div class="xsmall faint">${fmtDateTime(s.created_at)}${s.from_stock === false ? ' · hors entrepôt' : ''}${s.discount_pct ? ` · remise de ${s.discount_pct} % (${s.discount_reason})` : ''}${s.cancelled_at ? ' · annulée' : ''}</div>
            ${s.items && s.items.length ? html`<div class="xsmall muted" style="margin-top:3px">${s.items.map((it) => `${num(it.quantity)} × ${it.name}`).join(', ')}</div>` : ''}</div>
          <b class="tnum${s.cancelled_at ? ' strike' : ' amount-pos'}">${money(s.total)}</b>
        </li>`)}</ul>`
        : emptyState({ icon: 'receipt', text: 'Aucune vente enregistrée.', small: true,
          action: html`<button class="btn btn-gold btn-sm" data-act="sell">${icon('receipt', 'ico-sm')}Nouvelle vente</button>` })}</div>
    </section>
  </div>`;
}

function explorationModule(m) {
  const now = Date.now();
  return html`<div class="grid g-main">
    <section class="card">
      <div class="card-h"><h2>${icon('binoculars')}Rapports de reconnaissance</h2>
        <button class="btn btn-gold btn-sm" data-act="report"${attr(!m.locations.length, 'disabled')}>${icon('plus', 'ico-sm')}Nouveau rapport</button></div>
      <div class="card-b">${m.reports.length ? html`<div class="stack">${join(m.reports, (r) => html`<div class="report">
          <div class="row-wrap" style="justify-content:space-between"><b style="margin:0">${r.title}</b>${dangerMeter(r.danger)}</div>
          <div class="xsmall faint" style="margin:4px 0 6px">${icon('pin', 'ico-sm')} ${r.location || 'Lieu supprimé'}</div>
          ${r.body ? html`<p>${r.body}</p>` : ''}
          <div class="by row-wrap" style="justify-content:space-between"><span>${r.author ? r.author.display_name : 'Auteur supprimé'} · ${fmtDateTime(r.created_at)}</span>
            ${r.can_edit ? html`<span class="row" style="gap:4px">
              <button class="btn btn-ghost btn-xs" data-act="edit-report" data-id="${r.id}">${icon('edit', 'ico-sm')}Modifier</button>
              <button class="btn btn-ghost btn-xs" data-act="del-report" data-id="${r.id}" aria-label="Supprimer le rapport">${icon('trash', 'ico-sm')}</button></span>` : ''}</div>
        </div>`)}</div>`
        : emptyState({ icon: 'binoculars', title: 'Aucun rapport', text: m.locations.length ? "Pars en éclaireur et décris ce que tu as vu : le danger du lieu se met à jour dans l'Atlas." : "Ajoute d'abord des lieux dans l'Atlas.", small: true })}</div>
    </section>
    <section class="card">
      <div class="card-h"><h2>${icon('mountain')}Lieux par danger</h2></div>
      <div class="card-b">${m.locations.length ? html`<ul class="list">${join(m.locations, (l) => {
        const old = !l.last_report || now - new Date(l.last_report).getTime() > 14 * 86400000;
        return html`<li>
          <div class="grow" style="min-width:0"><b>${l.name}</b>
            <div class="xsmall ${old ? 'warn-text' : 'faint'}">${l.last_report ? `Reconnu ${fmtRel(l.last_report)} · ${plural(l.reports, 'rapport', 'rapports')}` : 'Jamais reconnu'}</div></div>
          ${dangerMeter(l.danger, false)}
          <button class="btn btn-ghost btn-xs" data-act="report" data-id="${l.id}" aria-label="Reconnaître ${l.name}">${icon('binoculars', 'ico-sm')}</button>
        </li>`;
      })}</ul>`
        : emptyState({ icon: 'map', text: "L'Atlas est vide.", small: true, action: html`<a class="btn btn-outline btn-sm" href="#/atlas">Ouvrir l'Atlas</a>` })}</div>
    </section>
  </div>`;
}

const MODULE_TITLE = {
  arcanes: 'Les fouilles',
  vestiges: 'La mémoire',
  rayonnement: 'La logistique',
  exploration: 'Les éclaireurs',
};

export async function render(ctx) {
  const id = ctx.params[0];
  const b0 = branchById(id);
  if (!b0) throw new Error('Branche inconnue.');
  ctx.setTitle(b0.name);
  if (!inBranch(id)) {
    ctx.root.innerHTML = String(lockScreen(b0));
    return;
  }
  const d = await rpc('get_branch', { p_branch: id });
  const b = d.branch;
  const m = d.module || {};
  const s = d.stats;
  const chefs = d.members.filter((p) => p.role === 'chef');

  ctx.root.innerHTML = String(html`
    <section class="branch-hero" style="--c:${b.color}">
      ${branchEmblem(id)}
      <div class="eyebrow">Branche${b.gem ? ` · ${b.gem}` : ''}</div>
      <h1>${b.name}</h1>
      ${b.tagline ? html`<p class="tagline">${b.tagline}</p>` : ''}
      ${b.description ? html`<p class="desc">${b.description}</p>` : ''}
      ${b.motto ? html`<p class="motto">« ${b.motto} »</p>` : ''}
      <div class="facts">
        <span class="badge plain">${icon('users', 'ico-sm')}${plural(s.members, 'membre', 'membres')}</span>
        ${chefs.length ? html`<span class="badge plain">${icon('shield', 'ico-sm')}${chefs.map((c) => c.display_name).join(', ')}</span>` : html`<span class="badge plain">Pas encore de chef</span>`}
        ${d.is_member ? html`<span class="badge gold">${icon('check', 'ico-sm')}Ta branche</span>` : html`<span class="badge info">${icon('crown', 'ico-sm')}Accès Gérance</span>`}
        ${d.can_edit ? html`<button class="btn btn-ghost btn-sm" data-act="edit-branch">${icon('edit', 'ico-sm')}Modifier la présentation</button>` : ''}
      </div>
    </section>

    <div class="grid g-4">
      ${stat({ label: 'Membres actifs', icon: 'users', value: num(s.members), sub: chefs.length ? `Chef : ${chefs.map((c) => c.display_name).join(', ')}` : 'Pas encore de chef' })}
      ${stat({ label: 'Expéditions de la branche', icon: 'compass', value: num(s.led), sub: 'Terminées ou clôturées' })}
      ${stat({ label: 'Sorties sur 30 jours', icon: 'activity', value: num(s.participations_30), sub: `${hours(s.minutes_30)} h sur le terrain` })}
      ${stat({ label: 'Butin rapporté', icon: 'coins', value: money(s.loot_value), sub: 'Expéditions de la branche' })}
    </div>

    <div class="kicker-line mt-lg"><h2>${MODULE_TITLE[id]}</h2>
      ${id === 'rayonnement' ? html`<div class="row" style="gap:8px;order:2"><button class="btn btn-gold btn-sm" data-act="sell">${icon('receipt', 'ico-sm')}Nouvelle vente</button>
        <button class="btn btn-outline btn-sm" data-act="prices">${icon('coins', 'ico-sm')}Prix</button>
        <button class="btn btn-outline btn-sm" data-act="move">${icon('crate', 'ico-sm')}Mouvement</button></div>` : ''}
    </div>
    ${id === 'arcanes' ? arcanesModule(m) : id === 'vestiges' ? vestigesModule(m) : id === 'rayonnement' ? rayonnementModule(m) : explorationModule(m)}

    <div class="grid g-main mt-lg">
      <div class="stack-lg">
        <section class="card">
          <div class="card-h"><h2>${icon('megaphone')}Tableau de la branche</h2>
            <button class="btn btn-outline btn-sm" data-act="post">${icon('plus', 'ico-sm')}Message</button></div>
          <div class="card-b">${d.posts.length ? html`<div class="stack">${join(d.posts, (p) => html`<article class="post${p.pinned ? ' pinned' : ''}">
              <h4>${p.pinned ? html`<span class="gold">${icon('pinned', 'ico-sm')}</span> ` : ''}${p.title}</h4>
              ${p.body ? html`<div class="body">${p.body}</div>` : ''}
              <div class="foot">${who(p.author, { size: 'xs', sub: fmtRel(p.created_at) })}
                ${p.can_edit ? html`<span class="row" style="gap:4px">
                  ${d.can_edit ? html`<button class="btn btn-ghost btn-xs" data-act="pin" data-id="${p.id}">${p.pinned ? 'Désépingler' : 'Épingler'}</button>` : ''}
                  <button class="btn btn-ghost btn-xs" data-act="edit-post" data-id="${p.id}">${icon('edit', 'ico-sm')}</button>
                  <button class="btn btn-ghost btn-xs" data-act="del-post" data-id="${p.id}" aria-label="Supprimer">${icon('trash', 'ico-sm')}</button></span>` : ''}</div>
            </article>`)}</div>`
            : emptyState({ icon: 'megaphone', title: 'Tableau vide', text: 'Consignes, rendez-vous, idées : seuls les membres de la branche lisent ce tableau.', small: true })}</div>
        </section>
        <section class="card">
          <div class="card-h"><h2>${icon('compass')}Expéditions de la branche</h2>
            <button class="btn btn-ghost btn-sm" data-act="launch">${icon('plus', 'ico-sm')}Lancer</button></div>
          <div class="card-b">${d.expeditions.length ? html`<div class="stack">${join(d.expeditions, (e) => expCard(e))}</div>`
            : emptyState({ icon: 'compass', text: 'Aucune expédition rattachée à la branche pour le moment.', small: true })}</div>
        </section>
      </div>
      <section class="card">
        <div class="card-h"><h2>${icon('users')}Membres</h2><span class="pill-num">${d.members.length}</span></div>
        <div class="card-b">${d.members.length ? html`<ul class="list">${join(d.members, (p) => html`<li>
            ${who(p, { size: 'sm', ring: true, crown: p.role === 'chef', sub: roleLabel(p) })}
            <span class="grow"></span>
            <span class="xsmall faint tnum" title="Sorties sur 30 jours / au total">${num(p.month)} · ${num(p.total)}</span>
          </li>`)}</ul>
          <p class="xsmall faint mt">Chiffres : sorties sur 30 jours · au total.</p>`
          : emptyState({ icon: 'users', text: 'Personne dans la branche pour le moment.', small: true })}</div>
      </section>
    </div>`);

  const refresh = ctx.refresh;
  let stock = null;
  const loadStock = async () => {
    if (!stock) stock = (await rpc('get_stock')).resources.filter((r) => r.active);
    return stock;
  };
  const findPost = (pid) => d.posts.find((p) => p.id === pid);
  const reports = m.reports || [];
  bind(ctx.root, {
    ...expHandlers(refresh),
    'edit-branch': () => openBranchModal(b, refresh),
    launch: () => openLaunchModal({ branch: id }),
    'launch-here': (el) => openLaunchModal({ branch: id, location_id: el.dataset.id }),
    post: () => openPostModal(b, null, d.can_edit, refresh),
    'edit-post': (el) => openPostModal(b, findPost(el.dataset.id), d.can_edit, refresh),
    pin: (el) => busy(el, async () => {
      const p = findPost(el.dataset.id);
      await q(sb.from('posts').update({ pinned: !p.pinned }).eq('id', p.id));
      await refresh();
    }),
    'del-post': async (el) => {
      if (!(await confirmBox({ title: 'Supprimer le message ?', text: 'Il disparaîtra du tableau de la branche.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await q(sb.from('posts').delete().eq('id', el.dataset.id)); await refresh(); }, 'Message supprimé.');
    },
    // Rayonnement
    sell: (el) => busy(el, async () => openSaleModal(await loadStock(), refresh)),
    move: (el) => busy(el, async () => openMoveModal(await loadStock(), refresh)),
    prices: (el) => busy(el, async () => openPricesModal(await loadStock(), refresh)),
    handle: (el) => openHandleModal(m.requests.find((r) => r.id === el.dataset.id), refresh),
    'req-del': async (el) => {
      if (!(await confirmBox({ title: 'Supprimer la demande ?', text: 'Elle sera retirée de la liste.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await q(sb.from('supply_requests').delete().eq('id', el.dataset.id)); await refresh(); }, 'Demande supprimée.');
    },
    // Exploration
    'more-missing': (el) => { el.closest('.card-b').querySelectorAll('li[hidden]').forEach((li) => { li.hidden = false; }); el.remove(); },
    report: (el) => openReportModal(m.locations, el.dataset.id || null, refresh),
    'edit-report': (el) => {
      const r = reports.find((x) => x.id === el.dataset.id);
      openReportModal(m.locations, null, refresh, r);
    },
    'del-report': async (el) => {
      if (!(await confirmBox({ title: 'Supprimer le rapport ?', text: 'Le danger du lieu reste tel quel.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await q(sb.from('scout_reports').delete().eq('id', el.dataset.id)); await refresh(); }, 'Rapport supprimé.');
    },
  });
}
