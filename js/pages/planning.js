// Planning : les rendez-vous de la section, semaine par semaine ou sur un mois.
// La Gérance et les chefs de branche ajoutent et modifient ; les membres aussi si la Gérance l'a ouvert.
import { html, join, attr, rpc, state, bind, toast, busy, openModal, confirmBox, branchById, plural, isGerance } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState, branchTag, who, safeColor } from '../ui.js';

export const KINDS = {
  reunion: { label: 'Réunion', icon: 'users' },
  fouille: { label: 'Fouille', icon: 'mountain' },
  expedition: { label: 'Expédition', icon: 'compass' },
  entrainement: { label: 'Entraînement', icon: 'target' },
  ecriture: { label: 'Écriture', icon: 'quill' },
  evenement: { label: 'Événement', icon: 'flame' },
  autre: { label: 'Autre', icon: 'calendar' },
};

// ───────────── Dates : chaînes AAAA-MM-JJ, calculées en UTC pour éviter les décalages d'heure ─────────────
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const WD_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const zone = () => (state.settings && state.settings.timezone) || 'Europe/Paris';
const D = (s) => new Date(`${s}T00:00:00Z`);
const iso = (dt) => dt.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const dow = (s) => (D(s).getUTCDay() + 6) % 7; // 0 = lundi
const mondayOf = (s) => addDays(s, -dow(s));
const parts = (s) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) - 1, d: Number(s.slice(8, 10)) });
const dnum = (d) => (d === 1 ? '1er' : String(d));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(D(s).getTime()) && iso(D(s)) === s;
const firstOfMonth = (s) => `${s.slice(0, 8)}01`;
const nextMonth = (s) => firstOfMonth(addDays(`${s.slice(0, 8)}28`, 4));
function todayISO() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone(), year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
// « lundi 14 décembre », avec l'année quand ce n'est pas l'année en cours
export function longDay(s) {
  const p = parts(s);
  return `${WD[dow(s)]} ${dnum(p.d)} ${MONTHS[p.m]}${p.y !== parts(todayISO()).y ? ` ${p.y}` : ''}`;
}
export const shortDay = (s) => WD_SHORT[dow(s)];
export const dayNum = (s) => parts(s).d;
// « Aujourd'hui », « Demain » ou rien
export const relDay = (s, today) => (s === today ? "Aujourd'hui" : s === addDays(today, 1) ? 'Demain' : '');
export const timeRange = (e) => (e.start_time ? (e.end_time ? `${e.start_time} à ${e.end_time}` : e.start_time) : '');
function weekLabel(a, b) {
  const A = parts(a);
  const B = parts(b);
  if (A.y !== B.y) return `${dnum(A.d)} ${MONTHS[A.m]} ${A.y} au ${dnum(B.d)} ${MONTHS[B.m]} ${B.y}`;
  if (A.m !== B.m) return `${dnum(A.d)} ${MONTHS[A.m]} au ${dnum(B.d)} ${MONTHS[B.m]} ${B.y}`;
  return `${dnum(A.d)} au ${dnum(B.d)} ${MONTHS[B.m]} ${B.y}`;
}

// ───────────── Fenêtres ─────────────
export const colorOf = (branch) => { const b = branchById(branch); return b ? safeColor(b.color) : '#e2bd6b'; };
function audience(e) {
  const name = branchById(e.branch)?.name || 'la branche';
  if (!e.branch) return 'Toute la section';
  return e.branch_only ? `Les membres de ${name} seulement` : `Branche ${name}, visible par toute la section`;
}
function whenText(e) {
  const t = e.start_time ? (e.end_time ? `, de ${e.start_time} à ${e.end_time}` : `, à ${e.start_time}`) : ', toute la journée';
  return `${cap(longDay(e.date))}${t}`;
}
function repeatText(e) {
  const p = parts(e.day);
  return `Chaque ${WD[dow(e.day)]} depuis le ${dnum(p.d)} ${MONTHS[p.m]}${e.repeat_until ? `, jusqu'au ${longDay(e.repeat_until)}` : ', sans date de fin'}`;
}

