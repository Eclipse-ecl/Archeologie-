// Atlas : lieux d'expédition (tirage quotidien), danger, visites, rapports d'éclaireurs.
import {
  html, join, attr, rpc, q, sb, bind, num, currency, fmtDate, fmtRel, plural, toast, busy, openModal, confirmBox,
  DANGER,
} from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState, dangerMeter, openLaunchModal } from '../ui.js';

function dangerSelect(value) {
  return html`<select class="select" name="danger">${join([1, 2, 3, 4, 5], (n) => html`<option value="${n}"${attr(Number(value || 2) === n, 'selected')}>${n} · ${DANGER[n]}</option>`)}</select>`;
}

export function openLocationModal(l, onDone) {
  openModal({
    title: l ? `Modifier « ${l.name} »` : "Nouveau lieu dans l'Atlas",
    icon: 'map',
    wide: true,
    body: html`<div class="form">
      <div class="form-row">
        <div class="field"><label for="l-n">Nom du lieu</label><input class="input" id="l-n" name="name" maxlength="80" required value="${l ? l.name : ''}" placeholder="Ex. Temple englouti"></div>
        <div class="field"><label for="l-r">Région</label><input class="input" id="l-r" name="region" maxlength="80" value="${l ? l.region : ''}" placeholder="Ex. Pays du Feu, côte est"></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Danger</label>${dangerSelect(l ? l.danger : 2)}</div>
        <label class="check" style="align-self:end;padding-bottom:10px"><input type="checkbox" name="in_draw"${attr(l ? l.in_draw : true, 'checked')}><span><b>Dans le tirage quotidien</b><br>Peut être tiré au sort pour l'expédition du jour.</span></label>
      </div>
      <div class="field"><label for="l-d">Description</label><textarea class="textarea" id="l-d" name="description" maxlength="3000" placeholder="À quoi ressemble le lieu, comment y aller…">${l ? l.description : ''}</textarea></div>
      <div class="field"><label for="l-x">Notes pour les équipes</label><textarea class="textarea" id="l-x" name="notes" maxlength="3000" placeholder="Pièges connus, accès au coffre, conseils…">${l ? l.notes : ''}</textarea></div>
    </div>`,
    submit: l ? 'Enregistrer' : 'Ajouter le lieu',
    onSubmit: async (f, d) => {
      if (!d.name || d.name.length < 2) throw new Error('Donne un nom au lieu.');
      const row = { name: d.name, region: d.region || '', danger: Number(d.danger) || 2, in_draw: !!d.in_draw, description: d.description || '', notes: d.notes || '' };
      if (l) await q(sb.from('locations').update(row).eq('id', l.id));
      else await q(sb.from('locations').insert(row));
      toast(l ? 'Lieu mis à jour.' : "Lieu ajouté à l'Atlas.");
      if (onDone) await onDone();
    },
  });
}

export function openReportModal(locations, preset, onDone, report) {
  openModal({
    title: report ? 'Modifier le rapport' : 'Rapport de reconnaissance',
    icon: 'binoculars',
    wide: true,
    body: html`<div class="form">
      <p class="muted small">Le niveau de danger indiqué met à jour celui du lieu dans l'Atlas.</p>
      <div class="form-row">
        <div class="field"><label for="r-l">Lieu</label><select class="select" id="r-l" name="location_id" required>
          <option value="">Choisir un lieu</option>${join(locations, (l) => html`<option value="${l.id}"${attr((report ? report.location_id : preset) === l.id, 'selected')}>${l.name}</option>`)}</select></div>
        <div class="field"><label>Danger constaté</label>${dangerSelect(report ? report.danger : 3)}</div>
      </div>
      <div class="field"><label for="r-t">Titre</label><input class="input" id="r-t" name="title" maxlength="140" required value="${report ? report.title : ''}" placeholder="Ex. Pont effondré à l'entrée"></div>
      <div class="field"><label for="r-b">Rapport</label><textarea class="textarea" id="r-b" name="body" maxlength="5000" placeholder="Ce que tu as vu : accès, menaces, ennemis, état du coffre…">${report ? report.body : ''}</textarea></div>
    </div>`,
    submit: report ? 'Enregistrer' : 'Déposer le rapport',
    onSubmit: async (f, d) => {
      if (!d.location_id) throw new Error('Choisis le lieu reconnu.');
      if (!d.title || d.title.length < 2) throw new Error('Donne un titre au rapport.');
      const row = { location_id: d.location_id, title: d.title, body: d.body || '', danger: Number(d.danger) || 3 };
      if (report) await q(sb.from('scout_reports').update(row).eq('id', report.id));
      else await q(sb.from('scout_reports').insert(row));
      toast(report ? 'Rapport mis à jour.' : 'Rapport déposé : le danger du lieu est à jour.');
      if (onDone) await onDone();
    },
  });
}

