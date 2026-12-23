// Trésorerie : solde, ventes, salaires, versements à l'économie, grand livre.
import {
  html, join, rpc, bind, money, num, signed, fmtDate, fmtDateTime, plural, toast, busy, openModal, confirmBox,
  TREASURY_KIND, currency,
} from '../core.js';
import { icon, coinsArt, resArt } from '../icons.js';
import { pageHead, emptyState } from '../ui.js';
import { columnChart, wireCharts } from '../charts.js';
import { openSaleModal, discountNote } from './stock.js';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const KIND_BADGE = { vente: 'good', apport: 'good', salaires: 'gold', economie: 'info', depense: 'bad', ajustement: 'plain', annulation: 'warn' };

// Montant signé et coloré, sans signe quand il vaut zéro
const flow = (v) => {
  const n = Number(v) || 0;
  return html`<dd class="${n > 0 ? 'amount-pos' : n < 0 ? 'amount-neg' : ''}">${signed(n)} ${currency()}</dd>`;
};

export function openTreasuryModal(balance, onDone) {
  openModal({
    title: 'Opération de trésorerie',
    icon: 'coins',
    body: html`<div class="form">
      <p class="muted small">Solde actuel : <b>${money(balance)}</b></p>
      <div class="field"><span class="label">Type</span>
        <div class="choice-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <label class="choice"><input type="radio" name="kind" value="economie" checked><span class="c-title">${icon('globe', 'ico-sm')} Versement à l'économie</span><span class="c-sub">L'argent sort vers l'économie du serveur</span></label>
          <label class="choice"><input type="radio" name="kind" value="depense"><span class="c-title">${icon('arrow-up', 'ico-sm')} Dépense</span><span class="c-sub">Achat de matériel, frais</span></label>
          <label class="choice"><input type="radio" name="kind" value="apport"><span class="c-title">${icon('arrow-down', 'ico-sm')} Apport</span><span class="c-sub">Argent reçu hors ventes</span></label>
          <label class="choice"><input type="radio" name="kind" value="ajustement"><span class="c-title">${icon('sliders', 'ico-sm')} Ajustement</span><span class="c-sub">Correction, positive ou négative</span></label>
        </div></div>
      <div class="field"><label for="t-a">Montant</label>
        <div class="input-group"><input class="input num" id="t-a" name="amount" type="number" step="1" inputmode="numeric" required data-num><span class="addon">${currency()}</span></div>
        <span class="hint" data-hint>Pour un ajustement, un montant négatif retire de l'argent.</span></div>
      <div class="field"><label for="t-l">Libellé</label><input class="input" id="t-l" name="label" maxlength="160" placeholder="Ex. Achat de pioches"></div>
    </div>`,
    submit: 'Enregistrer',
    onSubmit: async (f, d) => {
      if (!d.amount) throw new Error('Indique un montant.');
      await rpc('add_treasury_entry', { p_kind: d.kind, p_amount: Math.round(d.amount), p_label: d.label || '' });
      toast('Opération enregistrée.');
      if (onDone) await onDone();
    },
  });
}

