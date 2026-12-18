// Fiche d'une expédition : inscriptions, départ, retour, compte-rendu, butin, énigmes, avis, clôture.
import {
  html, join, attr, rpc, q, sb, state, bind, money, num, fmtDate, fmtDateTime, fmtDuration, fmtDay, plural,
  toast, busy, openModal, confirmBox, branchById, TIERS,
} from '../core.js';
import { icon, resArt, stars } from '../icons.js';
import {
  tierBadge, statusBadge, branchTag, dangerMeter, who, avatar, steps, emptyState, starInput, wireStars,
  difficulty, openEditExpeditionModal, memberSelect,
} from '../ui.js';

const RATING_WORDS = ['', 'Décevant', 'Discret', 'Correct', 'Impliqué', 'Exemplaire'];

function durationFields(minutes, required = false) {
  const m = Number(minutes || 0);
  return html`<div class="form-row">
    <div class="field"><label for="d-h">Heures</label><input class="input num" id="d-h" name="hours" type="number" min="0" max="168" inputmode="numeric" data-num value="${minutes == null ? '' : Math.floor(m / 60)}"${attr(required, 'required')}></div>
    <div class="field"><label for="d-m">Minutes</label><input class="input num" id="d-m" name="minutes" type="number" min="0" max="59" inputmode="numeric" data-num value="${minutes == null ? '' : m % 60}"></div>
  </div>`;
}
const readMinutes = (d) => {
  if (d.hours == null && d.minutes == null) return null;
  const v = Math.round((Number(d.hours) || 0) * 60 + (Number(d.minutes) || 0));
  if (v < 0 || v > 10080) throw new Error('Durée invalide (7 jours maximum).');
  return v;
};

