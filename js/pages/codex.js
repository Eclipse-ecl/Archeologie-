// Codex : toutes les énigmes rencontrées, avec leurs réponses.
import { html, join, attr, rpc, q, sb, state, bind, fmtDate, toast, busy, openModal, confirmBox, isGerance } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState, difficulty } from '../ui.js';

function riddleModal(r, data, onDone) {
  const me = state.me;
  openModal({
    title: r ? "Modifier l'énigme" : 'Noter une énigme',
    icon: 'key',
    wide: true,
    body: html`<div class="form">
      <div class="field"><label for="c-q">Énigme</label><textarea class="textarea" id="c-q" name="question" maxlength="3000" required>${r ? r.question : ''}</textarea></div>
      <div class="form-row">
        <div class="field"><label for="c-a">Réponse</label><input class="input" id="c-a" name="answer" maxlength="500" value="${r ? r.answer : ''}"></div>
        <div class="field"><label for="c-l">Lieu</label><select class="select" id="c-l" name="location_id"${attr(r && r.expedition_id, 'disabled')}>
          <option value="">Lieu inconnu</option>${join(data.locations, (l) => html`<option value="${l.id}"${attr(r ? r.location_id === l.id : false, 'selected')}>${l.name}</option>`)}</select>
          ${r && r.expedition_id ? html`<span class="hint">Lieu de l'expédition n°${r.expedition_num}.</span>` : ''}</div>
      </div>
      <div class="form-row">
        <div class="field"><label for="c-d">Difficulté</label><select class="select" id="c-d" name="difficulty">${join([1, 2, 3, 4, 5], (n) => html`<option value="${n}"${attr((r ? r.difficulty : 2) === n, 'selected')}>${n} / 5</option>`)}</select></div>
        <div class="field"><label for="c-s">Résolue par</label><select class="select" id="c-s" name="solved_by"><option value="">Personne / pas résolue</option>
          ${join(data.members, (m) => html`<option value="${m.id}"${attr(r ? r.solved_by === m.id : false, 'selected')}>${m.display_name}</option>`)}</select></div>
      </div>
      <label class="check"><input type="checkbox" name="solved"${attr(r ? r.solved : false, 'checked')}><span><b>Résolue</b></span></label>
      <div class="field"><label for="c-n">Notes</label><textarea class="textarea" id="c-n" name="notes" maxlength="2000">${r ? r.notes : ''}</textarea></div>
    </div>`,
    submit: r ? 'Enregistrer' : 'Ajouter au Codex',
    onSubmit: async (f, d) => {
      if (!d.question || d.question.length < 2) throw new Error("Recopie l'énigme.");
      const row = {
        question: d.question, answer: d.answer || '', notes: d.notes || '', difficulty: Number(d.difficulty) || 2,
        solved: !!d.solved, solved_by: d.solved ? (d.solved_by || me.id) : null,
      };
      if (!r || !r.expedition_id) row.location_id = d.location_id || null;
      if (r) await q(sb.from('riddles').update(row).eq('id', r.id));
      else await q(sb.from('riddles').insert(row));
      toast(r ? 'Énigme mise à jour.' : 'Énigme ajoutée au Codex.');
      if (onDone) await onDone();
    },
  });
}

export async function render(ctx) {
  const data = await rpc('get_codex');
  const all = data.riddles;
  let filter = 'toutes';
  let place = '';
  let search = '';
  const me = state.me;

  const card = (r) => html`<article class="riddle${r.solved ? ' solved' : ''}">
    <div class="between" style="align-items:flex-start">
      <div class="row-wrap">
        ${r.solved ? html`<span class="badge good">${icon('check', 'ico-sm')}Résolue${r.solver ? ` par ${r.solver.display_name}` : ''}</span>` : html`<span class="badge warn">${icon('question', 'ico-sm')}Non résolue</span>`}
        ${difficulty(r.difficulty)}
        ${r.location_name ? html`<span class="badge plain">${icon('pin', 'ico-sm')}${r.location_name}</span>` : ''}
        ${r.expedition_id ? html`<a class="badge plain" href="#/expedition/${r.expedition_id}">${icon('compass', 'ico-sm')}Expédition n°${r.expedition_num}</a>` : ''}
      </div>
      <div class="row">
        ${r.can_edit ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="edit" data-id="${r.id}" aria-label="Modifier">${icon('edit', 'ico-sm')}</button>` : ''}
        ${(r.author && r.author.id === me.id) || isGerance() ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="del" data-id="${r.id}" aria-label="Supprimer">${icon('trash', 'ico-sm')}</button>` : ''}
      </div>
    </div>
    <p class="q">${r.question}</p>
    ${r.answer ? html`<div class="ans">Réponse : <span class="spoiler hide" data-act="reveal" tabindex="0" role="button">${r.answer}</span></div>` : html`<div class="ans faint">Pas encore de réponse notée.</div>`}
    ${r.notes ? html`<p class="small muted pre">${r.notes}</p>` : ''}
    <div class="xsmall faint">Notée ${r.author ? `par ${r.author.display_name} ` : ''}le ${fmtDate(r.created_at)}</div>
  </article>`;

  const list = () => {
    let items = all.filter((r) => (filter === 'toutes' ? true : filter === 'resolues' ? r.solved : !r.solved));
    if (place) items = items.filter((r) => r.location_id === place);
    const s = search.toLowerCase();
    if (s) items = items.filter((r) => `${r.question} ${r.answer} ${r.notes} ${r.location_name || ''}`.toLowerCase().includes(s));
    return items.length ? html`<div class="stack">${join(items, card)}</div>`
      : html`<div class="card"><div class="card-b">${emptyState({
        icon: 'key', title: all.length ? 'Aucune énigme ici' : 'Le Codex est vide',
        text: all.length ? 'Change de filtre ou de recherche.' : "Chaque énigme notée pendant une expédition arrive ici avec sa réponse. C'est la mémoire des coffres.",
      })}</div></div>`;
  };

  const solved = all.filter((r) => r.solved).length;
  const usedPlaces = data.locations.filter((l) => all.some((r) => r.location_id === l.id));
  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'key',
      eyebrow: 'Mémoire des coffres',
      title: 'Codex des énigmes',
      desc: `${all.length} énigme${all.length > 1 ? 's' : ''} notée${all.length > 1 ? 's' : ''}, dont ${solved} résolue${solved > 1 ? 's' : ''}. À relire avant de repartir sur un site déjà visité.`,
      actions: html`<button class="btn btn-gold" data-act="add">${icon('plus')}Noter une énigme</button>`,
    })}
    <div class="toolbar">
      <div class="seg">
        <button class="on" data-act="f" data-f="toutes">Toutes <span class="n">${all.length}</span></button>
        <button data-act="f" data-f="ouvertes">À résoudre <span class="n">${all.length - solved}</span></button>
        <button data-act="f" data-f="resolues">Résolues <span class="n">${solved}</span></button>
      </div>
      ${usedPlaces.length ? html`<select class="select input-sm" style="width:auto;max-width:240px" data-change="place" aria-label="Lieu">
        <option value="">Tous les lieux</option>${join(usedPlaces, (l) => html`<option value="${l.id}">${l.name}</option>`)}</select>` : ''}
      <label class="search"><span class="sr-only">Rechercher</span>${icon('search')}<input class="input" type="search" placeholder="Mot de l'énigme ou de la réponse" data-input="search"></label>
    </div>
    <div data-list>${list()}</div>`);

  const box = ctx.root.querySelector('[data-list]');
  const redraw = () => { box.innerHTML = String(list()); };
  bind(ctx.root, {
    f: (el) => { filter = el.dataset.f; ctx.root.querySelectorAll('[data-act="f"]').forEach((x) => x.classList.toggle('on', x === el)); redraw(); },
    place: (el) => { place = el.value; redraw(); },
    search: (el) => { search = el.value.trim(); redraw(); },
    reveal: (el) => el.classList.toggle('hide'),
    add: () => riddleModal(null, data, ctx.refresh),
    edit: (el) => riddleModal(all.find((r) => r.id === el.dataset.id), data, ctx.refresh),
    del: async (el) => {
      if (!(await confirmBox({ title: "Supprimer l'énigme ?", text: 'Elle disparaîtra du Codex et de son expédition.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await q(sb.from('riddles').delete().eq('id', el.dataset.id)); await ctx.refresh(); }, 'Énigme supprimée.');
    },
  });
  ctx.root.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.spoiler')) { ev.preventDefault(); ev.target.classList.toggle('hide'); }
  });
}
