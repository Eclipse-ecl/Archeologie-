// Demandes : changements de branche (décidés par le chef de la branche visée ou la Gérance),
// changements de grade (décidés par la Gérance) et inscriptions que les chefs accueillent dans leur branche.
import {
  html, join, attr, rpc, state, bind, branchById, branchesOf, toast, busy, confirmBox, openModal, isGerance,
  fmtDateTime, fmtRel, plural,
} from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState, avatar, branchTag, safeColor } from '../ui.js';
import { refreshMe } from '../app.js';

const STATUS = {
  en_attente: ['info', 'En attente'],
  acceptee: ['good', 'Acceptée'],
  refusee: ['bad', 'Refusée'],
  annulee: ['plain', 'Annulée'],
};
const ACTIONS = {
  changer: ['Changer de branche principale', 'La branche choisie devient ta branche principale.'],
  rejoindre: ['Rejoindre une branche en plus', 'Tu gardes ta branche principale et tu en ajoutes une.'],
  quitter: ['Quitter une branche', 'Seulement une branche en plus, jamais ta branche principale.'],
};

const bname = (id) => (branchById(id) || {}).name || 'une branche supprimée';
const when = (d) => html`<time datetime="${d}" title="${fmtDateTime(d)}">${fmtRel(d)}</time>`;

// Ce que demande la demande, en une phrase
function what(r, { self = false } = {}) {
  if (r.kind === 'grade') {
    return html`${self ? 'passer' : 'Grade :'} <b>${r.grade}</b>${r.old_grade ? html` <span class="faint">(${self ? 'au lieu de' : 'avant :'} ${r.old_grade})</span>` : ''}`;
  }
  if (r.action === 'changer') {
    return html`passer dans la branche <b>${bname(r.branch)}</b>${r.keep_old && r.from_branch ? html` en gardant ${bname(r.from_branch)}` : ''}`;
  }
  if (r.action === 'rejoindre') return html`rejoindre la branche <b>${bname(r.branch)}</b>`;
  return html`quitter la branche <b>${bname(r.branch)}</b>`;
}

const statusBadge = (s) => {
  const [cls, label] = STATUS[s] || ['plain', s];
  return html`<span class="badge ${cls}">${label}</span>`;
};

function message(r) {
  return r.message ? html`<p class="comment">« ${r.message} »</p>` : '';
}

// Une demande à décider (chef ou Gérance)
function decideCard(r) {
  const u = r.user || {};
  const chefLeaving = r.kind === 'branche' && r.action === 'changer' && r.user_role === 'chef';
  return html`<article class="req" data-id="${r.id}">
    <div class="req-head">
      ${avatar(u, 'md')}
      <div class="grow">
        <div><a href="#/casier/${u.id}"><b>${u.display_name || 'Compte supprimé'}</b></a> ${r.kind === 'grade'
          ? html`${r.author ? html`: grade <b>${r.grade}</b> proposé par ${r.author.display_name}` : html`demande le grade <b>${r.grade}</b>`}${r.old_grade ? html` <span class="faint">(actuel : ${r.old_grade})</span>` : ''}`
          : html`demande à ${what(r)}`}</div>
        <div class="xsmall faint">${when(r.created_at)}${r.kind === 'grade' && r.user_branch ? html` · branche ${bname(r.user_branch)}` : ''}</div>
      </div>
      ${r.kind === 'branche' ? html`<span class="tag-list">${join(r.user_branches || [], (id) => branchTag(id))}</span>` : ''}
    </div>
    ${message(r)}
    ${chefLeaving ? html`<div class="notice warn">${icon('alert')}<div>${u.display_name} est chef de la branche ${bname(r.user_branch)}. En acceptant, il redevient simple membre.</div></div>` : ''}
    <div class="row-wrap">
      <button class="btn btn-good btn-sm" data-act="accept" data-id="${r.id}">${icon('check', 'ico-sm')}Accepter</button>
      <button class="btn btn-ghost btn-sm" data-act="refuse" data-id="${r.id}">${icon('x', 'ico-sm')}Refuser</button>
    </div>
  </article>`;
}

