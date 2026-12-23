// Quartier général : expédition du jour, chiffres clés, expéditions en cours, annonces, journal.
import {
  html, join, rpc, q, sb, state, bind, money, num, fmtDay, fmtRel, fmtDate, plural, busy,
  fmtElapsed, elapsedSince, expDuration,
  confirmBox, isGerance, hours, ROLES, branchesOf, branchById,
} from '../core.js';
import { icon, chestArt, resArt, sceneArt } from '../icons.js';
import {
  pageHead, expCard, expHandlers, stat, emptyState, who, avatar, avatars, tierBadge, statusBadge, dangerMeter,
  openLaunchModal, openDailyLaunchModal, openAnnounceModal, safeColor, lowAlertOn,
} from '../ui.js';
import { KINDS, shortDay, dayNum, timeRange, relDay, colorOf } from './planning.js';

function greeting() {
  const h = Number(new Date().toLocaleString('fr-FR', { hour: 'numeric', hour12: false, timeZone: state.settings?.timezone || 'Europe/Paris' }));
  return h >= 5 && h < 18 ? 'Bonjour' : 'Bonsoir';
}

function dailyBlock(d) {
  const e = d.daily;
  if (!e) {
    return html`<section class="daily empty-daily" aria-labelledby="daily-t">
      <div class="daily-grid">
        <div style="min-width:0">
          <div class="eyebrow">Expédition du jour · ${fmtDay(d.today)}</div>
          <h2 class="place" id="daily-t">L'expédition du jour n'est pas encore lancée</h2>
          <p class="region">Le lieu est tiré au sort en jeu. Note-le ici pour lancer l'expédition : toute la section est prévenue et chacun peut s'inscrire. Sur place, les énigmes et les épreuves ouvrent le coffre.</p>
          <div class="cta">
            <button class="btn btn-gold btn-lg" data-act="daily">${icon('compass')}Lancer l'expédition du jour</button>
            <a class="btn btn-outline btn-lg" href="#/codex">${icon('key')}Énigmes et épreuves</a>
          </div>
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
          ${e.status === 'en_cours' && e.started_at ? html`<span class="badge gold">${icon('clock', 'ico-sm')}Sur le terrain depuis <span class="tnum" data-since="${e.started_at}">${fmtElapsed(elapsedSince(e.started_at))}</span></span>` : ''}
          ${e.duration_minutes != null && ['terminee', 'cloturee'].includes(e.status) ? html`<span class="badge plain">${icon('hourglass', 'ico-sm')}${expDuration(e)}</span>` : ''}
          ${e.danger ? html`<span class="badge plain">${dangerMeter(e.danger)}</span>` : ''}
          <span class="badge plain">${icon('key', 'ico-sm')}${e.riddles ? `${e.riddles_solved}/${e.riddles} ${e.riddles > 1 ? 'énigmes résolues' : 'énigme résolue'}` : 'Aucune énigme notée'}</span>
          ${e.trials ? html`<span class="badge plain">${icon('flame', 'ico-sm')}${e.trials_done}/${e.trials} ${e.trials > 1 ? 'épreuves réussies' : 'épreuve réussie'}</span>` : ''}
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
  // Demandes de branche et de grade (et, pour un chef, les inscriptions de sa branche)
  const toValidate = Number(state.toValidate || 0);
  if (toValidate) {
    out.push(html`<div class="notice">${icon('swap')}<div><b>${plural(toValidate, 'demande attend', 'demandes attendent')}</b> ta décision. <a class="gold" href="#/demandes">Ouvrir les demandes</a></div></div>`);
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
          ${(p.can_edit ?? isGerance()) ? html`<button class="btn btn-ghost btn-icon btn-xs" data-act="del-post" data-id="${p.id}" aria-label="Supprimer l'annonce">${icon('trash', 'ico-sm')}</button>` : ''}</div>
        ${p.body ? html`<p class="body">${p.body}</p>` : ''}
        <div class="foot">${who(p.author, { size: 'xs' })}<span>${fmtRel(p.created_at)}</span></div>
      </article>`) : emptyState({ icon: 'megaphone', title: 'Aucune annonce', text: 'Les annonces de la Gérance et de Rayonnement pour toute la section apparaîtront ici.', small: true })}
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
  const ecoDue = Number(d.economy_due || 0);
  const lowCount = (d.stock || []).filter((r) => lowAlertOn(r) && r.quantity <= (state.settings?.stock_alert ?? 10)).length;
  // Entrepôt du QG : ce qui est en stock, les plus grosses valeurs d'abord
  const inStock = (d.stock || []).filter((r) => r.quantity > 0)
    .sort((a, b) => b.quantity * (b.sellable === false ? 0 : b.price) - a.quantity * (a.sellable === false ? 0 : a.price) || b.quantity - a.quantity);
  const stockShown = inStock.slice(0, 8);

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
      ${stat({ label: 'Trésorerie', icon: 'coins', value: money(d.balance), sub: ecoDue ? `Dont ${money(ecoDue)} pour l'économie à la prochaine paie` : 'Coffre de la section' })}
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
          <div class="card-b">${stockShown.length ? html`<div class="mini-stock">${join(stockShown, (r) => html`<a href="#/entrepot" title="${r.name} : ${num(r.quantity)} en stock, ${r.sellable === false ? 'ne se revend pas' : `${money(r.price)} l'unité`}">
            ${resArt(r.icon)}<span style="min-width:0"><b>${num(r.quantity)}</b><span>${r.name}</span></span></a>`)}</div>
            ${inStock.length > stockShown.length ? html`<a class="link small mt" style="display:inline-flex" href="#/entrepot">Et ${plural(inStock.length - stockShown.length, 'autre ressource en stock', 'autres ressources en stock')} ${icon('chev-r', 'ico-sm')}</a>` : ''}`
            : emptyState({ icon: 'crate', text: "L'entrepôt est vide pour le moment. Le butin des expéditions y entre à la clôture.", small: true })}</div>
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
    daily: () => openDailyLaunchModal(),
    announce: () => openAnnounceModal({ canPin: d.can_pin ?? isGerance(), onDone: ctx.refresh }),
    'del-post': async (el) => {
      if (!(await confirmBox({ title: "Supprimer l'annonce ?", text: 'Elle disparaîtra pour tout le monde.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => {
        await q(sb.from('posts').delete().eq('id', el.dataset.id));
        await ctx.refresh();
      }, 'Annonce supprimée.');
    },
  });
}
