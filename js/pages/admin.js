// Gérance : membres, inscriptions, rôles, paie, trésorerie, ressources, paramètres, journal, système.
import {
  html, join, attr, rpc, state, bind, CONFIG, branchById, isGerance, money, num, signed, plural,
  fmtDate, fmtDateTime, fmtRel, fmtDuration, toast, busy, openModal, confirmBox, go, currency,
  ROLES, MEMBER_STATUS, TREASURY_KIND, wishesOf, branchesOf, deN,
} from '../core.js';
import { icon, stars, resArt, RESOURCE_ICONS, planBase } from '../icons.js';
import {
  pageHead, who, avatar, branchTag, branchTags, roleTag, tierBadge, emptyState, stat, memberSelect, safeColor,
  RES_CATS, resCat, lowAlertOn, byCategory, resHay, matcher,
} from '../ui.js';
import { openTreasuryModal } from './treasury.js';
import { openPricesModal } from './stock.js';
import { refreshMe } from '../app.js';

const TABS = [
  ['membres', 'Membres', 'users'],
  ['inscriptions', 'Inscriptions', 'user-plus'],
  ['roles', 'Rôles', 'crown'],
  ['paie', 'Paie', 'wallet'],
  ['tresorerie', 'Trésorerie', 'coins'],
  ['ressources', 'Ressources', 'crate'],
  ['parametres', 'Paramètres', 'sliders'],
  ['journal', 'Journal', 'scroll'],
  ['systeme', 'Système', 'pulse'],
];
const STATUS_BADGE = { actif: 'good', suspendu: 'warn', ancien: 'plain', refuse: 'bad', en_attente: 'info' };

const branchOptions = (sel) => html`<option value="">Sans branche</option>${join(state.branches, (b) => html`<option value="${b.id}"${attr(sel === b.id, 'selected')}>${b.name}</option>`)}`;
const roleOptions = (sel) => join(Object.entries(ROLES), ([k, l]) => html`<option value="${k}"${attr(sel === k, 'selected')}>${l}</option>`);

// ───── Branches d'un membre : une principale (celle qu'un chef dirige) et d'autres en plus ─────
const alsoOf = (p) => branchesOf(p).filter((id) => id !== p.branch);
const allOf = (main, also) => (main ? [main, ...also.filter((id) => id !== main)] : []);
const pickedAlso = (box) => [...box.querySelectorAll('input[name="also"]:checked')].map((i) => i.value);

// Cases « Aussi dans » : la branche principale n'y figure pas, et sans principale il n'y en a pas.
function alsoChips(main, also, { label, act = '' }) {
  return html`<div class="bpick-list" role="group" aria-label="${label}">${join(state.branches, (b) => html`<label class="bpick" style="--c:${safeColor(b.color)}"${attr(b.id === main, 'hidden')}>
    <input type="checkbox" name="also" value="${b.id}"${attr(b.id !== main && also.includes(b.id), 'checked')}${attr(!!act, 'data-change', act)}>${icon('plus', 'bp-off')}${icon('check', 'bp-on')}<span>${b.name}</span></label>`)}</div>`;
}

// Après un changement de branche principale
function syncPicker(box) {
  const sel = box.querySelector('[data-main]');
  const zone = box.querySelector('[data-also]');
  if (!sel || !zone) return;
  const main = sel.value;
  zone.hidden = !main;
  zone.querySelectorAll('input[name="also"]').forEach((i) => {
    i.closest('.bpick').hidden = i.value === main;
    if (!main || i.value === main) i.checked = false;
  });
}

// Champs du formulaire d'inscription et de la fiche membre
function branchFields(main, also, who) {
  return html`<div class="field bpick-field" data-also${attr(!main, 'hidden')}>
    <span class="label">Autres branches (facultatif)</span>
    ${alsoChips(main, also, { label: `Autres branches de ${who}` })}
  </div>`;
}
// Changements de rôles pas encore enregistrés (gardés si la page se recharge)
const roleEdits = new Map();

// Part du butin d'un participant, même calcul que la base (expedition_shares) :
// part du rang × valeur du butin, partagée selon le poids de chacun (avis × bonus du chef d'expédition).
export const sharePct = (s, tier) => Number(tier === 'majeure' ? s.share_majeure : tier === 'legendaire' ? s.share_legendaire : s.share_mineure) || 0;
export const rateFor = (s, rating) => (Number(s[`rate_${rating || 3}`]) || 0) / 100;
export const economyPct = (s, tier) => Math.max(0, Math.min(Number(s.economy_pct) || 0, 100 - sharePct(s, tier)));

function detailsList(details) {
  if (!details || !details.length) return html`<p class="xsmall faint">Aucune participation : prime libre.</p>`;
  return html`<ul class="list pay-details">${join(details, (x) => html`<li>
    <div class="grow" style="min-width:0"><a class="small" href="#/expedition/${x.expedition_id}"><b>n°${x.num}</b> ${x.title}</a>
      <div class="xsmall faint row-wrap" style="gap:6px">${tierBadge(x.tier)}${x.loot_value != null ? html`<span>Butin ${money(x.loot_value)}${x.share_pct != null ? ` · ${num(x.share_pct)} %` : ''}</span>` : ''}${x.minutes != null ? html`<span>${fmtDuration(x.minutes)}</span>` : ''}
        ${x.chest ? html`<span class="gold">Coffre</span>` : ''}${x.leader ? html`<span>Chef d'expédition</span>` : ''}
        ${x.absent ? html`<span class="warn-text">Absent</span>` : x.rating ? stars(x.rating) : html`<span>Sans avis</span>`}</div></div>
    <b class="tnum nowrap">${money(x.amount)}</b></li>`)}</ul>`;
}

// Expéditions dont la part va (ou est allée) à l'économie
function economyList(list) {
  return html`<ul class="list pay-details">${join(list, (x) => html`<li>
    <div class="grow" style="min-width:0"><a class="small" href="#/expedition/${x.id}"><b>n°${x.num}</b> ${x.title}</a>
      <div class="xsmall faint row-wrap" style="gap:6px">${tierBadge(x.tier)}${x.loot_value != null ? html`<span>Butin ${money(x.loot_value)} · ${num(x.pct)} %</span>` : ''}</div></div>
    <b class="tnum nowrap">${money(x.amount)}</b></li>`)}</ul>`;
}

// ───────────────────────── Membres ─────────────────────────
function inscription(p) {
  return html`<form class="cand" data-form="approve" data-id="${p.id}" novalidate>
    <div class="cand-head">
      ${avatar(p, 'md')}
      <div class="grow"><b>${p.display_name}</b><div class="xsmall faint">@${p.username} · inscription envoyée ${sentAt(p.created_at)}</div></div>
      ${wishTags(p)}
    </div>
    <div class="form-row three">
      <div class="field"><label for="a-b-${p.id}">Branche principale</label><select class="select" id="a-b-${p.id}" name="branch" data-main data-change="bp-main">${branchOptions(wishesOf(p)[0])}</select></div>
      <div class="field"><label for="a-r-${p.id}">Rôle</label><select class="select" id="a-r-${p.id}" name="role">${roleOptions('membre')}</select></div>
      <div class="field"><label for="a-g-${p.id}">Grade (facultatif)</label><input class="input" id="a-g-${p.id}" name="grade" maxlength="40" placeholder="Ex. Apprenti"></div>
    </div>
    ${branchFields(wishesOf(p)[0], wishesOf(p).slice(1), p.display_name)}
    <div class="row-wrap">
      <button class="btn btn-good btn-sm" type="submit">${icon('check', 'ico-sm')}Valider l'inscription</button>
      <button class="btn btn-ghost btn-sm" type="button" data-act="reject" data-id="${p.id}">${icon('x', 'ico-sm')}Refuser</button>
    </div>
  </form>`;
}

function wishTags(p) {
  const list = wishesOf(p);
  if (!list.length) return html`<span class="xsmall faint">Pas de branche souhaitée</span>`;
  return html`<span class="wish-tags"><span class="xsmall faint">${list.length > 1 ? 'Souhaite :' : 'Souhaite'}</span>${join(list, (id) => branchTag(id))}</span>`;
}