// Une inscription qu'un chef peut accueillir dans sa branche
function inscriptionCard(p, myBranch, ger) {
  const wishes = p.wishes || [];
  return html`<article class="req">
    <div class="req-head">
      ${avatar(p, 'md')}
      <div class="grow">
        <div><b>${p.display_name}</b> <span class="xsmall faint">@${p.username}</span></div>
        <div class="xsmall faint">Inscription envoyée ${when(p.created_at)}</div>
      </div>
      <span class="wish-tags"><span class="xsmall faint">${wishes.length > 1 ? 'Souhaite :' : 'Souhaite'}</span>${join(wishes, (id) => branchTag(id))}</span>
    </div>
    ${ger
      ? html`<div class="row-wrap"><a class="btn btn-outline btn-sm" href="#/gerance/inscriptions">${icon('crown', 'ico-sm')}Valider dans Gérance → Inscriptions</a></div>`
      : html`${wishes.length > 1 ? html`<p class="xsmall faint">Si tu l'accueilles, ses autres branches deviennent des demandes pour leurs chefs.</p>` : ''}
      <div class="row-wrap">
        <button class="btn btn-good btn-sm" data-act="welcome" data-id="${p.id}">${icon('user-plus', 'ico-sm')}Accueillir dans ${bname(myBranch)}</button>
        <button class="btn btn-ghost btn-sm" data-act="decline" data-id="${p.id}">${icon('x', 'ico-sm')}Refuser pour ${bname(myBranch)}</button>
      </div>`}
  </article>`;
}

// Une de mes demandes (ou une proposition que j'ai faite pour un membre)
function mineRow(r, meId) {
  const forOther = r.user && r.user.id !== meId;
  return html`<li class="req-line">
    <span class="req-ic">${icon(r.kind === 'grade' ? 'trophy' : 'swap')}</span>
    <div class="grow" style="min-width:0">
      <div>${forOther ? html`Pour <b>${r.user.display_name}</b> : ` : r.author ? html`<b>${r.author.display_name}</b> propose de ` : 'Tu demandes à '}${what(r, { self: true })}</div>
      <div class="xsmall faint">${when(r.created_at)}${r.decider && r.status !== 'en_attente' ? html` · ${r.status === 'annulee' ? 'annulée par' : 'décidée par'} ${r.decider.display_name}` : ''}${r.status === 'en_attente' ? html` · ${r.kind === 'grade' ? 'la Gérance décide' : 'le chef de la branche ou la Gérance décide'}` : ''}</div>
      ${r.decision_note ? html`<p class="comment">« ${r.decision_note} »</p>` : ''}
    </div>
    <div class="req-side">${statusBadge(r.status)}
      ${r.status === 'en_attente' && (r.user.id === meId || (r.author && r.author.id === meId)) ? html`<button class="btn btn-ghost btn-xs" data-act="cancel" data-id="${r.id}">Annuler</button>` : ''}</div>
  </li>`;
}

function historyRow(r) {
  const u = r.user || {};
  return html`<li class="req-line">
    ${avatar(u, 'xs')}
    <div class="grow" style="min-width:0">
      <div><b>${u.display_name || 'Compte supprimé'}</b> : ${what(r, { self: true })}</div>
      <div class="xsmall faint">${when(r.decided_at)}${r.decider ? html` · ${r.decider.display_name}` : ''}${r.decision_note ? html` · « ${r.decision_note} »` : ''}</div>
    </div>
    ${statusBadge(r.status)}
  </li>`;
}

