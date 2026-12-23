// Nouveautés : ce qui change sur le site et les annonces de la Gérance.
// Une fenêtre les montre une seule fois à l'ouverture du site ; cette page permet de tout relire.
import { html, join, rpc, state, bind, toast, busy, confirmBox, openModal, isGerance, fmtDate, plural } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, emptyState } from '../ui.js';

// Texte d'une nouveauté : une ligne qui commence par « - » devient un point de liste,
// une ligne vide sépare deux paragraphes.
export function newsBody(text) {
  const blocks = [];
  let para = [];
  let list = null;
  const flushPara = () => {
    if (para.length) blocks.push(html`<p>${para.join(' ')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push(html`<ul>${join(list, (li) => html`<li>${li}</li>`)}</ul>`);
    list = null;
  };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    const m = line.match(/^[-•*]\s+(.+)$/);
    if (m) {
      flushPara();
      if (!list) list = [];
      list.push(m[1]);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return html`<div class="news-body">${join(blocks, (b) => b)}</div>`;
}

// Pendant toute la visite, les nouveautés lues dans la fenêtre gardent leur repère « Nouveau » sur la page
const SEEN_KEY = 'news-seen-before';
function rememberSeen(seenId) {
  try {
    if (sessionStorage.getItem(SEEN_KEY) == null) sessionStorage.setItem(SEEN_KEY, String(seenId));
  } catch { /* navigation privée : sans effet */ }
}
function seenBefore(seenId) {
  try {
    const v = sessionStorage.getItem(SEEN_KEY);
    return v == null ? seenId : Math.min(seenId, Number(v) || 0);
  } catch { return seenId; }
}

function newsItem(n, { fresh = false, canEdit = false } = {}) {
  return html`<article class="news-item${fresh ? ' fresh' : ''}">
    <div class="news-head">
      <span class="news-date">${icon('sparkle', 'ico-sm')}${fmtDate(n.created_at)}</span>
      ${fresh ? html`<span class="badge gold">Nouveau</span>` : ''}
      ${canEdit ? html`<span class="news-tools">
        <button type="button" class="btn btn-ghost btn-xs" data-act="edit" data-id="${n.id}">${icon('edit', 'ico-sm')}Modifier</button>
        <button type="button" class="btn btn-ghost btn-xs" data-act="del" data-id="${n.id}" aria-label="Supprimer « ${n.title} »">${icon('trash', 'ico-sm')}</button>
      </span>` : ''}
    </div>
    <h3>${n.title}</h3>
    ${newsBody(n.body)}
    ${n.author ? html`<p class="news-by">Par ${n.author.display_name}${n.updated_at ? `, modifiée le ${fmtDate(n.updated_at)}` : ''}</p>` : ''}
  </article>`;
}

// Fenêtre d'ouverture : les nouveautés pas encore vues (les trois plus récentes).
// « J'ai lu », la croix ou « Tout relire » la ferment, et elles comptent alors comme lues.
export async function openNewsWindow({ onSeen } = {}) {
  const data = await rpc('get_news');
  const seenId = Number(data.seen_id || 0);
  const unseen = (data.news || []).filter((n) => Number(n.id) > seenId);
  let done = false;
  const markSeen = async () => {
    if (done) return;
    done = true;
    try { await rpc('mark_news_seen'); } catch { /* elle reviendra à la prochaine ouverture */ }
    if (onSeen) onSeen();
  };
  if (!unseen.length) { await markSeen(); return; }
  rememberSeen(seenId);
  const shown = unseen.slice(0, 3);
  const more = unseen.length - shown.length;
  openModal({
    title: 'Nouveautés',
    icon: 'sparkle',
    wide: true,
    body: html`<div class="news-window">
      ${join(shown, (n) => newsItem(n))}
      ${more ? html`<p class="small muted">${plural(more, "autre nouveauté t'attend", "autres nouveautés t'attendent")} dans la page Nouveautés.</p>` : ''}
      <p class="xsmall faint">Cette fenêtre ne s'ouvrira plus avant les prochaines nouveautés. Tu peux tout relire dans la page Nouveautés du menu.</p>
    </div>`,
    footLeft: html`<a class="btn btn-ghost" href="#/nouveautes" data-news-all>${icon('list', 'ico-sm')}Tout relire</a>`,
    closeLabel: "J'ai lu",
    onMount: (dlg, { close }) => {
      const all = dlg.querySelector('[data-news-all]');
      if (all) all.addEventListener('click', () => setTimeout(close, 0));
    },
    onClose: markSeen,
  });
}

function editModal(n, onDone) {
  openModal({
    title: n ? 'Modifier la nouveauté' : 'Écrire une nouveauté',
    icon: 'feather',
    wide: true,
    body: html`<div class="form">
      <div class="field"><label for="nw-t">Titre</label><input class="input" id="nw-t" name="title" maxlength="120" required value="${n ? n.title : ''}"></div>
      <div class="field"><label for="nw-b">Texte</label><textarea class="textarea" id="nw-b" name="body" maxlength="4000" style="min-height:180px">${n ? n.body : ''}</textarea>
        <span class="hint">Une ligne qui commence par « - » devient un point de liste. Une ligne vide sépare deux paragraphes.</span></div>
      ${n ? '' : html`<p class="small muted">Chaque membre la verra une fois dans la fenêtre Nouveautés, à sa prochaine arrivée sur le site.</p>`}
    </div>`,
    submit: n ? 'Enregistrer' : 'Publier',
    onSubmit: async (f, v) => {
      const title = String(v.title || '').trim();
      if (title.length < 2) throw new Error('Donne un titre à la nouveauté.');
      await rpc('save_news', { p_id: n ? n.id : null, p_title: title, p_body: String(v.body || '') });
      toast(n ? 'Nouveauté modifiée.' : 'Nouveauté publiée : chacun la verra à sa prochaine arrivée.');
      await onDone();
    },
  });
}

export async function render(ctx) {
  const data = await rpc('get_news');
  const seenId = Number(data.seen_id || 0);
  const news = data.news || [];
  const canEdit = !!data.can_edit || isGerance();
  const unseen = news.filter((n) => Number(n.id) > seenId).length;
  if (unseen) rememberSeen(seenId);
  const before = seenBefore(seenId);
  const freshCount = news.filter((n) => Number(n.id) > before).length;

  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'sparkle',
      eyebrow: 'Le site et la section',
      title: 'Nouveautés',
      desc: "Ce qui change sur le site et les annonces de la Gérance. Chacune s'affiche une fois à l'arrivée sur le site, puis reste ici.",
      actions: canEdit ? html`<button class="btn btn-gold" data-act="new">${icon('plus')}Écrire une nouveauté</button>` : '',
    })}
    <section class="card news-page">
      <div class="card-h"><h2>${icon('scroll')}Toutes les nouveautés</h2>${freshCount ? html`<span class="badge gold">${plural(freshCount, 'nouvelle', 'nouvelles')}</span>` : ''}</div>
      <div class="card-b">${news.length
        ? html`<div class="news-list">${join(news, (n) => newsItem(n, { fresh: Number(n.id) > before, canEdit }))}</div>`
        : emptyState({ icon: 'sparkle', title: 'Rien pour le moment', text: canEdit ? 'Écris la première nouveauté : chacun la verra à son arrivée sur le site.' : 'Les nouveautés du site et les annonces de la Gérance apparaîtront ici.', small: true })}</div>
    </section>`);

  // Ouvrir la page compte comme une lecture : la fenêtre ne se rouvrira pas pour ces nouveautés
  if (unseen) {
    rpc('mark_news_seen').then(() => {
      state.newsUnseen = 0;
      document.querySelectorAll('[data-badge="newsUnseen"]').forEach((el) => { el.hidden = true; });
    }).catch(() => {});
  }

  const byId = (id) => news.find((n) => String(n.id) === String(id));
  bind(ctx.root, {
    new: () => editModal(null, ctx.refresh),
    edit: (el) => { const n = byId(el.dataset.id); if (n) editModal(n, ctx.refresh); },
    del: async (el) => {
      const n = byId(el.dataset.id);
      if (!n) return;
      const ok = await confirmBox({
        title: 'Supprimer cette nouveauté ?',
        icon: 'trash',
        text: `« ${n.title} » disparaîtra de la page Nouveautés pour tout le monde.`,
        confirm: 'Supprimer',
        danger: true,
      });
      if (!ok) return;
      await busy(el, async () => {
        await rpc('delete_news', { p_id: n.id });
        await ctx.refresh();
      }, 'Nouveauté supprimée.');
    },
  });
}
