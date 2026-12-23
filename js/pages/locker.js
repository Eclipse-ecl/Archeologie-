// Casier d'un membre : ses expéditions, son temps, son butin, ses avis, ses salaires et ses médailles,
// plus ce que le membre (ou la Gérance) y ajoute à la main.
import {
  html, join, attr, rpc, bind, busy, toast, confirmBox, openModal, money, num, fmtDate, fmtRel, fmtDuration, plural, deN,
  hours, dayParts, branchById, branchesOf, expDuration, fmtElapsed, elapsedSince,
} from '../core.js';
import { icon, resArt, stars, medalArt, lockerArt } from '../icons.js';
import {
  avatar, branchChip, roleTag, tierBadge, statusBadge, stat, emptyState, safeColor, resOptions, todayDay, fmtDayShort,
} from '../ui.js';

// ───────── Ajouts à la main ─────────
const ITEM_KIND = {
  objet: { label: 'Objet', many: 'Objets', icon: 'archive', hint: 'Ce que tu gardes : un plan, une arme, un parchemin…' },
  activite: { label: 'Activité', many: 'Activités', icon: 'flag', hint: 'Ce que tu as fait hors expédition : une mission, une escorte…' },
  note: { label: 'Note', many: 'Notes', icon: 'feather', hint: 'Un souvenir, une remarque ou un objectif.' },
};
const itemKind = (k) => ITEM_KIND[k] || ITEM_KIND.note;

function itemRow(it) {
  const k = itemKind(it.kind);
  return html`<li class="li-item k-${it.kind}" data-kind="${it.kind}">
    <span class="li-ic${it.icon ? ' is-res' : ''}" aria-hidden="true">${it.icon ? resArt(it.icon) : icon(k.icon)}</span>
    <div class="grow" style="min-width:0">
      <div class="li-t"><b>${it.title}</b>${it.quantity && it.kind === 'objet' ? html`<span class="li-qty tnum">× ${num(it.quantity)}</span>` : ''}</div>
      <div class="li-meta">
        <span>${k.label}</span><span>${fmtDayShort(it.happened_on)}</span>
        ${it.minutes ? html`<span>${icon('hourglass', 'ico-sm')}${fmtDuration(it.minutes)}</span>` : ''}
        ${it.resource && it.resource !== it.title ? html`<span>${it.resource}</span>` : ''}
        ${it.is_private ? html`<span class="li-priv">${icon('lock', 'ico-sm')}Privé</span>` : ''}
        ${it.author ? html`<span>Ajouté par ${it.author.display_name}</span>` : ''}
      </div>
      ${it.details ? html`<p class="li-d">${it.details}</p>` : ''}
    </div>
    ${it.can_edit ? html`<span class="row li-act" style="gap:2px">
      <button class="btn btn-ghost btn-icon btn-xs" type="button" data-act="item-edit" data-id="${it.id}" aria-label="Modifier ${it.title}">${icon('edit', 'ico-sm')}</button>
      <button class="btn btn-ghost btn-icon btn-xs" type="button" data-act="item-del" data-id="${it.id}" aria-label="Retirer ${it.title}">${icon('trash', 'ico-sm')}</button></span>` : ''}
  </li>`;
}