function detailModal(e, data, ctx) {
  const k = KINDS[e.kind] || KINDS.autre;
  const past = e.date < data.today;
  openModal({
    title: e.title,
    icon: k.icon,
    wide: true,
    body: html`<div class="pl-detail">
      <div class="row-wrap">
        <span class="badge plain">${icon(k.icon, 'ico-sm')}${k.label}</span>
        ${e.branch ? branchTag(e.branch) : html`<span class="badge gold">${icon('flag', 'ico-sm')}Toute la section</span>`}
        ${e.branch_only ? html`<span class="badge plain">${icon('lock', 'ico-sm')}Réservé à la branche</span>` : ''}
        ${e.weekly ? html`<span class="badge info">${icon('refresh', 'ico-sm')}Chaque semaine</span>` : ''}
        ${e.cancelled ? html`<span class="badge bad">${icon('ban', 'ico-sm')}Annulé ce jour-là</span>` : ''}
      </div>
      <dl class="kv pl-kv">
        <dt>Quand</dt><dd>${whenText(e)}</dd>
        ${e.place ? html`<dt>Lieu</dt><dd>${e.place}</dd>` : ''}
        ${e.host ? html`<dt>Responsable</dt><dd>${who(e.host, { size: 'xs' })}</dd>` : ''}
        ${e.weekly ? html`<dt>Répétition</dt><dd>${repeatText(e)}</dd>` : ''}
        <dt>Pour qui</dt><dd>${audience(e)}</dd>
        ${e.created_by ? html`<dt>Ajouté par</dt><dd>${e.created_by.display_name}</dd>` : ''}
      </dl>
      ${e.details ? html`<div class="pl-notes pre">${e.details}</div>` : ''}
    </div>`,
    cancel: 'Fermer',
    submit: 'Modifier',
    onSubmit: e.can_edit ? () => { setTimeout(() => editModal(e, data, ctx), 0); } : undefined,
    footLeft: e.can_edit ? html`<button type="button" class="btn ${e.cancelled ? 'btn-good' : 'btn-danger'} btn-sm" data-skip>
      ${icon(e.cancelled ? 'refresh' : 'ban', 'ico-sm')}${e.cancelled ? 'Rétablir ce jour' : 'Annuler ce jour'}</button>` : '',
    onMount: (dlg, { close }) => {
      const btn = dlg.querySelector('[data-skip]');
      if (!btn) return;
      btn.addEventListener('click', async () => {
        const off = await busy(btn, () => rpc('toggle_planning_date', { p_id: e.id, p_date: e.date, p_notify: !past }));
        if (off === undefined) return;
        close();
        toast(off ? `Annulé pour le ${longDay(e.date)}.` : `De nouveau prévu le ${longDay(e.date)}.`);
        await ctx.refresh();
      });
    },
  });
}

