// Page d'une branche : réservée à ses membres (et à la Gérance).
import {
  html, join, attr, rpc, q, sb, state, bind, branchById, inBranch, toast, busy, confirmBox, openModal, isGerance,
  fmtDateTime, fmtRel, fmtDuration, hours, money, num, plural,
} from '../core.js';
import { icon, branchEmblem } from '../icons.js';
import {
  who, avatar, expCard, expHandlers, emptyState, stat, dangerMeter, tierBadge, roleLabel, openLaunchModal, openAnnounceModal,
  branchTag, safeColor, normText, matcher, todayDay, fmtDayShort, agoDay,
} from '../ui.js';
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

// ───────── Rayonnement : mise en avant de l'archéologie, recrutement, relations avec les autres sections ─────────
const REL_STATUS = {
  alliee: { label: 'Alliée', many: 'Alliées', badge: 'good', icon: 'shield' },
  cordiale: { label: 'En bons termes', many: 'En bons termes', badge: 'info', icon: 'check' },
  neutre: { label: 'Neutre', many: 'Neutres', badge: 'plain', icon: 'dot' },
  tendue: { label: 'Tendue', many: 'Tendues', badge: 'bad', icon: 'alert' },
};
const EV_KIND = {
  rencontre: { label: 'Rencontre', icon: 'users' },
  accord: { label: 'Accord', icon: 'scroll' },
  evenement: { label: 'Événement commun', icon: 'sparkle' },
  incident: { label: 'Incident', icon: 'alert' },
};
const relStatus = (k) => REL_STATUS[k] || REL_STATUS.neutre;
const evKind = (k) => EV_KIND[k] || EV_KIND.rencontre;
const signupLink = () => `${location.origin}${location.pathname}#/inscription`;

function eventLine(ev, withActions) {
  const k = evKind(ev.kind);
  return html`<li class="rel-ev ev-${ev.kind}">
    <span class="rel-ev-ic" aria-hidden="true">${icon(k.icon, 'ico-sm')}</span>
    <div class="grow" style="min-width:0">
      <div class="rel-ev-h"><b>${k.label}</b><span class="xsmall faint">${fmtDayShort(ev.happened_on)}${ev.author ? ` · ${ev.author.display_name}` : ''}</span></div>
      <p>${ev.summary}</p>
    </div>
    ${withActions && ev.can_edit ? html`<span class="row" style="gap:2px">
      <button class="btn btn-ghost btn-icon btn-xs" type="button" data-act="ev-edit" data-id="${ev.id}" aria-label="Modifier l'échange">${icon('edit', 'ico-sm')}</button>
      <button class="btn btn-ghost btn-icon btn-xs" type="button" data-act="ev-del" data-id="${ev.id}" aria-label="Supprimer l'échange">${icon('trash', 'ico-sm')}</button></span>` : ''}
  </li>`;
}

function relCard(r) {
  const st = relStatus(r.status);
  const last = r.events && r.events[0];
  return html`<article class="rel-card st-${r.status}" data-rel="${r.id}" data-status="${r.status}" data-hay="${normText(`${r.name} ${r.contact} ${r.notes} ${st.label}`)}">
    <header><h3><button type="button" class="linkish" data-act="rel-open" data-id="${r.id}">${r.name}</button></h3>
      <span class="badge ${st.badge}">${icon(st.icon, 'ico-sm')}${st.label}</span></header>
    ${r.contact ? html`<p class="rel-contact">${icon('user', 'ico-sm')}<span>${r.contact}</span></p>` : ''}
    ${r.notes ? html`<p class="rel-notes">${r.notes}</p>` : ''}
    ${last ? html`<ul class="rel-evs">${eventLine(last, false)}</ul>` : html`<p class="xsmall faint rel-none">Aucun échange noté pour le moment.</p>`}
    <footer>
      <span class="xsmall faint">${r.last_contact ? `Dernier échange ${agoDay(r.last_contact)}` : 'Jamais contactée'} · ${plural(r.count, 'échange', 'échanges')}</span>
      <span class="row" style="gap:4px">
        <button class="btn btn-outline btn-xs" type="button" data-act="ev-add" data-id="${r.id}">${icon('plus', 'ico-sm')}Échange</button>
        <button class="btn btn-ghost btn-xs" type="button" data-act="rel-open" data-id="${r.id}">${icon('eye', 'ico-sm')}Fiche</button>
      </span>
    </footer>
  </article>`;
}