export async function render(ctx) {
  const id = ctx.params[0];
  const data = await rpc('get_expedition', { p_id: id });
  const e = data.expedition;
  const parts = data.participants || [];
  const loot = data.loot || [];
  const riddles = data.riddles || [];
  const manage = !!data.can_manage;
  const ger = !!data.is_gerance;
  const me = state.me;
  const mine = parts.find((p) => p.id === me.id);
  const rules = data.pay_rules || {};
  const lootValue = loot.reduce((a, l) => a + Number(l.value || 0), 0);
  const lootUnits = loot.reduce((a, l) => a + Number(l.quantity || 0), 0);
  const locked = ['cloturee', 'annulee'].includes(e.status);
  const returned = ['terminee', 'cloturee'].includes(e.status);
  const restrictedBranch = e.restricted && e.branch ? branchById(e.branch) : null;

  ctx.setTitle(`n°${e.num} ${e.title}`);

  // ── Actions selon le statut ──
  const actions = [];
  if (data.can_join && !data.joined) actions.push(html`<button class="btn btn-gold" data-act="join">${icon('plus')}Je participe</button>`);
  if (data.joined && mine && !mine.is_leader && ['ouverte', 'en_cours'].includes(e.status)) {
    actions.push(html`<button class="btn btn-ghost" data-act="leave">${icon('x')}Me désinscrire</button>`);
  }
  if (manage) {
    if (e.status === 'ouverte') actions.push(html`<button class="btn btn-gold" data-act="start">${icon('play')}Donner le départ</button>`);
    if (['ouverte', 'en_cours'].includes(e.status)) actions.push(html`<button class="btn ${e.status === 'en_cours' ? 'btn-gold' : 'btn-outline'}" data-act="end">${icon('back')}Signaler le retour</button>`);
    if (['en_cours', 'terminee'].includes(e.status)) actions.push(html`<button class="btn ${e.status === 'terminee' ? 'btn-gold' : 'btn-outline'}" data-act="report">${icon('scroll')}Compte-rendu et butin</button>`);
    if (e.status === 'terminee') actions.push(html`<button class="btn btn-good" data-act="close">${icon('archive')}Clôturer et verser le butin</button>`);
    if (e.kind === 'quotidienne' && e.status === 'ouverte') actions.push(html`<button class="btn btn-outline" data-act="redraw">${icon('dice')}Retirer un autre lieu</button>`);
    if (!locked) actions.push(html`<button class="btn btn-ghost" data-act="edit">${icon('edit')}Modifier</button>`);
    if (!locked) actions.push(html`<button class="btn btn-ghost" data-act="transfer">${icon('swap')}Passer le commandement</button>`);
    if (['ouverte', 'en_cours', 'terminee'].includes(e.status)) actions.push(html`<button class="btn btn-ghost" data-act="cancel">${icon('ban')}Annuler</button>`);
  }
  if (ger && e.status === 'cloturee') actions.push(html`<button class="btn btn-outline" data-act="reopen">${icon('refresh')}Rouvrir</button>`);

  const timeFacts = [];
  if (e.scheduled_at && e.status === 'ouverte') timeFacts.push(html`<span>${icon('calendar', 'ico-sm')}Départ prévu le ${fmtDateTime(e.scheduled_at)}</span>`);
  if (e.started_at) timeFacts.push(html`<span>${icon('play', 'ico-sm')}Parti le ${fmtDateTime(e.started_at)}</span>`);
  if (e.ended_at) timeFacts.push(html`<span>${icon('back', 'ico-sm')}Rentré le ${fmtDateTime(e.ended_at)}</span>`);
  if (e.duration_minutes != null) timeFacts.push(html`<span>${icon('hourglass', 'ico-sm')}Durée : ${fmtDuration(e.duration_minutes)}</span>`);
  if (e.status === 'en_cours' && e.started_at) timeFacts.push(html`<span class="gold">${icon('clock', 'ico-sm')}Sur le terrain depuis ${fmtDuration(Math.round((Date.now() - new Date(e.started_at)) / 60000))}</span>`);

  const hero = html`<section class="exp-hero t-${e.tier}">
    <div class="eyebrow">Expédition n°${e.num} · ${e.kind === 'quotidienne' ? `Expédition du jour, ${fmtDay(e.day)}` : 'Expédition spéciale'}</div>
    <h1>${e.title}</h1>
    <div class="facts">
      ${tierBadge(e.tier)} ${statusBadge(e.status)}
      ${e.location_name ? html`<span>${icon('pin', 'ico-sm')}${e.location ? html`<a href="#/atlas" class="gold">${e.location_name}</a>` : e.location_name}${e.location?.region ? html` <span class="faint">(${e.location.region})</span>` : ''}</span>` : ''}
      ${e.location ? dangerMeter(e.location.danger) : ''}
      ${e.branch ? branchTag(e.branch, restrictedBranch ? `Réservée à ${restrictedBranch.name}` : null) : html`<span>${icon('users', 'ico-sm')}Ouverte à toute la section</span>`}
      <span>${icon('users', 'ico-sm')}${plural(e.count, 'participant', 'participants')}${e.max_participants ? ` sur ${e.max_participants}` : ''}</span>
    </div>
    <div class="facts">${timeFacts}${e.leader ? html`<span>${icon('flag', 'ico-sm')}Menée par <a class="gold" href="#/casier/${e.leader.id}">${e.leader.display_name}</a></span>` : ''}</div>
    ${e.description ? html`<p class="pre mt" style="max-width:75ch;color:var(--ink-2)">${e.description}</p>` : ''}
    ${actions.length ? html`<div class="actions">${actions}</div>` : ''}
    ${e.status === 'annulee' ? html`<div class="notice bad mt">${icon('ban')}<div><b>Expédition annulée.</b> Elle n'apparaît plus dans les casiers et ne compte pas pour la paie.</div></div>` : steps(e.status)}
  </section>`;

  // ── Indications ──
  let guide = '';
  if (manage && e.status === 'ouverte') guide = html`<div class="notice">${icon('info')}<div>Quand le groupe part, appuie sur <b>Donner le départ</b> : la durée se comptera toute seule. Au retour, appuie sur <b>Signaler le retour</b>.</div></div>`;
  if (manage && e.status === 'en_cours') guide = html`<div class="notice">${icon('clock')}<div>L'expédition est sur le terrain. Au retour, <b>Signaler le retour</b> arrête le chrono, puis tu rempliras le butin et les avis.</div></div>`;
  if (manage && e.status === 'terminee') guide = html`<div class="notice info">${icon('back')}<div><b>Expédition rentrée.</b> Remplis le compte-rendu (coffre, butin), donne ton avis sur chaque participant, puis clôture : le butin part dans l'entrepôt et les salaires deviennent payables.</div></div>`;

  // ── Compte-rendu ──
  const chestTxt = e.chest_opened === true ? html`<span class="badge gold">${icon('chest', 'ico-sm')}Coffre ouvert</span>`
    : e.chest_opened === false ? html`<span class="badge plain">${icon('lock', 'ico-sm')}Coffre resté fermé</span>`
      : html`<span class="badge plain">${icon('question', 'ico-sm')}Coffre : pas encore renseigné</span>`;
  const report = html`<section class="card">
    <div class="card-h"><h2>${icon('scroll')}Compte-rendu</h2>
      ${manage && ['en_cours', 'terminee'].includes(e.status) ? html`<button class="btn btn-outline btn-sm" data-act="report">${icon('edit', 'ico-sm')}Remplir</button>` : ''}</div>
    <div class="card-b stack">
      <div class="row-wrap">${chestTxt}${e.duration_minutes != null ? html`<span class="badge plain">${icon('hourglass', 'ico-sm')}${fmtDuration(e.duration_minutes)}</span>` : ''}
        ${e.closed_at ? html`<span class="badge good">${icon('archive', 'ico-sm')}Clôturée le ${fmtDate(e.closed_at)}${e.closer ? ` par ${e.closer.display_name}` : ''}</span>` : ''}</div>
      ${e.findings ? html`<div><div class="kicker-line"><h2>Découvertes</h2></div><p class="pre">${e.findings}</p></div>` : ''}
      ${e.debrief ? html`<div><div class="kicker-line"><h2>Mot du chef d'expédition</h2></div><p class="pre">${e.debrief}</p></div>` : ''}
      ${!e.findings && !e.debrief ? html`<p class="muted small">${returned ? 'Aucune note pour cette expédition.' : "Le compte-rendu se remplit au retour de l'expédition."}</p>` : ''}
    </div>
  </section>`;

  // ── Butin ──
  const lootCard = html`<section class="card">
    <div class="card-h"><h2>${icon('coins')}Butin rapporté</h2>
      ${lootValue ? html`<span class="badge gold">${money(lootValue)}</span>` : ''}</div>
    <div class="card-b">
      ${loot.length ? html`<div class="loot-grid">${join(loot, (l) => html`<div class="loot">${resArt(l.icon)}
          <div style="min-width:0"><b>× ${num(l.quantity)}</b><span>${l.name}${l.sellable === false ? '' : ` · ${money(l.value)}`}</span></div></div>`)}</div>
        <p class="xsmall faint mt">${e.status === 'cloturee' ? `${plural(lootUnits, 'unité versée', 'unités versées')} dans l'entrepôt à la clôture.` : "Ce butin sera versé dans l'entrepôt à la clôture."}</p>`
      : emptyState({ icon: 'coins', title: returned ? 'Rien rapporté' : 'Pas encore de butin', text: returned ? "Aucune ressource n'a été notée pour cette expédition." : 'Le butin se note au retour, dans le compte-rendu.', small: true })}
    </div>
  </section>`;

  // ── Énigmes ──
  const riddleCard = html`<section class="card">
    <div class="card-h"><h2>${icon('key')}Énigmes du coffre</h2>
      ${e.status !== 'annulee' ? html`<button class="btn btn-outline btn-sm" data-act="riddle-add">${icon('plus', 'ico-sm')}Noter une énigme</button>` : ''}</div>
    <div class="card-b stack">
      ${riddles.length ? join(riddles, (r) => html`<article class="riddle${r.solved ? ' solved' : ''}">
        <div class="between"><div class="row-wrap">${r.solved ? html`<span class="badge good">${icon('check', 'ico-sm')}Résolue${r.solver ? ` par ${r.solver.display_name}` : ''}</span>` : html`<span class="badge warn">${icon('question', 'ico-sm')}À résoudre</span>`}${difficulty(r.difficulty)}</div>
          <div class="row">${r.can_edit ? html`<button class="btn btn-ghost btn-xs" data-act="riddle-toggle" data-id="${r.id}" data-solved="${r.solved}">${r.solved ? 'Rouvrir' : html`${icon('check', 'ico-sm')}Résolue`}</button>
            <button class="btn btn-ghost btn-icon btn-xs" data-act="riddle-edit" data-id="${r.id}" aria-label="Modifier">${icon('edit', 'ico-sm')}</button>` : ''}
            ${r.mine || ger ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="riddle-del" data-id="${r.id}" aria-label="Supprimer">${icon('trash', 'ico-sm')}</button>` : ''}</div></div>
        <p class="q">${r.question}</p>
        ${r.answer ? html`<div class="ans">Réponse : <span class="spoiler hide" data-act="reveal" tabindex="0" role="button">${r.answer}</span></div>` : ''}
        ${r.notes ? html`<p class="small muted pre">${r.notes}</p>` : ''}
      </article>`) : emptyState({ icon: 'key', title: 'Aucune énigme notée', text: "Note chaque énigme rencontrée et sa réponse : elles rejoignent le Codex pour les prochaines fois.", small: true })}
    </div>
  </section>`;

  // ── Chroniques ──
  const chronCard = (data.chronicles.length || data.can_write_chronicle) && returned ? html`<section class="card">
    <div class="card-h"><h2>${icon('book')}Dans les archives</h2>
      ${data.can_write_chronicle ? html`<a class="btn btn-outline btn-sm" href="#/archives/ecrire?expedition=${e.id}">${icon('feather', 'ico-sm')}Écrire la chronique</a>` : ''}</div>
    <div class="card-b">
      ${data.chronicles.length ? html`<ul class="list">${join(data.chronicles, (c) => html`<li><a class="grow" href="#/archives/${c.id}"><b>${c.title}</b></a>
        ${c.status === 'brouillon' ? html`<span class="badge warn">Brouillon</span>` : ''}<span class="xsmall faint">${c.author ? c.author.display_name : ''}</span></li>`)}</ul>`
        : html`<p class="muted small">Les Vestiges n'ont pas encore écrit la chronique de cette expédition.</p>`}
    </div>
  </section>` : '';

  // ── Participants ──
  const canRate = manage && returned;
  const partRows = parts.length ? join(parts, (p) => {
    const sub = [p.grade || (p.branch && branchById(p.branch) ? branchById(p.branch).name : ''), p.is_leader ? "Chef d'expédition" : ''].filter(Boolean).join(' · ');
    const locked2 = p.paid;
    return html`<div class="participant${p.absent ? ' absent' : ''}">
      ${who(p, { sub: sub || 'Membre', crown: p.is_leader, size: 'md' })}
      <div style="text-align:right">
        ${p.pay != null ? html`<div class="pay">${money(p.pay)}<small>${p.paid ? 'payé' : 'estimé'}</small></div>` : ''}
        ${p.absent ? html`<span class="badge bad">Absent</span>` : ''}
      </div>
      ${p.rating != null || (p.comment && p.comment.length) ? html`<div class="review">${p.rating != null ? html`${stars(p.rating)}<b>${RATING_WORDS[p.rating]}</b>` : ''}${p.comment ? html`<q>${p.comment}</q>` : ''}</div>` : ''}
      ${manage && !locked2 && (canRate || !locked) ? html`<div class="row-wrap" style="grid-column:1/-1">
        ${canRate && (p.id !== me.id || ger) ? html`<button class="btn btn-outline btn-xs" data-act="rate" data-user="${p.id}">${icon('sparkle', 'ico-sm')}${p.rating != null ? "Modifier l'avis" : "Donner mon avis"}</button>` : ''}
        ${e.status !== 'annulee' ? html`<button class="btn btn-ghost btn-xs" data-act="absent" data-user="${p.id}" data-absent="${p.absent}">${p.absent ? 'Marquer présent' : 'Marquer absent'}</button>` : ''}
        ${!p.is_leader && !locked ? html`<button class="btn btn-ghost btn-xs" data-act="remove" data-user="${p.id}">${icon('x', 'ico-sm')}Retirer</button>` : ''}
      </div>` : ''}
    </div>`;
  }) : emptyState({ icon: 'users', title: 'Personne pour le moment', text: 'Les membres inscrits apparaîtront ici.', small: true });

  const unrated = canRate ? parts.filter((p) => p.rating == null && !p.absent && (p.id !== me.id || ger) && !p.paid).length : 0;
  const partCard = html`<section class="card">
    <div class="card-h"><h2>${icon('users')}Participants</h2>
      ${manage && !locked ? html`<button class="btn btn-outline btn-sm" data-act="add">${icon('user-plus', 'ico-sm')}Ajouter</button>` : ''}</div>
    <div class="card-b tight">
      ${unrated ? html`<div class="notice warn" style="margin-bottom:6px">${icon('sparkle')}<div>${plural(unrated, 'participant attend', 'participants attendent')} ton avis. Sans avis, le salaire est calculé à 100 %.</div></div>` : ''}
      ${partRows}
    </div>
  </section>`;

  const s = state.settings || {};
  const base = e.tier === 'majeure' ? s.pay_majeure : e.tier === 'legendaire' ? s.pay_legendaire : s.pay_mineure;
  const payCard = html`<section class="card">
    <div class="card-h"><h2>${icon('wallet')}Calcul du salaire</h2></div>
    <div class="card-b">
      <dl class="kv">
        <dt>Base ${TIERS[e.tier].label.toLowerCase()}</dt><dd>${money(base)}</dd>
        ${s.pay_per_hour ? html`<dt>Par heure sur le terrain</dt><dd>+ ${money(s.pay_per_hour)}</dd>` : ''}
        <dt>Avis du chef</dt><dd>${rules.rate_1} à ${rules.rate_5} %</dd>
        <dt>Coffre ouvert</dt><dd>+ ${rules.chest_bonus_pct} %</dd>
        <dt>Chef d'expédition</dt><dd>+ ${rules.leader_bonus_pct} %</dd>
        <dt>Absent</dt><dd>0</dd>
      </dl>
      ${mine && mine.pay != null ? html`<div class="divider"></div><div class="between"><span class="muted">Ta part ${mine.paid ? '(payée)' : 'estimée'}</span><span class="pay" style="font-size:18px">${money(mine.pay)}</span></div>` : ''}
      <p class="xsmall faint mt">Les salaires sont versés par la Gérance lors de la paie, avec l'argent des ventes.</p>
    </div>
  </section>`;

  ctx.root.innerHTML = String(html`${hero}
    <div class="grid g-main">
      <div class="stack-lg">${guide}${report}${lootCard}${riddleCard}${chronCard}</div>
      <div class="stack-lg">${partCard}${payCard}</div>
    </div>`);

  const refresh = ctx.refresh;
  const call = (fn, args, ok) => rpc(fn, { p_id: e.id, ...args }).then(async () => { if (ok) toast(ok); await refresh(); });

  bind(ctx.root, {
    join: (b) => busy(b, () => call('join_expedition', {}, 'Inscription enregistrée : elle est dans ton casier.')),
    leave: async (b) => {
      if (!(await confirmBox({ title: 'Te désinscrire ?', text: "L'expédition sera retirée de ton casier.", confirm: 'Me désinscrire' }))) return;
      await busy(b, () => call('leave_expedition', {}, 'Désinscription enregistrée.'));
    },
    start: async (b) => {
      if (!(await confirmBox({ title: 'Donner le départ ?', icon: 'play', text: `Les ${plural(parts.length, 'participant', 'participants')} sont prévenus et le chrono démarre maintenant.`, confirm: 'Départ' }))) return;
      await busy(b, () => call('start_expedition', {}, "C'est parti. Bonne expédition !"));
    },
    end: () => openModal({
      title: "Retour de l'expédition",
      icon: 'back',
      body: html`<div class="form">
        ${e.status === 'en_cours'
          ? html`<p class="muted">Durée mesurée depuis le départ : <b>${fmtDuration(Math.max(1, Math.round((Date.now() - new Date(e.started_at)) / 60000)))}</b>. Laisse vide pour la garder, ou corrige-la.</p>${durationFields(null)}`
          : html`<p class="muted">Le départ n'a pas été donné sur le site. Indique la durée de l'expédition.</p>${durationFields(60, true)}`}
      </div>`,
      submit: 'Signaler le retour',
      onSubmit: async (f, d) => {
        const minutes = readMinutes(d);
        await call('end_expedition', { p_minutes: minutes }, 'Retour enregistré. Remplis maintenant le butin et les avis.');
      },
    }),
    report: () => openReport(e, data, refresh),
    close: async (b) => {
      const txt = loot.length
        ? `Le butin (${plural(lootUnits, 'unité', 'unités')}, valeur ${money(lootValue)}) sera versé dans l'entrepôt. Les avis restent modifiables jusqu'à la paie.`
        : "Aucun butin n'est noté : rien ne sera versé dans l'entrepôt. Les avis restent modifiables jusqu'à la paie.";
      if (!(await confirmBox({ title: "Clôturer l'expédition ?", icon: 'archive', text: txt, confirm: 'Clôturer' }))) return;
      await busy(b, () => call('close_expedition', {}, "Expédition clôturée : le butin est à l'entrepôt."));
    },
    reopen: async (b) => {
      if (!(await confirmBox({ title: "Rouvrir l'expédition ?", text: "Le butin sera retiré de l'entrepôt et l'expédition repassera au statut « De retour ».", confirm: 'Rouvrir' }))) return;
      await busy(b, () => call('reopen_expedition', {}, 'Expédition rouverte.'));
    },
    cancel: async (b) => {
      if (!(await confirmBox({ title: "Annuler l'expédition ?", text: 'Elle sera retirée des casiers et ne comptera pas pour la paie. Les participants sont prévenus.', confirm: "Annuler l'expédition", danger: true }))) return;
      await busy(b, () => call('cancel_expedition', {}, 'Expédition annulée.'));
    },
    redraw: async (b) => {
      if (!(await confirmBox({ title: 'Retirer un autre lieu ?', icon: 'dice', text: 'Un nouveau lieu sera tiré au hasard. Les inscrits seront prévenus.', confirm: 'Nouveau tirage' }))) return;
      await busy(b, async () => {
        const name = await rpc('redraw_daily', { p_id: e.id });
        toast(`Nouveau lieu : ${name}.`);
        await refresh();
      });
    },
    edit: () => openEditExpeditionModal(e, refresh),
    transfer: () => {
      const options = parts.filter((p) => !p.is_leader && !p.absent);
      if (!options.length) { toast("Il faut au moins un autre participant présent pour lui passer le commandement.", 'info'); return; }
      openModal({
        title: 'Passer le commandement',
        icon: 'swap',
        body: html`<div class="form"><p class="muted">La personne choisie devient chef d'expédition : elle pourra gérer le retour, le butin et les avis.</p>
          <div class="field"><label>Nouveau chef</label>${memberSelect('user', options)}</div></div>`,
        submit: 'Confirmer',
        onSubmit: async (f, d) => {
          if (!d.user) throw new Error('Choisis un participant.');
          await call('transfer_expedition', { p_user: d.user }, 'Commandement transmis.');
        },
      });
    },
    add: () => {
      const c = data.candidates || [];
      if (!c.length) { toast('Tous les membres actifs participent déjà.', 'info'); return; }
      openModal({
        title: 'Ajouter un participant',
        icon: 'user-plus',
        body: html`<div class="form"><div class="field"><label>Membre</label>${memberSelect('user', c)}</div>
          <p class="xsmall faint">Utile pour quelqu'un qui était là sans s'être inscrit sur le site.</p></div>`,
        submit: 'Ajouter',
        onSubmit: async (f, d) => {
          if (!d.user) throw new Error('Choisis un membre.');
          await call('add_participant', { p_user: d.user }, 'Participant ajouté.');
        },
      });
    },
    remove: async (b) => {
      const p = parts.find((x) => x.id === b.dataset.user);
      if (!(await confirmBox({ title: `Retirer ${p ? p.display_name : 'ce membre'} ?`, text: "L'expédition sera retirée de son casier.", confirm: 'Retirer', danger: true }))) return;
      await busy(b, () => call('remove_participant', { p_user: b.dataset.user }, 'Participant retiré.'));
    },
    absent: (b) => busy(b, () => call('set_absent', { p_user: b.dataset.user, p_absent: b.dataset.absent !== 'true' })),
    rate: (b) => openRate(e, parts.find((x) => x.id === b.dataset.user), rules, refresh),
    reveal: (el) => el.classList.toggle('hide'),
    'riddle-add': () => openRiddle(e, null, parts, refresh),
    'riddle-edit': (b) => openRiddle(e, riddles.find((r) => r.id === b.dataset.id), parts, refresh),
    'riddle-toggle': (b) => busy(b, async () => {
      const solved = b.dataset.solved !== 'true';
      await q(sb.from('riddles').update({ solved, solved_by: solved ? me.id : null }).eq('id', b.dataset.id));
      toast(solved ? 'Énigme marquée comme résolue.' : 'Énigme rouverte.');
      await refresh();
    }),
    'riddle-del': async (b) => {
      if (!(await confirmBox({ title: "Supprimer l'énigme ?", text: 'Elle disparaîtra aussi du Codex.', confirm: 'Supprimer', danger: true }))) return;
      await busy(b, async () => {
        await q(sb.from('riddles').delete().eq('id', b.dataset.id));
        await refresh();
      }, 'Énigme supprimée.');
    },
  });
  ctx.root.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.spoiler')) { ev.preventDefault(); ev.target.classList.toggle('hide'); }
  });
}

function openReport(e, data, refresh) {
  const current = new Map((data.loot || []).map((l) => [l.resource_id, l.quantity]));
  const res = data.resources || [];
  openModal({
    title: `Compte-rendu de l'expédition n°${e.num}`,
    icon: 'scroll',
    wide: true,
    body: html`<div class="form">
      <div class="field"><span class="label">Le coffre</span>
        <div class="choice-grid">
          <label class="choice"><input type="radio" name="chest" value="yes"${attr(e.chest_opened === true, 'checked')}><span class="c-title">${icon('chest', 'ico-sm')} Ouvert</span><span class="c-sub">Énigmes résolues, bonus de ${data.pay_rules.chest_bonus_pct} %</span></label>
          <label class="choice"><input type="radio" name="chest" value="no"${attr(e.chest_opened === false, 'checked')}><span class="c-title">${icon('lock', 'ico-sm')} Resté fermé</span><span class="c-sub">Pas de bonus</span></label>
          <label class="choice"><input type="radio" name="chest" value=""${attr(e.chest_opened == null, 'checked')}><span class="c-title">${icon('question', 'ico-sm')} Plus tard</span><span class="c-sub">Je le dirai ensuite</span></label>
        </div></div>
      ${e.status === 'terminee' ? html`<div class="field"><span class="label">Durée de l'expédition</span>${durationFields(e.duration_minutes)}</div>` : ''}
      <div class="field"><span class="label">Butin rapporté</span>
        <div class="stack-sm">${join(res, (r) => html`<div class="loot" style="background:var(--sunken)">${resArt(r.icon)}
          <div class="grow" style="min-width:0"><b style="font-size:14.5px">${r.name}</b><span>${r.sellable === false ? 'Ne se revend pas' : `${money(r.price)} l'unité`}</span></div>
          <input class="input input-sm num" style="width:110px" type="number" min="0" max="100000" inputmode="numeric" name="loot_${r.id}" data-num data-price="${r.price}" value="${current.get(r.id) || ''}" placeholder="0" aria-label="Quantité de ${r.name}">
        </div>`)}</div>
        <div class="cart-total mt"><span class="muted">Valeur du butin</span><b data-loot-total>0</b></div>
      </div>
      <div class="field"><label for="r-f">Découvertes</label><textarea class="textarea" id="r-f" name="findings" maxlength="4000" placeholder="Ce que le groupe a trouvé, vu, appris…">${e.findings || ''}</textarea></div>
      <div class="field"><label for="r-d">Mot du chef d'expédition</label><textarea class="textarea" id="r-d" name="debrief" maxlength="8000" placeholder="Comment ça s'est passé, les difficultés, les consignes pour la prochaine fois…">${e.debrief || ''}</textarea></div>
    </div>`,
    submit: 'Enregistrer le compte-rendu',
    onMount: (dlg) => {
      const total = dlg.querySelector('[data-loot-total]');
      const upd = () => {
        let t = 0;
        dlg.querySelectorAll('[data-price]').forEach((i) => { t += (Number(i.value) || 0) * Number(i.dataset.price); });
        total.textContent = money(t);
      };
      dlg.addEventListener('input', upd);
      upd();
    },
    onSubmit: async (f, d) => {
      const lootRows = res.map((r) => ({ resource_id: r.id, quantity: Math.max(0, Math.round(Number(d[`loot_${r.id}`]) || 0)) })).filter((x) => x.quantity > 0);
      const minutes = e.status === 'terminee' ? readMinutes(d) : null;
      await rpc('save_report', {
        p_id: e.id,
        p_chest: d.chest === 'yes' ? true : d.chest === 'no' ? false : null,
        p_findings: d.findings || '',
        p_debrief: d.debrief || '',
        p_minutes: minutes,
        p_loot: lootRows,
      });
      toast('Compte-rendu enregistré.');
      await refresh();
    },
  });
}

function openRate(e, p, rules, refresh) {
  if (!p) return;
  const scale = [1, 2, 3, 4, 5].map((n) => `${n} : ${RATING_WORDS[n]} (${rules[`rate_${n}`]} %)`).join(' · ');
  openModal({
    title: `Avis sur ${p.display_name}`,
    icon: 'sparkle',
    body: html`<div class="form">
      <div class="row">${avatar(p, 'md')}<div><b>${p.display_name}</b><div class="xsmall faint">${p.is_leader ? "Chef d'expédition" : 'Participant'} · expédition n°${e.num}</div></div></div>
      <div class="field"><span class="label">Implication</span>${starInput('rating', p.rating)}<span class="hint">${scale}</span></div>
      <div class="field"><label for="rt-c">Commentaire (visible par la personne)</label>
        <textarea class="textarea" id="rt-c" name="comment" maxlength="1000" placeholder="Ce qui s'est bien passé, ce qui peut changer…">${p.comment || ''}</textarea></div>
    </div>`,
    submit: "Enregistrer l'avis",
    footLeft: p.rating != null ? html`<button type="button" class="btn btn-ghost btn-sm" data-clear-rating>${icon('trash', 'ico-sm')}Retirer l'avis</button>` : '',
    onMount: (dlg, api) => {
      wireStars(dlg);
      const clear = dlg.querySelector('[data-clear-rating]');
      if (clear) {
        clear.addEventListener('click', async () => {
          await busy(clear, async () => {
            await rpc('rate_participant', { p_id: e.id, p_user: p.id, p_rating: null, p_comment: '' });
            api.close();
            toast('Avis retiré.');
            await refresh();
          });
        });
      }
    },
    onSubmit: async (f, d) => {
      const rating = Number(d.rating) || 0;
      if (!rating) throw new Error('Choisis une note de 1 à 5 étoiles.');
      await rpc('rate_participant', { p_id: e.id, p_user: p.id, p_rating: rating, p_comment: d.comment || '' });
      toast(`Avis enregistré : ${p.display_name} est prévenu·e.`);
      await refresh();
    },
  });
}

function openRiddle(e, r, parts, refresh) {
  const me = state.me;
  openModal({
    title: r ? "Modifier l'énigme" : 'Noter une énigme',
    icon: 'key',
    wide: true,
    body: html`<div class="form">
      <div class="field"><label for="q-q">Énigme</label><textarea class="textarea" id="q-q" name="question" maxlength="3000" required placeholder="Recopie l'énigme telle qu'elle était écrite">${r ? r.question : ''}</textarea></div>
      <div class="form-row">
        <div class="field"><label for="q-a">Réponse</label><input class="input" id="q-a" name="answer" maxlength="500" value="${r ? r.answer : ''}" placeholder="Laisse vide si personne n'a trouvé"></div>
        <div class="field"><label for="q-d">Difficulté</label><select class="select" id="q-d" name="difficulty">${join([1, 2, 3, 4, 5], (n) => html`<option value="${n}"${attr((r ? r.difficulty : 2) === n, 'selected')}>${n} / 5</option>`)}</select></div>
      </div>
      <div class="field"><label for="q-n">Notes</label><textarea class="textarea" id="q-n" name="notes" maxlength="2000" placeholder="Indices, fausses pistes, où l'énigme était gravée…">${r ? r.notes : ''}</textarea></div>
      <div class="form-row">
        <label class="check"><input type="checkbox" name="solved"${attr(r ? r.solved : false, 'checked')}><span><b>Résolue</b></span></label>
        <div class="field"><label for="q-s">Résolue par</label>
          <select class="select" id="q-s" name="solved_by"><option value="">Personne en particulier</option>
            ${join(parts, (p) => html`<option value="${p.id}"${attr(r ? r.solved_by === p.id : p.id === me.id, 'selected')}>${p.display_name}</option>`)}</select></div>
      </div>
    </div>`,
    submit: r ? 'Enregistrer' : "Ajouter l'énigme",
    onSubmit: async (f, d) => {
      if (!d.question || d.question.length < 2) throw new Error("Recopie l'énigme.");
      const row = {
        question: d.question,
        answer: d.answer || '',
        notes: d.notes || '',
        difficulty: Number(d.difficulty) || 2,
        solved: !!d.solved,
        solved_by: d.solved ? d.solved_by || null : null,
      };
      if (r) await q(sb.from('riddles').update(row).eq('id', r.id));
      else await q(sb.from('riddles').insert({ ...row, expedition_id: e.id, location_id: e.location_id || null }));
      toast(r ? 'Énigme mise à jour.' : 'Énigme ajoutée au Codex.');
      await refresh();
    },
  });
}
