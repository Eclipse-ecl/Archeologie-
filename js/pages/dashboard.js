// Quartier général : expédition du jour, chiffres clés, expéditions en cours, annonces, journal.
import {
  html, join, rpc, q, sb, state, bind, money, num, fmtDay, fmtRel, fmtDate, plural, toast, busy, go,
  openModal, confirmBox, isGerance, inBranch, hours, esc, ROLES, branchesOf, branchById,
} from '../core.js';
import { icon, chestArt, resArt, sceneArt } from '../icons.js';
import {
  pageHead, expCard, expHandlers, stat, emptyState, who, avatar, avatars, tierBadge, statusBadge, dangerMeter,
  openLaunchModal, safeColor,
} from '../ui.js';
import { KINDS, shortDay, dayNum, timeRange, relDay, colorOf } from './planning.js';

function greeting() {
  const h = Number(new Date().toLocaleString('fr-FR', { hour: 'numeric', hour12: false, timeZone: state.settings?.timezone || 'Europe/Paris' }));
  return h >= 5 && h < 18 ? 'Bonjour' : 'Bonsoir';
}

function dailyBlock(d) {
  const e = d.daily;
  if (!e) {
    const canAtlas = inBranch('arcanes') || inBranch('exploration');
    return html`<section class="daily empty-daily" aria-labelledby="daily-t">
      <div class="daily-grid">
        <div style="min-width:0">
          <div class="eyebrow">Expédition du jour · ${fmtDay(d.today)}</div>
          <div class="reel" data-reel hidden><div class="reel-track"></div></div>
          <h2 class="place" id="daily-t" data-reel-title>Le lieu du jour n'est pas encore tiré</h2>
          <p class="region">Chaque jour, le tirage désigne un lieu au hasard dans l'Atlas. On s'y rend, on résout les énigmes et on ouvre le coffre.</p>
          ${d.draw_pool ? html`<div class="facts"><span class="badge plain">${icon('map', 'ico-sm')}${plural(d.draw_pool, 'lieu dans le tirage', 'lieux dans le tirage')}</span></div>
            <div class="cta"><button class="btn btn-gold btn-lg" data-act="draw">${icon('dice')}Tirer le lieu du jour</button></div>`
          : html`<div class="notice warn mt">${icon('alert')}<div><b>Aucun lieu dans le tirage.</b> Ajoute des lieux dans l'Atlas pour lancer l'expédition du jour.
              ${canAtlas ? html` <a class="gold" href="#/atlas">Ouvrir l'Atlas</a>` : ' Les branches Arcanes et Exploration peuvent en ajouter.'}</div></div>`}
        </div>
        <div class="chest-wrap">${chestArt(false)}</div>
      </div>
    </section>`;
  }
  const canJoin = !e.joined && ['ouverte', 'en_cours'].includes(e.status) && !(e.max_participants && e.count >= e.max_participants);
  return html`<section class="daily" aria-labelledby="daily-t">
    <div class="daily-grid">
      <div style="min-width:0">
        <div class="eyebrow">Expédition du jour · ${fmtDay(d.today)}</div>
        <h2 class="place" id="daily-t">${e.location_name || e.title}</h2>
        <div class="facts">
          ${tierBadge(e.tier)} ${statusBadge(e.status)}
          ${e.danger ? html`<span class="badge plain">${dangerMeter(e.danger)}</span>` : ''}
          <span class="badge plain">${icon('key', 'ico-sm')}${e.riddles ? `${e.riddles_solved}/${e.riddles} énigmes résolues` : 'Aucune énigme notée'}</span>
          <span class="badge ${e.chest_opened ? 'gold' : 'plain'}">${icon('chest', 'ico-sm')}${e.chest_opened ? 'Coffre ouvert' : e.chest_opened === false ? 'Coffre resté fermé' : 'Coffre à ouvrir'}</span>
        </div>
        <div class="row mt">${avatars(e.members, 8)}<span class="small muted">${e.count ? plural(e.count, 'participant', 'participants') : 'Personne inscrit pour le moment'}</span></div>
        <div class="cta">
          ${canJoin ? html`<button class="btn btn-gold btn-lg" data-act="join-exp" data-id="${e.id}">${icon('plus')}Je participe</button>` : ''}
          ${e.joined ? html`<span class="badge gold" style="min-height:36px">${icon('check', 'ico-sm')}Tu es inscrit·e</span>` : ''}
          <a class="btn btn-outline btn-lg" href="#/expedition/${e.id}">Ouvrir l'expédition ${icon('arrow-r')}</a>
        </div>
      </div>
      <div class="chest-wrap">${chestArt(!!e.chest_opened)}</div>
    </div>
  </section>`;
}