function rayonnementModule(m) {
  const r = m.recruit || {};
  const byB = r.by_branch || {};
  const rel = m.relations || [];
  const pending = m.pending || [];
  const arrivals = m.arrivals || [];
  const anns = m.announcements || [];
  const maxB = Math.max(1, ...state.branches.map((b) => Number(byB[b.id] || 0)));
  const counts = Object.fromEntries(Object.keys(REL_STATUS).map((k) => [k, rel.filter((x) => x.status === k).length]));
  return html`<div class="grid g-main">
    <section class="card">
      <div class="card-h"><h2>${icon('user-plus')}Recrutement</h2>
        ${isGerance() && pending.length ? html`<a class="btn btn-gold btn-sm" href="#/gerance/inscriptions">${icon('check', 'ico-sm')}Valider les inscriptions</a>` : ''}</div>
      <div class="card-b">
        <div class="recruit-figs">
          <div><b class="tnum">${num(r.active)}</b><span>${Number(r.active) > 1 ? 'membres actifs' : 'membre actif'}</span></div>
          <div><b class="tnum">${num(r.arrivals_30)}</b><span>${Number(r.arrivals_30) > 1 ? 'arrivées' : 'arrivée'} sur 30 jours</span></div>
          <div class="${Number(r.pending) ? 'hot' : ''}"><b class="tnum">${num(r.pending)}</b><span>en attente de validation</span></div>
          <div><b class="tnum">${num(r.former)}</b><span>${Number(r.former) > 1 ? 'anciens membres' : 'ancien membre'}</span></div>
        </div>
        <h3 class="sub-h">Membres par branche</h3>
        <ul class="bars">${join(state.branches, (b) => {
          const n = Number(byB[b.id] || 0);
          return html`<li style="--c:${safeColor(b.color)}" title="${b.name} : ${plural(n, 'membre', 'membres')}">
            <span class="bars-l">${b.name}</span><span class="bars-t"><i style="width:${n ? Math.max(3, (n / maxB) * 100).toFixed(1) : 0}%"></i></span><b class="tnum">${num(n)}</b></li>`;
        })}</ul>
        <div class="recruit-cols">
          <div>
            <h3 class="sub-h">En attente de validation</h3>
            ${pending.length ? html`<ul class="list">${join(pending, (p) => html`<li>
                ${who(p, { size: 'sm', link: false, sub: `Inscription ${fmtRel(p.created_at)}` })}<span class="grow"></span>
                <span class="row-wrap wish-tags">${join(p.wishes || [], (id) => branchTag(id))}</span></li>`)}</ul>
              ${isGerance() ? '' : html`<p class="xsmall faint mt">La Gérance valide les inscriptions et place chaque recrue dans sa branche.</p>`}`
            : html`<p class="small faint">Personne n'attend. Donne le lien d'inscription aux recrues.</p>`}
          </div>
          <div>
            <h3 class="sub-h">Arrivées récentes</h3>
            ${arrivals.length ? html`<ul class="list">${join(arrivals.slice(0, 6), (p) => html`<li>${who(p, { size: 'sm', sub: `Arrivée ${fmtRel(p.joined_at)}` })}</li>`)}</ul>`
              : html`<p class="small faint">Aucune arrivée ces deux derniers mois.</p>`}
          </div>
        </div>
      </div>
    </section>
    <div class="stack-lg">
      <section class="card invite-card">
        <div class="card-h"><h2>${icon('link')}Lien d'inscription</h2></div>
        <div class="card-b">
          <p class="small muted">À donner aux recrues : il ouvre directement le formulaire d'inscription. La Gérance valide ensuite le compte.</p>
          <div class="copy-line"><input class="input" readonly value="${signupLink()}" data-invite aria-label="Lien d'inscription">
            <button class="btn btn-outline btn-sm" type="button" data-act="copy-invite">${icon('copy', 'ico-sm')}Copier</button></div>
        </div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('megaphone')}Mise en avant</h2>
          <button class="btn btn-gold btn-sm" type="button" data-act="announce">${icon('plus', 'ico-sm')}Annonce</button></div>
        <div class="card-b">
          ${anns.length ? html`<ul class="list">${join(anns, (a) => html`<li><span class="grow" style="min-width:0">
              <b>${a.pinned ? html`<span class="gold">${icon('pinned', 'ico-sm')}</span> ` : ''}${a.title}</b>
              <span class="xsmall faint" style="display:block">${a.author ? a.author.display_name : 'Auteur supprimé'} · ${fmtRel(a.created_at)}</span></span></li>`)}</ul>`
            : emptyState({ icon: 'megaphone', text: 'Aucune annonce pour le moment. Raconte une découverte, présente une expédition à venir ou lance un appel aux recrues.', small: true })}
          <p class="xsmall faint mt">Une annonce s'affiche au QG et chaque membre reçoit une notification.</p>
        </div>
      </section>
    </div>
  </div>

  <section class="card mt-lg relations">
    <div class="card-h wrap"><h2>${icon('globe')}Carnet des relations</h2>
      <span class="row" style="gap:8px">${rel.length ? html`<span class="pill-num">${rel.length}</span>` : ''}
        <button class="btn btn-gold btn-sm" type="button" data-act="rel-add">${icon('plus', 'ico-sm')}Ajouter une section</button></span></div>
    <div class="card-b">
      ${rel.length ? html`
        <div class="toolbar">
          <div class="seg" role="group" aria-label="Filtrer par relation">
            <button class="on" type="button" data-act="rel-filter" data-f="tous">Toutes <span class="n">${rel.length}</span></button>
            ${join(Object.entries(REL_STATUS), ([k, v]) => html`<button type="button" data-act="rel-filter" data-f="${k}"${attr(!counts[k], 'disabled')}>${v.many} <span class="n">${counts[k]}</span></button>`)}
          </div>
          <label class="search"><span class="sr-only">Chercher une section</span>${icon('search')}<input class="input" type="search" placeholder="Chercher une section" data-input="rel-q"></label>
        </div>
        <div class="rel-grid">${join(rel, relCard)}</div>
        <div data-rel-none hidden>${emptyState({ icon: 'search', text: 'Aucune section ne correspond.', small: true })}</div>`
      : emptyState({ icon: 'globe', title: 'Carnet vide', text: "Note ici les sections extérieures à l'archéologie avec qui Rayonnement est en contact : qui voir, où en est la relation, ce qui a été convenu.",
        action: html`<button class="btn btn-gold" type="button" data-act="rel-add">${icon('plus')}Ajouter une section</button>` })}
    </div>
  </section>`;
}