function editModal(e, data, ctx, preset = {}) {
  const allowed = [...data.branches_allowed];
  if (e && e.branch && !allowed.includes(e.branch)) allowed.push(e.branch);
  const sectionOk = !!data.can_add || !!(e && !e.branch);
  let branch = e ? (e.branch || '') : (preset.branch || '');
  if (!e && branch && !allowed.includes(branch)) branch = '';
  if (!e && !branch && !sectionOk) branch = allowed[0] || '';
  const kind = e ? e.kind : 'reunion';
  const hostId = e && e.host ? e.host.id : '';
  const weekly = !!(e && e.weekly);
  openModal({
    title: e ? 'Modifier le rendez-vous' : 'Ajouter au planning',
    icon: 'calendar',
    wide: true,
    body: html`<div class="form">
      ${weekly ? html`<div class="notice info">${icon('refresh')}<div>Ce rendez-vous revient chaque semaine : les changements valent pour toutes les dates. Pour une seule semaine, utilise plutôt « Annuler ce jour ».</div></div>` : ''}
      <div class="form-row pl-row-title">
        <div class="field"><label for="p-title">Titre</label><input class="input" id="p-title" name="title" maxlength="80" required value="${e ? e.title : ''}" placeholder="Réunion de branche, fouille au temple…"></div>
        <div class="field"><label for="p-kind">Type</label><select class="select" id="p-kind" name="kind">
          ${join(Object.entries(KINDS), ([id, x]) => html`<option value="${id}"${attr(id === kind, 'selected')}>${x.label}</option>`)}</select></div>
      </div>
      <div class="form-row">
        <div class="field"><label for="p-branch">Pour</label><select class="select" id="p-branch" name="branch" data-branch>
          ${sectionOk ? html`<option value=""${attr(!branch, 'selected')}>Toute la section</option>` : ''}
          ${join(allowed, (id) => html`<option value="${id}"${attr(id === branch, 'selected')}>Branche ${branchById(id)?.name || id}</option>`)}</select></div>
        <div class="field"><span class="label">Visibilité</span>
          <label class="check pl-only"><input type="checkbox" name="branch_only" data-only${attr(e && e.branch_only, 'checked')}${attr(!branch, 'disabled')}><span>Réservé aux membres de la branche</span></label></div>
      </div>
      <div class="form-row pl-when">
        <div class="field"><label for="p-day" data-day-label>${weekly ? 'Première date' : 'Date'}</label><input class="input" id="p-day" type="date" name="day" required value="${e ? e.day : preset.date || data.today}"></div>
        <div class="field"><label for="p-start">Début</label><input class="input" id="p-start" type="time" name="start" value="${e ? e.start_time || '' : ''}"></div>
        <div class="field"><label for="p-end">Fin</label><input class="input" id="p-end" type="time" name="end" value="${e ? e.end_time || '' : ''}"></div>
      </div>
      <div class="form-row">
        <div class="field"><label for="p-place">Lieu</label><input class="input" id="p-place" name="place" maxlength="80" value="${e ? e.place : ''}" placeholder="QG, temple de l'Est…"></div>
        <div class="field"><label for="p-host">Responsable</label><select class="select" id="p-host" name="host">
          <option value="">Personne en particulier</option>
          ${join(data.members, (m) => html`<option value="${m.id}"${attr(m.id === hostId, 'selected')}>${m.display_name}</option>`)}</select></div>
      </div>
      <div class="field"><label for="p-details">Détails</label><textarea class="textarea" id="p-details" name="details" maxlength="1000" placeholder="Ce qu'il faut savoir ou apporter">${e ? e.details : ''}</textarea></div>
      <div class="pl-repeat">
        <label class="switch"><input type="checkbox" name="weekly" data-weekly${attr(weekly, 'checked')}><span>Répéter chaque semaine, le même jour</span></label>
        <div class="field pl-until"${attr(!weekly, 'hidden')}><label for="p-until">Jusqu'au (facultatif)</label><input class="input" id="p-until" type="date" name="until" value="${e && e.repeat_until ? e.repeat_until : ''}"></div>
      </div>
      <label class="check"><input type="checkbox" name="notify"${attr(!e, 'checked')}><span><b>Prévenir les membres concernés</b><br>Ils reçoivent une notification avec la date et le lieu.</span></label>
    </div>`,
    submit: e ? 'Enregistrer' : 'Ajouter',
    footLeft: e ? html`<button type="button" class="btn btn-ghost btn-sm pl-del" data-del>${icon('trash', 'ico-sm')}Supprimer</button>` : '',
    onMount: (dlg, { close }) => {
      const sel = dlg.querySelector('[data-branch]');
      const only = dlg.querySelector('[data-only]');
      const wk = dlg.querySelector('[data-weekly]');
      const until = dlg.querySelector('.pl-until');
      const dayLabel = dlg.querySelector('[data-day-label]');
      sel.addEventListener('change', () => { only.disabled = !sel.value; if (!sel.value) only.checked = false; });
      wk.addEventListener('change', () => { until.hidden = !wk.checked; dayLabel.textContent = wk.checked ? 'Première date' : 'Date'; });
      const del = dlg.querySelector('[data-del]');
      if (!del) return;
      del.addEventListener('click', async () => {
        const ok = await confirmBox({
          title: `Supprimer « ${e.title} » ?`,
          text: e.weekly ? 'Toutes ses dates disparaissent du planning. Pour une seule semaine, utilise plutôt « Annuler ce jour ».' : 'Il disparaît du planning.',
          confirm: 'Supprimer', danger: true, icon: 'trash',
        });
        if (!ok) return;
        const done = await busy(del, async () => { await rpc('delete_planning', { p_id: e.id }); return true; });
        if (!done) return;
        close();
        toast('Rendez-vous supprimé.');
        await ctx.refresh();
      });
    },
    onSubmit: async (f, v) => {
      if (!v.title || v.title.length < 2) throw new Error('Donne un titre au rendez-vous.');
      if (!isDay(v.day)) throw new Error('Choisis une date.');
      if (v.end && !v.start) throw new Error("Indique aussi l'heure de début.");
      if (v.weekly && v.until && v.until < v.day) throw new Error('La fin de la répétition tombe avant la première date.');
      await rpc('save_planning', {
        p_id: e ? e.id : null, p_title: v.title, p_kind: v.kind, p_branch: v.branch || null, p_day: v.day,
        p_start: v.start || null, p_end: v.end || null, p_place: v.place || '', p_details: v.details || '',
        p_host: v.host || null, p_weekly: !!v.weekly, p_repeat_until: v.weekly && v.until ? v.until : null,
        p_branch_only: !!(v.branch && v.branch_only), p_notify: !!v.notify,
      });
      toast(e ? 'Rendez-vous mis à jour.' : `Ajouté au planning, ${longDay(v.day)}.`);
      // Le rendez-vous tombe hors de la période affichée : on va à sa semaine
      if (v.day < data.from || v.day > data.to) history.replaceState(null, '', `#/planning?d=${v.day}`);
      await ctx.refresh();
    },
  });
}

