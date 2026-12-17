// Lecture d'une chronique, mise en page façon parchemin.
import { html, raw, esc, rpc, q, sb, state, bind, fmtDate, toast, busy, confirmBox, go, isChefOf } from '../core.js';
import { icon, ornament } from '../icons.js';
import { tierBadge } from '../ui.js';

// Mise en forme simple : ## titre, > citation, --- séparateur, **gras**, *italique*
export function prose(body) {
  const inline = (t) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
  const out = [];
  let para = [];
  let quote = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
    if (quote.length) out.push(`<blockquote>${quote.map(inline).join('<br>')}</blockquote>`);
    para = [];
    quote = [];
  };
  for (const line of String(body || '').replace(/\r/g, '').split('\n')) {
    const l = line.trimEnd();
    if (!l.trim()) { flush(); continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flush(); out.push('<hr>'); continue; }
    if (/^##?\s+/.test(l)) { flush(); out.push(`<h2>${inline(l.replace(/^##?\s+/, ''))}</h2>`); continue; }
    if (/^>/.test(l)) {
      if (para.length) flush();
      quote.push(l.replace(/^>\s?/, ''));
      continue;
    }
    if (quote.length) flush();
    para.push(l);
  }
  flush();
  return raw(out.join(''));
}

export async function render(ctx) {
  const id = ctx.params[0];
  const d = await rpc('get_archives');
  const c = d.chronicles.find((x) => x.id === id);
  if (!c) throw new Error("Cette chronique n'existe pas ou n'est pas encore publiée.");
  ctx.setTitle(c.title);
  const me = state.me;
  const canDelete = (c.author && c.author.id === me.id) || isChefOf('vestiges');
  const words = String(c.body || '').trim().split(/\s+/).filter(Boolean).length;

  ctx.root.innerHTML = String(html`
    ${c.status === 'brouillon' ? html`<div class="notice warn" style="max-width:780px;margin:0 auto 18px">${icon('edit')}<div><b>Brouillon.</b> Seuls les Vestiges et l'auteur le voient. Publie-le pour l'ajouter aux archives de la section.</div></div>` : ''}
    <article class="parchment">
      <div class="kicker"><span class="eyebrow">${c.status === 'publiee' ? `Chronique du ${fmtDate(c.published_at)}` : 'Brouillon'}</span></div>
      <h1>${c.title}</h1>
      <p class="byline">${c.author ? html`Par <a class="gold" href="#/casier/${c.author.id}">${c.author.display_name}</a>` : 'Auteur inconnu'} · ${Math.max(1, Math.round(words / 200))} min de lecture</p>
      ${c.expedition ? html`<div class="row-wrap" style="justify-content:center;margin-top:14px">${tierBadge(c.expedition.tier)}
        <a class="badge plain" href="#/expedition/${c.expedition.id}">${icon('compass', 'ico-sm')}Expédition n°${c.expedition.num} · ${c.expedition.location_name || c.expedition.title}</a></div>` : ''}
      <div class="ornament">${ornament()}</div>
      <div class="prose">${c.body ? prose(c.body) : html`<p class="faint">Page encore blanche.</p>`}</div>
      <div class="ornament" style="margin-bottom:0">${ornament()}</div>
    </article>
    <div class="row-wrap" style="justify-content:center;margin-top:22px">
      <a class="btn btn-ghost" href="#/archives">${icon('chev-l')}Retour aux archives</a>
      ${c.can_edit ? html`<a class="btn btn-outline" href="#/archives/ecrire/${c.id}">${icon('edit')}Modifier</a>` : ''}
      ${c.can_edit && c.status === 'brouillon' ? html`<button class="btn btn-gold" data-act="publish">${icon('feather')}Publier</button>` : ''}
      ${c.can_edit && c.status === 'publiee' ? html`<button class="btn btn-ghost" data-act="unpublish">Repasser en brouillon</button>` : ''}
      ${canDelete ? html`<button class="btn btn-ghost" data-act="del">${icon('trash')}Supprimer</button>` : ''}
    </div>`);

  bind(ctx.root, {
    publish: (b) => busy(b, async () => { await q(sb.from('chronicles').update({ status: 'publiee' }).eq('id', c.id)); await ctx.refresh(); }, 'Chronique publiée : toute la section est prévenue.'),
    unpublish: (b) => busy(b, async () => { await q(sb.from('chronicles').update({ status: 'brouillon' }).eq('id', c.id)); await ctx.refresh(); }, 'Chronique repassée en brouillon.'),
    del: async (b) => {
      if (!(await confirmBox({ title: 'Supprimer la chronique ?', text: 'Elle sera effacée des archives, sans retour possible.', confirm: 'Supprimer', danger: true }))) return;
      await busy(b, async () => { await q(sb.from('chronicles').delete().eq('id', c.id)); toast('Chronique supprimée.'); go('#/archives'); });
    },
  });
}