// ───────────────────────── Fenêtres ─────────────────────────
function branchModal(pending, onDone) {
  const me = state.me;
  const mine = branchesOf(me);
  const extra = mine.filter((id) => id !== me.branch);
  const busyBranches = new Set(pending.filter((r) => r.kind === 'branche').map((r) => r.branch));
  const hasChange = pending.some((r) => r.kind === 'branche' && r.action === 'changer');
  const isChef = me.role === 'chef';
  const options = (action) => state.branches.filter((b) => {
    if (action === 'changer') return b.id !== me.branch;
    if (action === 'rejoindre') return !mine.includes(b.id);
    return extra.includes(b.id);
  });
  const actions = Object.keys(ACTIONS).filter((a) => options(a).length && !(a === 'changer' && hasChange));
  if (!actions.length) {
    toast('Tu as déjà une demande en attente pour chaque branche possible.', 'info');
    return;
  }
  let action = actions[0];
  const branchCards = () => {
    const list = options(action);
    return html`${join(list, (b, i) => {
      const off = busyBranches.has(b.id);
      return html`<label class="choice${off ? ' off' : ''}">
        <input type="radio" name="branch" value="${b.id}"${attr(off, 'disabled')}${attr(!off && i === list.findIndex((x) => !busyBranches.has(x.id)), 'checked')}>
        <i class="gem" style="--c:${safeColor(b.color)}"></i>
        <span class="c-title">${b.name}</span><span class="c-sub">${off ? 'Demande déjà en attente' : b.tagline || ''}</span>
        <span class="c-check">${icon('check')}</span></label>`;
    })}`;
  };
  const note = () => {
    if (action === 'changer' && isChef) {
      return `Tu es chef de la branche ${bname(me.branch)} : la Gérance décide, et tu redeviendras simple membre si elle accepte.`;
    }
    if (action === 'quitter') return 'Le chef de la branche quittée ou la Gérance valide.';
    return "Le chef de la branche choisie reçoit ta demande. S'il n'y a pas de chef, c'est la Gérance.";
  };
  openModal({
    title: 'Demande de changement de branche',
    icon: 'swap',
    submit: 'Envoyer la demande',
    body: html`
      <div class="field"><span class="label">Ce que tu veux faire</span>
        <div class="choice-grid${actions.length === 3 ? '' : ' two'}" role="radiogroup" aria-label="Type de demande">${join(actions, (a) => html`<label class="choice">
          <input type="radio" name="action" value="${a}"${attr(a === action, 'checked')} data-req-action>
          <span class="c-title">${ACTIONS[a][0]}</span><span class="c-sub">${ACTIONS[a][1]}</span>
          <span class="c-check">${icon('check')}</span></label>`)}</div></div>
      <div class="field"><span class="label">Branche</span>
        <div class="choice-grid branches" data-req-branches>${branchCards()}</div></div>
      <div class="field" data-req-keep${action === 'changer' && me.branch ? '' : ' hidden'}>
        <label class="switch"><input type="checkbox" name="keep_old"><span>Rester aussi dans ${bname(me.branch)}</span></label>
        <span class="hint">Sinon, tu quittes ${bname(me.branch)} quand ta demande est acceptée.</span></div>
      <div class="field"><label for="rq-msg">Message (facultatif)</label>
        <textarea class="input" id="rq-msg" name="message" rows="3" maxlength="600" placeholder="Pourquoi cette branche, ce que tu veux y faire" data-no-autofocus></textarea></div>
      <p class="xsmall faint" data-req-note>${note()}</p>`,
    onMount: (dlg) => {
      dlg.addEventListener('change', (ev) => {
        if (!ev.target.matches('[data-req-action]')) return;
        action = ev.target.value;
        dlg.querySelector('[data-req-branches]').innerHTML = String(branchCards());
        dlg.querySelector('[data-req-keep]').hidden = !(action === 'changer' && me.branch);
        dlg.querySelector('[data-req-note]').textContent = note();
      });
    },
    onSubmit: async (form, v) => {
      if (!v.branch) throw new Error('Choisis une branche.');
      await rpc('request_branch', { p_action: v.action, p_branch: v.branch, p_keep_old: v.action === 'changer' && !!v.keep_old, p_message: v.message || '' });
      toast('Demande envoyée.');
      await onDone();
    },
  });
}

function gradeModal(data, onDone, { propose = false } = {}) {
  const me = state.me;
  const members = data.members || [];
  if (propose && !members.length) {
    toast("Ta branche n'a pas encore d'autre membre.", 'info');
    return;
  }
  openModal({
    title: propose ? 'Proposer un grade' : 'Demande de grade',
    icon: 'trophy',
    submit: propose ? 'Envoyer la proposition' : 'Envoyer la demande',
    body: html`
      ${propose ? html`<div class="field"><label for="gr-u">Membre</label><select class="select" id="gr-u" name="user" required>
        ${join(members, (m) => html`<option value="${m.id}">${m.display_name}${m.grade ? ` (${m.grade})` : ''}</option>`)}</select></div>`
      : html`<p class="small muted">Ton grade actuel : <b>${me.grade || 'aucun'}</b>.</p>`}
      <div class="field"><label for="gr-g">Grade demandé</label>
        <input class="input" id="gr-g" name="grade" maxlength="40" required list="gr-list" placeholder="Ex. Fouilleur confirmé" autocomplete="off">
        <datalist id="gr-list">${join(data.grades || [], (g) => html`<option value="${g}"></option>`)}</datalist>
        <span class="hint">Choisis un grade déjà utilisé dans la section ou écris-en un nouveau.</span></div>
      <div class="field"><label for="gr-m">Message (facultatif)</label>
        <textarea class="input" id="gr-m" name="message" rows="3" maxlength="600" placeholder="${propose ? 'Ce qui justifie ce grade' : 'Ce que tu as fait pour la section'}"></textarea></div>
      <p class="xsmall faint">Seule la Gérance valide les changements de grade.${propose ? ' Le membre est prévenu de ta proposition.' : ''}</p>`,
    onSubmit: async (form, v) => {
      if (!v.grade) throw new Error('Indique le grade demandé.');
      await rpc('request_grade', { p_grade: v.grade, p_user: propose ? v.user : null, p_message: v.message || '' });
      toast(propose ? 'Proposition envoyée à la Gérance.' : 'Demande envoyée à la Gérance.');
      await onDone();
    },
  });
}