function openRelationModal(r, onDone) {
  openModal({
    title: r ? `Modifier ${r.name}` : 'Ajouter une section',
    icon: 'globe',
    body: html`<div class="form">
      <div class="field"><label for="rel-n">Section</label><input class="input" id="rel-n" name="name" maxlength="80" required value="${r ? r.name : ''}" placeholder="Ex. Section médicale"></div>
      <div class="field"><label for="rel-c">Contact</label><input class="input" id="rel-c" name="contact" maxlength="120" value="${r ? r.contact : ''}" placeholder="Qui voir dans cette section"></div>
      <div class="field"><span class="label">Relation</span>
        <div class="choice-grid four">${join(Object.entries(REL_STATUS), ([k, v]) => html`<label class="choice st-${k}"><input type="radio" name="status" value="${k}"${attr((r ? r.status : 'neutre') === k, 'checked')}>
          <span class="c-title">${icon(v.icon, 'ico-sm')} ${v.label}</span></label>`)}</div></div>
      <div class="field"><label for="rel-t">Notes</label><textarea class="textarea" id="rel-t" name="notes" maxlength="3000" placeholder="Ce que fait cette section, ce qu'on peut lui demander, ce qu'il faut savoir">${r ? r.notes : ''}</textarea></div>
    </div>`,
    submit: r ? 'Enregistrer' : 'Ajouter au carnet',
    onSubmit: async (f, v) => {
      if (!v.name || v.name.trim().length < 2) throw new Error('Donne le nom de la section.');
      await rpc('save_relation', { p_id: r ? r.id : null, p_name: v.name.trim(), p_contact: v.contact || '', p_status: v.status || 'neutre', p_notes: v.notes || '' });
      toast(r ? 'Fiche mise à jour.' : 'Section ajoutée au carnet.');
      await onDone();
    },
  });
}