function itemsCard(d, p) {
  const items = d.items;
  const n = (k) => items.filter((it) => it.kind === k).length;
  const mins = items.reduce((a, it) => a + (it.kind === 'activite' ? Number(it.minutes || 0) : 0), 0);
  return html`<section class="card locker-items">
    <div class="card-h wrap"><h2>${icon('archive')}Ajouté à la main</h2>
      <span class="row" style="gap:8px">${items.length ? html`<span class="pill-num">${items.length}</span>` : ''}
        ${d.can_add ? html`<button class="btn btn-gold btn-sm" type="button" data-act="item-add">${icon('plus', 'ico-sm')}Ajouter</button>` : ''}</span></div>
    <div class="card-b">
      ${items.length ? html`
        <div class="toolbar">
          <div class="seg" role="group" aria-label="Filtrer les ajouts">
            <button class="on" type="button" data-act="item-filter" data-f="tous">Tout <span class="n">${items.length}</span></button>
            ${join(Object.entries(ITEM_KIND), ([k, v]) => html`<button type="button" data-act="item-filter" data-f="${k}"${attr(!n(k), 'disabled')}>${v.many} <span class="n">${n(k)}</span></button>`)}
          </div>
          ${mins ? html`<span class="xsmall faint">${icon('hourglass', 'ico-sm')} ${fmtDuration(mins)} d'activités hors expédition</span>` : ''}
        </div>
        <ul class="li-list">${join(items, itemRow)}</ul>
        <p class="xsmall faint mt">Ces ajouts ne changent ni l'entrepôt ni la paie.${d.is_me || d.full ? ' Les éléments privés ne sont visibles que par le membre et la Gérance.' : ''}</p>`
      : emptyState({ icon: 'archive', small: true,
        text: d.is_me ? "Rien d'ajouté pour le moment. Note ici ce qui ne passe pas par les expéditions, comme un plan que tu gardes ou une mission faite en dehors."
          : `${p.display_name} n'a rien ajouté à la main pour le moment.`,
        action: d.can_add ? html`<button class="btn btn-outline btn-sm" type="button" data-act="item-add">${icon('plus', 'ico-sm')}Ajouter au casier</button>` : '' })}
    </div>
  </section>`;
}

function openItemModal({ owner, isMe, item, resources, onDone }) {
  const today = todayDay();
  const kind0 = item ? item.kind : 'objet';
  const h0 = item && item.minutes ? Math.floor(item.minutes / 60) : '';
  const m0 = item && item.minutes ? item.minutes % 60 : '';
  openModal({
    title: item ? `Modifier « ${item.title} »` : isMe ? 'Ajouter à mon casier' : `Ajouter au casier ${deN(owner.display_name)}`,
    icon: 'archive',
    body: html`<div class="form">
      <div class="field"><span class="label">Type</span>
        <div class="choice-grid">${join(Object.entries(ITEM_KIND), ([k, v]) => html`<label class="choice"><input type="radio" name="kind" value="${k}"${attr(kind0 === k, 'checked')}>
          <span class="c-title">${icon(v.icon, 'ico-sm')} ${v.label}</span><span class="c-sub">${v.hint}</span></label>`)}</div></div>
      <div class="field"><label for="li-t">Titre</label><input class="input" id="li-t" name="title" maxlength="120" required value="${item ? item.title : ''}" placeholder="Ex. Plan de botte T3"></div>
      <div class="form-row" data-for="objet">
        <div class="field"><label for="li-r">Ressource (facultatif)</label><select class="select" id="li-r" name="res"><option value="">Aucune : objet libre</option>${resOptions(resources, { selected: item ? item.resource_id : null })}</select></div>
        <div class="field"><label for="li-q">Quantité</label><input class="input num" id="li-q" name="qty" type="number" min="1" max="1000000" inputmode="numeric" value="${item && item.quantity ? item.quantity : 1}"></div>
      </div>
      <div class="form-row" data-for="activite">
        <div class="field"><label for="li-h">Durée : heures</label><input class="input num" id="li-h" name="h" type="number" min="0" max="1600" inputmode="numeric" value="${h0}" placeholder="0"></div>
        <div class="field"><label for="li-m">et minutes</label><input class="input num" id="li-m" name="m" type="number" min="0" max="59" inputmode="numeric" value="${m0}" placeholder="0"></div>
      </div>
      <div class="field"><label for="li-dt">Date</label><input class="input" id="li-dt" type="date" name="date" required max="${today}" value="${item ? item.happened_on : today}"></div>
      <div class="field"><label for="li-d">Détails (facultatif)</label><textarea class="textarea" id="li-d" name="details" maxlength="2000">${item ? item.details : ''}</textarea></div>
      <label class="switch"><input type="checkbox" name="private"${attr(item && item.is_private, 'checked')}><span><b>Privé</b> : visible seulement par ${isMe ? 'toi' : owner.display_name} et la Gérance</span></label>
      <p class="xsmall faint">Un ajout à la main ne change ni l'entrepôt ni la paie.</p>
    </div>`,
    submit: item ? 'Enregistrer' : 'Ajouter',
    onMount: (dlg) => {
      const sync = () => {
        const k = (dlg.querySelector('[name="kind"]:checked') || {}).value || 'objet';
        dlg.querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== k; });
      };
      sync();
      dlg.addEventListener('change', (e) => {
        if (e.target.name === 'kind') sync();
        // Une ressource choisie sans titre donne son nom au titre
        if (e.target.name === 'res' && e.target.value) {
          const t = dlg.querySelector('[name="title"]');
          if (!t.value.trim()) t.value = e.target.selectedOptions[0].textContent.trim();
        }
      });
    },
    onSubmit: async (f, v) => {
      const kind = v.kind || 'objet';
      const title = (v.title || '').trim();
      if (title.length < 2) throw new Error('Donne un titre.');
      const minutes = Math.round(Number(v.h || 0) * 60 + Number(v.m || 0));
      if (kind === 'objet' && !(Number(v.qty) >= 1)) throw new Error('Indique une quantité (1 au moins).');
      await rpc('save_locker_item', {
        p_id: item ? item.id : null, p_user: owner.id, p_kind: kind, p_title: title,
        p_resource: kind === 'objet' ? v.res || null : null,
        p_quantity: kind === 'objet' ? Math.round(Number(v.qty)) : null,
        p_minutes: kind === 'activite' && minutes > 0 ? minutes : null,
        p_date: v.date || today, p_details: v.details || '', p_private: !!f.querySelector('[name="private"]').checked,
      });
      toast(item ? 'Élément mis à jour.' : isMe ? 'Ajouté à ton casier.' : `Ajouté au casier ${deN(owner.display_name)}.`);
      await onDone();
    },
  });
}

const MEDALS = [
  { icon: 'flag', name: 'Premier pas', desc: 'Terminer une expédition', v: (s) => s.expeditions, goal: 1, rib: '#5b6bd8' },
  { icon: 'compass', name: 'Dix sorties', desc: '10 expéditions terminées', v: (s) => s.expeditions, goal: 10, rib: '#5b6bd8' },
  { icon: 'mountain', name: 'Cinquante sorties', desc: '50 expéditions terminées', v: (s) => s.expeditions, goal: 50, rib: '#5b6bd8' },
  { icon: 'crown', name: 'Tête de cordée', desc: 'Mener 5 expéditions', v: (s) => s.led, goal: 5, rib: '#9a6a1a' },
  { icon: 'sparkle', name: 'Légende vivante', desc: 'Une expédition légendaire', v: (s) => s.legendary, goal: 1, rib: '#9a6a1a' },
  { icon: 'chest', name: 'Ouvre-coffres', desc: '5 coffres ouverts', v: (s) => s.chests, goal: 5, rib: '#9a6a1a' },
  { icon: 'key', name: 'Esprit vif', desc: '10 énigmes résolues', v: (s) => s.riddles_solved, goal: 10, rib: '#1f8a78' },
  { icon: 'flame', name: 'Increvable', desc: '10 épreuves réussies', v: (s) => s.trials_done, goal: 10, rib: '#b8572a' },
  { icon: 'dice', name: 'Fidèle au rendez-vous', desc: '7 expéditions du jour', v: (s) => s.daily, goal: 7, rib: '#1f8a78' },
  { icon: 'hourglass', name: 'Infatigable', desc: '24 h sur le terrain', v: (s) => s.minutes, goal: 1440, rib: '#b8572a' },
  { icon: 'feather', name: 'Plume des Vestiges', desc: '3 chroniques publiées', v: (s) => s.chronicles, goal: 3, rib: '#a83a55' },
  { icon: 'binoculars', name: 'Regard perçant', desc: '3 rapports de reconnaissance', v: (s) => s.reports, goal: 3, rib: '#b8572a' },
  { icon: 'trophy', name: 'Cinq étoiles', desc: '3 avis à 5 étoiles', v: (s) => s.five_stars, goal: 3, rib: '#9a6a1a', full: true },
];

function historyItem(h, full) {
  const dp = dayParts(h.ended_at || h.started_at || h.scheduled_at || h.created_at);
  return html`<article class="h-item">
    <div class="date"><b>${dp.day}</b><span>${dp.month}</span></div>
    <div style="min-width:0">
      <a class="t" href="#/expedition/${h.id}">n°${h.num} · ${h.title}</a>
      <div class="meta">
        ${tierBadge(h.tier)} ${statusBadge(h.status)}
        ${h.location_name ? html`<span>${icon('pin', 'ico-sm')}${h.location_name}</span>` : ''}
        ${h.duration_minutes != null ? html`<span>${icon('hourglass', 'ico-sm')}${expDuration(h)}</span>`
          : h.status === 'en_cours' && h.started_at ? html`<span class="gold">${icon('clock', 'ico-sm')}Sur le terrain depuis <span class="tnum" data-since="${h.started_at}">${fmtElapsed(elapsedSince(h.started_at))}</span></span>` : ''}
        <span>${icon('users', 'ico-sm')}${h.count}</span>
        ${h.is_leader ? html`<span class="gold">${icon('crown', 'ico-sm')}Chef d'expédition</span>` : ''}
        ${h.chest_opened ? html`<span class="gold">${icon('chest', 'ico-sm')}Coffre ouvert</span>` : ''}
        ${h.kind === 'quotidienne' ? html`<span>${icon('dice', 'ico-sm')}Du jour</span>` : ''}
        ${h.absent ? html`<span class="badge bad">Absent</span>` : ''}
      </div>
      ${h.loot && h.loot.length ? html`<div class="loots">${join(h.loot, (l) => html`<span>${resArt(l.icon)}${num(l.quantity)} ${l.name}</span>`)}</div>` : ''}
      ${full && h.comment ? html`<p class="comment">« ${h.comment} »</p>` : ''}
    </div>
    <div class="side">
      ${full && h.rating != null ? stars(h.rating) : ''}
      ${full && h.pay != null && h.status !== 'annulee' && ['terminee', 'cloturee'].includes(h.status)
        ? html`<span class="pay">${money(h.pay)}<small>${h.paid ? 'payé' : h.status === 'cloturee' ? 'à payer' : 'estimé'}</small></span>` : ''}
    </div>
  </article>`;
}

export async function render(ctx) {
  const targetId = ctx.params[0] || null;
  const d = await rpc('get_locker', { p_user: targetId });
  const p = d.profile;
  const s = d.stats;
  const full = !!d.full;
  const b = p.branch ? branchById(p.branch) : null;
  ctx.setTitle(d.is_me ? 'Mon casier' : `Casier ${deN(p.display_name)}`, d.is_me ? null : ['Membres', '#/membres']);

  const upcoming = d.history.filter((h) => ['ouverte', 'en_cours'].includes(h.status));
  const past = d.history.filter((h) => !['ouverte', 'en_cours'].includes(h.status));
  const online = p.last_seen_at && Date.now() - new Date(p.last_seen_at) < 15 * 60000;
  const medals = MEDALS.filter((m) => !m.full || full).map((m) => {
    const v = Number(m.v(s) || 0);
    return { ...m, v, ok: v >= m.goal };
  });
  const earnedMedals = medals.filter((m) => m.ok).length;
  const lootTotal = d.loot.reduce((a, l) => a + Number(l.value || 0), 0);

  ctx.root.innerHTML = String(html`
    <section class="profile-hero" style="--c:${safeColor(b ? b.color : '#e2bd6b')}">
      <div style="position:relative">${avatar(p, 'xl', { ring: !!b })}${online ? html`<span class="online" title="En ligne"></span>` : ''}</div>
      <div style="min-width:0">
        <div class="eyebrow">${d.is_me ? 'Mon casier' : 'Casier'} · @${p.username}</div>
        <h1>${p.display_name}</h1>
        <div class="facts">
          ${branchesOf(p).length ? join(branchesOf(p), (id) => branchChip(id)) : html`<span class="badge plain">Sans branche</span>`}
          ${roleTag(p.role)}
          ${p.grade ? html`<span class="badge plain">${p.grade}</span>` : ''}
          ${p.status !== 'actif' ? html`<span class="badge warn">${p.status === 'ancien' ? 'Ancien membre' : p.status === 'suspendu' ? 'Suspendu' : p.status}</span>` : ''}
          ${p.joined_at ? html`<span class="badge plain">${icon('calendar', 'ico-sm')}Membre depuis le ${fmtDate(p.joined_at)}</span>` : ''}
          ${p.last_seen_at ? html`<span class="badge plain">${icon('clock', 'ico-sm')}${online ? 'En ligne' : `Vu ${fmtRel(p.last_seen_at)}`}</span>` : ''}
        </div>
        ${p.bio ? html`<p class="bio">${p.bio}</p>` : d.is_me ? html`<p class="bio faint">Ajoute une présentation de ton personnage depuis ton profil.</p>` : ''}
        ${d.is_me || d.can_add ? html`<div class="row-wrap mt">
          ${d.is_me ? html`<a class="btn btn-outline btn-sm" href="#/profil">${icon('edit', 'ico-sm')}Modifier mon profil</a>` : ''}
          ${d.can_add ? html`<button class="btn btn-ghost btn-sm" type="button" data-act="item-add">${icon('plus', 'ico-sm')}Ajouter au casier</button>` : ''}</div>` : ''}
      </div>
      ${lockerArt()}
    </section>

    <div class="grid g-4">
      ${stat({ label: 'Expéditions', icon: 'compass', value: num(s.expeditions), sub: `${plural(s.led, 'menée', 'menées')} · ${plural(s.daily, 'du jour', 'du jour')}` })}
      ${stat({ label: 'Sur le terrain', icon: 'hourglass', value: html`${hours(s.minutes)}<small>h</small>`, sub: s.expeditions ? `En moyenne ${fmtDuration(Math.round(s.minutes / Math.max(1, s.expeditions)))} par sortie` : 'Temps cumulé des expéditions' })}
      ${stat({ label: 'Coffres, énigmes, épreuves', icon: 'chest', value: `${num(s.chests)} · ${num(s.riddles_solved)} · ${num(s.trials_done)}`, sub: 'Ouverts · résolues · réussies' })}
      ${full ? stat({ label: 'Salaires reçus', icon: 'wallet', value: money(s.earned), sub: Number(s.unpaid) + Number(s.pending) ? `À venir : ${money(Number(s.unpaid) + Number(s.pending))}` : 'Rien en attente' })
        : stat({ label: 'Butin rapporté', icon: 'coins', value: money(s.loot_value), sub: 'Valeur des expéditions clôturées' })}
    </div>
    ${full ? html`<div class="grid g-4 mt">
      ${stat({ label: 'Note moyenne', icon: 'sparkle', value: s.avg_rating != null ? html`${Number(s.avg_rating).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}<small>/ 5</small>` : '?', sub: s.rated ? `Sur ${plural(s.rated, 'avis', 'avis')} · ${plural(s.five_stars, 'à 5 étoiles', 'à 5 étoiles')}` : "Pas encore d'avis" })}
      ${stat({ label: 'Butin rapporté', icon: 'coins', value: money(s.loot_value), sub: 'Valeur des expéditions clôturées' })}
      ${stat({ label: 'Salaire à recevoir', icon: 'receipt', value: money(s.unpaid), sub: s.pending ? `+ ${money(s.pending)} estimés (expéditions pas encore clôturées)` : 'Expéditions clôturées, pas encore payées' })}
      ${stat({ label: 'Absences', icon: 'ban', value: num(s.absences), sub: s.upcoming ? `${plural(s.upcoming, 'inscription en cours', 'inscriptions en cours')}` : 'Inscrit·e mais pas venu·e' })}
    </div>` : ''}

    <div class="grid g-main mt-lg">
      <div class="stack-lg">
        ${upcoming.length ? html`<section class="card"><div class="card-h"><h2>${icon('clock')}En cours et à venir</h2><span class="pill-num">${upcoming.length}</span></div>
          <div class="card-b"><div class="history">${join(upcoming, (h) => historyItem(h, full))}</div></div></section>` : ''}
        <section class="card">
          <div class="card-h"><h2>${icon('locker')}Historique des expéditions</h2><span class="pill-num">${past.length}</span></div>
          <div class="card-b">${past.length ? html`<div class="history">${join(past, (h) => historyItem(h, full))}</div>`
            : emptyState({ icon: 'compass', title: 'Casier vide pour le moment', text: d.is_me ? 'Inscris-toi à une expédition : à son retour, elle sera rangée ici avec sa durée et son butin.' : "Ce membre n'a pas encore d'expédition terminée.",
              action: d.is_me ? html`<a class="btn btn-gold" href="#/expeditions">${icon('compass')}Voir les expéditions</a>` : '' })}</div>
        </section>
        ${Array.isArray(d.items) ? itemsCard(d, p) : ''}
      </div>
      <div class="stack-lg">
        <section class="card">
          <div class="card-h"><h2>${icon('trophy')}Médailles</h2><span class="xsmall faint">${earnedMedals} / ${medals.length}</span></div>
          <div class="card-b"><div class="medals">${join(medals, (m) => html`<div class="medal${m.ok ? '' : ' locked'}" title="${m.desc}">
            ${medalArt(m.icon, m.rib)}<b>${m.name}</b><span>${m.desc}</span>
            ${m.ok ? '' : html`<div class="prog" aria-label="Progression"><i style="width:${Math.min(100, (m.v / m.goal) * 100).toFixed(0)}%"></i></div>`}</div>`)}</div></div>
        </section>
        <section class="card">
          <div class="card-h"><h2>${icon('coins')}Butin rapporté</h2>${lootTotal ? html`<span class="badge gold">${money(lootTotal)}</span>` : ''}</div>
          <div class="card-b">${d.loot.length ? html`<ul class="list">${join(d.loot, (l) => html`<li>${resArt(l.icon)}<span class="grow"><b>${l.name}</b></span>
              <span class="tnum">× ${num(l.quantity)}</span><span class="tnum faint" style="min-width:90px;text-align:right">${l.sellable === false ? 'Non revendu' : money(l.value)}</span></li>`)}</ul>`
            : emptyState({ icon: 'coins', text: 'Le butin des expéditions clôturées apparaîtra ici.', small: true })}</div>
        </section>
        ${full ? html`<section class="card">
          <div class="card-h"><h2>${icon('receipt')}Fiches de paie</h2></div>
          <div class="card-b">${d.payslips.length ? html`<ul class="list">${join(d.payslips, (ps) => html`<li>
              <span class="grow" style="min-width:0"><b>Paie n°${ps.payroll_num}</b><span class="xsmall faint" style="display:block">${fmtDate(ps.date)} · ${plural(ps.participations, 'participation', 'participations')}${ps.label ? ` · ${ps.label}` : ''}</span></span>
              <span class="pay">${money(ps.amount)}</span>
              ${ps.paid ? html`<span class="badge good">${icon('check', 'ico-sm')}Remis</span>` : html`<span class="badge warn">À remettre</span>`}</li>`)}</ul>`
            : emptyState({ icon: 'receipt', text: 'Aucune paie reçue pour le moment.', small: true })}
            <p class="xsmall faint mt">« Remis » : la Gérance a confirmé avoir donné l'argent en jeu.</p></div>
        </section>` : ''}
      </div>
    </div>`);
  const items = d.items || [];
  let resources = null;
  const loadRes = async () => {
    if (!resources) resources = (await rpc('get_stock')).resources.filter((r) => r.active);
    return resources;
  };
  const openItem = (el, item) => busy(el, async () => {
    openItemModal({ owner: p, isMe: d.is_me, item, resources: await loadRes(), onDone: ctx.refresh });
  });
  bind(ctx.root, {
    retry: () => ctx.refresh(),
    'item-add': (el) => openItem(el, null),
    'item-edit': (el) => openItem(el, items.find((it) => it.id === el.dataset.id)),
    'item-del': async (el) => {
      const it = items.find((x) => x.id === el.dataset.id);
      if (!it || !(await confirmBox({ title: `Retirer « ${it.title} » ?`, text: 'Il disparaîtra du casier.', confirm: 'Retirer', danger: true }))) return;
      await busy(el, async () => { await rpc('delete_locker_item', { p_id: it.id }); await ctx.refresh(); }, 'Retiré du casier.');
    },
    'item-filter': (el) => {
      const f = el.dataset.f;
      el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));
      ctx.root.querySelectorAll('.li-item').forEach((li) => { li.hidden = f !== 'tous' && li.dataset.kind !== f; });
    },
  });
}