function sentAt(d) {
  const r = fmtRel(d);
  return /^(il y a|à l'instant)/.test(r) ? r : `le ${r}`;
}

function inscriptionsTab(d) {
  const refused = d.members.filter((p) => p.status === 'refuse');
  return html`
    <section class="card${d.pending.length ? ' glow' : ''}">
      <div class="card-h"><h2>${icon('user-plus')}Inscriptions en attente</h2>${d.pending.length ? html`<span class="badge gold">${d.pending.length} en attente</span>` : ''}</div>
      <div class="card-b">${d.pending.length ? html`
        <p class="small muted">Choisis la branche principale et le rôle de chaque personne, ajoute d'autres branches si besoin, puis valide son inscription : elle a accès au site tout de suite. Les chefs peuvent aussi accueillir dans leur branche les personnes qui l'ont demandée, depuis la page Demandes.</p>
        <div class="stack mt">${join(d.pending, inscription)}</div>`
        : emptyState({ icon: 'user-plus', title: 'Aucune inscription en attente', text: "Chaque nouveau compte arrive ici. Il n'a pas accès au site tant que tu n'as pas validé son inscription.", small: true })}</div>
    </section>
    ${refused.length ? html`<section class="card mt-lg">
      <div class="card-h"><h2>${icon('ban')}Inscriptions refusées</h2><span class="pill-num">${refused.length}</span></div>
      <div class="card-b">
        <p class="small muted">Ces comptes n'ont pas accès au site. Remets une inscription en attente pour la valider, ou supprime le compte pour libérer l'identifiant.</p>
        <div class="table-wrap mt"><table class="table stack">
          <thead><tr><th>Compte</th><th>Branches souhaitées</th><th>Inscription</th><th></th></tr></thead>
          <tbody>${join(refused, (p) => html`<tr>
            <td class="lead">${who(p, { size: 'sm', sub: `@${p.username}`, link: false })}</td>
            <td data-label="Branches souhaitées">${wishesOf(p).length ? html`<span class="wish-tags">${join(wishesOf(p), (id) => branchTag(id))}</span>` : html`<span class="faint small">Aucune</span>`}</td>
            <td class="small faint nowrap" data-label="Inscription">${fmtDate(p.created_at)}</td>
            <td class="actions">
              <button class="btn btn-ghost btn-xs" data-act="unreject" data-id="${p.id}">${icon('back', 'ico-sm')}Remettre en attente</button>
              <button class="btn btn-ghost btn-xs" data-act="del-member" data-id="${p.id}" aria-label="Supprimer le compte de ${p.display_name}" title="Supprimer le compte">${icon('trash', 'ico-sm')}</button>
            </td></tr>`)}</tbody>
        </table></div>
      </div>
    </section>` : ''}`;
}

// ───────────────────────── Membres ─────────────────────────
function memberRows(list) {
  if (!list.length) return html`<tr><td colspan="7">${emptyState({ icon: 'users', text: 'Aucun membre ne correspond.', small: true })}</td></tr>`;
  return join(list, (p) => html`<tr>
    <td class="lead">${who(p, { size: 'sm', sub: p.grade || `@${p.username}`, crown: p.role === 'gerance' })}</td>
    <td data-label="Branches">${branchTags(p)}</td>
    <td data-label="Rôle">${roleTag(p.role)}${p.stock_manager && p.role !== 'gerance' ? html` <span class="badge plain" title="Gère l'entrepôt, les ventes et les prix">${icon('crate', 'ico-sm')}Intendance</span>` : ''}</td>
    <td data-label="Statut"><span class="badge ${STATUS_BADGE[p.status] || 'plain'}">${MEMBER_STATUS[p.status] || p.status}</span></td>
    <td class="num" data-label="Expéditions">${num(p.expeditions)}</td>
    <td class="small faint nowrap" data-label="Vu">${p.last_seen_at ? fmtRel(p.last_seen_at) : 'Jamais'}</td>
    <td class="actions">
      <button class="btn btn-ghost btn-xs" data-act="edit-member" data-id="${p.id}">${icon('edit', 'ico-sm')}Modifier</button>
      <button class="btn btn-ghost btn-xs" data-act="pwd" data-id="${p.id}" aria-label="Nouveau mot de passe pour ${p.display_name}" title="Nouveau mot de passe">${icon('key', 'ico-sm')}</button>
      ${p.id !== state.me.id ? html`<button class="btn btn-ghost btn-xs" data-act="del-member" data-id="${p.id}" aria-label="Supprimer ${p.display_name}" title="Supprimer le compte">${icon('trash', 'ico-sm')}</button>` : ''}
    </td></tr>`);
}

const isMember = (p) => p.status !== 'refuse';

function membersTab(d) {
  const counts = {};
  const members = d.members.filter(isMember);
  members.forEach((p) => { counts[p.status] = (counts[p.status] || 0) + 1; });
  return html`
    ${d.pending.length ? html`<div class="notice">${icon('user-plus')}<div><b>${plural(d.pending.length, 'inscription attend', 'inscriptions attendent')}</b> ta validation. <a class="gold" href="#/gerance/inscriptions">Valider les inscriptions</a></div></div>` : ''}
    <section class="card${d.pending.length ? ' mt-lg' : ''}">
      <div class="card-h"><h2>${icon('users')}Membres</h2><span class="pill-num">${members.length}</span></div>
      <div class="card-b">
        <div class="toolbar">
          <div class="seg" role="group" aria-label="Filtrer par statut">
            ${join([['actif', 'Actifs'], ['suspendu', 'Suspendus'], ['ancien', 'Anciens'], ['tous', 'Tous']], ([k, l]) => html`<button class="${k === 'actif' ? 'on' : ''}" data-act="mfilter" data-f="${k}">${l}${k !== 'tous' ? html` <span class="n">${counts[k] || 0}</span>` : ''}</button>`)}
          </div>
          <label class="search"><span class="sr-only">Chercher un membre</span>${icon('search')}<input class="input" type="search" placeholder="Chercher un membre" data-input="msearch"></label>
        </div>
        <div class="table-wrap"><table class="table stack">
          <thead><tr><th>Membre</th><th>Branches</th><th>Rôle</th><th>Statut</th><th class="num">Expé.</th><th>Vu</th><th></th></tr></thead>
          <tbody data-members></tbody>
        </table></div>
      </div>
    </section>`;
}

function openMemberModal(p, onDone) {
  openModal({
    title: `Fiche ${deN(p.display_name)}`,
    icon: 'user',
    body: html`<div class="form">
      <div class="row">${avatar(p, 'md')}<div><b>${p.display_name}</b><div class="xsmall faint">@${p.username}${p.joined_at ? ` · membre depuis le ${fmtDate(p.joined_at)}` : ''}</div></div></div>
      <div class="form-row">
        <div class="field"><label for="m-b">Branche principale</label><select class="select" id="m-b" name="branch" data-main>${branchOptions(p.branch)}</select></div>
        <div class="field"><label for="m-r">Rôle</label><select class="select" id="m-r" name="role">${roleOptions(p.role)}</select></div>
      </div>
      ${branchFields(p.branch, alsoOf(p), p.display_name)}
      <div class="form-row">
        <div class="field"><label for="m-g">Grade</label><input class="input" id="m-g" name="grade" maxlength="40" value="${p.grade}" placeholder="Ex. Archéologue confirmé"></div>
        <div class="field"><label for="m-s">Statut</label><select class="select" id="m-s" name="status">${join(['actif', 'suspendu', 'ancien'], (k) => html`<option value="${k}"${attr(p.status === k, 'selected')}>${MEMBER_STATUS[k]}</option>`)}</select></div>
      </div>
      <label class="switch"><input type="checkbox" name="stock_manager"${attr(p.stock_manager, 'checked')}><span><b>Intendance</b> : gère l'entrepôt, les ventes, les prix et les demandes. La Gérance l'a toujours.</span></label>
      <p class="xsmall faint">Suspendu : plus d'accès au site. Ancien : garde son historique sans accès. Un chef de branche gère la page et les expéditions de sa branche principale.</p>
    </div>`,
    onMount: (dlg) => dlg.addEventListener('change', (e) => { if (e.target.matches('[data-main]')) syncPicker(dlg); }),
    onSubmit: async (f, v) => {
      const stock = !!f.querySelector('[name="stock_manager"]').checked;
      await rpc('update_member', { p_user: p.id, p_branch: v.branch || null, p_role: v.role, p_grade: v.grade || '', p_status: v.status,
        p_branches: allOf(v.branch, pickedAlso(f)), ...(stock !== !!p.stock_manager ? { p_stock_manager: stock } : {}) });
      toast('Fiche mise à jour.');
      await onDone();
    },
  });
}

function openPasswordModal(p) {
  openModal({
    title: `Mot de passe ${deN(p.display_name)}`,
    icon: 'key',
    body: html`<div class="form">
      <p class="small muted">Pour un membre qui a oublié le sien. Donne-lui le nouveau mot de passe en privé : il pourra le changer depuis son profil.</p>
      <div class="field"><label for="pw-1">Nouveau mot de passe</label><input class="input" id="pw-1" name="pw" type="text" minlength="6" maxlength="72" autocomplete="off" required></div>
    </div>`,
    submit: 'Changer le mot de passe',
    onSubmit: async (f, v) => {
      if (!v.pw || v.pw.length < 6) throw new Error('Six caractères minimum.');
      await rpc('set_member_password', { p_user: p.id, p_password: v.pw });
      toast(`Mot de passe ${deN(p.display_name)} changé.`);
    },
  });
}

// ───────────────────────── Paie ─────────────────────────
async function payTab(ctx) {
  const payId = ctx.query.get('paie');
  if (payId) return payrollDetail(ctx, payId);
  const [pv, tr] = await Promise.all([rpc('get_payroll_preview'), rpc('get_treasury')]);
  const lines = pv.lines.map((l) => ({ ...l, amount: Number(l.computed) || 0, include: true }));
  const history = tr.payrolls || [];
  const eco = pv.economy || { pct: 0, total: 0, expeditions: [] };
  const ecoList = eco.expeditions.filter((x) => Number(x.amount) > 0);
  const view = html`
    <div class="grid g-4">
      ${stat({ label: 'Salaires calculés', icon: 'wallet', value: money(pv.total), sub: `${plural(lines.length, 'membre', 'membres')} · ${plural(pv.expeditions, 'expédition', 'expéditions')}` })}
      ${stat({ label: "Part de l'économie", icon: 'scale', value: money(eco.total), sub: `${num(eco.pct)} % du butin des expéditions clôturées` })}
      ${stat({ label: 'Trésorerie', icon: 'coins', value: money(pv.balance), sub: 'Coffre de la section' })}
      ${stat({ label: 'En attente de clôture', icon: 'hourglass', value: num(pv.waiting), sub: 'Expéditions rentrées' })}
    </div>
    ${!pv.economy ? html`<div class="notice warn mt">${icon('alert')}<div>La base n'est pas à jour : relance le script d'installation dans Supabase (SQL Editor, puis Run) pour calculer la part de l'économie.</div></div>` : ''}
    ${pv.waiting ? html`<div class="notice warn mt">${icon('alert')}<div>${plural(pv.waiting, 'expédition est rentrée', 'expéditions sont rentrées')} sans être clôturée. Ses participants entreront dans la paie après la clôture. <a class="gold" href="#/expeditions?f=retour">Voir</a></div></div>` : ''}
    <div class="grid g-main mt-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('list')}Lignes de paie</h2><button class="btn btn-ghost btn-sm" data-act="add-line">${icon('plus', 'ico-sm')}Prime ou membre</button></div>
        <div class="card-b" data-lines></div>
      </section>
      <section class="card pay-summary">
        <div class="card-h"><h2>${icon('scale')}Bilan</h2></div>
        <div class="card-b stack">
          <div class="sim">
            <div class="line"><span>Trésorerie actuelle</span><b>${money(pv.balance)}</b></div>
            <div class="line"><span>Salaires versés</span><b data-sum="total"></b></div>
            <div class="line"><span>Part de l'économie</span><b data-sum="econ"></b></div>
            <div class="line total"><span>Reste dans le coffre</span><b data-sum="final"></b></div>
          </div>
          <div class="field"><label for="pay-e">Part versée à l'économie</label>
            <div class="input-group"><input class="input num" id="pay-e" type="number" min="0" step="1" inputmode="numeric" value="${Number(eco.total) || 0}" data-input="recalc" data-econ><span class="addon">${currency()}</span></div>
            <span class="hint">${num(eco.pct)} % de la valeur du butin des expéditions clôturées depuis la dernière paie. Tu peux corriger le montant. La section garde le reste.</span></div>
          ${ecoList.length ? html`<details class="fold"><summary>${plural(ecoList.length, 'expédition compte', 'expéditions comptent')} pour l'économie<span class="chev">${icon('chev-r', 'ico-sm')}</span></summary>
            <div class="fold-b">${economyList(ecoList)}</div></details>` : ''}
          <div class="notice bad" data-short hidden>${icon('alert')}<div data-short-text></div></div>
          <div class="field"><label for="pay-l">Libellé</label><input class="input" id="pay-l" maxlength="120" value="Paie du ${fmtDate(new Date())}"></div>
          <div class="field"><label for="pay-n">Note (facultatif)</label><textarea class="textarea" id="pay-n" maxlength="1000" style="min-height:70px"></textarea></div>
          <button class="btn btn-gold btn-lg" data-act="validate">${icon('check')}Valider la paie</button>
          <p class="xsmall faint">Chaque membre payé reçoit une notification et la paie apparaît dans son casier.</p>
        </div>
      </section>
    </div>
    <section class="card mt-lg">
      <div class="card-h"><h2>${icon('archive')}Paies précédentes</h2></div>
      <div class="card-b">${history.length ? html`<ul class="list">${join(history, (p) => html`<li>
          <span class="pill-num">n°${p.num}</span>
          <div class="grow" style="min-width:0"><a href="#/gerance/paie?paie=${p.id}"><b>${p.label || `Paie n°${p.num}`}</b></a>
            <div class="xsmall faint">${fmtDate(p.created_at)} · ${p.author ? p.author.display_name : ''} · ${p.paid_lines}/${p.lines} remis</div></div>
          <div class="right"><b class="tnum">${money(p.total_salaries)}</b>${p.economy_amount ? html`<div class="xsmall faint">+ ${money(p.economy_amount)} à l'économie</div>` : ''}</div>
        </li>`)}</ul>`
        : emptyState({ icon: 'wallet', text: 'Aucune paie validée pour le moment.', small: true })}</div>
    </section>`;

  ctx.root.querySelector('[data-tab]').innerHTML = String(view);
  const box = ctx.root.querySelector('[data-lines]');
  const sumEl = (k) => ctx.root.querySelector(`[data-sum="${k}"]`);
  const econInput = ctx.root.querySelector('[data-econ]');
  const shortBox = ctx.root.querySelector('[data-short]');
  const validateBtn = ctx.root.querySelector('[data-act="validate"]');

  const drawLines = () => {
    box.innerHTML = String(lines.length ? html`<div class="table-wrap"><table class="table stack pay-table">
      <thead><tr><th style="width:36px"><span class="sr-only">Inclure</span></th><th>Membre</th><th>Participations</th><th class="num">Calculé</th><th class="num">Versé</th></tr></thead>
      <tbody>${join(lines, (l, i) => html`<tr class="${l.include ? '' : 'off'}">
        <td><label class="check" title="Inclure dans la paie"><input type="checkbox" data-change="inc" data-i="${i}"${attr(l.include, 'checked')}><span class="sr-only">Inclure ${l.display_name}</span></label></td>
        <td class="lead">${who(l, { size: 'sm', sub: l.branch ? branchById(l.branch)?.name : 'Sans branche' })}</td>
        <td data-label="Participations">${l.details && l.details.length ? html`<details class="fold"><summary>${plural(l.participations, 'participation', 'participations')}<span class="chev">${icon('chev-r', 'ico-sm')}</span></summary><div class="fold-b">${detailsList(l.details)}</div></details>`
          : html`<span class="badge plain">Prime</span>`}</td>
        <td class="num" data-label="Calculé">${money(l.computed || 0)}</td>
        <td class="num" data-label="Versé"><div class="input-group" style="justify-content:flex-end"><input class="input num input-sm" type="number" min="0" step="1" inputmode="numeric" value="${l.amount}" data-input="amount" data-i="${i}" aria-label="Montant versé à ${l.display_name}" style="max-width:130px"><span class="addon">${currency()}</span></div></td>
      </tr>`)}</tbody></table></div>`
      : emptyState({ icon: 'wallet', title: 'Rien à payer', text: "Les participations des expéditions clôturées apparaîtront ici. Tu peux quand même verser une prime.", small: true }));
    recalc();
  };
  const recalc = () => {
    const total = lines.filter((l) => l.include).reduce((a, l) => a + Math.max(0, Math.round(Number(l.amount) || 0)), 0);
    const econ = Math.max(0, Math.round(Number(econInput.value) || 0));
    const rest = pv.balance - total - econ;
    sumEl('total').textContent = money(total);
    sumEl('econ').textContent = money(econ);
    sumEl('final').textContent = money(rest);
    const short = rest < 0;
    shortBox.hidden = !short;
    if (short) shortBox.querySelector('[data-short-text]').textContent = `Fonds insuffisants : il manque ${money(-rest)} pour payer les salaires et la part de l'économie. Vends des ressources avant de payer.`;
    const count = lines.filter((l) => l.include).length;
    validateBtn.disabled = short || (!count && !econ);
    return { total, econ, rest, count };
  };
  drawLines();

  bind(ctx.root, {
    inc: (el) => { lines[Number(el.dataset.i)].include = el.checked; el.closest('tr').classList.toggle('off', !el.checked); recalc(); },
    amount: (el) => { lines[Number(el.dataset.i)].amount = Number(el.value) || 0; recalc(); },
    recalc: () => recalc(),
    'add-line': () => {
      const taken = new Set(lines.map((l) => l.id));
      const free = pv.members.filter((m) => !taken.has(m.id));
      if (!free.length) { toast('Tous les membres actifs sont déjà dans la paie.', 'info'); return; }
      openModal({
        title: 'Ajouter une prime',
        icon: 'plus',
        body: html`<div class="form">
          <div class="field"><label>Membre</label>${memberSelect('user', free)}</div>
          <div class="field"><label for="pr-a">Montant</label><div class="input-group"><input class="input num" id="pr-a" name="amount" type="number" min="1" step="1" inputmode="numeric" required data-num><span class="addon">${currency()}</span></div></div>
        </div>`,
        submit: 'Ajouter',
        onSubmit: (f, v) => {
          if (!v.user) throw new Error('Choisis un membre.');
          if (!v.amount || v.amount <= 0) throw new Error('Indique un montant.');
          const m = free.find((x) => x.id === v.user);
          lines.push({ ...m, computed: 0, participations: 0, details: [], amount: Math.round(v.amount), include: true });
          drawLines();
        },
      });
    },
    validate: async (btn) => {
      const { total, econ, rest, count } = recalc();
      const ok = await confirmBox({
        title: 'Valider la paie ?',
        icon: 'wallet',
        text: `${count ? `${plural(count, 'membre reçoit', 'membres reçoivent')} ${money(total)} au total` : 'Aucun salaire'}${econ ? `, et ${money(econ)} vont à l'économie` : ''}. Il reste ${money(rest)} dans le coffre de la section. Les participations passent en « payé » dans les casiers. Une paie validée ne s'annule pas.`,
        confirm: 'Valider',
      });
      if (!ok) return;
      await busy(btn, async () => {
        const id = await rpc('validate_payroll', {
          p_lines: lines.filter((l) => l.include).map((l) => ({ user_id: l.id, amount: Math.max(0, Math.round(Number(l.amount) || 0)) })),
          p_label: ctx.root.querySelector('#pay-l').value.trim(),
          p_note: ctx.root.querySelector('#pay-n').value.trim(),
          p_economy_amount: recalc().econ,
          p_economy_expeditions: eco.expeditions.map((x) => x.id),
        });
        toast('Paie validée : chaque membre a été prévenu.');
        go(`#/gerance/paie?paie=${id}`);
      });
    },
  });
}