function refuseModal(r, onDone) {
  openModal({
    title: 'Refuser la demande',
    icon: 'x',
    submit: 'Refuser',
    danger: true,
    body: html`<p class="small">${(r.user || {}).display_name || 'Ce membre'} : ${what(r, { self: true })}.</p>
      <div class="field"><label for="rf-n">Raison (facultatif)</label>
        <textarea class="input" id="rf-n" name="note" rows="3" maxlength="600" placeholder="La personne la verra dans sa notification"></textarea></div>`,
    onSubmit: async (form, v) => {
      await rpc('decide_request', { p_id: r.id, p_accept: false, p_note: v.note || '' });
      toast('Demande refusée.');
      await onDone();
    },
  });
}

// ───────────────────────── Page ─────────────────────────
export async function render(ctx) {
  const data = await rpc('get_requests');
  // Une décision a pu changer mes branches ou mon grade depuis le chargement du site : on remet le profil à jour
  const fresh = data.me;
  if (fresh && state.me && (fresh.branch !== state.me.branch || fresh.grade !== state.me.grade || fresh.role !== state.me.role
      || (fresh.branches || []).join() !== branchesOf(state.me).join())) {
    await refreshMe();
  }
  const me = state.me;
  const ger = isGerance();
  const can = data.can || {};
  const mine = data.mine || [];
  const toDecide = data.to_decide || [];
  const inscriptions = data.inscriptions || [];
  const watch = data.watch || [];
  const history = data.history || [];
  const pending = mine.filter((r) => r.status === 'en_attente' && r.user && r.user.id === me.id);
  const total = toDecide.length + (ger ? 0 : inscriptions.length);

  const done = async () => { await refreshMe(); await ctx.refresh(); };

  const desc = ger
    ? 'Tu décides des demandes de branche et tu es la seule à valider les changements de grade. Les chefs valident aussi les inscriptions et les demandes de leur branche.'
    : me.role === 'chef'
      ? `Tu valides les inscriptions et les demandes de la branche ${bname(me.branch)}. Pour un grade, tu peux en proposer un à la Gérance pour tes membres.`
      : "Demande à changer de branche, à en rejoindre une autre ou à changer de grade. Le chef de la branche visée décide pour les branches, la Gérance pour les grades.";

  const actions = html`${can.ask ? html`<button class="btn btn-gold" data-act="ask-branch">${icon('swap')}Changer de branche</button>
      <button class="btn btn-outline" data-act="ask-grade">${icon('trophy')}Demander un grade</button>` : ''}
    ${can.propose ? html`<button class="btn btn-outline" data-act="propose-grade">${icon('trophy')}Proposer un grade</button>` : ''}`;

  const decideBlock = can.decide || can.inscriptions ? html`<section class="card">
    <div class="card-h"><h2>${icon('inbox')}À valider</h2>${total ? html`<span class="badge gold">${total} en attente</span>` : ''}</div>
    <div class="card-b stack">
      ${inscriptions.length ? html`<div class="stack"><div class="eyebrow">${ger ? 'Inscriptions en attente' : `Inscriptions pour ${bname(me.branch)}`}</div>
        ${join(inscriptions, (p) => inscriptionCard(p, me.branch, ger))}</div>` : ''}
      ${toDecide.length ? html`<div class="stack">${inscriptions.length ? html`<div class="eyebrow">Demandes des membres</div>` : ''}
        ${join(toDecide, (r) => decideCard(r))}</div>` : ''}
      ${!inscriptions.length && !toDecide.length ? emptyState({ icon: 'check', small: true, text: 'Rien à valider pour le moment.' }) : ''}
    </div>
  </section>` : '';

  const watchBlock = watch.length ? html`<section class="card">
    <div class="card-h"><h2>${icon('crown')}Chez la Gérance</h2></div>
    <div class="card-b">
      <p class="xsmall faint">Ces demandes concernent ta branche, et c'est la Gérance qui décide.</p>
      <ul class="list req-list">${join(watch, (r) => historyRow({ ...r, decided_at: r.created_at, decider: null }))}</ul>
    </div>
  </section>` : '';

  const mineBlock = can.ask || can.propose ? html`<section class="card">
    <div class="card-h"><h2>${icon('scroll')}Mes demandes</h2></div>
    <div class="card-b">
      ${mine.length ? html`<ul class="list req-list">${join(mine, (r) => mineRow(r, me.id))}</ul>`
        : emptyState({ icon: 'swap', small: true, text: can.ask ? "Tu n'as encore fait aucune demande." : "Tu n'as encore proposé aucun grade." })}
    </div>
  </section>` : '';

  const historyBlock = history.length ? html`<section class="card">
    <div class="card-h"><h2>${icon('archive')}Dernières décisions</h2></div>
    <div class="card-b"><ul class="list req-list">${join(history, (r) => historyRow(r))}</ul></div>
  </section>` : '';

  ctx.root.innerHTML = String(html`
    ${pageHead({ icon: 'swap', eyebrow: 'Branches et grades', title: 'Demandes', desc, actions })}
    ${can.ask ? html`<div class="req-mine-now">
      <span class="rm-item"><span class="xsmall faint">${branchesOf(me).length > 1 ? 'Tes branches' : 'Ta branche'}</span><span class="tag-list">${join(branchesOf(me), (id) => branchTag(id))}</span></span>
      <span class="rm-item"><span class="xsmall faint">Grade</span><b class="small">${me.grade || 'aucun'}</b></span>
      ${pending.length ? html`<span class="rm-item"><span class="badge info">${plural(pending.length, 'demande en attente', 'demandes en attente')}</span></span>` : ''}
    </div>` : ''}
    <div class="grid ${decideBlock && (mineBlock || historyBlock || watchBlock) ? 'g-main' : ''}">
      <div class="stack-lg">${decideBlock || mineBlock}${decideBlock ? '' : watchBlock}</div>
      ${decideBlock ? html`<div class="stack-lg">${mineBlock}${watchBlock}${historyBlock}</div>` : historyBlock}
    </div>`);

  const findReq = (id) => toDecide.find((r) => r.id === id);
  bind(ctx.root, {
    'ask-branch': () => branchModal(pending, done),
    'ask-grade': () => {
      if (pending.some((r) => r.kind === 'grade')) { toast('Tu as déjà une demande de grade en attente.', 'info'); return; }
      gradeModal(data, done);
    },
    'propose-grade': () => gradeModal(data, done, { propose: true }),
    accept: async (el) => {
      const r = findReq(el.dataset.id);
      if (!r) return;
      if (r.kind === 'branche' && r.action === 'changer' && r.user_role === 'chef') {
        const ok = await confirmBox({
          title: `${r.user.display_name} passe dans ${bname(r.branch)} ?`,
          text: `Il ne sera plus chef de la branche ${bname(r.user_branch)}. Pense à nommer quelqu'un d'autre dans Gérance → Rôles.`,
          confirm: 'Accepter',
        });
        if (!ok) return;
      }
      await busy(el, async () => { await rpc('decide_request', { p_id: r.id, p_accept: true, p_note: '' }); await done(); }, 'Demande acceptée.');
    },
    refuse: (el) => { const r = findReq(el.dataset.id); if (r) refuseModal(r, done); },
    cancel: async (el) => {
      if (!(await confirmBox({ title: 'Annuler cette demande ?', text: 'Elle disparaît de la liste des demandes à valider.', confirm: 'Annuler la demande', danger: true }))) return;
      await busy(el, async () => { await rpc('cancel_request', { p_id: el.dataset.id }); await done(); }, 'Demande annulée.');
    },
    welcome: async (el) => {
      const p = inscriptions.find((x) => x.id === el.dataset.id);
      if (!p) return;
      await busy(el, async () => { await rpc('approve_member', { p_user: p.id, p_branch: me.branch }); await done(); },
        `${p.display_name} rejoint la branche ${bname(me.branch)}.`);
    },
    decline: async (el) => {
      const p = inscriptions.find((x) => x.id === el.dataset.id);
      if (!p) return;
      const others = (p.wishes || []).filter((id) => id !== me.branch);
      const ok = await confirmBox({
        title: `Refuser ${p.display_name} ?`,
        text: others.length
          ? `L'inscription reste en attente pour ${others.map(bname).join(' et ')}.`
          : "C'était la seule branche demandée : l'inscription est refusée. La Gérance peut encore la remettre en attente.",
        confirm: 'Refuser', danger: true,
      });
      if (!ok) return;
      await busy(el, async () => { await rpc('reject_member', { p_user: p.id }); await done(); }, 'Inscription refusée pour ta branche.');
    },
  });
}