// ───────────── Page ─────────────
let filter = 'tout';
let lastFocus = '';

export async function render(ctx) {
  const today = todayISO();
  const view = ctx.query.get('v') === 'mois' ? 'mois' : 'semaine';
  const focusDay = isDay(ctx.query.get('d')) ? ctx.query.get('d') : '';
  const anchor = focusDay || (isDay(ctx.query.get('w')) ? ctx.query.get('w') : today);
  const first = firstOfMonth(anchor);
  const from = view === 'mois' ? mondayOf(first) : mondayOf(anchor);
  const to = view === 'mois' ? addDays(mondayOf(addDays(nextMonth(anchor), -1)), 6) : addDays(from, 6);

  const data = await rpc('get_planning', { p_from: from, p_to: to });
  if (!ctx.isCurrent()) return;
  data.today = data.today || today;
  data.from = from;
  data.to = to;

  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const canAdd = !!data.can_add || data.branches_allowed.length > 0;
  const href = (d, v = view) => `#/planning?${v === 'mois' ? 'v=mois&' : ''}w=${d}`;
  const prev = view === 'mois' ? firstOfMonth(addDays(first, -1)) : addDays(from, -7);
  const next = view === 'mois' ? nextMonth(anchor) : addDays(from, 7);
  const title = view === 'mois' ? cap(`${MONTHS[parts(first).m]} ${parts(first).y}`) : `Semaine du ${weekLabel(from, to)}`;
  const intro = isGerance() ? '' : data.open ? ' Tout le monde peut y ajouter un rendez-vous.' : ' La Gérance et les chefs de branche y ajoutent les rendez-vous.';

  const evChip = (e, mini) => {
    const k = KINDS[e.kind] || KINDS.autre;
    const time = timeRange(e);
    const label = `${e.title}${time ? `, ${time}` : ''}${e.cancelled ? ', annulé' : ''}`;
    return html`<button type="button" class="pl-ev${e.cancelled ? ' off' : ''}${mini ? ' mini' : ''}" style="--c:${colorOf(e.branch)}" data-act="open" data-id="${e.id}" data-date="${e.date}" title="${label}">
      ${mini ? html`<span class="pl-t">${e.start_time || ''}</span><span class="pl-n">${e.title}</span>`
        : html`<span class="pl-top"><span class="pl-t">${time || 'Toute la journée'}</span>
            <span class="pl-flags">${e.weekly ? icon('refresh', 'ico-sm') : ''}${e.branch_only ? icon('lock', 'ico-sm') : ''}</span></span>
          <span class="pl-n">${icon(k.icon, 'ico-sm')}<span>${e.title}</span></span>
          ${e.place ? html`<span class="pl-p">${icon('pin', 'ico-sm')}<span>${e.place}</span></span>` : ''}
          ${e.cancelled ? html`<span class="pl-x">Annulé</span>` : ''}`}
    </button>`;
  };
  const expChip = (x, mini) => {
    const daily = x.kind === 'quotidienne';
    const name = daily ? 'Expédition du jour' : x.title;
    return html`<a class="pl-ev pl-exp${mini ? ' mini' : ''}" style="--c:${colorOf(x.branch)}" href="#/expedition/${x.id}" title="Expédition n°${x.num} : ${x.title}">
      ${mini ? html`<span class="pl-t">${x.time || ''}</span><span class="pl-n">${name}</span>`
        : html`<span class="pl-top"><span class="pl-t">${x.time || (daily ? 'Du jour' : 'Toute la journée')}</span><span class="pl-flags">n°${x.num}</span></span>
          <span class="pl-n">${icon('compass', 'ico-sm')}<span>${name}</span></span>
          ${x.location_name && x.location_name !== name ? html`<span class="pl-p">${icon('pin', 'ico-sm')}<span>${x.location_name}</span></span>` : ''}`}
    </a>`;
  };

  const page = () => {
    if (filter !== 'tout' && filter !== 'section' && !branchById(filter)) filter = 'tout';
    const keep = (branch) => filter === 'tout' || (filter === 'section' ? !branch : branch === filter);
    const events = data.events.filter((e) => keep(e.branch));
    const exps = data.expeditions.filter((x) => keep(x.branch));
    const byDay = new Map();
    const push = (day, item) => { if (!byDay.has(day)) byDay.set(day, []); byDay.get(day).push(item); };
    for (const e of events) push(e.date, { time: e.start_time || '', title: e.title, html: (mini) => evChip(e, mini), color: colorOf(e.branch), off: e.cancelled });
    for (const x of exps) push(x.date, { time: x.time || '', title: x.title, html: (mini) => expChip(x, mini), color: colorOf(x.branch), off: false });
    for (const list of byDay.values()) list.sort((a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title, 'fr'));

    const live = events.filter((e) => !e.cancelled).length;
    const summary = [plural(live, 'rendez-vous', 'rendez-vous')];
    if (exps.length) summary.push(plural(exps.length, 'expédition', 'expéditions'));
    if (events.length > live) summary.push(plural(events.length - live, 'annulé', 'annulés'));

    const week = () => html`<div class="pl-week">${join(days, (d) => {
      const list = byDay.get(d) || [];
      const cls = `pl-day${d === data.today ? ' today' : ''}${d < data.today ? ' past' : ''}${d === focusDay ? ' focus' : ''}${list.length ? '' : ' free'}`;
      return html`<section class="${cls}" data-day="${d}" aria-label="${cap(longDay(d))}">
        <header class="pl-dh">
          <span class="pl-wd">${shortDay(d)}</span><span class="pl-dn">${dayNum(d)}</span><span class="pl-mo">${MONTHS_SHORT[parts(d).m]}</span>
          ${canAdd ? html`<button type="button" class="btn btn-ghost btn-icon btn-xs pl-add" data-act="add" data-date="${d}" aria-label="Ajouter un rendez-vous le ${longDay(d)}">${icon('plus', 'ico-sm')}</button>` : ''}
        </header>
        <div class="pl-list">${list.length ? join(list, (it) => it.html(false)) : html`<p class="pl-none">Rien de prévu</p>`}</div>
      </section>`;
    })}</div>`;

    const month = () => {
      const m = parts(first).m;
      return html`<div class="pl-month">
        <div class="pl-mhead">${join(WD_SHORT, (w) => html`<span>${w}</span>`)}</div>
        <div class="pl-mgrid">${join(days, (d) => {
          const list = byDay.get(d) || [];
          const shown = list.slice(0, 3);
          const more = list.length - shown.length;
          return html`<div class="pl-cell${parts(d).m !== m ? ' out' : ''}${d === data.today ? ' today' : ''}${d < data.today ? ' past' : ''}">
            <a class="pl-cn" data-act="nav" href="#/planning?d=${d}" aria-label="${cap(longDay(d))}${list.length ? `, ${plural(list.length, 'rendez-vous', 'rendez-vous')}` : ''}">${dayNum(d)}</a>
            ${list.length ? html`<div class="pl-cl">${join(shown, (it) => it.html(true))}
              ${more ? html`<a class="pl-more" data-act="nav" href="#/planning?d=${d}">+${more} autre${more > 1 ? 's' : ''}</a>` : ''}</div>
              <div class="pl-dots" aria-hidden="true">${join(list.slice(0, 4), (it) => html`<i style="--c:${it.color}"${attr(it.off, 'class', 'off')}></i>`)}</div>` : ''}
          </div>`;
        })}</div>
      </div>`;
    };

    return html`
      ${pageHead({
      icon: 'calendar',
        eyebrow: 'Agenda de la section',
        title: 'Planning',
        desc: `Les rendez-vous de la section : réunions, fouilles, entraînements, séances d'écriture. Les expéditions programmées s'y ajoutent toutes seules.${intro}`,
        actions: canAdd ? html`<button class="btn btn-gold" data-act="add">${icon('plus')}Ajouter au planning</button>` : '',
      })}
      <div class="pl-bar">
        <div class="pl-nav">
          <a class="btn btn-ghost btn-icon btn-sm" data-act="nav" href="${href(prev)}" aria-label="${view === 'mois' ? 'Mois précédent' : 'Semaine précédente'}">${icon('chev-l')}</a>
          <a class="btn btn-outline btn-sm" data-act="nav" href="${href(data.today)}">Aujourd'hui</a>
          <a class="btn btn-ghost btn-icon btn-sm" data-act="nav" href="${href(next)}" aria-label="${view === 'mois' ? 'Mois suivant' : 'Semaine suivante'}">${icon('chev-r')}</a>
          <div class="pl-range"><h2>${title}</h2><span class="small muted">${summary.join(', ')}</span></div>
        </div>
        <div class="seg" aria-label="Affichage">
          <a data-act="nav" href="${href(anchor, 'semaine')}" class="${view === 'semaine' ? 'on' : ''}"${attr(view === 'semaine', 'aria-current', 'page')}>Semaine</a>
          <a data-act="nav" href="${href(anchor, 'mois')}" class="${view === 'mois' ? 'on' : ''}"${attr(view === 'mois', 'aria-current', 'page')}>Mois</a>
        </div>
      </div>
      <div class="toolbar pl-filters">
        <div class="seg" aria-label="Filtrer">
          <button class="${filter === 'tout' ? 'on' : ''}" data-act="f" data-f="tout">Tout</button>
          <button class="${filter === 'section' ? 'on' : ''}" data-act="f" data-f="section">${icon('flag', 'ico-sm')}Section</button>
          ${join(state.branches, (b) => html`<button class="${filter === b.id ? 'on' : ''}" data-act="f" data-f="${b.id}" style="--c:${safeColor(b.color)}"><i class="gem"></i>${b.name}</button>`)}
        </div>
      </div>
      <div class="pl-wrap">${view === 'mois' ? month() : week()}</div>
      ${!events.length && !exps.length ? html`<div class="card mt"><div class="card-b">${emptyState({
        icon: 'calendar',
        title: view === 'mois' ? 'Rien de prévu ce mois-ci' : 'Rien de prévu cette semaine',
        text: canAdd ? 'Ajoute une réunion ou une fouille. Les membres concernés peuvent être prévenus par une notification.'
          : "Les rendez-vous ajoutés par la Gérance et les chefs de branche s'affichent ici.",
        small: true,
      })}</div></div>` : ''}
      <div class="pl-legend small muted">
        <span>${icon('refresh', 'ico-sm')}Revient chaque semaine</span>
        <span>${icon('lock', 'ico-sm')}Réservé à la branche</span>
        <span>${icon('compass', 'ico-sm')}Expédition programmée</span>
      </div>`;
  };

  const draw = () => { ctx.root.innerHTML = String(page()); };
  draw();
  const defaultDay = () => (data.today >= from && data.today <= to ? data.today : view === 'mois' ? first : from);
  bind(ctx.root, {
    f: (el) => { filter = el.dataset.f; draw(); },
    // Changer de semaine ou de mois sans recharger toute la page
    nav: (el) => {
      history.replaceState(null, '', el.getAttribute('href'));
      const wrap = ctx.root.querySelector('.pl-wrap');
      if (wrap) wrap.classList.add('loading');
      ctx.refresh();
    },
    add: (el) => editModal(null, data, ctx, {
      date: el.dataset.date || defaultDay(),
      branch: filter !== 'tout' && filter !== 'section' ? filter : state.me.role === 'chef' ? state.me.branch : '',
    }),
    open: (el) => {
      const e = data.events.find((x) => x.id === el.dataset.id && x.date === el.dataset.date);
      if (e) detailModal(e, data, ctx);
    },
  });

  // Lien vers un jour précis (notification, vue du mois) : sur téléphone, on descend jusqu'à lui
  const focus = ctx.root.querySelector('.pl-day.focus');
  if (focus && focusDay !== lastFocus && window.matchMedia('(max-width: 900px)').matches) {
    setTimeout(() => { if (focus.isConnected) focus.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 150);
  }
  lastFocus = focusDay;
}
