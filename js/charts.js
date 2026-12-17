// Graphiques en HTML : colonnes (empilées ou groupées) et barres horizontales.
// Une infobulle au survol, une légende dès deux séries, et le tableau des données.
import { html, join, num } from './core.js';
import { icon } from './icons.js';

function niceStep(max, target = 4) {
  if (max <= 0) return 1;
  const rough = max / target;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const n = rough / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return Math.max(1, m * pow);
}

function compact(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`;
  if (a >= 1e4) return `${(n / 1e3).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} k`;
  return num(n);
}

const legend = (series) => (series.length < 2 ? '' : html`<div class="legend">${join(series, (s) =>
  html`<span><i style="background:${s.color}"></i>${s.label}</span>`)}</div>`);

function twin(rows, series, format, caption) {
  return html`<details class="data-twin"><summary>${icon('list', 'ico-sm')}Voir les données</summary>
    <div class="table-wrap"><table class="table"><caption class="sr-only">${caption || 'Données du graphique'}</caption>
      <thead><tr><th>Période</th>${join(series, (s) => html`<th class="num">${s.label}</th>`)}</tr></thead>
      <tbody>${join(rows, (r) => html`<tr><td>${r.full || r.label}</td>${join(series, (s) => html`<td class="num">${format(r.values[s.key] || 0)}</td>`)}</tr>`)}</tbody>
    </table></div></details>`;
}

/**
 * rows : [{ label, full, values: { cle: nombre } }]
 * series : [{ key, label, color }]
 */
export function columnChart({ rows, series, stacked = true, format = num, height = 200, caption }) {
  const totals = rows.map((r) => (stacked
    ? series.reduce((a, s) => a + Math.max(0, Number(r.values[s.key]) || 0), 0)
    : Math.max(0, ...series.map((s) => Number(r.values[s.key]) || 0))));
  const max = Math.max(0, ...totals);
  const step = niceStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);

  const col = (r, i) => {
    const tip = html`<b>${r.full || r.label}</b>${join(series, (s) => html`<div class="r"><span><i style="background:${s.color}"></i>${s.label}</span><em>${format(r.values[s.key] || 0)}</em></div>`)}${
      stacked && series.length > 1 ? html`<div class="r" style="margin-top:4px"><span>Total</span><em>${format(totals[i])}</em></div>` : ''}`;
    const bars = stacked
      ? html`<div class="chart-bar">${join(series, (s) => {
        const v = Math.max(0, Number(r.values[s.key]) || 0);
        return v ? html`<div class="chart-seg" style="height:${((v / top) * height).toFixed(1)}px;background:${s.color}"></div>` : '';
      })}</div>`
      : join(series, (s) => {
        const v = Math.max(0, Number(r.values[s.key]) || 0);
        return html`<div class="chart-bar group">${v ? html`<div class="chart-seg" style="height:${((v / top) * height).toFixed(1)}px;background:${s.color};border-radius:4px 4px 0 0"></div>` : ''}</div>`;
      });
    return html`<div class="chart-col" data-tipcol tabindex="0">${bars}<template>${tip}</template></div>`;
  };

  return html`<div class="chart" data-chart>
    ${legend(series)}
    <div class="chart-plot">
      <div class="chart-y" style="height:${height}px">${join(ticks, (t) => html`<span style="bottom:${((t / top) * height).toFixed(1)}px">${compact(t)}</span>`)}</div>
      <div class="chart-area" style="height:${height}px">
        ${join(ticks.slice(1), (t) => html`<div class="chart-grid" style="bottom:${((t / top) * height).toFixed(1)}px"></div>`)}
        <div class="chart-cols">${join(rows, col)}</div>
      </div>
    </div>
    <div class="chart-x">${join(rows, (r) => html`<span>${r.label}</span>`)}</div>
    <div class="chart-tip" hidden></div>
    ${twin(rows, series, format, caption)}
  </div>`;
}

/** rows : [{ label, icon (html), parts: [{ value, color, label }], text }] */
export function hbarChart({ rows, format = num, series, max: forcedMax }) {
  const totals = rows.map((r) => r.parts.reduce((a, p) => a + Math.max(0, Number(p.value) || 0), 0));
  const max = forcedMax || Math.max(1, ...totals);
  return html`<div class="chart" data-chart>
    ${series ? legend(series) : ''}
    <div class="hbars">${join(rows, (r, i) => html`<div class="hbar" data-tipcol tabindex="0">
      <span class="name">${r.icon || ''}<span>${r.label}</span></span>
      <span class="track">${join(r.parts, (p) => {
        const v = Math.max(0, Number(p.value) || 0);
        return v ? html`<span class="fill" style="width:${((v / max) * 100).toFixed(2)}%;background:${p.color}"></span>` : '';
      })}</span>
      <span class="v">${r.text != null ? r.text : format(totals[i])}</span>
      <template><b>${r.label}</b>${join(r.parts, (p) => html`<div class="r"><span><i style="background:${p.color}"></i>${p.label || ''}</span><em>${format(p.value || 0)}</em></div>`)}</template>
    </div>`)}</div>
    <div class="chart-tip" hidden></div>
  </div>`;
}

// Infobulles : une seule délégation pour toute la page
export function wireCharts(root) {
  const show = (cell) => {
    const chart = cell.closest('[data-chart]');
    const tip = chart && chart.querySelector('.chart-tip');
    const tpl = cell.querySelector('template');
    if (!tip || !tpl) return;
    tip.innerHTML = tpl.innerHTML;
    tip.hidden = false;
    const cr = chart.getBoundingClientRect();
    const r = cell.getBoundingClientRect();
    const bar = cell.querySelector('.chart-bar, .track');
    const br = bar ? bar.getBoundingClientRect() : r;
    let x = r.left + r.width / 2 - cr.left;
    const y = Math.min(br.top, r.top + r.height / 2) - cr.top;
    const w = tip.offsetWidth;
    x = Math.max(w / 2 + 4, Math.min(cr.width - w / 2 - 4, x));
    tip.style.left = `${x}px`;
    tip.style.top = `${Math.max(y, tip.offsetHeight + 12)}px`;
  };
  const hide = (cell) => {
    const chart = cell.closest('[data-chart]');
    const tip = chart && chart.querySelector('.chart-tip');
    if (tip) tip.hidden = true;
  };
  root.addEventListener('mouseover', (e) => {
    const c = e.target.closest('[data-tipcol]');
    if (c && root.contains(c)) show(c);
  });
  root.addEventListener('mouseout', (e) => {
    const c = e.target.closest('[data-tipcol]');
    if (c && !c.contains(e.relatedTarget)) hide(c);
  });
  root.addEventListener('focusin', (e) => {
    const c = e.target.closest('[data-tipcol]');
    if (c) show(c);
  });
  root.addEventListener('focusout', (e) => {
    const c = e.target.closest('[data-tipcol]');
    if (c) hide(c);
  });
}