async function payrollDetail(ctx, id) {
  const p = await rpc('get_payroll', { p_id: id });
  const paid = p.lines.filter((l) => l.paid).length;
  ctx.root.querySelector('[data-tab]').innerHTML = String(html`
    <a class="btn btn-ghost btn-sm" href="#/gerance/paie">${icon('chev-l', 'ico-sm')}Retour à la paie</a>
    <div class="grid g-main mt">
      <section class="card">
        <div class="card-h"><h2>${icon('wallet')}Paie n°${p.num}${p.label ? ` · ${p.label}` : ''}</h2><span class="xsmall faint">${fmtDateTime(p.created_at)}</span></div>
        <div class="card-b">
          <div class="between small" style="margin-bottom:6px"><span class="muted">Salaires remis en main propre</span><b class="tnum">${paid}/${p.lines.length}</b></div>
          <div class="meter" style="margin-bottom:16px"><i style="width:${p.lines.length ? Math.round((paid / p.lines.length) * 100) : 0}%"></i></div>
          <div class="table-wrap"><table class="table stack">
            <thead><tr><th>Membre</th><th>Participations</th><th class="num">Calculé</th><th class="num">Versé</th><th>Remis</th></tr></thead>
            <tbody>${join(p.lines, (l) => html`<tr>
              <td class="lead">${l.id ? who(l, { size: 'sm', sub: l.branch ? branchById(l.branch)?.name : '' }) : html`<span class="faint">Compte supprimé</span>`}</td>
              <td data-label="Participations">${l.details && l.details.length ? html`<details class="fold"><summary>${plural(l.participations, 'participation', 'participations')}<span class="chev">${icon('chev-r', 'ico-sm')}</span></summary><div class="fold-b">${detailsList(l.details)}</div></details>` : html`<span class="badge plain">Prime</span>`}</td>
              <td class="num" data-label="Calculé">${money(l.computed)}</td>
              <td class="num" data-label="Versé"><b>${money(l.amount)}</b>${Number(l.amount) !== Number(l.computed) ? html`<div class="xsmall faint">${signed(Number(l.amount) - Number(l.computed))}</div>` : ''}</td>
              <td data-label="Remis"><label class="switch"><input type="checkbox" data-change="paid" data-line="${l.line_id}"${attr(l.paid, 'checked')}><span class="small">${l.paid ? `le ${fmtDate(l.paid_at)}` : 'À remettre'}</span></label></td>
            </tr>`)}</tbody></table></div>
        </div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('scale')}Résumé</h2></div>
        <div class="card-b stack">
          <dl class="kv">
            <dt>Trésorerie avant</dt><dd>${money(p.balance_before)}</dd>
            <dt>Salaires</dt><dd class="amount-neg">${signed(-p.total_salaries)}</dd>
            <dt>Part de l'économie</dt><dd class="amount-neg">${signed(-p.economy_amount)}</dd>
            <dt>Trésorerie après</dt><dd>${money(p.balance_after)}</dd>
          </dl>
          ${(p.economy_expeditions || []).some((x) => x.amount != null) ? html`<details class="fold"><summary>Part de l'économie par expédition<span class="chev">${icon('chev-r', 'ico-sm')}</span></summary>
            <div class="fold-b">${economyList(p.economy_expeditions.filter((x) => x.amount != null))}</div></details>` : ''}
          ${p.note ? html`<p class="small muted pre">${p.note}</p>` : ''}
          <p class="xsmall faint">Validée par ${p.author ? p.author.display_name : 'un compte supprimé'}.</p>
          ${paid < p.lines.length ? html`<button class="btn btn-outline btn-sm" data-act="all-paid">${icon('check', 'ico-sm')}Tout marquer remis</button>` : ''}
        </div>
      </section>
    </div>`);
  bind(ctx.root, {
    paid: async (el) => {
      el.disabled = true;
      try {
        await rpc('set_payslip_paid', { p_line: Number(el.dataset.line), p_paid: el.checked });
        await ctx.refresh();
      } catch (e) {
        el.checked = !el.checked;
        toast(e.message, 'err');
      } finally { if (el.isConnected) el.disabled = false; }
    },
    'all-paid': (btn) => busy(btn, async () => {
      for (const l of p.lines.filter((x) => !x.paid)) await rpc('set_payslip_paid', { p_line: Number(l.line_id), p_paid: true });
      await ctx.refresh();
    }, 'Tous les salaires sont marqués remis.'),
  });
}

