// Écriture d'une chronique (Vestiges).
import { html, join, attr, rpc, q, sb, bind, toast, go, inBranch } from '../core.js';
import { icon, ornament } from '../icons.js';
import { pageHead } from '../ui.js';
import { prose } from './chronicle.js';

export async function render(ctx) {
  const id = ctx.params[0] || null;
  const d = await rpc('get_archives');
  const c = id ? d.chronicles.find((x) => x.id === id) : null;
  if (id && !c) throw new Error('Chronique introuvable.');
  if (!c && !inBranch('vestiges')) throw new Error('Seule la branche Vestiges écrit les chroniques.');
  if (c && !c.can_edit) throw new Error("Tu ne peux pas modifier cette chronique.");
  const preset = ctx.query.get('expedition');
  const expId = c ? c.expedition_id : preset;
  const exps = d.expeditions || [];
  ctx.setTitle(c ? `Modifier : ${c.title}` : 'Écrire une chronique', ['Archives', '#/archives']);

  ctx.root.innerHTML = String(html`
    ${pageHead({ icon: 'quill', eyebrow: 'Vestiges', title: c ? 'Modifier la chronique' : 'Nouvelle chronique', desc: "Raconte ce qui s'est passé : qui était là, ce qui a été trouvé, ce que la section doit retenir." })}
    <form class="grid g-2" data-form="save" novalidate style="align-items:start">
      <section class="card"><div class="card-b form">
        <div class="field"><label for="c-t">Titre</label><input class="input" id="c-t" name="title" maxlength="140" required value="${c ? c.title : ''}" placeholder="Ex. Le coffre du temple englouti" data-input="preview"></div>
        <div class="field"><label for="c-e">Expédition racontée</label><select class="select" id="c-e" name="expedition_id">
          <option value="">Aucune en particulier</option>${join(exps, (e) => html`<option value="${e.id}"${attr(expId === e.id, 'selected')}>n°${e.num} · ${e.title}</option>`)}</select></div>
        <div class="field"><label for="c-b">Texte</label><textarea class="textarea tall" id="c-b" name="body" maxlength="40000" data-input="preview" placeholder="Le récit…">${c ? c.body : ''}</textarea>
          <span class="hint">Une ligne vide sépare les paragraphes. <code>## Titre</code> pour un intertitre, <code>&gt; texte</code> pour une citation, <code>---</code> pour un séparateur, <code>**gras**</code>, <code>*italique*</code>.</span></div>
        <div class="form-error" role="alert"></div>
        <div class="row-wrap">
          <button class="btn btn-gold" type="submit" name="status" value="publiee" data-submit>${icon('feather')}${c && c.status === 'publiee' ? 'Enregistrer' : 'Publier'}</button>
          ${!c || c.status === 'brouillon' ? html`<button class="btn btn-outline" type="submit" name="status" value="brouillon">${icon('edit')}Enregistrer le brouillon</button>` : ''}
          <a class="btn btn-ghost" href="${c ? `#/archives/${c.id}` : '#/archives'}">Annuler</a>
        </div>
      </div></section>
      <section class="parchment" style="padding:34px 30px 40px;max-width:none" aria-label="Aperçu">
        <div class="kicker"><span class="eyebrow">Aperçu</span></div>
        <h1 data-prev-title style="font-size:28px">${c ? c.title : 'Titre de la chronique'}</h1>
        <div class="ornament">${ornament()}</div>
        <div class="prose" data-prev-body style="font-size:19px">${c && c.body ? prose(c.body) : html`<p class="faint">Le texte apparaîtra ici.</p>`}</div>
      </section>
    </form>`);

  const titleIn = ctx.root.querySelector('#c-t');
  const bodyIn = ctx.root.querySelector('#c-b');
  // Entrée dans le titre ne doit pas publier par accident
  titleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
  const t = ctx.root.querySelector('[data-prev-title]');
  const b = ctx.root.querySelector('[data-prev-body]');
  bind(ctx.root, {
    preview: () => {
      t.textContent = titleIn.value.trim() || 'Titre de la chronique';
      b.innerHTML = bodyIn.value.trim() ? String(prose(bodyIn.value)) : '<p class="faint">Le texte apparaîtra ici.</p>';
    },
    'form:save': async (f, v, ev) => {
      const submitter = (ev.submitter && ev.submitter.value) || (c ? c.status : 'brouillon');
      const err = f.querySelector('.form-error');
      err.classList.remove('show');
      const btns = f.querySelectorAll('button[type=submit]');
      btns.forEach((x) => { x.disabled = true; });
      try {
        if (!v.title || v.title.length < 2) throw new Error('Donne un titre à la chronique.');
        const row = { title: v.title, body: v.body || '', expedition_id: v.expedition_id || null, status: submitter };
        let cid = c && c.id;
        if (c) await q(sb.from('chronicles').update(row).eq('id', c.id));
        else {
          const ins = await q(sb.from('chronicles').insert(row).select('id').single());
          cid = ins.id;
        }
        toast(submitter === 'publiee' ? 'Chronique publiée.' : 'Brouillon enregistré.');
        go(`#/archives/${cid}`);
      } catch (e) {
        err.textContent = e.message || String(e);
        err.classList.add('show');
      } finally {
        btns.forEach((x) => { if (x.isConnected) x.disabled = false; });
      }
    },
  });
}