function alerts(d) {
  const out = [];
  if (d.to_close && d.to_close.length) {
    out.push(html`<div class="notice info">${icon('back')}<div><b>${plural(d.to_close.length, 'expédition est rentrée', 'expéditions sont rentrées')}</b> et attend${d.to_close.length > 1 ? 'ent' : ''} ton compte-rendu :
      ${join(d.to_close, (x, i) => html`${i ? ', ' : ''}<a class="gold" href="#/expedition/${x.id}">n°${x.num} ${x.title}</a>`)}.
      La clôture verse le butin dans l'entrepôt et rend les salaires payables.</div></div>`);
  }
  if (d.pending) {
    out.push(html`<div class="notice">${icon('user-plus')}<div><b>${plural(d.pending, 'inscription attend', 'inscriptions attendent')}</b> ta validation. <a class="gold" href="#/gerance/inscriptions">Valider les inscriptions</a></div></div>`);
  }
  return out.length ? html`<div class="stack" style="margin:18px 0 0">${out}</div>` : '';
}

function announcements(d) {
  const list = d.announcements || [];
  return html`<section class="card">
    <div class="card-h"><h2>${icon('megaphone')}Annonces de la section</h2>
      ${d.can_post ? html`<button class="btn btn-outline btn-sm" data-act="announce">${icon('plus', 'ico-sm')}Publier</button>` : ''}</div>
    <div class="card-b stack">
      ${list.length ? join(list, (p) => html`<article class="post${p.pinned ? ' pinned' : ''}">
        <div class="between"><h4>${p.pinned ? html`<span class="gold">${icon('pinned', 'ico-sm')}</span> ` : ''}${p.title}</h4>
          ${d.can_post ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="del-post" data-id="${p.id}" aria-label="Supprimer l'annonce">${icon('trash', 'ico-sm')}</button>` : ''}</div>
        ${p.body ? html`<p class="body">${p.body}</p>` : ''}
        <div class="foot">${who(p.author, { size: 'xs' })}<span>${fmtRel(p.created_at)}</span></div>
      </article>`) : emptyState({ icon: 'megaphone', title: 'Aucune annonce', text: 'Les annonces de la Gérance pour toute la section apparaîtront ici.', small: true })}
    </div>
  </section>`;
}

// Les prochains rendez-vous du planning, sur sept jours
function planningCard(d) {
  const list = d.planning || [];
  return html`<section class="card">
    <div class="card-h"><h2>${icon('calendar')}Au planning</h2><a class="link" href="#/planning">Tout le planning ${icon('chev-r', 'ico-sm')}</a></div>
    <div class="card-b">
      ${list.length ? html`<div class="agenda">${join(list, (e) => {
        const k = KINDS[e.kind] || KINDS.autre;
        const sub = [relDay(e.date, d.today), timeRange(e), e.place].filter(Boolean).join(' · ') || k.label;
        return html`<a href="#/planning?d=${e.date}" style="--c:${colorOf(e.branch)}">
          <span class="dd${e.date === d.today ? ' today' : ''}"><small>${shortDay(e.date)}</small><b>${dayNum(e.date)}</b></span>
          <span class="tt"><b>${icon(k.icon, 'ico-sm')}<span>${e.title}</span></b><span>${sub}</span></span>
        </a>`;
      })}</div>`
        : emptyState({ icon: 'calendar', text: 'Rien de prévu dans les sept prochains jours.', small: true,
          action: html`<a class="btn btn-outline btn-sm" href="#/planning">Ouvrir le planning</a>` })}
    </div>
  </section>`;
}

function chronicleCard(c) {
  if (!c) return '';
  return html`<section class="card">
    <div class="card-h"><h2>${icon('book')}Dernière page des archives</h2><a class="link" href="#/archives">Toutes les chroniques ${icon('chev-r', 'ico-sm')}</a></div>
    <div class="card-b">
      <a class="chron" href="#/archives/${c.id}" style="padding:18px 20px">
        <h3>${c.title}</h3>
        <p class="excerpt">${c.excerpt}</p>
        <div class="meta">${who(c.author, { size: 'xs', link: false })}<span>${fmtDate(c.published_at)}</span></div>
      </a>
    </div>
  </section>`;
}

export async function render(ctx) {
  const d = await rpc('get_dashboard');
  const me = state.me;
  const reserve = Number(d.reserve || 0);
  const lowCount = (d.stock || []).filter((r) => r.quantity <= (state.settings?.stock_alert ?? 10)).length;

  ctx.root.innerHTML = String(html`
    <section class="qg-hero">
      ${sceneArt('xMaxYMax meet')}
      <div class="twinkles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      ${pageHead({
        eyebrow: fmtDay(d.today),
        title: `${greeting()}, ${me.display_name}`,
        desc: "L'expédition du jour, ce qui est en cours, l'entrepôt et la caisse.",
      })}
      <div class="qg-meta">
        <span class="qg-chip role">${icon(me.role === 'gerance' ? 'crown' : me.role === 'chef' ? 'shield' : 'user', 'ico-sm')}${me.grade || ROLES[me.role] || 'Membre'}</span>
        ${join(branchesOf(me).map((id) => branchById(id)).filter(Boolean), (b) => html`<a class="qg-chip" href="#/branche/${b.id}" style="--c:${safeColor(b.color)}"><i class="gem"></i>${b.name}</a>`)}
        <a class="qg-link" href="#/casier">${icon('locker', 'ico-sm')}Mon casier</a>
      </div>
    </section>
    ${dailyBlock(d)}
    ${alerts(d)}
    <div class="grid g-4 mt-lg">
      ${stat({ label: 'Trésorerie', icon: 'coins', value: money(d.balance), sub: reserve ? `Dont ${money(reserve)} gardés en réserve` : 'Solde de la section' })}
      ${stat({ label: 'Entrepôt', icon: 'crate', value: money(d.stock_value), sub: lowCount ? `${plural(lowCount, 'ressource presque épuisée', 'ressources presque épuisées')}` : 'Valeur au prix de vente' })}
      ${stat({ label: 'Ventes du mois', icon: 'receipt', value: money(d.month_sales), sub: 'Encaissées dans la trésorerie' })}
      ${stat({ label: 'Mon mois', icon: 'locker', value: plural(d.my.month, 'expédition', 'expéditions'), sub: d.my.unpaid ? `Salaire en attente : ${money(d.my.unpaid)}` : 'Sur les 30 derniers jours' })}
    </div>
    <div class="grid g-main mt-lg">
      <div class="stack-lg">
        <section class="card">
          <div class="card-h"><h2>${icon('compass')}Expéditions en cours</h2><a class="link" href="#/expeditions">Toutes ${icon('chev-r', 'ico-sm')}</a></div>
          <div class="card-b">
            ${d.active.length ? html`<div class="exp-list">${join(d.active, (e) => expCard(e))}</div>`
              : emptyState({ icon: 'compass', title: 'Aucune expédition ouverte', text: "Lance une expédition spéciale : les membres pourront s'y inscrire et elle ira dans leur casier.",
                action: html`<button class="btn btn-gold" data-act="launch">${icon('plus')}Lancer une expédition</button>` })}
          </div>
        </section>
        ${announcements(d)}
        ${chronicleCard(d.chronicle)}
      </div>
      <div class="stack-lg">
        ${planningCard(d)}
        <section class="card">
          <div class="card-h"><h2>${icon('crate')}Entrepôt</h2><a class="link" href="#/entrepot">Détails ${icon('chev-r', 'ico-sm')}</a></div>
          <div class="card-b"><div class="mini-stock">${join(d.stock, (r) => html`<a href="#/entrepot" title="${r.name} : ${num(r.quantity)} en stock, ${r.sellable === false ? 'ne se revend pas' : `${money(r.price)} l'unité`}">
            ${resArt(r.icon)}<span style="min-width:0"><b>${num(r.quantity)}</b><span>${r.name}</span></span></a>`)}</div></div>
        </section>
        <section class="card">
          <div class="card-h"><h2>${icon('trophy')}Les plus actifs</h2><span class="xsmall faint">30 derniers jours</span></div>
          <div class="card-b">
            ${d.leaders.length ? html`<div class="ranks">${join(d.leaders, (p, i) => html`<a class="rank" href="#/casier/${p.id}">
              <span class="pos">${i + 1}</span>${who(p, { link: false, size: 'sm', sub: `${hours(p.minutes)} h sur le terrain` })}
              <span class="score"><b>${num(p.count)}</b>exp.</span></a>`)}</div>`
              : emptyState({ icon: 'trophy', text: 'Le classement se remplit à chaque expédition terminée.', small: true })}
          </div>
        </section>
        <section class="card">
          <div class="card-h"><h2>${icon('activity')}Journal de la section</h2></div>
          <div class="card-b">
            ${d.activity.length ? html`<ul class="feed">${join(d.activity, (a) => html`<li>${avatar(a.actor, 'xs')}
              <div><p class="txt"><b>${a.actor ? a.actor.display_name : "Quelqu'un"}</b> ${a.link ? html`<a href="${a.link.startsWith('#/') ? a.link : '#/qg'}">${a.summary}</a>` : a.summary}</p><time>${fmtRel(a.created_at)}</time></div></li>`)}</ul>`
              : emptyState({ icon: 'activity', text: 'Rien pour le moment.', small: true })}
          </div>
        </section>
      </div>
    </div>`);

  bind(ctx.root, {
    ...expHandlers(ctx.refresh),
    launch: () => openLaunchModal(),
    retry: () => ctx.refresh(),
    draw: (btn) => drawDaily(btn, d, ctx),
    announce: () => openModal({
      title: 'Annonce à toute la section',
      icon: 'megaphone',
      body: html`<div class="form">
        <div class="field"><label for="p-t">Titre</label><input class="input" id="p-t" name="title" maxlength="140" required></div>
        <div class="field"><label for="p-b">Message</label><textarea class="textarea" id="p-b" name="body" maxlength="5000"></textarea></div>
        <label class="check"><input type="checkbox" name="pinned"><span><b>Épingler</b> en haut des annonces</span></label></div>`,
      submit: 'Publier',
      onSubmit: async (f, v) => {
        if (!v.title || v.title.length < 2) throw new Error('Donne un titre à ton annonce.');
        await q(sb.from('posts').insert({ branch: null, title: v.title, body: v.body || '', pinned: !!v.pinned }));
        toast('Annonce publiée : chaque membre a reçu une notification.');
        await ctx.refresh();
      },
    }),
    'del-post': async (el) => {
      if (!(await confirmBox({ title: "Supprimer l'annonce ?", text: 'Elle disparaîtra pour tout le monde.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => {
        await q(sb.from('posts').delete().eq('id', el.dataset.id));
        await ctx.refresh();
      }, 'Annonce supprimée.');
    },
  });
}

async function drawDaily(btn, d, ctx) {
  const names = (d.draw_names || []).slice(0, 30);
  const reel = ctx.root.querySelector('[data-reel]');
  const title = ctx.root.querySelector('[data-reel-title]');
  const track = reel && reel.querySelector('.reel-track');
  btn.disabled = true;
  btn.querySelector('svg')?.classList.add('dice-spin');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stopAnim = () => {};
  if (track && names.length && !reduce) {
    title.hidden = true;
    reel.hidden = false;
    const loop = [...names, ...names, ...names];
    track.innerHTML = loop.map((n) => `<span>${esc(n)}</span>`).join('');
    let i = 0;
    let speed = 70;
    let running = true;
    const tick = () => {
      if (!running) return;
      i = (i + 1) % loop.length;
      track.style.transform = `translateY(${-i * 52}px)`;
      setTimeout(tick, speed);
    };
    tick();
    stopAnim = async (finalName) => {
      for (const s of [110, 160, 230, 320]) { speed = s; await new Promise((r) => setTimeout(r, s * 2)); }
      running = false;
      track.innerHTML = `<span>${esc(finalName || '')}</span>`;
      track.style.transform = 'none';
      await new Promise((r) => setTimeout(r, 650));
    };
  }
  try {
    const [id] = await Promise.all([rpc('draw_daily'), new Promise((r) => setTimeout(r, reduce ? 0 : 1300))]);
    const e = await q(sb.from('expeditions').select('location_name').eq('id', id).maybeSingle());
    await stopAnim(e && e.location_name);
    toast(`Le tirage a parlé : ${e ? e.location_name : 'lieu désigné'}. Toute la section est prévenue.`);
    go(`#/expedition/${id}`);
  } catch (e) {
    running0(btn);
    toast(e.message || String(e), 'err');
    await ctx.refresh();
  }
}

function running0(btn) {
  if (btn && btn.isConnected) { btn.disabled = false; btn.querySelector('svg')?.classList.remove('dice-spin'); }
}