function openEventModal(r, ev, onDone) {
  const today = todayDay();
  openModal({
    title: ev ? "Modifier l'échange" : `Échange avec ${r.name}`,
    icon: 'scroll',
    body: html`<div class="form">
      <div class="field"><span class="label">Type</span>
        <div class="choice-grid four">${join(Object.entries(EV_KIND), ([k, v]) => html`<label class="choice ev-${k}"><input type="radio" name="kind" value="${k}"${attr((ev ? ev.kind : 'rencontre') === k, 'checked')}>
          <span class="c-title">${icon(v.icon, 'ico-sm')} ${v.label}</span></label>`)}</div></div>
      <div class="field"><label for="ev-d">Date</label><input class="input" id="ev-d" type="date" name="date" required max="${today}" value="${ev ? ev.happened_on : today}"></div>
      <div class="field"><label for="ev-s">Ce qui s'est passé</label><textarea class="textarea" id="ev-s" name="summary" maxlength="1000" required placeholder="Ex. Accord pour soigner les blessés des expéditions contre des plantes rares">${ev ? ev.summary : ''}</textarea></div>
      <p class="xsmall faint">Un rendez-vous à venir se note dans le planning.</p>
    </div>`,
    submit: ev ? 'Enregistrer' : "Noter l'échange",
    onSubmit: async (f, v) => {
      if (!v.summary || v.summary.trim().length < 2) throw new Error("Raconte l'échange en quelques mots.");
      await rpc('save_relation_event', { p_id: ev ? ev.id : null, p_relation: r.id, p_kind: v.kind || 'rencontre', p_date: v.date || today, p_summary: v.summary.trim() });
      toast(ev ? 'Échange mis à jour.' : 'Échange noté.');
      await onDone();
    },
  });
}

