// Statistiques de la section.
import { html, join, rpc, money, num, pct, hours, currency } from '../core.js';
import { icon, resArt } from '../icons.js';
import { pageHead, stat, emptyState, byCategory } from '../ui.js';
import { columnChart, hbarChart, wireCharts } from '../charts.js';

// Couleurs validées (fond #1c1713) : rangs du plus faible au plus fort, puis butin et ventes
const TIER_SERIES = [
  { key: 'mineure', label: 'Mineure', color: '#8f6230' },
  { key: 'majeure', label: 'Majeure', color: '#c2903f' },
  { key: 'legendaire', label: 'Légendaire', color: '#f0c35a' },
];
const MONEY_SERIES = [
  { key: 'loot', label: 'Butin rapporté', color: '#c08d2a' },
  { key: 'sales', label: 'Ventes encaissées', color: '#6f86e8' },
];

const weekLabel = (w) => {
  const d = new Date(`${w}T12:00:00Z`);
  return { label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`, full: `Semaine du ${d.toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long' })}` };
};

export async function render(ctx) {
  const d = await rpc('get_stats');
  const t = d.totals;
  const weeks = d.weeks.map((w) => ({ ...weekLabel(w.week), values: w }));
  const anyExp = d.weeks.some((w) => w.mineure + w.majeure + w.legendaire > 0);
  const anyMoney = d.weeks.some((w) => Number(w.sales) || Number(w.loot));
  const resRows = d.resources.filter((r) => Number(r.revenue) > 0);
  const quietCount = d.resources.filter((r) => !Number(r.looted) && !Number(r.sold) && !Number(r.quantity)).length;
  const branchMax = Math.max(1, ...d.branches.map((b) => Number(b.participations) || 0));
  const out = (Number(t.salaries) || 0) + (Number(t.economy) || 0);
  const share = (v) => (out > 0 ? Math.round((Number(v) / out) * 100) : 0);

  ctx.root.innerHTML = String(html`
    ${pageHead({ icon: 'chart', eyebrow: 'Savoir', title: 'Statistiques', desc: 'Les chiffres de la section depuis son ouverture : expéditions, butin, ventes et salaires.' })}
    <div class="grid g-4">
      ${stat({ label: 'Expéditions menées', icon: 'compass', value: num(t.expeditions), sub: `${num(t.legendary)} légendaire${t.legendary > 1 ? 's' : ''}` })}
      ${stat({ label: 'Coffres ouverts', icon: 'chest', value: num(t.chests), sub: t.expeditions ? `${pct((t.chests / t.expeditions) * 100)} des expéditions` : 'Aucune expédition' })}
      ${stat({ label: 'Heures sur le terrain', icon: 'hourglass', value: hours(t.minutes), sub: 'Durée cumulée des expéditions' })}
      ${stat({ label: 'Énigmes résolues', icon: 'key', value: `${num(t.riddles_solved)} / ${num(t.riddles)}`, sub: `Épreuves réussies : ${num(t.trials_done)} / ${num(t.trials)}` })}
      ${stat({ label: 'Butin rapporté', icon: 'gem', value: money(t.loot_value), sub: 'Valeur au prix actuel' })}
      ${stat({ label: 'Ventes encaissées', icon: 'receipt', value: money(t.sales) })}
      ${stat({ label: 'Salaires versés', icon: 'wallet', value: money(t.salaries), sub: out ? `${pct(share(t.salaries))} de l'argent distribué` : 'Aucune paie validée' })}
      ${stat({ label: "Versé à l'économie", icon: 'globe', value: money(t.economy), sub: out ? `${pct(share(t.economy))} de l'argent distribué` : 'Rien de versé pour le moment' })}
    </div>

    <div class="grid g-2 mt-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('chart')}Expéditions par semaine</h2><span class="xsmall faint">12 semaines</span></div>
        <div class="card-b sparse-x">${anyExp ? columnChart({ rows: weeks, series: TIER_SERIES, stacked: true, height: 190, caption: 'Expéditions terminées par semaine et par rang' })
          : emptyState({ icon: 'chart', text: 'Le graphique se remplira avec les premières expéditions terminées.', small: true })}</div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('coins')}Butin et ventes par semaine</h2><span class="xsmall faint">En ${currency()}</span></div>
        <div class="card-b sparse-x">${anyMoney ? columnChart({ rows: weeks, series: MONEY_SERIES, stacked: false, height: 190, format: money, caption: 'Valeur du butin et ventes par semaine' })
          : emptyState({ icon: 'coins', text: 'Rien de rapporté ni de vendu sur les 12 dernières semaines.', small: true })}</div>
      </section>
    </div>

    <div class="grid g-2 mt-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('receipt')}Recettes par ressource</h2></div>
        <div class="card-b">
          ${resRows.length ? hbarChart({
            rows: resRows.map((r) => ({ label: r.name, icon: resArt(r.icon), parts: [{ value: Number(r.revenue), color: '#c08d2a', label: 'Recettes' }], text: money(r.revenue) })),
            format: money,
          }) : emptyState({ icon: 'receipt', text: 'Aucune vente pour le moment.', small: true })}
          <div class="table-wrap mt-lg"><table class="table">
            <thead><tr><th>Ressource</th><th class="num">Rapporté</th><th class="num">Vendu</th><th class="num">En stock</th><th class="num">Prix</th></tr></thead>
            ${join(byCategory(d.resources), (g) => html`<tbody>
              <tr class="group-row"><th colspan="5">${resArt(g.art)}${g.label}</th></tr>
              ${join(g.list, (r) => {
                const quiet = !Number(r.looted) && !Number(r.sold) && !Number(r.quantity);
                return html`<tr${quiet ? html` data-quiet hidden` : ''}><td><span class="row">${resArt(r.icon)}<b>${r.name}</b></span></td>
                  <td class="num">${num(r.looted)}</td><td class="num">${num(r.sold)}</td><td class="num">${num(r.quantity)}</td><td class="num">${r.sellable === false ? html`<span class="faint">Non revendu</span>` : money(r.price)}</td></tr>`;
              })}
            </tbody>`)}
          </table></div>
          ${quietCount ? html`<div class="center mt"><button type="button" class="btn btn-ghost btn-sm btn-wrap" data-show-quiet>${icon('chev-d', 'ico-sm')}Afficher les ${quietCount} ressources jamais rapportées ni vendues</button></div>` : ''}
        </div>
      </section>
      <div class="stack-lg">
        <section class="card">
          <div class="card-h"><h2>${icon('users')}Participation par branche</h2><span class="xsmall faint">90 jours</span></div>
          <div class="card-b">${hbarChart({
            rows: d.branches.map((b) => ({
              label: b.name,
              icon: html`<i class="gem" style="--c:${b.color}"></i>`,
              parts: [{ value: Number(b.participations), color: b.color, label: 'Sorties' }],
              text: `${num(b.participations)} · ${num(b.members)} memb.`,
            })),
            max: branchMax,
          })}
          <p class="xsmall faint mt">Sorties des membres de chaque branche (absences exclues) · nombre de membres actifs.</p></div>
        </section>
        <section class="card">
          <div class="card-h"><h2>${icon('scale')}Où va l'argent</h2></div>
          <div class="card-b stack">
            <dl class="kv">
              <dt>Ventes encaissées</dt><dd>${money(t.sales)}</dd>
              <dt>Salaires versés</dt><dd>${money(t.salaries)}</dd>
              <dt>Versé à l'économie</dt><dd>${money(t.economy)}</dd>
            </dl>
            ${out ? html`<div class="stack-sm">
              <div class="between small"><span class="muted">Part des salaires</span><b class="tnum">${pct(share(t.salaries))}</b></div>
              <div class="meter"><i style="width:${share(t.salaries)}%"></i></div>
              <div class="between small"><span class="muted">Part de l'économie</span><b class="tnum">${pct(share(t.economy))}</b></div>
              <div class="meter"><i style="width:${share(t.economy)}%"></i></div>
            </div>` : html`<p class="small faint">Les parts s'afficheront après la première paie.</p>`}
            <p class="xsmall faint">Après chaque paie, la caisse garde la réserve fixée par la Gérance et le surplus part à l'économie.</p>
          </div>
        </section>
      </div>
    </div>`);
  wireCharts(ctx.root);
  const more = ctx.root.querySelector('[data-show-quiet]');
  if (more) {
    more.addEventListener('click', () => {
      ctx.root.querySelectorAll('tr[data-quiet]').forEach((tr) => { tr.hidden = false; });
      more.parentElement.remove();
    });
  }
}