export async function render(ctx) {
  const d = await rpc('get_treasury');
  const t = d.totals;
  const rows = d.months.map((m) => {
    const [y, mo] = m.month.split('-').map(Number);
    return { label: MONTHS[mo - 1], full: `${MONTHS[mo - 1]} ${y}`, values: { income: Number(m.income), outcome: Number(m.outcome) } };
  });
  const hasFlow = rows.some((r) => r.values.income || r.values.outcome);
  const freeCash = Math.max(0, Number(d.balance) - Number(d.reserve));

  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'coins',
      eyebrow: 'Finances',
      title: 'Trésorerie',
      desc: "La section vend ses ressources pour payer les salaires. Ce qui reste après la paie est versé à l'économie.",
      actions: html`${d.can_sell ? html`<button class="btn btn-gold" data-act="sell">${icon('receipt')}Nouvelle vente</button>` : ''}
        ${d.can_manage ? html`<a class="btn btn-outline" href="#/gerance/paie">${icon('wallet')}Préparer la paie</a>
          <button class="btn btn-ghost" data-act="op">${icon('coins')}Opération</button>` : ''}`,
    })}
    <div class="grid g-main">
      <section class="vault">
        <div class="lbl">Solde de la section</div>
        <div class="big">${num(d.balance)}<small>${currency()}</small></div>
        <p class="muted mt">${Number(d.reserve) ? `Réserve gardée après chaque paie : ${money(d.reserve)}. Disponible au-delà : ${money(freeCash)}.` : "Aucune réserve : après chaque paie, tout le reste part à l'économie."}</p>
        <dl class="flow">
          <div><dt>Ventes encaissées</dt><dd>${money(t.sales)}</dd></div>
          <div><dt>Salaires versés</dt><dd>${money(t.salaries)}</dd></div>
          <div><dt>Versé à l'économie</dt><dd>${money(t.economy)}</dd></div>
        </dl>
        ${coinsArt()}
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('scale')}Bilan depuis le début</h2></div>
        <div class="card-b"><dl class="kv">
          <dt>Ventes</dt>${flow(t.sales)}
          <dt>Apports</dt>${flow(t.contributions)}
          <dt>Salaires</dt>${flow(-t.salaries)}
          <dt>Économie</dt>${flow(-t.economy)}
          <dt>Dépenses</dt>${flow(-t.expenses)}
          <dt>Ajustements</dt>${flow(t.adjustments)}
        </dl><div class="divider"></div>
        <div class="between"><b>Solde</b><b class="tnum" style="font-size:18px">${money(d.balance)}</b></div></div>
      </section>
    </div>

    <div class="pipeline mt-lg">
      <div class="pipe">${icon('compass')}<b>1. Expéditions</b><span>Le butin entre dans l'entrepôt à la clôture.</span></div>
      <div class="pipe">${icon('receipt')}<b>2. Ventes</b><span>La Gérance et l'intendance vendent les ressources : l'argent arrive ici.</span></div>
      <div class="pipe">${icon('wallet')}<b>3. Paie</b><span>Salaires calculés selon le rang, le coffre et l'avis du chef.</span></div>
      <div class="pipe">${icon('globe')}<b>4. Économie</b><span>Ce qui reste après la paie est versé à l'économie.</span></div>
    </div>

    <section class="card mt-lg">
      <div class="card-h"><h2>${icon('chart')}Entrées et sorties</h2><span class="xsmall faint">6 derniers mois</span></div>
      <div class="card-b">${hasFlow ? columnChart({
        rows,
        series: [{ key: 'income', label: 'Entrées', color: '#c08d2a' }, { key: 'outcome', label: 'Sorties', color: '#6f86e8' }],
        stacked: false, format: (v) => money(v), height: 190, caption: 'Entrées et sorties par mois',
      }) : emptyState({ icon: 'chart', text: 'Le graphique se remplira avec les premières ventes et la première paie.', small: true })}</div>
    </section>

    <div class="grid g-main mt-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('receipt')}Ventes</h2><span class="pill-num">${d.sales.length}</span></div>
        <div class="card-b">${d.sales.length ? html`<ul class="list">${join(d.sales, (s) => html`<li style="align-items:flex-start${s.cancelled_at ? ';opacity:.55' : ''}">
          <div class="grow" style="min-width:0">
            <div class="row-wrap"><b>Vente n°${s.num}</b>${s.buyer ? html`<span class="muted small">à ${s.buyer}</span>` : ''}${s.from_stock === false ? html`<span class="badge info">Hors entrepôt</span>` : ''}${s.cancelled_at ? html`<span class="badge warn">Annulée</span>` : ''}</div>
            <div class="xsmall faint">${fmtDateTime(s.created_at)}${s.seller ? ` · par ${s.seller.display_name}` : ''}${s.note ? ` · ${s.note}` : ''}</div>
            <div class="row-wrap mt" style="margin-top:8px">${join(s.items, (i) => html`<span class="badge plain" style="padding-left:3px">${resArt(i.icon)}${num(i.quantity)} × ${i.name} à ${money(i.unit_price)}</span>`)}</div>
            ${discountNote(s)}
          </div>
          <div class="stack-sm" style="justify-items:end">${s.discount_pct && s.gross ? html`<s class="xsmall faint tnum">${money(s.gross)}</s>` : ''}<span class="pay">${money(s.total)}</span>
            ${d.can_manage && !s.cancelled_at ? html`<button class="btn btn-ghost btn-xs" data-act="cancel-sale" data-id="${s.id}" data-num="${s.num}" data-stock="${s.from_stock === false ? 'no' : 'yes'}">Annuler</button>` : ''}</div>
        </li>`)}</ul>` : emptyState({ icon: 'receipt', title: 'Aucune vente', text: "Les ventes de ressources de l'entrepôt remplissent la trésorerie.", small: true,
          action: d.can_sell ? html`<button class="btn btn-gold btn-sm" data-act="sell">${icon('receipt', 'ico-sm')}Nouvelle vente</button>` : '' })}</div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('wallet')}Paies</h2>${d.can_manage ? html`<a class="link" href="#/gerance/paie">Préparer ${icon('chev-r', 'ico-sm')}</a>` : ''}</div>
        <div class="card-b">${d.payrolls.length ? html`<ul class="list">${join(d.payrolls, (p) => html`<li>
          <div class="grow" style="min-width:0"><b>Paie n°${p.num}</b>${p.label ? html` <span class="muted small">${p.label}</span>` : ''}
            <div class="xsmall faint">${fmtDate(p.created_at)} · ${plural(p.lines, 'membre', 'membres')} · ${p.paid_lines}/${p.lines} remis</div></div>
          <div style="text-align:right"><div class="pay">${money(p.total_salaries)}</div>${Number(p.economy_amount) ? html`<div class="xsmall faint">+ ${money(p.economy_amount)} à l'économie</div>` : ''}</div>
          ${d.can_manage ? html`<a class="btn btn-ghost btn-icon btn-xs" href="#/gerance/paie?paie=${p.id}" aria-label="Détail">${icon('chev-r', 'ico-sm')}</a>` : ''}
        </li>`)}</ul>` : emptyState({ icon: 'wallet', text: "Aucune paie validée pour l'instant.", small: true })}</div>
      </section>
    </div>

    <section class="card mt-lg">
      <div class="card-h"><h2>${icon('book')}Grand livre</h2><span class="xsmall faint">Chaque mouvement d'argent, du plus récent au plus ancien</span></div>
      <div class="card-b">${d.ledger.length ? html`<div class="table-wrap"><table class="table stack">
        <thead><tr><th>Date</th><th>Libellé</th><th>Type</th><th class="num">Montant</th><th>Par</th></tr></thead>
        <tbody>${join(d.ledger, (l) => html`<tr>
          <td class="nowrap faint" data-label="Date">${fmtDateTime(l.created_at)}</td>
          <td class="lead"><b>${l.label || TREASURY_KIND[l.kind]}</b></td>
          <td data-label="Type"><span class="badge ${KIND_BADGE[l.kind] || 'plain'}">${TREASURY_KIND[l.kind] || l.kind}</span></td>
          <td class="num ${Number(l.amount) > 0 ? 'amount-pos' : 'amount-neg'}" data-label="Montant"><b>${signed(l.amount)} ${currency()}</b></td>
          <td data-label="Par">${l.actor ? l.actor.display_name : ''}</td></tr>`)}</tbody></table></div>`
        : emptyState({ icon: 'book', text: 'Le grand livre est vide.', small: true })}</div>
    </section>`);

  wireCharts(ctx.root);
  const refresh = ctx.refresh;
  bind(ctx.root, {
    sell: () => openSaleModal(d.resources, refresh),
    op: () => openTreasuryModal(d.balance, refresh),
    'cancel-sale': async (el) => {
      const ok = await confirmBox({
        title: `Annuler la vente n°${el.dataset.num} ?`,
        text: el.dataset.stock === 'no' ? "Le montant est retiré de la trésorerie. C'était une vente hors entrepôt : le stock ne change pas."
          : "Les ressources reviennent dans l'entrepôt et le montant est retiré de la trésorerie.",
        confirm: 'Annuler la vente', danger: true,
      });
      if (!ok) return;
      await busy(el, async () => { await rpc('cancel_sale', { p_id: el.dataset.id }); await refresh(); }, 'Vente annulée.');
    },
  });
}