export async function render(ctx) {
  const d = await rpc('get_atlas');
  const locs = d.locations;
  let filter = 'tous';
  let sort = 'nom';
  let search = '';

  const card = (l, i) => {
    const last = l.reports && l.reports[0];
    return html`<article class="place-card${l.in_draw ? '' : ' off'}" style="--bx:${(i * 37) % 100}%;--by:${(i * 53) % 100}%">
      <div class="between" style="align-items:flex-start">
        <div style="min-width:0"><h3>${l.name}</h3>${l.region ? html`<div class="region">${icon('pin', 'ico-sm')} ${l.region}</div>` : ''}</div>
        ${l.in_draw ? html`<span class="badge gold">${icon('dice', 'ico-sm')}Tirage</span>` : html`<span class="badge plain">Hors tirage</span>`}
      </div>
      ${dangerMeter(l.danger)}
      ${l.description ? html`<p class="desc">${l.description}</p>` : ''}
      <div class="nums">
        <div><b>${num(l.visits)}</b><span>visites</span></div>
        <div><b>${num(l.chests)}</b><span>coffres</span></div>
        <div><b>${num(l.riddles)}</b><span>énigmes</span></div>
        <div><b>${num(l.value)}</b><span>butin (${currency()})</span></div>
      </div>
      ${l.notes ? html`<details class="fold"><summary>${icon('info', 'ico-sm')}<span class="small">Notes pour les équipes</span>${icon('chev-r', 'ico-sm chev')}</summary><div class="fold-b small muted pre">${l.notes}</div></details>` : ''}
      ${last ? html`<div class="report"><b>${last.title}</b>${last.body ? html`<p>${last.body}</p>` : ''}<div class="by">${last.author ? last.author.display_name : 'Éclaireur'} · ${fmtRel(last.created_at)}${l.reports.length > 1 ? ` · ${plural(l.reports.length, 'rapport', 'rapports')}` : ''}</div></div>` : ''}
      <div class="xsmall faint">${l.last_visit ? `Dernière visite le ${fmtDate(l.last_visit)}` : 'Jamais visité'}${l.author ? ` · ajouté par ${l.author.display_name}` : ''}</div>
      <div class="row-wrap">
        <button class="btn btn-outline btn-xs" data-act="launch" data-id="${l.id}">${icon('compass', 'ico-sm')}Expédition ici</button>
        ${d.can_report ? html`<button class="btn btn-ghost btn-xs" data-act="report" data-id="${l.id}">${icon('binoculars', 'ico-sm')}Rapport</button>` : ''}
        ${d.can_edit ? html`<button class="btn btn-ghost btn-xs" data-act="edit" data-id="${l.id}">${icon('edit', 'ico-sm')}Modifier</button>
          <button class="btn btn-ghost btn-xs" data-act="toggle" data-id="${l.id}">${l.in_draw ? 'Retirer du tirage' : 'Mettre au tirage'}</button>` : ''}
        ${d.can_delete ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="del" data-id="${l.id}" aria-label="Supprimer">${icon('trash', 'ico-sm')}</button>` : ''}
      </div>
    </article>`;
  };

  const list = () => {
    let items = locs.filter((l) => (filter === 'tous' ? true : filter === 'tirage' ? l.in_draw : !l.in_draw));
    const s = search.toLowerCase();
    if (s) items = items.filter((l) => `${l.name} ${l.region} ${l.description}`.toLowerCase().includes(s));
    const by = {
      nom: (a, b) => a.name.localeCompare(b.name, 'fr'),
      danger: (a, b) => b.danger - a.danger || a.name.localeCompare(b.name, 'fr'),
      visites: (a, b) => b.visits - a.visits,
      butin: (a, b) => b.value - a.value,
    };
    items = [...items].sort(by[sort]);
    return items.length ? html`<div class="atlas-grid">${join(items, card)}</div>`
      : html`<div class="card"><div class="card-b">${emptyState({
        icon: 'map', title: locs.length ? 'Aucun lieu ici' : "L'Atlas est vide",
        text: locs.length ? 'Change de filtre ou de recherche.' : "Ajoute les lieux d'expédition connus : le tirage de l'expédition du jour choisira parmi eux.",
        action: d.can_edit && !locs.length ? html`<button class="btn btn-gold" data-act="add">${icon('plus')}Ajouter un lieu</button>` : '',
      })}</div></div>`;
  };

  const inDraw = locs.filter((l) => l.in_draw).length;
  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'map',
      eyebrow: 'Cartographie',
      title: 'Atlas des lieux',
      desc: `Les lieux d'expédition connus de la section. ${plural(inDraw, 'lieu peut', 'lieux peuvent')} être tirés au sort pour l'expédition du jour.`,
      actions: html`${d.can_edit ? html`<button class="btn btn-gold" data-act="add">${icon('plus')}Ajouter un lieu</button>` : ''}
        ${d.can_report ? html`<button class="btn btn-outline" data-act="report">${icon('binoculars')}Rapport d'éclaireur</button>` : ''}`,
    })}
    ${!d.can_edit ? html`<div class="notice" style="margin-bottom:18px">${icon('info')}<div>Les branches <b>Arcanes</b> et <b>Exploration</b> ajoutent et modifient les lieux. Exploration dépose les rapports de reconnaissance.</div></div>` : ''}
    <div class="toolbar">
      <div class="seg">
        <button class="on" data-act="f" data-f="tous">Tous <span class="n">${locs.length}</span></button>
        <button data-act="f" data-f="tirage">Dans le tirage <span class="n">${inDraw}</span></button>
        <button data-act="f" data-f="hors">Hors tirage <span class="n">${locs.length - inDraw}</span></button>
      </div>
      <label class="search"><span class="sr-only">Rechercher</span>${icon('search')}<input class="input" type="search" placeholder="Nom, région…" data-input="search"></label>
      <label class="row"><span class="small faint">Trier</span><select class="select input-sm" style="width:auto" data-change="sort">
        <option value="nom">Nom</option><option value="danger">Danger</option><option value="visites">Visites</option><option value="butin">Butin</option></select></label>
    </div>
    <div data-list>${list()}</div>`);

  const box = ctx.root.querySelector('[data-list]');
  const redraw = () => { box.innerHTML = String(list()); };
  const refresh = ctx.refresh;
  const byId = (id) => locs.find((l) => l.id === id);
  bind(ctx.root, {
    f: (el) => { filter = el.dataset.f; ctx.root.querySelectorAll('[data-act="f"]').forEach((x) => x.classList.toggle('on', x === el)); redraw(); },
    search: (el) => { search = el.value.trim(); redraw(); },
    sort: (el) => { sort = el.value; redraw(); },
    add: () => openLocationModal(null, refresh),
    edit: (el) => openLocationModal(byId(el.dataset.id), refresh),
    report: (el) => openReportModal(locs, el.dataset.id, refresh),
    launch: (el) => openLaunchModal({ location_id: el.dataset.id }),
    toggle: (el) => busy(el, async () => {
      const l = byId(el.dataset.id);
      await q(sb.from('locations').update({ in_draw: !l.in_draw }).eq('id', l.id));
      toast(l.in_draw ? `${l.name} est retiré du tirage.` : `${l.name} entre dans le tirage.`);
      await refresh();
    }),
    del: async (el) => {
      const l = byId(el.dataset.id);
      if (!(await confirmBox({ title: `Supprimer « ${l.name} » ?`, text: "Les expéditions passées gardent le nom du lieu. Les rapports de reconnaissance du lieu sont supprimés.", confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await q(sb.from('locations').delete().eq('id', l.id)); await refresh(); }, 'Lieu supprimé.');
    },
  });
}