function openRelationSheet(r, handlers) {
  const st = relStatus(r.status);
  openModal({
    title: r.name,
    icon: 'globe',
    wide: true,
    body: html`<div class="rel-sheet">
      <div class="row-wrap" style="gap:8px">
        <span class="badge ${st.badge}">${icon(st.icon, 'ico-sm')}${st.label}</span>
        ${r.contact ? html`<span class="badge plain">${icon('user', 'ico-sm')}${r.contact}</span>` : ''}
        <span class="badge plain">${icon('clock', 'ico-sm')}${r.last_contact ? `Dernier échange ${agoDay(r.last_contact)}` : 'Jamais contactée'}</span>
      </div>
      ${r.notes ? html`<p class="rel-sheet-notes">${r.notes}</p>` : ''}
      <h3 class="sub-h">${plural(r.count, 'échange', 'échanges')}</h3>
      ${r.events && r.events.length ? html`<ul class="rel-evs timeline">${join(r.events, (ev) => eventLine(ev, true))}</ul>
        ${r.count > r.events.length ? html`<p class="xsmall faint">Les ${num(r.events.length)} échanges les plus récents sont affichés.</p>` : ''}`
        : emptyState({ icon: 'scroll', text: 'Aucun échange noté pour le moment.', small: true })}
      ${r.updated_by ? html`<p class="xsmall faint mt">Fiche modifiée par ${r.updated_by.display_name} ${fmtRel(r.updated_at)}.</p>` : ''}
    </div>`,
    footLeft: html`<span class="row-wrap" style="gap:6px">
      <button class="btn btn-ghost btn-sm" type="button" data-sheet="edit">${icon('edit', 'ico-sm')}Modifier</button>
      ${r.can_delete ? html`<button class="btn btn-ghost btn-sm" type="button" data-sheet="del">${icon('trash', 'ico-sm')}Retirer</button>` : ''}</span>`,
    submit: 'Noter un échange',
    onMount: (dlg, { close }) => {
      dlg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sheet], [data-act="ev-edit"], [data-act="ev-del"]');
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        const ev = b.dataset.id ? r.events.find((x) => x.id === b.dataset.id) : null;
        close();
        if (b.dataset.sheet === 'edit') handlers.edit(r);
        else if (b.dataset.sheet === 'del') handlers.del(r);
        else if (b.dataset.act === 'ev-edit') handlers.evEdit(r, ev);
        else handlers.evDel(r, ev);
      });
    },
    onSubmit: async () => { setTimeout(() => handlers.evAdd(r), 0); },
  });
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
  rayonnement: 'Recrutement et relations',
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

    <div class="kicker-line mt-lg"><h2>${MODULE_TITLE[id]}</h2></div>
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
  const rels = m.relations || [];
  const findRel = (rid) => rels.find((r) => r.id === rid);
  const findEv = (eid) => {
    for (const r of rels) { const ev = (r.events || []).find((x) => x.id === eid); if (ev) return { r, ev }; }
    return {};
  };
  const relHandlers = {
    edit: (r) => openRelationModal(r, refresh),
    evAdd: (r) => openEventModal(r, null, refresh),
    evEdit: (r, ev) => openEventModal(r, ev, refresh),
    del: async (r) => {
      if (!(await confirmBox({ title: `Retirer ${r.name} du carnet ?`, text: 'Sa fiche et tous ses échanges seront supprimés.', confirm: 'Retirer', danger: true }))) return;
      await rpc('delete_relation', { p_id: r.id });
      toast('Section retirée du carnet.');
      await refresh();
    },
    evDel: async (r, ev) => {
      if (!(await confirmBox({ title: "Supprimer l'échange ?", text: `« ${ev.summary.slice(0, 80)}${ev.summary.length > 80 ? '…' : ''} » sera retiré de la fiche de ${r.name}.`, confirm: 'Supprimer', danger: true }))) return;
      await rpc('delete_relation_event', { p_id: ev.id });
      toast('Échange supprimé.');
      await refresh();
    },
  };
  let relFilter = 'tous';
  let relQ = '';
  const applyRel = () => {
    const grid = ctx.root.querySelector('.rel-grid');
    if (!grid) return;
    const ok = matcher(relQ);
    let shown = 0;
    grid.querySelectorAll('[data-rel]').forEach((c) => {
      const vis = (relFilter === 'tous' || c.dataset.status === relFilter) && ok(c.dataset.hay);
      c.hidden = !vis;
      if (vis) shown += 1;
    });
    ctx.root.querySelector('[data-rel-none]').hidden = shown > 0;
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
    announce: () => openAnnounceModal({ canPin: isGerance() || (state.me.role === 'chef' && state.me.branch === 'rayonnement'), onDone: refresh }),
    'copy-invite': async (el) => {
      const input = ctx.root.querySelector('[data-invite]');
      try {
        await navigator.clipboard.writeText(input.value);
        toast("Lien d'inscription copié.");
      } catch {
        input.focus();
        input.select();
        toast('Lien sélectionné : copie-le avec Ctrl+C ou un appui long.');
      }
    },
    'rel-add': () => openRelationModal(null, refresh),
    'rel-open': (el) => openRelationSheet(findRel(el.dataset.id), relHandlers),
    'ev-add': (el) => openEventModal(findRel(el.dataset.id), null, refresh),
    'ev-edit': (el) => { const { r, ev } = findEv(el.dataset.id); if (ev) openEventModal(r, ev, refresh); },
    'ev-del': (el) => { const { r, ev } = findEv(el.dataset.id); if (ev) relHandlers.evDel(r, ev); },
    'rel-filter': (el) => {
      relFilter = el.dataset.f;
      el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));
      applyRel();
    },
    'rel-q': (el) => { relQ = el.value; applyRel(); },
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