// ───────────────────────── Trésorerie ─────────────────────────
async function treasuryTab(ctx) {
  const t = await rpc('get_treasury');
  const tot = t.totals;
  ctx.root.querySelector('[data-tab]').innerHTML = String(html`
    <div class="grid g-main">
      <div class="stack-lg">
        <section class="vault">
          <div class="lbl">Trésorerie de la section</div>
          <div class="big">${num(t.balance)}<small>${currency()}</small></div>
          <p class="muted small" style="margin-top:6px">${t.economy_due != null ? `À verser à l'économie avec la prochaine paie : ${money(t.economy_due)}` : ''}</p>
          <div class="row-wrap" style="margin-top:16px">
            <button class="btn btn-gold" data-act="op">${icon('coins')}Opération</button>
            <a class="btn btn-outline" href="#/gerance/paie">${icon('wallet')}Préparer la paie</a>
            <a class="btn btn-ghost" href="#/tresorerie">Page Trésorerie ${icon('chev-r', 'ico-sm')}</a>
          </div>
        </section>
        <section class="card">
          <div class="card-h"><h2>${icon('activity')}Dernières écritures</h2></div>
          <div class="card-b">${t.ledger.length ? html`<div class="table-wrap"><table class="table stack">
            <thead><tr><th>Date</th><th>Libellé</th><th>Type</th><th class="num">Montant</th></tr></thead>
            <tbody>${join(t.ledger.slice(0, 15), (e) => html`<tr>
              <td class="small faint nowrap" data-label="Date">${fmtDateTime(e.created_at)}</td>
              <td class="lead">${e.label}${e.actor ? html`<div class="xsmall faint">${e.actor.display_name}</div>` : ''}</td>
              <td data-label="Type"><span class="badge plain">${TREASURY_KIND[e.kind] || e.kind}</span></td>
              <td class="num ${e.amount >= 0 ? 'amount-pos' : 'amount-neg'}" data-label="Montant"><b>${signed(e.amount)}</b></td>
            </tr>`)}</tbody></table></div>` : emptyState({ icon: 'coins', text: 'Aucune écriture.', small: true })}</div>
        </section>
      </div>
      <section class="card">
        <div class="card-h"><h2>${icon('scale')}Depuis le début</h2></div>
        <div class="card-b"><dl class="kv">
          <dt>Ventes</dt><dd class="amount-pos">${signed(tot.sales)}</dd>
          <dt>Apports</dt><dd class="amount-pos">${signed(tot.contributions)}</dd>
          <dt>Salaires</dt><dd class="amount-neg">${signed(-tot.salaries)}</dd>
          <dt>Économie</dt><dd class="amount-neg">${signed(-tot.economy)}</dd>
          <dt>Dépenses</dt><dd class="amount-neg">${signed(-tot.expenses)}</dd>
          <dt>Ajustements</dt><dd>${signed(tot.adjustments)}</dd>
        </dl>
        <p class="xsmall faint mt">La part de l'économie se règle dans <a class="gold" href="#/gerance/parametres">Paramètres</a>.</p></div>
      </section>
    </div>`);
  bind(ctx.root, { op: () => openTreasuryModal(t.balance, ctx.refresh) });
}

// ───────────────────────── Ressources ─────────────────────────
function openResourceModal(r, onDone) {
  const cur = r ? planBase(r.icon) : 'generic';
  const cat = r ? resCat(r) : 'objets';
  openModal({
    title: r ? `Modifier : ${r.name}` : 'Nouvelle ressource',
    icon: 'crate',
    wide: true,
    body: html`<div class="form">
      <div class="form-row">
        <div class="field"><label for="r-n">Nom</label><input class="input" id="r-n" name="name" maxlength="60" required value="${r ? r.name : ''}" placeholder="Ex. Cristal de chakra, Plan de casque T3"></div>
        <div class="field"><label for="r-c">Catégorie</label><select class="select" id="r-c" name="category" data-cat>${join(RES_CATS, (c) => html`<option value="${c.id}"${attr(c.id === cat, 'selected')}>${c.label}</option>`)}</select>
          <span class="hint">Rangement de l'entrepôt. Un plan nommé « Plan de … T3 » se range dans l'armoire à plans.</span></div>
      </div>
      <div class="field"><span class="label">Icône</span>
        <div class="icon-pick">${join(RESOURCE_ICONS, ([k, l]) => html`<label><input type="radio" name="icon" value="${k}"${attr(cur === k, 'checked')}><span>${resArt(k)}<small>${l}</small></span></label>`)}</div></div>
      <div class="form-row three">
        <div class="field"><label for="r-p">Prix de vente</label><div class="input-group"><input class="input num" id="r-p" name="price" type="number" min="0" step="1" inputmode="numeric" required data-num value="${r ? r.price : ''}"${attr(r && r.sellable === false, 'disabled')}><span class="addon">${currency()}</span></div></div>
        <div class="field"><label for="r-u">Unité</label><input class="input" id="r-u" name="unit" maxlength="20" value="${r ? r.unit : 'unité'}"></div>
        <div class="field"><label for="r-s">Ordre d'affichage</label><input class="input num" id="r-s" name="sort" type="number" step="1" data-num value="${r ? r.sort_order : 0}"></div>
      </div>
      <div class="field"><label for="r-d">Description</label><textarea class="textarea" id="r-d" name="description" maxlength="500" style="min-height:70px">${r ? r.description : ''}</textarea></div>
      <label class="switch"><input type="checkbox" name="sellable" data-sellable${attr(!r || r.sellable !== false, 'checked')}><span>Se revend : elle a un prix et peut entrer dans une vente</span></label>
      <label class="switch"><input type="checkbox" name="low_alert" data-low${attr(r ? lowAlertOn(r) : false, 'checked')}><span>Signaler quand le stock est bas (seuil des Paramètres)</span></label>
      <label class="switch"><input type="checkbox" name="active"${attr(!r || r.active, 'checked')}><span>Active : visible dans l'entrepôt, le butin et les ventes</span></label>
    </div>`,
    submit: r ? 'Enregistrer' : 'Ajouter',
    onMount: (dlg) => {
      const sell = dlg.querySelector('[data-sellable]');
      const price = dlg.querySelector('#r-p');
      sell.addEventListener('change', () => {
        price.disabled = !sell.checked;
        if (!sell.checked) price.value = '0';
      });
      // Nouvelle ressource : l'alerte suit la catégorie (coupée pour les plans et les objets)
      if (!r) {
        const low = dlg.querySelector('[data-low]');
        const catSel = dlg.querySelector('[data-cat]');
        const syncLow = () => { low.checked = !['plans', 'objets'].includes(catSel.value); };
        catSel.addEventListener('change', syncLow);
        syncLow();
      }
    },
    onSubmit: async (f, v) => {
      if (!v.name || v.name.length < 2) throw new Error('Donne un nom à la ressource.');
      const sellable = !!v.sellable;
      const price = sellable ? v.price : 0;
      if (price == null || price < 0) throw new Error('Indique un prix de vente.');
      // Icône de plan : le sceau prend le tier écrit à la fin du nom (« … T3 »)
      let ic = v.icon || 'generic';
      const tier = /\bT\s*([1-9])\s*$/i.exec(v.name);
      if (/^plan(-[a-z]+)?$/.test(ic) && tier) ic = `${ic}-t${tier[1]}`;
      await rpc('save_resource', {
        p_id: r ? r.id : null, p_name: v.name, p_icon: ic, p_price: Math.round(price),
        p_unit: v.unit || 'unité', p_description: v.description || '', p_sort: Math.round(v.sort || 0), p_active: !!v.active,
        p_sellable: sellable, p_category: v.category || 'objets', p_low_alert: !!v.low_alert,
      });
      toast(r ? 'Ressource mise à jour.' : 'Ressource ajoutée.');
      await onDone();
    },
  });
}

function resourcesTab(d) {
  return html`<section class="card">
    <div class="card-h"><h2>${icon('crate')}Ressources et prix</h2><div class="row" style="gap:8px"><button class="btn btn-outline btn-sm" data-act="prices">${icon('coins', 'ico-sm')}Changer les prix</button><button class="btn btn-gold btn-sm" data-act="new-res">${icon('plus', 'ico-sm')}Nouvelle ressource</button></div></div>
    <div class="card-b">
      <p class="small muted" style="margin-bottom:12px">Le prix de vente sert à estimer le butin et pré-remplit les ventes. Une ressource avec un historique se désactive au lieu d'être supprimée.</p>
      <label class="search res-search" style="max-width:420px;margin-bottom:10px"><span class="sr-only">Chercher une ressource</span>${icon('search')}<input class="input input-sm" type="search" autocomplete="off" placeholder="Chercher une ressource" data-input="res-q"></label>
      <div class="table-wrap"><table class="table stack">
        <thead><tr><th>Ressource</th><th class="num">Prix</th><th class="num">En stock</th><th>État</th><th></th></tr></thead>
        ${join(byCategory(d.resources), (g) => html`<tbody data-res-group>
        <tr class="group-row"><th colspan="5">${resArt(g.art)}${g.label} <span class="faint">· ${g.list.length}</span></th></tr>
        ${join(g.list, (r) => html`<tr${attr(!r.active, 'class', 'faint')} data-hay="${resHay(r)}">
          <td class="lead"><span class="row">${resArt(r.icon)}<span><b>${r.name}</b><span class="xsmall faint" style="display:block">par ${r.unit}${lowAlertOn(r) ? '' : ' · sans alerte de stock'}</span></span></span></td>
          <td class="num" data-label="Prix">${r.sellable === false ? html`<span class="faint">Ne se revend pas</span>` : html`<b>${money(r.price)}</b>`}</td>
          <td class="num" data-label="En stock">${num(r.quantity)}</td>
          <td data-label="État">${r.active ? html`<span class="badge good">Active</span>` : html`<span class="badge plain">Désactivée</span>`}</td>
          <td class="actions"><button class="btn btn-ghost btn-xs" data-act="edit-res" data-id="${r.id}">${icon('edit', 'ico-sm')}Modifier</button>
            <button class="btn btn-ghost btn-xs" data-act="del-res" data-id="${r.id}" aria-label="Supprimer ${r.name}">${icon('trash', 'ico-sm')}</button></td>
        </tr>`)}</tbody>`)}</table></div>
      <p class="small faint center mt" data-res-none hidden>Aucune ressource ne correspond.</p>
    </div>
  </section>`;
}

// ───────────────────────── Paramètres ─────────────────────────
const ZONES = ['Europe/Paris', 'Europe/Brussels', 'Europe/Zurich', 'Europe/Luxembourg', 'America/Montreal', 'America/Toronto',
  'America/Martinique', 'America/Guadeloupe', 'America/Cayenne', 'Indian/Reunion', 'Indian/Mayotte', 'Pacific/Noumea',
  'Pacific/Tahiti', 'Africa/Casablanca', 'Africa/Algiers', 'Africa/Tunis', 'Africa/Dakar', 'Africa/Abidjan', 'UTC'];
const RATE_WORDS = ['', 'Décevant', 'Discret', 'Correct', 'Impliqué', 'Exemplaire'];

function settingsTab(d) {
  const s = d.settings;
  const n = (name, label, value, { suffix, min = 0, max, hint } = {}) => html`<div class="field"><label for="s-${name}">${label}</label>
    <div class="input-group"><input class="input num" id="s-${name}" name="${name}" type="number" min="${min}"${max != null ? html` max="${max}"` : ''} step="1" inputmode="numeric" data-num required value="${value}" data-input="sim">${suffix ? html`<span class="addon">${suffix}</span>` : ''}</div>
    ${hint ? html`<span class="hint">${hint}</span>` : ''}</div>`;
  return html`<form class="grid g-main" data-form="settings" novalidate>
    <div class="stack-lg">
      <section class="card"><div class="card-h"><h2>${icon('flag')}Section</h2></div><div class="card-b form">
        <div class="form-row">
          <div class="field"><label for="s-name">Nom de la section</label><input class="input" id="s-name" name="section_name" maxlength="60" required value="${s.section_name}"></div>
          <div class="field"><label for="s-cur">Monnaie</label><input class="input" id="s-cur" name="currency" maxlength="12" required value="${s.currency}"></div>
        </div>
        <div class="field"><label for="s-tz">Fuseau horaire</label><input class="input" id="s-tz" name="timezone" list="tz-list" required value="${s.timezone}">
          <datalist id="tz-list">${join(ZONES, (z) => html`<option value="${z}"></option>`)}</datalist>
          <span class="hint">Fixe le jour de l'expédition du jour et les dates affichées.</span></div>
        <div class="field">
          <label class="switch"><input type="checkbox" name="planning_open"${attr(s.planning_open, 'checked')}><span>Tous les membres peuvent ajouter au planning</span></label>
          <span class="hint">Sinon, seuls la Gérance et les chefs de branche ajoutent des rendez-vous. Chacun peut toujours modifier ou annuler ce qu'il a ajouté.</span></div>
      </section>
      <section class="card"><div class="card-h"><h2>${icon('wallet')}Salaires</h2></div><div class="card-b form">
        ${s.share_mineure == null ? html`<div class="notice warn">${icon('alert')}<div>La base n'est pas à jour : relance le script d'installation dans Supabase (SQL Editor, puis Run) avant de régler les salaires.</div></div>` : ''}
        <p class="small muted">Chaque expédition clôturée reverse à ses participants une part de la valeur de son butin, aux prix de l'entrepôt, et une autre part va à l'économie avec la paie suivante. La section garde le reste dans son coffre. Les ressources qui ne se revendent pas ne comptent pas, et une expédition sans butin ne verse rien.</p>
        <div class="form-row three">
          ${n('share_mineure', 'Part Mineure', s.share_mineure, { suffix: '%', max: 100 })}
          ${n('share_majeure', 'Part Majeure', s.share_majeure, { suffix: '%', max: 100 })}
          ${n('share_legendaire', 'Part Légendaire', s.share_legendaire, { suffix: '%', max: 100 })}
        </div>
        <div class="form-row">
          ${n('economy_pct', "Part versée à l'économie", s.economy_pct ?? 30, { suffix: '%', max: 100, hint: "Pour tous les rangs, prise sur le butin et versée avec la paie. Avec la part des participants, elle ne dépasse pas 100 %." })}
          ${n('leader_bonus_pct', "Bonus chef d'expédition", s.leader_bonus_pct, { suffix: '%', hint: 'Sa part pèse plus lourd que celle des autres.' })}
        </div>
        <div class="field"><span class="label">Poids de chaque participant selon l'avis du chef d'expédition</span>
          <div class="rate-grid">${join([1, 2, 3, 4, 5], (i) => html`<label><span class="row" style="gap:6px">${stars(i)}</span><span class="xsmall faint">${RATE_WORDS[i]}</span>
            <span class="input-group"><input class="input num" name="rate_${i}" type="number" min="0" max="1000" step="1" data-num required value="${s[`rate_${i}`]}" data-input="sim" aria-label="Poids pour ${i} sur 5"><span class="addon">%</span></span></label>`)}</div>
          <span class="hint">La part à partager est répartie selon ces poids : à 150 %, on touche une fois et demie ce que touche un 100 %. Sans avis, la participation compte comme 3 sur 5. Un absent ne touche rien.</span></div>
      </div></section>
      <section class="card"><div class="card-h"><h2>${icon('crate')}Stock et expédition du jour</h2></div><div class="card-b form">
        <div class="form-row">
          ${n('stock_alert', 'Alerte de stock bas', s.stock_alert, { suffix: 'unités', hint: 'Une ressource à ce niveau ou en dessous est signalée.' })}
        </div>
        <div class="field"><label for="s-dt">Rang de l'expédition du jour</label><select class="select" id="s-dt" name="daily_tier">
          ${join([['mineure', 'Mineure'], ['majeure', 'Majeure'], ['legendaire', 'Légendaire']], ([k, l]) => html`<option value="${k}"${attr(s.daily_tier === k, 'selected')}>${l}</option>`)}</select></div>
      </div></section>
      <div><button class="btn btn-gold btn-lg" type="submit">${icon('check')}Enregistrer les paramètres</button></div>
    </div>
    <div class="stack-lg pay-summary">
      <section class="card">
        <div class="card-h"><h2>${icon('scale')}Simulateur de salaire</h2></div>
        <div class="card-b stack">
          <div class="seg" role="group" aria-label="Rang">${join([['mineure', 'Mineure'], ['majeure', 'Majeure'], ['legendaire', 'Légendaire']], ([k, l]) => html`<button type="button" class="${k === 'majeure' ? 'on' : ''}" data-act="sim-tier" data-t="${k}">${l}</button>`)}</div>
          <div class="form-row">
            <div class="field"><label for="sim-v">Valeur du butin</label><div class="input-group"><input class="input num" id="sim-v" type="number" min="0" step="50" value="3000" data-input="sim" data-sim="loot"><span class="addon">${currency()}</span></div></div>
            <div class="field"><label for="sim-n">Participants présents</label><input class="input num" id="sim-n" type="number" min="1" max="60" step="1" value="5" data-input="sim" data-sim="count"></div>
          </div>
          <div class="field"><label for="sim-r">Avis de ce participant</label><select class="select" id="sim-r" data-change="sim" data-sim="rating">${join([1, 2, 3, 4, 5], (i) => html`<option value="${i}"${attr(i === 4, 'selected')}>${i}/5 · ${RATE_WORDS[i]}</option>`)}</select></div>
          <label class="check"><input type="checkbox" data-change="sim" data-sim="leader"><span>C'est le chef de l'expédition</span></label>
          <div class="sim" data-sim-out></div>
          <p class="xsmall faint">Les autres participants sont comptés à 3 sur 5, et l'un d'eux mène l'expédition si ce n'est pas celui-ci.</p>
        </div>
      </section>
      ${payStatsCard(d.pay_stats)}
    </div>
  </form>`;
}

function simulate(root, tier) {
  const form = root.querySelector('form[data-form="settings"]');
  if (!form) return;
  const val = (k) => Number(form.querySelector(`[name="${k}"]`).value) || 0;
  const s = {};
  ['share_mineure', 'share_majeure', 'share_legendaire', 'economy_pct', 'rate_1', 'rate_2', 'rate_3', 'rate_4', 'rate_5', 'leader_bonus_pct'].forEach((k) => { s[k] = val(k); });
  const g = (k) => root.querySelector(`[data-sim="${k}"]`);
  const loot = Math.max(0, Number(g('loot').value) || 0);
  const count = Math.min(60, Math.max(1, Math.round(Number(g('count').value) || 1)));
  const rating = Number(g('rating').value) || 3;
  const leader = g('leader').checked;
  const pct = Math.min(100, sharePct(s, tier));
  const pool = Math.round((loot * pct) / 100);
  const ePct = economyPct(s, tier);
  const econ = Math.round((loot * ePct) / 100);
  const lead = 1 + s.leader_bonus_pct / 100;
  const mineW = rateFor(s, rating) * (leader ? lead : 1);
  const plain = rateFor(s, 3);
  // Les autres : tous à 3 sur 5, dont un chef d'expédition si ce participant ne l'est pas
  const others = count - 1;
  const othersW = others <= 0 ? 0 : leader ? others * plain : plain * lead + (others - 1) * plain;
  const total = mineW + othersW;
  const mine = total > 0 ? Math.round((pool * mineW) / total) : 0;
  const one = total > 0 ? Math.round((pool * plain) / total) : 0;
  const tierLabel = tier === 'legendaire' ? 'Légendaire' : tier === 'majeure' ? 'Majeure' : 'Mineure';
  root.querySelector('[data-sim-out]').innerHTML = String(html`
    <div class="line"><span>Valeur du butin</span><b>${money(loot)}</b></div>
    <div class="line"><span>Part des participants (${tierLabel}, ${num(pct)} %)</span><b>${money(pool)}</b></div>
    <div class="line"><span>Part de l'économie (${num(ePct)} %)</span><b>${money(econ)}</b></div>
    <div class="line"><span>Reste à la section</span><b>${money(loot - pool - econ)}</b></div>
    <div class="line"><span>Avis ${rating}/5${leader ? ", chef d'expédition" : ''}</span><b>poids ${num(Math.round(mineW * 100))} %</b></div>
    <div class="line total"><span>Son salaire</span><b>${money(mine)}</b></div>
    ${others > 0 ? html`<div class="line"><span>Un participant à 3/5</span><b>${money(one)}</b></div>` : ''}`);
}

// Bilan des 30 derniers jours : ce que vaut le butin des expéditions clôturées et ce qui revient aux participants
function payStatsCard(p) {
  if (!p) return '';
  const loot = Number(p.loot) || 0;
  const wages = Number(p.wages) || 0;
  const econ = Number(p.economy_due) || 0;
  const pct = loot > 0 ? Math.round((wages / loot) * 100) : 0;
  const ePct = loot > 0 ? Math.round((econ / loot) * 100) : 0;
  return html`<section class="card">
    <div class="card-h"><h2>${icon('chart')}Les 30 derniers jours</h2></div>
    <div class="card-b">
      ${Number(p.expeditions) ? html`<dl class="kv">
        <dt>Expéditions clôturées</dt><dd>${num(p.expeditions)}</dd>
        <dt>Valeur de leur butin</dt><dd>${money(loot)}</dd>
        <dt>Salaires des participants</dt><dd>${money(wages)} <span class="faint">(${num(pct)} %)</span></dd>
        ${p.economy_due != null ? html`<dt>Part de l'économie</dt><dd>${money(econ)} <span class="faint">(${num(ePct)} %)</span></dd>` : ''}
        <dt>Reste à la section</dt><dd>${money(loot - wages - econ)}</dd>
        <dt>Ventes encaissées</dt><dd>${money(p.sales)}</dd>
        <dt>Versé à l'économie avec les paies</dt><dd>${money(p.economy)}</dd>
      </dl>
      <p class="xsmall faint mt">Avec les réglages enregistrés. Les salaires déjà payés comptent pour leur montant réel.</p>`
    : html`<p class="small muted">Aucune expédition clôturée ces 30 derniers jours.</p>`}
    </div>
  </section>`;
}

// ───────────────────────── Journal ─────────────────────────
const LOG_PAGE = 50;
function logItems(log, scope, search, limit = LOG_PAGE) {
  const s = search.trim().toLowerCase();
  const items = log.filter((a) => (scope === 'tout' || a.scope === scope)
    && (!s || `${a.actor ? a.actor.display_name : ''} ${a.summary}`.toLowerCase().includes(s)));
  if (!items.length) return emptyState({ icon: 'scroll', text: 'Rien dans le journal pour ce filtre.', small: true });
  const rest = items.length - limit;
  return html`<ul class="feed">${join(items.slice(0, limit), (a) => html`<li>
    ${avatar(a.actor, 'xs')}
    <div><div class="txt"><b>${a.actor ? a.actor.display_name : 'Système'}</b> ${a.summary}${a.scope === 'gerance' ? html` <span class="badge plain" style="vertical-align:middle">Gérance</span>` : ''}</div>
      <time datetime="${a.created_at}" title="${fmtDateTime(a.created_at)}">${fmtRel(a.created_at)}${a.link ? html` · <a class="gold" href="${a.link.startsWith('#/') ? a.link : '#/qg'}">Voir</a>` : ''}</time></div>
  </li>`)}</ul>
  ${rest > 0 ? html`<div class="center mt"><button class="btn btn-ghost btn-sm" data-act="lmore">${icon('chev-d', 'ico-sm')}Afficher ${Math.min(rest, LOG_PAGE)} entrées de plus (${rest} restantes)</button></div>` : ''}`;
}

// ───────────────────────── Système ─────────────────────────
function heartbeatState(h) {
  if (!h || !h.last_ping) return { cls: 'dead', text: 'Aucun signal reçu', help: "La tâche GitHub n'a encore jamais appelé la base. Vérifie qu'elle est activée sur la branche principale du dépôt (onglet Actions)." };
  const age = (Date.now() - new Date(h.last_ping).getTime()) / 3600000;
  if (age < 36) return { cls: '', text: 'Base éveillée', help: 'Le dernier signal date de moins de 36 heures : tout va bien.' };
  if (age < 144) return { cls: 'late', text: 'Signal en retard', help: "Plus d'un jour sans signal. Regarde l'onglet Actions du dépôt GitHub : la tâche a peut-être échoué." };
  return { cls: 'dead', text: 'Signal perdu', help: 'Plus de 6 jours sans signal : le projet risque la mise en pause. Relance la tâche depuis GitHub ou clique sur « Envoyer un signal ».' };
}

function systemTab(d) {
  const h = d.heartbeat;
  const st = heartbeatState(h);
  return html`<div class="grid g-2">
    <section class="card">
      <div class="card-h"><h2>${icon('pulse')}Réveil automatique de Supabase</h2></div>
      <div class="card-b stack">
        <div class="heartbeat"><span class="beat ${st.cls}"></span><div><b>${st.text}</b><div class="small muted">${st.help}</div></div></div>
        <dl class="kv">
          <dt>Dernier signal</dt><dd>${h && h.last_ping ? `${fmtDateTime(h.last_ping)} (${fmtRel(h.last_ping)})` : 'Jamais'}</dd>
          <dt>Signaux reçus</dt><dd>${num(h ? h.pings : 0)}</dd>
          <dt>Dernière source</dt><dd>${h && h.source ? h.source : '?'}</dd>
        </dl>
        <p class="small muted">Supabase met en pause un projet gratuit après une semaine sans activité. La tâche GitHub « Supabase keep-alive » appelle la base tous les jours : tant que ce voyant reste vert, le projet ne s'endort pas.</p>
        <div><button class="btn btn-outline btn-sm" data-act="ping">${icon('pulse', 'ico-sm')}Envoyer un signal maintenant</button></div>
      </div>
    </section>
    <div class="stack-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('link')}Connexion</h2></div>
        <div class="card-b"><dl class="kv">
          <dt>Projet Supabase</dt><dd class="mono small">${CONFIG.url.replace(/^https?:\/\//, '')}</dd>
          <dt>Identifiants</dt><dd class="small">pseudo@${CONFIG.domain}</dd>
          <dt>Comptes actifs</dt><dd>${num(d.members.filter((p) => p.status === 'actif').length)}</dd>
          <dt>Ressources</dt><dd>${num(d.resources.length)}</dd>
        </dl></div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('list')}À faire</h2></div>
        <div class="card-b"><dl class="kv">
          <dt>Inscriptions en attente</dt><dd>${num(d.pending.length)}</dd>
          <dt>Expéditions à clôturer</dt><dd>${num(d.counts.waiting_close)}</dd>
          <dt>Participations à payer</dt><dd>${num(d.counts.unpaid)} · ${money(d.counts.unpaid_total)}</dd>
        </dl></div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('download')}Sauvegarde</h2></div>
        <div class="card-b stack">
          <p class="small muted">Télécharge un fichier JSON avec les membres, le stock, la trésorerie et le journal. À garder de côté de temps en temps.</p>
          <div><button class="btn btn-ghost btn-sm" data-act="backup">${icon('download', 'ico-sm')}Télécharger la sauvegarde</button></div>
        </div>
      </section>
    </div>
  </div>`;
}

// ───────────────────────── Rôles ─────────────────────────
const sameSet = (a, b) => [...a].sort().join() === [...b].sort().join();
const sameRole = (p, e) => (p.branch || '') === e.branch && sameSet(alsoOf(p), e.also) && p.role === e.role
  && (p.grade || '').trim() === e.grade.trim() && !!p.stock_manager === !!e.stock;
const currentRole = (p) => roleEdits.get(p.id)
  || { branch: p.branch || '', also: alsoOf(p), role: p.role, grade: p.grade || '', stock: !!p.stock_manager };

function orgList(list, empty) {
  if (!list.length) return html`<p class="xsmall faint">${empty}</p>`;
  return html`<ul class="org-list">${join(list, (p) => html`<li>${who(p, { size: 'sm', sub: p.grade || '', crown: p.role === 'gerance' })}</li>`)}</ul>`;
}

function orgChart(active) {
  const ger = active.filter((p) => p.role === 'gerance');
  const loose = active.filter((p) => !branchesOf(p).length && p.role !== 'gerance');
  return html`<section class="card">
    <div class="card-h"><h2>${icon('crown')}Organisation de la section</h2><span class="pill-num">${active.length}</span></div>
    <div class="card-b">
      <div class="org-top">
        <div class="org-label">${icon('crown', 'ico-sm')}Gérance</div>
        ${orgList(ger, 'Personne à la Gérance.')}
        <i class="org-break" aria-hidden="true"></i>
        <div class="org-label" title="Gère l'entrepôt, les ventes, les prix et les demandes avec la Gérance">${icon('crate', 'ico-sm')}Intendance</div>
        ${orgList(active.filter((p) => p.stock_manager && p.role !== 'gerance'), "Personne pour l'instant : la Gérance gère seule l'entrepôt.")}
      </div>
      <div class="org-branches">${join(state.branches, (b) => {
        const people = active.filter((p) => branchesOf(p).includes(b.id));
        // Un chef ne dirige que sa branche principale
        const chefs = people.filter((p) => p.role === 'chef' && p.branch === b.id);
        return html`<div class="org-branch" style="--c:${safeColor(b.color)}">
          <div class="org-bh">${branchTag(b.id)}<span class="pill-num">${people.length}</span></div>
          <div class="org-sub">${chefs.length > 1 ? 'Chefs' : 'Chef'}</div>
          ${orgList(chefs, 'Pas de chef')}
          <div class="org-sub">Membres</div>
          ${orgList(people.filter((p) => !chefs.includes(p)), 'Aucun membre')}
        </div>`;
      })}</div>
      ${loose.length ? html`<div class="notice mt">${icon('alert')}<div><b>Sans branche :</b> ${loose.map((p) => p.display_name).join(', ')}. Choisis leur branche dans le tableau ci-dessous.</div></div>` : ''}
    </div>
  </section>`;
}

// Sur téléphone, « Chef » tient dans la liste déroulante
const roleOptionsFit = (sel) => {
  const small = window.matchMedia('(max-width: 420px)').matches;
  return join(Object.entries(ROLES), ([k, l]) => html`<option value="${k}"${attr(sel === k, 'selected')}>${small && k === 'chef' ? 'Chef' : l}</option>`);
};

function roleRow(p) {
  const e = roleEdits.get(p.id);
  const c = currentRole(p);
  return html`<tr data-id="${p.id}" class="${e ? 'dirty' : ''}">
    <td class="lead">${who(p, { size: 'sm', sub: `@${p.username}${p.id === state.me.id ? ' · toi' : ''}`, crown: p.role === 'gerance' })}</td>
    <td data-label="Branches" class="bcell">
      <select class="select" data-main data-change="r-edit" data-f="branch" aria-label="Branche principale de ${p.display_name}">${branchOptions(c.branch)}</select>
      <div class="bpick-row" data-also${attr(!c.branch, 'hidden')}><span class="bpick-cap" aria-hidden="true">Aussi dans</span>${alsoChips(c.branch, c.also, { label: `Autres branches de ${p.display_name}`, act: 'r-edit' })}</div>
    </td>
    <td data-label="Rôle"><select class="select" data-change="r-edit" data-f="role" aria-label="Rôle de ${p.display_name}">${roleOptionsFit(c.role)}</select></td>
    <td data-label="Grade"><input class="input" data-input="r-edit" data-f="grade" maxlength="40" value="${c.grade}" placeholder="Aucun" aria-label="Grade de ${p.display_name}"></td>
    <td data-label="Intendance"><label class="switch" title="${c.role === 'gerance' ? "La Gérance gère toujours l'entrepôt" : "Gère l'entrepôt, les ventes, les prix et les demandes"}"><input type="checkbox" data-change="r-edit" data-f="stock"${attr(c.stock || c.role === 'gerance', 'checked')}${attr(c.role === 'gerance', 'disabled')} aria-label="Intendance pour ${p.display_name}"><span class="small">Entrepôt</span></label></td>
    <td class="actions"><button class="btn btn-ghost btn-xs" type="button" data-act="r-undo" data-id="${p.id}"${attr(!e, 'hidden')} aria-label="Annuler les changements de ${p.display_name}">${icon('back', 'ico-sm')}Annuler</button></td>
  </tr>`;
}

function rolesTab(d) {
  const active = d.members.filter((p) => p.status === 'actif');
  const filters = [['tous', 'Tous'], ['gerance', 'Gérance'], ...state.branches.map((b) => [b.id, b.name]), ['aucune', 'Sans branche']];
  return html`
    ${orgChart(active)}
    <section class="card mt-lg">
      <div class="card-h"><h2>${icon('edit')}Changer les rôles</h2></div>
      <div class="card-b">
        <div class="toolbar">
          <div class="seg" role="group" aria-label="Filtrer par branche">${join(filters, ([k, l]) => html`<button class="${k === 'tous' ? 'on' : ''}" data-act="r-filter" data-f="${k}">${l}</button>`)}</div>
          <label class="search"><span class="sr-only">Chercher un membre</span>${icon('search')}<input class="input" type="search" placeholder="Chercher un membre" data-input="r-search"></label>
        </div>
        <div class="table-wrap"><table class="table stack roles-table">
          <thead><tr><th>Membre</th><th>Branches</th><th>Rôle</th><th>Grade</th><th>Intendance</th><th></th></tr></thead>
          <tbody data-rrows></tbody>
        </table></div>
        <p class="xsmall faint mt">Gérance : accès à tout le site, paie et réglages compris. Chef de branche : gère la page et les expéditions de sa branche principale. Membre : participe aux expéditions et voit la page de ses branches. « Aussi dans » ajoute d'autres branches à la principale : la personne voit leurs pages et leurs expéditions réservées. Le grade est un titre libre affiché sous le nom. Intendance : la personne gère l'entrepôt, les ventes, les prix et les demandes ; la Gérance le fait toujours. Les comptes suspendus ou anciens se gèrent dans l'onglet Membres.</p>
      </div>
    </section>
    <div class="save-bar" data-savebar hidden>
      <span class="grow" data-n></span>
      <button class="btn btn-ghost btn-sm" type="button" data-act="r-reset">Tout annuler</button>
      <button class="btn btn-gold btn-sm" type="button" data-act="r-save">${icon('check', 'ico-sm')}Enregistrer</button>
    </div>`;
}

// ───────────────────────── Page ─────────────────────────
export async function render(ctx) {
  const tab = ctx.params[0] || 'membres';
  ctx.setTitle(tab === 'membres' ? 'Gérance' : TABS.find((x) => x[0] === tab)[1], tab === 'membres' ? null : ['Gérance', '#/gerance']);
  if (!isGerance()) {
    ctx.root.innerHTML = String(html`<div class="lock-screen"><div class="lock-card">
      <div class="padlock">${icon('crown')}</div><h2>Gérance</h2>
      <p>Cette partie est réservée à la Gérance de la section.</p>
      <div class="row-wrap" style="justify-content:center;margin-top:22px"><a class="btn btn-ghost" href="#/qg">Retour au QG</a></div>
    </div></div>`);
    return;
  }
  const d = await rpc('get_admin');
  const badges = { inscriptions: d.pending.length, paie: d.counts.unpaid_members ?? d.counts.unpaid };
  ctx.root.innerHTML = String(html`
    ${pageHead({ icon: 'crown', eyebrow: 'Direction', title: 'Gérance', desc: 'Membres, inscriptions et rôles, paie, ressources et réglages de la section.' })}
    <nav class="tabs" aria-label="Rubriques de la Gérance">${join(TABS, ([k, l, ic]) => html`<a href="${k === 'membres' ? '#/gerance' : `#/gerance/${k}`}" class="${k === tab ? 'on' : ''}"${attr(k === tab, 'aria-current', 'page')}>${icon(ic, 'ico-sm')}${l}${badges[k] ? html`<span class="n">${badges[k]}</span>` : ''}</a>`)}</nav>
    <div data-tab>${tab === 'membres' ? membersTab(d) : tab === 'inscriptions' ? inscriptionsTab(d) : tab === 'roles' ? rolesTab(d) : tab === 'ressources' ? resourcesTab(d) : tab === 'parametres' ? settingsTab(d)
      : tab === 'systeme' ? systemTab(d) : tab === 'journal' ? html`<section class="card"><div class="card-b">
        <div class="toolbar"><div class="seg" role="group" aria-label="Filtrer le journal">${join([['tout', 'Tout'], ['section', 'Section'], ['gerance', 'Gérance']], ([k, l]) => html`<button class="${k === 'tout' ? 'on' : ''}" data-act="lfilter" data-f="${k}">${l}</button>`)}</div>
          <label class="search"><span class="sr-only">Chercher dans le journal</span>${icon('search')}<input class="input" type="search" placeholder="Chercher dans le journal" data-input="lsearch"></label></div>
        <div data-log>${logItems(d.log, 'tout', '')}</div></div></section>` : ''}</div>`);

  if (tab === 'paie') { await payTab(ctx); return; }
  if (tab === 'tresorerie') { await treasuryTab(ctx); return; }

  const refresh = ctx.refresh;
  // Membres
  let mFilter = 'actif';
  let mSearch = '';
  const drawMembers = () => {
    const body = ctx.root.querySelector('[data-members]');
    if (!body) return;
    const s = mSearch.trim().toLowerCase();
    body.innerHTML = String(memberRows(d.members.filter((p) => isMember(p) && (mFilter === 'tous' || p.status === mFilter)
      && (!s || `${p.display_name} ${p.username} ${p.grade}`.toLowerCase().includes(s)))));
  };
  drawMembers();
  // Rôles
  let rFilter = 'tous';
  let rSearch = '';
  const syncBar = () => {
    const bar = ctx.root.querySelector('[data-savebar]');
    if (!bar) return;
    bar.hidden = !roleEdits.size;
    bar.querySelector('[data-n]').textContent = plural(roleEdits.size, 'modification non enregistrée', 'modifications non enregistrées');
  };
  const drawRoles = () => {
    const body = ctx.root.querySelector('[data-rrows]');
    if (!body) return;
    for (const [id, e] of roleEdits) {
      const p = d.members.find((x) => x.id === id);
      if (!p || p.status !== 'actif' || sameRole(p, e)) roleEdits.delete(id);
    }
    const s = rSearch.trim().toLowerCase();
    const list = d.members.filter((p) => {
      if (p.status !== 'actif') return false;
      const c = currentRole(p);
      if (rFilter === 'gerance' && c.role !== 'gerance') return false;
      if (rFilter === 'aucune' && c.branch) return false;
      if (!['tous', 'gerance', 'aucune'].includes(rFilter) && !allOf(c.branch, c.also).includes(rFilter)) return false;
      return !s || `${p.display_name} ${p.username} ${c.grade}`.toLowerCase().includes(s);
    });
    body.innerHTML = String(list.length ? join(list, roleRow)
      : html`<tr><td colspan="6">${emptyState({ icon: 'users', text: 'Personne ne correspond.', small: true })}</td></tr>`);
    syncBar();
  };
  drawRoles();
  // Journal
  let lFilter = 'tout';
  let lSearch = '';
  let lLimit = LOG_PAGE;
  const drawLog = () => { const box = ctx.root.querySelector('[data-log]'); if (box) box.innerHTML = String(logItems(d.log, lFilter, lSearch, lLimit)); };
  // Paramètres
  let simTier = 'majeure';
  if (tab === 'parametres') simulate(ctx.root, simTier);
  const findMember = (id) => d.members.find((p) => p.id === id);
  const seg = (el) => el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));

  bind(ctx.root, {
    'form:approve': async (f, v) => {
      const p = d.pending.find((x) => x.id === f.dataset.id);
      const btn = f.querySelector('[type=submit]');
      await busy(btn, async () => {
        await rpc('approve_member', { p_user: f.dataset.id, p_branch: v.branch || null, p_role: v.role || 'membre', p_grade: v.grade || '',
          p_branches: allOf(v.branch, pickedAlso(f)) });
        await refresh();
      }, `Inscription de ${p ? p.display_name : 'ce compte'} validée : accès au site ouvert.`);
    },
    reject: async (el) => {
      const p = d.pending.find((x) => x.id === el.dataset.id);
      if (!(await confirmBox({ title: "Refuser l'inscription ?", text: `${p.display_name} n'aura pas accès au site. Tu pourras revenir sur ce choix dans les inscriptions refusées, en bas de cette page.`, confirm: 'Refuser', danger: true }))) return;
      await busy(el, async () => { await rpc('reject_member', { p_user: p.id }); await refresh(); }, 'Inscription refusée.');
    },
    unreject: async (el) => {
      const p = findMember(el.dataset.id);
      await busy(el, async () => {
        await rpc('update_member', { p_user: p.id, p_branch: p.branch || null, p_role: p.role || 'membre', p_grade: p.grade || '', p_status: 'en_attente' });
        await refresh();
      }, `L'inscription ${deN(p.display_name)} est de nouveau en attente.`);
    },
    mfilter: (el) => { mFilter = el.dataset.f; seg(el); drawMembers(); },
    msearch: (el) => { mSearch = el.value; drawMembers(); },
    'edit-member': (el) => openMemberModal(findMember(el.dataset.id), refresh),
    'bp-main': (el) => syncPicker(el.closest('form')),
    // Rôles
    'r-filter': (el) => { rFilter = el.dataset.f; seg(el); drawRoles(); },
    'r-search': (el) => { rSearch = el.value; drawRoles(); },
    'r-edit': (el) => {
      const tr = el.closest('tr[data-id]');
      const p = findMember(tr.dataset.id);
      if (el.matches('[data-main]')) syncPicker(tr);
      const role = tr.querySelector('[data-f="role"]').value;
      // La Gérance gère toujours l'entrepôt : sa case reste cochée et figée, le droit enregistré ne bouge pas.
      const st = tr.querySelector('[data-f="stock"]');
      const stock = st.disabled ? currentRole(p).stock : st.checked;
      if (el.matches('[data-f="role"]')) {
        st.disabled = role === 'gerance';
        st.checked = role === 'gerance' || stock;
        st.closest('label').title = role === 'gerance' ? "La Gérance gère toujours l'entrepôt" : "Gère l'entrepôt, les ventes, les prix et les demandes";
      }
      const e = {
        branch: tr.querySelector('[data-main]').value,
        also: pickedAlso(tr),
        role,
        grade: tr.querySelector('[data-f="grade"]').value,
        stock,
      };
      if (sameRole(p, e)) roleEdits.delete(p.id); else roleEdits.set(p.id, e);
      tr.classList.toggle('dirty', roleEdits.has(p.id));
      tr.querySelector('[data-act="r-undo"]').hidden = !roleEdits.has(p.id);
      syncBar();
    },
    'r-undo': (el) => { roleEdits.delete(el.dataset.id); drawRoles(); },
    'r-reset': () => { roleEdits.clear(); drawRoles(); },
    'r-save': async (el) => {
      const changes = [...roleEdits].map(([id, v]) => ({ p: findMember(id), v })).filter((c) => c.p);
      if (!changes.length) return;
      const names = (list) => list.map((c) => c.p.display_name).join(', ');
      const toGer = changes.filter((c) => c.v.role === 'gerance' && c.p.role !== 'gerance');
      const fromGer = changes.filter((c) => c.p.role === 'gerance' && c.v.role !== 'gerance');
      const selfOut = fromGer.some((c) => c.p.id === state.me.id);
      if (toGer.length || fromGer.length) {
        const text = [
          toGer.length ? `${names(toGer)} ${toGer.length > 1 ? 'entrent' : 'entre'} à la Gérance : accès à tout le site, paie et réglages compris.` : '',
          fromGer.length ? `${names(fromGer)} ${fromGer.length > 1 ? 'quittent' : 'quitte'} la Gérance.` : '',
          selfOut ? "Tu perds toi-même l'accès à la Gérance." : '',
        ].filter(Boolean).join(' ');
        if (!(await confirmBox({ title: 'Changer la Gérance ?', text, confirm: 'Confirmer', danger: selfOut, icon: 'crown' }))) return;
      }
      // Les entrées à la Gérance passent avant les départs : il en reste toujours une.
      const rank = (c) => (c.v.role === 'gerance' ? 0 : c.p.role === 'gerance' ? 2 : 1);
      changes.sort((a, b) => rank(a) - rank(b));
      await busy(el, async () => {
        let saved = 0;
        try {
          for (const { p, v } of changes) {
            await rpc('update_member', { p_user: p.id, p_branch: v.branch || null, p_role: v.role, p_grade: v.grade.trim(), p_status: p.status,
              p_branches: allOf(v.branch, v.also), ...(!!v.stock !== !!p.stock_manager ? { p_stock_manager: !!v.stock } : {}) });
            roleEdits.delete(p.id);
            saved += 1;
          }
        } finally {
          // refreshMe recharge tout si mon propre rôle a changé
          if (saved) { await refreshMe(); if (isGerance()) await refresh(); }
        }
        if (!isGerance()) go('#/qg');
      }, changes.length > 1 ? `${changes.length} fiches mises à jour.` : 'Fiche mise à jour.');
    },
    pwd: (el) => openPasswordModal(findMember(el.dataset.id)),
    'del-member': async (el) => {
      const p = findMember(el.dataset.id);
      const text = p.status === 'refuse'
        ? `Le compte est effacé et l'identifiant @${p.username} redevient libre.`
        : "Le compte et ses connexions sont effacés. Ses participations passées restent dans l'historique, sous « Compte supprimé ». Pour garder sa fiche, passe-le plutôt en Ancien.";
      if (!(await confirmBox({ title: `Supprimer le compte ${deN(p.display_name)} ?`, text, confirm: 'Supprimer définitivement', danger: true }))) return;
      await busy(el, async () => { await rpc('delete_member', { p_user: p.id }); await refresh(); }, 'Compte supprimé.');
    },
    // Ressources
    'new-res': () => openResourceModal(null, refresh),
    'res-q': (el) => {
      const ok = matcher(el.value);
      const tab = el.closest('.card');
      tab.querySelectorAll('tr[data-hay]').forEach((tr) => { tr.hidden = !ok(tr.dataset.hay); });
      tab.querySelectorAll('[data-res-group]').forEach((g) => { g.hidden = !g.querySelector('tr[data-hay]:not([hidden])'); });
      tab.querySelector('[data-res-none]').hidden = !!tab.querySelector('tr[data-hay]:not([hidden])');
    },
    prices: () => openPricesModal(d.resources.filter((r) => r.active), refresh),
    'edit-res': (el) => openResourceModal(d.resources.find((r) => r.id === el.dataset.id), refresh),
    'del-res': async (el) => {
      const r = d.resources.find((x) => x.id === el.dataset.id);
      if (!(await confirmBox({ title: `Supprimer ${r.name} ?`, text: "Possible seulement si elle n'a jamais servi. Sinon, désactive-la.", confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await rpc('delete_resource', { p_id: r.id }); await refresh(); }, 'Ressource supprimée.');
    },
    // Paramètres
    sim: () => simulate(ctx.root, simTier),
    'sim-tier': (el) => { simTier = el.dataset.t; seg(el); simulate(ctx.root, simTier); },
    'form:settings': async (f, v) => {
      const btn = f.querySelector('[type=submit]');
      await busy(btn, async () => {
        const keys = ['share_mineure', 'share_majeure', 'share_legendaire', 'rate_1', 'rate_2', 'rate_3', 'rate_4', 'rate_5',
          'leader_bonus_pct', 'economy_pct', 'stock_alert'];
        const p = { section_name: v.section_name, currency: v.currency, timezone: v.timezone, daily_tier: v.daily_tier, planning_open: !!v.planning_open };
        for (const k of keys) {
          if (v[k] == null || Number.isNaN(v[k]) || v[k] < 0) throw new Error('Les montants et pourcentages doivent être des nombres positifs.');
          p[k] = Math.round(v[k]);
        }
        if (!p.section_name || !p.currency) throw new Error('Le nom de la section et la monnaie sont obligatoires.');
        if (['share_mineure', 'share_majeure', 'share_legendaire'].some((k) => p[k] > 100)) {
          throw new Error('La part du butin reversée aux participants va de 0 à 100 %.');
        }
        if (p.economy_pct > 100) throw new Error("La part versée à l'économie va de 0 à 100 %.");
        const over = [['share_mineure', 'Mineure'], ['share_majeure', 'Majeure'], ['share_legendaire', 'Légendaire']].find(([k]) => p[k] + p.economy_pct > 100);
        if (over) throw new Error(`Pour une expédition ${over[1]}, la part des participants et celle de l'économie dépassent 100 % du butin.`);
        await rpc('save_settings', { p });
        Object.assign(state.settings, p);
        await refreshMe();
        await refresh();
      }, 'Paramètres enregistrés.');
    },
    // Journal
    lfilter: (el) => { lFilter = el.dataset.f; lLimit = LOG_PAGE; seg(el); drawLog(); },
    lsearch: (el) => { lSearch = el.value; lLimit = LOG_PAGE; drawLog(); },
    lmore: () => { lLimit += LOG_PAGE; drawLog(); },
    // Système
    ping: (el) => busy(el, async () => { await rpc('keep_alive', { p_source: 'site' }); await refresh(); }, 'Signal envoyé.'),
    backup: (el) => busy(el, async () => {
      const [stock, treasury] = await Promise.all([rpc('get_stock'), rpc('get_treasury')]);
      const data = { exported_at: new Date().toISOString(), admin: d, stock, treasury };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `sauvegarde-section-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'Sauvegarde téléchargée.'),
  });
}


