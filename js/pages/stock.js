// Entrepôt : stock des ressources, ventes, mouvements, demandes à l'entrepôt.
import {
  html, join, attr, rpc, q, sb, bind, money, num, signed, fmtDateTime, fmtRel, plural, toast, busy, openModal,
  confirmBox, currency, MOVE_KIND, REQUEST_STATUS, isGerance,
} from '../core.js';
import { icon, resArt } from '../icons.js';
import {
  pageHead, stat, emptyState, RES_CATS, resCat, lowAlertOn, unitLabel, resHay, matcher, byCategory, planInfo, planTierTag,
  planBoard, resOptions, resSearch, wireResSearch, normText, catLabel,
} from '../ui.js';

// ───────── Vente (réutilisée par la trésorerie) ─────────
// Remise accordée sur une vente : la base applique le même taux et le même arrondi
export const DISCOUNT = 10;
export const discounted = (t) => Math.round((Number(t) || 0) * (100 - DISCOUNT) / 100);

// Raison de la remise, sous les ressources d'une vente
export const discountNote = (s) => (s.discount_pct
  ? html`<div class="disc-note">${icon('tag', 'ico-sm')}<span><b>Remise de ${s.discount_pct} %</b>${s.gross ? html` (${money(Number(s.gross) - Number(s.total))} en moins)` : ''} : ${s.discount_reason || 'raison non précisée'}</span></div>`
  : '');

// Montant d'une vente : avec une remise, le prix d'avant est barré au-dessus
export const saleAmount = (s, cls) => (s.discount_pct && s.gross
  ? html`<span class="sale-amount"><s class="tnum">${money(s.gross)}</s><b class="${cls}">${money(s.total)}</b></span>`
  : html`<b class="${cls}">${money(s.total)}</b>`);

export function openSaleModal(resources, onDone, preset) {
  // Les ressources qui ne se revendent pas (le Sac de voleur) ne sont pas proposées
  const res = (resources || []).filter((r) => r.active !== false && r.sellable !== false);
  const opts = (sel) => resOptions(res, {
    selected: sel,
    label: (r) => `${r.name} (${num(r.quantity)} en stock)`,
    extra: (r) => html` data-price="${r.price}" data-qty="${r.quantity}"`,
  });
  const line = (rid) => {
    const r = res.find((x) => x.id === rid) || res[0];
    return html`<div class="cart-line" data-line>
      <select class="select input-sm" name="res" aria-label="Ressource">${opts(r && r.id)}</select>
      <input class="input input-sm num" name="qty" type="number" min="1" inputmode="numeric" value="1" aria-label="Quantité">
      <input class="input input-sm num price-cell" name="price" type="number" min="0" inputmode="numeric" value="${r ? r.price : 0}" aria-label="Prix unitaire">
      <span class="sub tnum" data-sub>0</span>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" data-del-line aria-label="Retirer la ligne">${icon('x', 'ico-sm')}</button>
    </div>`;
  };
  openModal({
    title: 'Enregistrer une vente',
    icon: 'receipt',
    xwide: true,
    body: html`<div class="form">
      <p class="muted small">La vente retire les ressources de l'entrepôt et ajoute le montant à la trésorerie. C'est cet argent qui paie les salaires.</p>
      <div class="stack-sm">
        <div class="cart-line cart-head"><span>Ressource</span><span class="right">Quantité</span><span class="right price-cell">Prix unitaire</span><span class="right">Sous-total</span><span></span></div>
        <div class="stack-sm" data-lines>${line(preset)}</div>
        <div><button type="button" class="btn btn-ghost btn-sm" data-add-line>${icon('plus', 'ico-sm')}Ajouter une ressource</button>
          <button type="button" class="btn btn-ghost btn-sm" data-sell-all>${icon('crate', 'ico-sm')}Tout le stock</button></div>
      </div>
      <div class="form-row">
        <div class="field"><label for="s-b">Acheteur</label><input class="input" id="s-b" name="buyer" maxlength="80" placeholder="Marchand, village, joueur…"></div>
        <div class="field"><label for="s-n">Note</label><input class="input" id="s-n" name="note" maxlength="500" placeholder="Facultatif"></div>
      </div>
      <label class="check"><input type="checkbox" name="outside"><span><b>Vente hors entrepôt</b><br>Les ressources ont été vendues en jeu sans passer par le stock du site : la vente est notée et l'argent entre en trésorerie, le stock ne bouge pas.</span></label>
      <label class="check"><input type="checkbox" name="discount" data-discount><span><b>Remise de ${DISCOUNT} %</b><br>L'acheteur paie ${DISCOUNT} % de moins sur toute la vente. La raison est obligatoire, elle reste écrite dans la liste des ventes.</span></label>
      <div class="field disc-reason" data-reason hidden><label for="s-r">Raison de la remise</label>
        <input class="input" id="s-r" name="discount_reason" maxlength="200" placeholder="Ex. allié de la section, gros achat, client fidèle" disabled></div>
      <div class="cart-total"><span class="muted">Total de la vente</span>
        <span class="cart-amounts"><s class="tnum" data-gross hidden>0</s><b data-total>0</b></span></div>
      <p class="xsmall gold right" data-disc-line hidden></p>
    </div>`,
    submit: 'Valider la vente',
    onMount: (dlg) => {
      const lines = dlg.querySelector('[data-lines]');
      const disc = dlg.querySelector('[data-discount]');
      const reason = dlg.querySelector('[data-reason]');
      const recalc = () => {
        let t = 0;
        lines.querySelectorAll('[data-line]').forEach((l) => {
          const sub = (Number(l.querySelector('[name=qty]').value) || 0) * (Number(l.querySelector('[name=price]').value) || 0);
          l.querySelector('[data-sub]').textContent = num(sub);
          t += sub;
        });
        const net = disc.checked ? discounted(t) : t;
        const gross = dlg.querySelector('[data-gross]');
        gross.hidden = !disc.checked;
        gross.textContent = money(t);
        dlg.querySelector('[data-total]').textContent = money(net);
        const dl = dlg.querySelector('[data-disc-line]');
        dl.hidden = !disc.checked;
        dl.textContent = `Remise de ${DISCOUNT} % : ${money(t - net)} en moins`;
      };
      dlg.addEventListener('input', recalc);
      dlg.addEventListener('change', (e) => {
        if (e.target === disc) {
          const inp = reason.querySelector('input');
          reason.hidden = !disc.checked;
          inp.disabled = !disc.checked;
          inp.required = disc.checked;
          if (disc.checked) inp.focus();
          recalc();
        }
        if (e.target.name === 'res') {
          const o = e.target.selectedOptions[0];
          e.target.closest('[data-line]').querySelector('[name=price]').value = o.dataset.price;
          recalc();
        }
      });
      dlg.addEventListener('click', (e) => {
        if (e.target.closest('[data-add-line]')) {
          const used = new Set([...lines.querySelectorAll('[name=res]')].map((s) => s.value));
          const next = res.find((r) => !used.has(r.id) && r.quantity > 0) || res.find((r) => !used.has(r.id));
          lines.insertAdjacentHTML('beforeend', String(line(next && next.id)));
          recalc();
        }
        if (e.target.closest('[data-sell-all]')) {
          lines.innerHTML = res.filter((r) => r.quantity > 0).map((r) => String(line(r.id))).join('');
          lines.querySelectorAll('[data-line]').forEach((l) => {
            const o = l.querySelector('[name=res]').selectedOptions[0];
            l.querySelector('[name=qty]').value = o.dataset.qty;
          });
          if (!lines.children.length) lines.innerHTML = String(line());
          recalc();
        }
        const del = e.target.closest('[data-del-line]');
        if (del && lines.children.length > 1) { del.closest('[data-line]').remove(); recalc(); }
      });
      recalc();
    },
    onSubmit: async (form, d) => {
      const items = [...form.querySelectorAll('[data-line]')].map((l) => ({
        resource_id: l.querySelector('[name=res]').value,
        quantity: Math.round(Number(l.querySelector('[name=qty]').value) || 0),
        unit_price: Math.max(0, Math.round(Number(l.querySelector('[name=price]').value) || 0)),
      })).filter((x) => x.resource_id && x.quantity > 0);
      if (!items.length) throw new Error('Ajoute au moins une ressource avec une quantité.');
      const fromStock = !d.outside;
      if (fromStock) {
        const wanted = {};
        items.forEach((x) => { wanted[x.resource_id] = (wanted[x.resource_id] || 0) + x.quantity; });
        for (const [rid, n] of Object.entries(wanted)) {
          const r = res.find((x) => x.id === rid);
          if (r && n > r.quantity) throw new Error(`Stock insuffisant pour ${r.name} : ${num(r.quantity)} en stock. Coche « Vente hors entrepôt » si ces ressources ne sont pas passées par le stock du site.`);
        }
      }
      const args = { p_items: items, p_buyer: d.buyer || '', p_note: d.note || '', p_from_stock: fromStock };
      let total = items.reduce((a, x) => a + x.quantity * x.unit_price, 0);
      if (d.discount) {
        const why = String(d.discount_reason || '').trim();
        if (why.length < 2) throw new Error(`Indique la raison de la remise de ${DISCOUNT} %.`);
        // Envoyée seulement quand la case est cochée : sans remise, l'appel reste celui d'avant
        args.p_discount = true;
        args.p_discount_reason = why;
        total = discounted(total);
      }
      await rpc('record_sale', args);
      toast(`Vente enregistrée : ${money(total)} ajoutés à la trésorerie.`);
      if (onDone) await onDone();
    },
  });
}

export function openMoveModal(resources, onDone, preset) {
  const res = resources || [];
  openModal({
    title: 'Mouvement de stock',
    icon: 'crate',
    body: html`<div class="form">
      <div class="field"><label for="m-r">Ressource</label><select class="select" id="m-r" name="res">${resOptions(res, { selected: preset, label: (r) => `${r.name} (${num(r.quantity)} en stock)` })}</select></div>
      <div class="field"><span class="label">Type</span>
        <div class="choice-grid">
          <label class="choice"><input type="radio" name="kind" value="depot" checked><span class="c-title">${icon('arrow-down', 'ico-sm')} Dépôt</span><span class="c-sub">Entrée hors expédition</span></label>
          <label class="choice"><input type="radio" name="kind" value="retrait"><span class="c-title">${icon('arrow-up', 'ico-sm')} Retrait</span><span class="c-sub">Matériel, besoin de la section</span></label>
          <label class="choice"><input type="radio" name="kind" value="ajustement"><span class="c-title">${icon('sliders', 'ico-sm')} Inventaire</span><span class="c-sub">Corriger la quantité exacte</span></label>
        </div></div>
      <div class="field"><label for="m-q" data-qlabel>Quantité</label><input class="input num" id="m-q" name="qty" type="number" min="0" inputmode="numeric" required data-num></div>
      <div class="field"><label for="m-n">Motif</label><input class="input" id="m-n" name="note" maxlength="300" placeholder="Ex. matériel pour l'expédition n°12"></div>
    </div>`,
    submit: 'Enregistrer',
    onMount: (dlg) => {
      const lbl = dlg.querySelector('[data-qlabel]');
      dlg.addEventListener('change', () => {
        const k = dlg.querySelector('[name=kind]:checked').value;
        lbl.textContent = k === 'ajustement' ? "Quantité réelle comptée dans l'entrepôt" : 'Quantité';
      });
    },
    onSubmit: async (f, d) => {
      const r = res.find((x) => x.id === d.res);
      if (!r) throw new Error('Choisis une ressource.');
      if (d.qty == null || Number.isNaN(d.qty) || d.qty < 0) throw new Error('Indique une quantité.');
      let delta = Math.round(d.qty);
      if (d.kind === 'ajustement') delta = Math.round(d.qty) - r.quantity;
      if (!delta) throw new Error(d.kind === 'ajustement' ? 'La quantité est déjà juste : rien à corriger.' : 'Indique une quantité.');
      if (d.kind === 'retrait' && delta > r.quantity) throw new Error(`Il ne reste que ${num(r.quantity)} × ${r.name}.`);
      await rpc('stock_move', { p_resource: r.id, p_delta: delta, p_kind: d.kind, p_note: d.note || '' });
      toast('Mouvement enregistré.');
      if (onDone) await onDone();
    },
  });
}

// ───────── Prix de vente (la Gérance et l'intendance) ─────────
export function openPricesModal(resources, onDone) {
  const res = (resources || []).filter((r) => r.active !== false && r.sellable !== false);
  openModal({
    title: 'Prix de vente des ressources',
    icon: 'coins',
    wide: true,
    body: html`<div class="form">
      <p class="muted small">Le prix sert à estimer la valeur du butin et du stock, et pré-remplit les ventes. Les ventes déjà faites gardent leur prix.</p>
      ${resSearch()}
      ${join(byCategory(res), (g) => html`<div class="price-group" data-group>
        <div class="kicker-line"><h2>${resArt(g.art, 'res-art kicker-art')}${g.label}</h2></div>
        <div class="stack-sm">${join(g.list, (r) => html`<div class="price-line" data-hay="${resHay(r)}">${resArt(r.icon)}
          <div class="meta grow"><b>${r.name}</b><small>${num(r.quantity)} en stock · valeur <span class="tnum" data-val="${r.id}">${money(r.quantity * r.price)}</span></small></div>
          <div class="input-group"><input class="input input-sm num" type="number" min="0" step="1" inputmode="numeric" required name="price_${r.id}" value="${r.price}" data-qty="${r.quantity}" data-rid="${r.id}" data-old="${r.price}" aria-label="Prix de ${r.name}"><span class="addon">${currency()}</span></div>
        </div>`)}</div>
      </div>`)}
      <p class="small faint center" data-res-none hidden>Aucune ressource ne correspond à ta recherche.</p>
      <div class="cart-total mt"><span class="muted">Valeur du stock avec ces prix</span><b data-stock-total>0</b></div>
    </div>`,
    submit: 'Enregistrer les prix',
    onMount: (dlg) => {
      const upd = () => {
        let t = 0;
        dlg.querySelectorAll('[data-rid]').forEach((i) => {
          const v = (Number(i.value) || 0) * Number(i.dataset.qty);
          t += v;
          dlg.querySelector(`[data-val="${i.dataset.rid}"]`).textContent = money(v);
          i.classList.toggle('changed', String(Math.round(Number(i.value) || 0)) !== i.dataset.old);
        });
        dlg.querySelector('[data-stock-total]').textContent = money(t);
      };
      dlg.addEventListener('input', (e) => { if (!e.target.matches('[data-res-q]')) upd(); });
      wireResSearch(dlg);
      upd();
    },
    onSubmit: async (form) => {
      const changes = [...form.querySelectorAll('[data-rid]')].map((i) => ({ id: i.dataset.rid, price: Math.round(Number(i.value)), old: Number(i.dataset.old) }));
      if (changes.some((c) => !Number.isFinite(c.price) || c.price < 0)) throw new Error('Chaque prix doit être un nombre positif ou nul.');
      const list = changes.filter((c) => c.price !== c.old).map(({ id, price }) => ({ id, price }));
      if (!list.length) { toast('Aucun prix modifié.', 'info'); return; }
      const n = await rpc('set_prices', { p_prices: list });
      toast(n > 1 ? `${n} prix mis à jour.` : 'Prix mis à jour.');
      if (onDone) await onDone();
    },
  });
}

export function openRequestModal(resources, onDone, preset) {
  openModal({
    title: "Demande à l'entrepôt",
    icon: 'inbox',
    body: html`<div class="form">
      <p class="muted small">La Gérance et l'intendance reçoivent ta demande et te répondent ici. Elles peuvent sortir les ressources de l'entrepôt pour toi.</p>
      <div class="field"><label for="q-t">Objet</label><input class="input" id="q-t" name="title" maxlength="140" required placeholder="Ex. Bois pour réparer le camp"></div>
      <div class="form-row">
        <div class="field"><label for="q-r">Ressource (facultatif)</label><select class="select" id="q-r" name="res"><option value="">Aucune en particulier</option>${resOptions(resources || [], { selected: preset })}</select></div>
        <div class="field"><label for="q-q">Quantité</label><input class="input num" id="q-q" name="qty" type="number" min="1" inputmode="numeric" data-num></div>
      </div>
      <div class="field"><label for="q-d">Détails</label><textarea class="textarea" id="q-d" name="details" maxlength="2000" placeholder="Pour quoi, pour quand…"></textarea></div>
    </div>`,
    submit: 'Envoyer la demande',
    onSubmit: async (f, d) => {
      if (!d.title || d.title.length < 2) throw new Error("Indique l'objet de la demande.");
      await q(sb.from('supply_requests').insert({
        title: d.title, details: d.details || '', resource_id: d.res || null, quantity: d.qty ? Math.round(d.qty) : null,
      }));
      toast("Demande envoyée à l'intendance.");
      if (onDone) await onDone();
    },
  });
}

export function openHandleModal(r, onDone) {
  openModal({
    title: `Demande : ${r.title}`,
    icon: 'inbox',
    body: html`<div class="form">
      <div class="notice">${icon('user')}<div><b>${r.requester ? r.requester.display_name : 'Membre'}</b> ${r.resource ? html`demande <b>${r.quantity ? `${num(r.quantity)} × ` : ''}${r.resource}</b>` : 'a fait une demande'} ${fmtRel(r.created_at)}.${r.details ? html`<br><span class="pre">${r.details}</span>` : ''}</div></div>
      <div class="field"><label for="h-s">Statut</label><select class="select" id="h-s" name="status">${join(Object.entries(REQUEST_STATUS), ([k, l]) => html`<option value="${k}"${attr(k === (r.status === 'ouverte' ? 'en_cours' : r.status), 'selected')}>${l}</option>`)}</select></div>
      ${r.resource_id && r.quantity ? html`<label class="check"><input type="checkbox" name="withdraw" checked><span><b>Sortir ${num(r.quantity)} × ${r.resource} de l'entrepôt</b> si la demande passe à « Livrée ».</span></label>` : ''}
      <div class="field"><label for="h-r">Réponse</label><textarea class="textarea" id="h-r" name="response" maxlength="1000" placeholder="Visible par la personne">${r.response || ''}</textarea></div>
    </div>`,
    submit: 'Enregistrer',
    onSubmit: async (f, d) => {
      await rpc('handle_supply_request', { p_id: r.id, p_status: d.status, p_response: d.response || '', p_withdraw: !!d.withdraw });
      toast('Demande mise à jour : la personne est prévenue.');
      if (onDone) await onDone();
    },
  });
}

export function requestRow(r, canManage) {
  const cls = r.status === 'livree' ? 'good' : r.status === 'refusee' ? 'bad' : r.status === 'en_cours' ? 'warn' : 'info';
  return html`<li style="align-items:flex-start">
    ${r.icon ? resArt(r.icon) : html`<span class="n-ico" style="width:36px;height:36px;display:grid;place-items:center;color:var(--gold)">${icon('inbox')}</span>`}
    <div class="grow" style="min-width:0">
      <b>${r.title}</b>
      <div class="xsmall faint">${r.requester ? r.requester.display_name : 'Membre'} · ${fmtRel(r.created_at)}${r.resource ? ` · ${r.quantity ? `${num(r.quantity)} × ` : ''}${r.resource}` : ''}</div>
      ${r.details ? html`<p class="small muted pre" style="margin-top:4px">${r.details}</p>` : ''}
      ${r.response ? html`<p class="small" style="margin-top:6px"><span class="gold">Réponse :</span> ${r.response}</p>` : ''}
    </div>
    <div class="stack-sm" style="justify-items:end">
      <span class="badge ${cls}">${REQUEST_STATUS[r.status]}</span>
      <div class="row" style="gap:4px;flex-wrap:nowrap">
        ${canManage && ['ouverte', 'en_cours'].includes(r.status) ? html`<button class="btn btn-outline btn-xs" data-act="handle" data-id="${r.id}">Traiter</button>` : ''}
        ${(r.mine && r.status === 'ouverte') || isGerance() ? html`<button class="btn btn-ghost btn-xs" data-act="req-del" data-id="${r.id}" title="Supprimer la demande" aria-label="Supprimer la demande">${icon('trash', 'ico-sm')}</button>` : ''}
      </div>
    </div>
  </li>`;
}

// ───────── Rangement de l'entrepôt ─────────
// Recherche, catégorie et « en stock seulement » restent d'un affichage à l'autre de la page.
const view = { q: '', cat: 'all', stocked: false };
const SHELF_KEY = 'arch.entrepot.replie';
const closedShelves = () => { try { return new Set(JSON.parse(localStorage.getItem(SHELF_KEY) || '[]')); } catch { return new Set(); } };
const saveClosed = (set) => { try { localStorage.setItem(SHELF_KEY, JSON.stringify([...set])); } catch { /* stockage indisponible */ } };

const isLow = (r, alert) => r.active && lowAlertOn(r) && r.quantity <= alert;

function tile(r, alert) {
  const low = isLow(r, alert);
  return html`<button type="button" class="rtile${low ? ' low' : ''}${r.quantity ? '' : ' zero'}${r.active ? '' : ' inactive'}" data-act="res" data-id="${r.id}" data-hay="${resHay(r)}" data-qty="${r.quantity}" aria-label="${r.name} : ${num(r.quantity)} ${unitLabel(r, r.quantity)}">
    ${resArt(r.icon)}
    <span class="rt-name">${r.name}</span>
    <span class="rt-qty"><b class="tnum">${num(r.quantity)}</b><small>${unitLabel(r, r.quantity)}</small>
      ${low ? html`<span class="rt-flag">${r.quantity ? 'Stock bas' : 'Épuisé'}</span>` : ''}${r.active ? '' : html`<span class="rt-flag off">Désactivée</span>`}</span>
    <span class="rt-sub">${r.sellable === false ? 'Ne se revend pas' : html`${money(r.price)} <i>l'unité</i>`}</span>
  </button>`;
}

// Armoire à plans : pièces en lignes, tiers en colonnes
function planGrid(board) {
  return html`<div class="plan-wrap"><table class="plan-grid">
    <thead><tr><th scope="col"><span class="sr-only">Pièce</span></th>${join(board.tiers, (t) => html`<th scope="col">${planTierTag(t)}</th>`)}<th scope="col" class="pg-total">Total</th></tr></thead>
    <tbody>${join(board.rows, (row) => {
      const total = [...row.cells.values()].reduce((a, r) => a + Number(r.quantity || 0), 0);
      return html`<tr data-prow>
        <th scope="row"><span class="pg-piece">${resArt(row.icon)}<span>${row.label}</span></span></th>
        ${join(board.tiers, (t) => {
          const r = row.cells.get(t);
          return r
            ? html`<td><button type="button" class="pcell${r.quantity ? ' has' : ''}${r.active ? '' : ' inactive'}" data-act="res" data-id="${r.id}" data-hay="${resHay(r)}" data-qty="${r.quantity}" title="${r.name}" aria-label="${r.name} : ${num(r.quantity)}"><b class="tnum">${num(r.quantity)}</b><small>${r.sellable === false ? 'Non revendu' : money(r.price)}</small></button></td>`
            : html`<td><span class="pcell none"><span class="sr-only">Pas de plan ${row.label} T${t}</span></span></td>`;
        })}
        <td class="pg-total tnum">${num(total)}</td>
      </tr>`;
    })}</tbody></table></div>`;
}

function shelf(g, alert, closed) {
  const units = g.list.reduce((a, r) => a + Number(r.quantity || 0), 0);
  const value = g.list.reduce((a, r) => a + (r.sellable === false ? 0 : Number(r.value || 0)), 0);
  const board = g.id === 'plans' ? planBoard(g.list) : null;
  const loose = board ? board.others : g.list;
  return html`<section class="card shelf${closed ? ' closed' : ''}" data-shelf="${g.id}">
    <button type="button" class="shelf-h" data-act="shelf" aria-expanded="${closed ? 'false' : 'true'}">
      <span class="shelf-art">${resArt(g.art)}</span>
      <span class="shelf-t"><b>${g.label}</b><small>${plural(g.list.length, 'ressource', 'ressources')} · ${plural(units, 'unité', 'unités')}${value ? ` · ${money(value)}` : ''}</small></span>
      <span class="shelf-n tnum" data-shelf-n>${g.list.length}</span>
      ${icon('chev-d', 'ico shelf-chev')}
    </button>
    <div class="shelf-b">
      ${board && board.rows.length ? planGrid(board) : ''}
      ${loose.length ? html`<div class="tiles${board && board.rows.length ? ' mt' : ''}">${join(loose, (r) => tile(r, alert))}</div>` : ''}
    </div>
  </section>`;
}

// Fiche d'une ressource : chiffres, derniers mouvements et actions
function openResSheet(r, d, can, refresh, activeRes) {
  const plan = planInfo(r);
  const low = isLow(r, d.alert);
  const moves = d.movements.filter((m) => (m.resource_id ? m.resource_id === r.id : m.resource === r.name)).slice(0, 6);
  const sellOk = can && r.active && r.sellable !== false;
  openModal({
    title: r.name,
    icon: 'crate',
    body: html`<div class="res-sheet">
      <div class="rs-head">${resArt(r.icon, 'res-art rs-art')}
        <div class="rs-main">
          <div class="row-wrap">${resArt(RES_CATS.find((c) => c.id === resCat(r)).art, 'res-art rs-cat')}<span class="badge plain">${catLabel(resCat(r))}</span>${plan ? planTierTag(plan.tier) : ''}
            ${low ? html`<span class="badge warn">${icon('alert', 'ico-sm')}${r.quantity ? 'Stock bas' : 'Épuisé'}</span>` : ''}${r.active ? '' : html`<span class="badge plain">Désactivée</span>`}</div>
          <div class="rs-qty"><b class="tnum">${num(r.quantity)}</b><span>${unitLabel(r, r.quantity)} en stock</span></div>
          <div class="small muted">${r.sellable === false ? 'Ne se revend pas' : html`${money(r.price)} l'unité · valeur du stock <b class="tnum">${money(r.value)}</b>`}</div>
        </div>
      </div>
      ${r.description ? html`<p class="small muted pre">${r.description}</p>` : ''}
      <dl class="facts rs-facts">
        <div><dt>Rapporté (total)</dt><dd>${num(r.looted)}</dd></div>
        <div><dt>Vendu (total)</dt><dd>${r.sellable === false ? '·' : num(r.sold)}</dd></div>
        <div><dt>Entrées sur 30 jours</dt><dd class="${Number(r.in_30) ? 'amount-pos' : ''}">${signed(r.in_30)}</dd></div>
        <div><dt>Sorties sur 30 jours</dt><dd class="${Number(r.out_30) ? 'amount-neg' : ''}">${Number(r.out_30) ? signed(-r.out_30) : '0'}</dd></div>
      </dl>
      <div class="kicker-line"><h2>Derniers mouvements</h2></div>
      ${moves.length ? html`<ul class="list">${join(moves, (m) => html`<li>
          <div class="grow" style="min-width:0"><b>${MOVE_KIND[m.kind] || m.kind}</b><div class="xsmall faint">${fmtDateTime(m.created_at)}${m.actor ? ` · ${m.actor.display_name}` : ''}${m.expedition_num ? ` · expédition n°${m.expedition_num}` : m.sale_num ? ` · vente n°${m.sale_num}` : m.note ? ` · ${m.note}` : ''}</div></div>
          <b class="tnum ${m.delta > 0 ? 'amount-pos' : 'amount-neg'}">${signed(m.delta)}</b>
        </li>`)}</ul>`
        : html`<p class="small faint">Aucun mouvement récent pour cette ressource.</p>`}
    </div>`,
    footLeft: html`${sellOk ? html`<button type="button" class="btn btn-gold btn-sm" data-sheet="sell"${attr(!r.quantity, 'disabled')}>${icon('receipt', 'ico-sm')}Vendre</button>` : ''}
      ${can && r.active ? html`<button type="button" class="btn btn-outline btn-sm" data-sheet="move">${icon('sliders', 'ico-sm')}Mouvement</button>` : ''}
      ${!can && r.active ? html`<button type="button" class="btn btn-outline btn-sm" data-sheet="request">${icon('inbox', 'ico-sm')}En demander</button>` : ''}
      ${isGerance() ? html`<a class="btn btn-ghost btn-sm" href="#/gerance/ressources" data-close>${icon('edit', 'ico-sm')}Modifier</a>` : ''}`,
    onMount: (dlg, api) => {
      dlg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sheet]');
        if (!b) return;
        api.close();
        if (b.dataset.sheet === 'sell') openSaleModal(activeRes, refresh, r.id);
        if (b.dataset.sheet === 'move') openMoveModal(activeRes, refresh, r.id);
        if (b.dataset.sheet === 'request') openRequestModal(activeRes, refresh, r.id);
      });
    },
  });
}

export async function render(ctx) {
  const d = await rpc('get_stock');
  const res = d.resources;
  const activeRes = res.filter((r) => r.active);
  const can = !!d.can_manage;
  const totalValue = activeRes.reduce((a, r) => a + Number(r.value || 0), 0);
  const totalUnits = activeRes.reduce((a, r) => a + Number(r.quantity || 0), 0);
  const in30 = activeRes.reduce((a, r) => a + Number(r.in_30 || 0), 0);
  const out30 = activeRes.reduce((a, r) => a + Number(r.out_30 || 0), 0);
  const openReq = d.requests.filter((r) => ['ouverte', 'en_cours'].includes(r.status));
  const groups = byCategory(res);
  if (view.cat !== 'all' && !groups.some((g) => g.id === view.cat)) view.cat = 'all';
  const closed = closedShelves();
  const lowList = activeRes.filter((r) => isLow(r, d.alert));

  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'crate',
      eyebrow: 'Intendance',
      title: 'Entrepôt',
      desc: "Le stock de la section. Le butin des expéditions y entre à la clôture, les ventes en sortent et remplissent la trésorerie.",
      actions: html`${can ? html`<button class="btn btn-gold" data-act="sell">${icon('receipt')}Nouvelle vente</button>
        <button class="btn btn-outline" data-act="prices">${icon('coins')}Prix</button>
        <button class="btn btn-outline" data-act="move">${icon('crate')}Mouvement</button>` : ''}
        <button class="btn btn-ghost" data-act="request">${icon('inbox')}Faire une demande</button>`,
    })}
    ${can ? '' : html`<div class="notice" style="margin-bottom:18px">${icon('info')}<div>L'entrepôt et les ventes sont gérés par la Gérance et les membres qu'elle a mis à l'<b>intendance</b>. Besoin de quelque chose ? Fais une demande.</div></div>`}
    <div class="grid g-4">
      ${stat({ label: 'Valeur du stock', icon: 'coins', value: money(totalValue), sub: 'Au prix de vente actuel' })}
      ${stat({ label: 'Unités en stock', icon: 'crate', value: num(totalUnits), sub: plural(activeRes.length, 'ressource', 'ressources') })}
      ${stat({ label: 'Entrées sur 30 jours', icon: 'arrow-down', value: num(in30), sub: 'Butin et dépôts' })}
      ${stat({ label: 'Sorties sur 30 jours', icon: 'arrow-up', value: num(out30), sub: 'Ventes et retraits' })}
    </div>

    <div class="store mt-lg">
      <div class="store-tools">
        <label class="search store-search"><span class="sr-only">Chercher dans l'entrepôt</span>${icon('search')}
          <input class="input" type="search" enterkeyhint="search" autocomplete="off" placeholder="Chercher : fer, botte T3…" value="${view.q}" data-input="store-q" data-store-q>
          <kbd class="store-kbd" aria-hidden="true">/</kbd></label>
        <div class="seg store-cats" role="group" aria-label="Catégories">
          <button type="button" class="${view.cat === 'all' ? 'on' : ''}" data-act="cat" data-k="all" aria-pressed="${view.cat === 'all'}">Tout <span class="n" data-cat-n="all">${res.length}</span></button>
          ${join(groups, (g) => html`<button type="button" class="${view.cat === g.id ? 'on' : ''}" data-act="cat" data-k="${g.id}" aria-pressed="${view.cat === g.id}">${resArt(g.art, 'res-art seg-art')}${g.label} <span class="n" data-cat-n="${g.id}">${g.list.length}</span></button>`)}
        </div>
        <label class="switch store-stocked"><input type="checkbox" data-change="stocked"${attr(view.stocked, 'checked')}><span>En stock seulement</span></label>
      </div>
      ${lowList.length ? html`<div class="store-low">${icon('alert', 'ico-sm')}<span><b>${plural(lowList.length, 'ressource presque épuisée', 'ressources presque épuisées')}</b> : ${lowList.map((r) => r.name).join(', ')}.</span></div>` : ''}
      <div class="stack-lg shelves">${join(groups, (g) => shelf(g, d.alert, closed.has(g.id)))}</div>
      <div data-store-none hidden>${emptyState({
        icon: 'search', title: 'Rien trouvé', small: true,
        text: "Aucune ressource ne correspond. Essaie un autre mot, ou une partie du nom (« lingot », « T3 »).",
        action: html`<button type="button" class="btn btn-outline btn-sm" data-act="store-clear">${icon('x', 'ico-sm')}Effacer la recherche</button>`,
      })}</div>
    </div>
    ${isGerance() ? html`<p class="xsmall faint mt">Les prix se changent avec le bouton « Prix ». Noms, catégories, icônes et nouvelles ressources : <a class="gold" href="#/gerance/ressources">Gérance → Ressources</a>.</p>` : ''}

    <div class="grid g-main mt-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('receipt')}Ce qui a été vendu</h2><a class="link" href="#/tresorerie">Trésorerie ${icon('chev-r', 'ico-sm')}</a></div>
        <div class="card-b">${d.sales.length ? html`<ul class="list">${join(d.sales, (s, i) => html`<li style="align-items:flex-start${s.cancelled_at ? ';opacity:.55' : ''}"${attr(i >= 8, 'hidden')}>
            <span class="pill-num">n°${s.num}</span>
            <div class="grow" style="min-width:0">
              <div class="row-wrap"><b>${s.buyer || 'Acheteur non précisé'}</b>${s.from_stock ? '' : html`<span class="badge info">Hors entrepôt</span>`}${s.cancelled_at ? html`<span class="badge warn">Annulée</span>` : ''}</div>
              <div class="xsmall faint">${fmtDateTime(s.created_at)}${s.seller ? ` · par ${s.seller.display_name}` : ''}${s.note ? ` · ${s.note}` : ''}</div>
              <div class="row-wrap" style="margin-top:8px">${join(s.items, (it) => html`<span class="badge plain" style="padding-left:3px">${resArt(it.icon)}${num(it.quantity)} × ${it.name} à ${money(it.unit_price)}</span>`)}</div>
              ${discountNote(s)}
            </div>
            ${saleAmount(s, `tnum nowrap${s.cancelled_at ? ' strike' : ' amount-pos'}`)}
          </li>`)}</ul>
          ${d.sales.length > 8 ? html`<div class="center mt"><button class="btn btn-ghost btn-sm" data-act="more-sales">${icon('chev-d', 'ico-sm')}Afficher les ${d.sales.length - 8} ventes précédentes</button></div>` : ''}`
          : emptyState({ icon: 'receipt', title: 'Aucune vente', text: "Chaque vente notée ici retire les ressources du stock et ajoute l'argent à la trésorerie.", small: true,
            action: can ? html`<button class="btn btn-gold btn-sm" data-act="sell">${icon('receipt', 'ico-sm')}Nouvelle vente</button>` : '' })}</div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('coins')}Prix de vente</h2>${can ? html`<button class="btn btn-outline btn-sm" data-act="prices">${icon('edit', 'ico-sm')}Modifier</button>` : ''}</div>
        <div class="card-b">
          <p class="small muted">Chaque ressource affiche son prix dans l'entrepôt. Touche une ressource pour voir sa fiche.</p>
          ${activeRes.some((r) => r.sellable === false) ? html`<p class="xsmall faint mt">Ne se revend pas : ${activeRes.filter((r) => r.sellable === false).map((r) => r.name).join(', ')}.</p>` : ''}
          <div class="kicker-line mt-lg"><h2>Derniers changements</h2></div>
          ${d.prices.length ? html`<ul class="list">${join(d.prices.slice(0, 8), (h) => html`<li>
              ${resArt(h.icon)}<div class="grow" style="min-width:0"><b>${h.resource}</b><div class="xsmall faint">${h.actor ? h.actor.display_name : 'Système'} · ${fmtRel(h.created_at)}</div></div>
              <span class="tnum nowrap small"><span class="faint strike">${money(h.old_price)}</span> → <b class="${h.new_price > h.old_price ? 'amount-pos' : 'amount-neg'}">${money(h.new_price)}</b></span>
            </li>`)}</ul>`
          : html`<p class="small faint">Aucun prix n'a encore été changé.</p>`}
        </div>
      </section>
    </div>

    <div class="grid g-main mt-lg">
      <section class="card">
        <div class="card-h"><h2>${icon('activity')}Mouvements</h2><span class="xsmall faint">${d.movements.length >= 80 ? '80 derniers' : plural(d.movements.length, 'mouvement', 'mouvements')}</span></div>
        <div class="card-b">${d.movements.length ? html`<div class="table-wrap"><table class="table stack">
          <thead><tr><th>Date</th><th>Ressource</th><th>Type</th><th class="num">Quantité</th><th>Par</th><th>Détail</th></tr></thead>
          <tbody>${join(d.movements, (m, i) => html`<tr${attr(i >= 12, 'hidden')}>
            <td class="nowrap faint" data-label="Date">${fmtDateTime(m.created_at)}</td>
            <td class="lead"><span class="row">${resArt(m.icon)}<b>${m.resource}</b></span></td>
            <td data-label="Type"><span class="badge plain">${MOVE_KIND[m.kind] || m.kind}</span></td>
            <td class="num ${m.delta > 0 ? 'amount-pos' : 'amount-neg'}" data-label="Quantité"><b>${signed(m.delta)}</b></td>
            <td data-label="Par">${m.actor ? m.actor.display_name : ''}</td>
            <td class="small muted" data-label="Détail">${m.expedition_id ? html`<a class="gold" href="#/expedition/${m.expedition_id}">Expédition n°${m.expedition_num}</a>` : m.sale_num ? `Vente n°${m.sale_num}` : m.note}</td>
          </tr>`)}</tbody></table></div>
          ${d.movements.length > 12 ? html`<div class="center mt"><button class="btn btn-ghost btn-sm" data-act="more-moves">${icon('chev-d', 'ico-sm')}Afficher les ${d.movements.length - 12} mouvements suivants</button></div>` : ''}`
          : emptyState({ icon: 'crate', title: 'Aucun mouvement', text: "Le premier butin d'expédition clôturée apparaîtra ici.", small: true })}</div>
      </section>
      <section class="card">
        <div class="card-h"><h2>${icon('inbox')}Demandes à l'entrepôt</h2>${openReq.length ? html`<span class="badge warn">${openReq.length} en attente</span>` : ''}</div>
        <div class="card-b">${d.requests.length ? html`<ul class="list">${join(d.requests, (r) => requestRow(r, can))}</ul>`
          : emptyState({ icon: 'inbox', text: "Besoin de matériel ou de ressources ? Fais une demande : l'intendance te répond ici.", small: true,
            action: html`<button class="btn btn-outline btn-sm" data-act="request">${icon('plus', 'ico-sm')}Faire une demande</button>` })}</div>
      </section>
    </div>`);

  // Filtre de l'entrepôt : rien n'est redessiné, les ressources se cachent ou s'estompent
  const root = ctx.root;
  const applyView = () => {
    const ok = matcher(view.q);
    const searching = !!normText(view.q);
    const counts = { all: 0 };
    let shown = 0;
    root.querySelectorAll('[data-shelf]').forEach((sh) => {
      const cat = sh.dataset.shelf;
      let hits = 0;
      sh.querySelectorAll('[data-hay]').forEach((el) => {
        const hit = ok(el.dataset.hay) && (!view.stocked || Number(el.dataset.qty) > 0);
        if (hit) hits += 1;
        const visible = hit && (view.cat === 'all' || view.cat === cat);
        if (el.classList.contains('pcell')) el.classList.toggle('dim', !visible);
        else el.hidden = !visible;
      });
      sh.querySelectorAll('tr[data-prow]').forEach((tr) => { tr.hidden = !tr.querySelector('[data-hay]:not(.dim)'); });
      counts[cat] = hits;
      counts.all += hits;
      const visibleShelf = hits > 0 && (view.cat === 'all' || view.cat === cat);
      sh.hidden = !visibleShelf;
      sh.classList.toggle('force-open', searching || view.cat === cat);
      const n = sh.querySelector('[data-shelf-n]');
      if (n) n.textContent = num(hits);
      if (visibleShelf) shown += hits;
    });
    root.querySelectorAll('[data-cat-n]').forEach((el) => { el.textContent = num(counts[el.dataset.catN] || 0); });
    root.querySelectorAll('.store-cats [data-k]').forEach((b) => {
      const on = b.dataset.k === view.cat;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    root.querySelector('[data-store-none]').hidden = shown > 0;
  };
  applyView();

  // « / » place le curseur dans la recherche
  const onKey = (e) => {
    if (!ctx.isCurrent()) { document.removeEventListener('keydown', onKey); return; }
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    root.querySelector('[data-store-q]').focus();
  };
  document.addEventListener('keydown', onKey);
  root.querySelector('[data-store-q]').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && e.target.value) { e.target.value = ''; view.q = ''; applyView(); }
  });

  const refresh = ctx.refresh;
  bind(root, {
    'store-q': (el) => { view.q = el.value; applyView(); },
    stocked: (el) => { view.stocked = el.checked; applyView(); },
    cat: (el) => { view.cat = el.dataset.k; applyView(); },
    'store-clear': () => {
      view.q = '';
      view.stocked = false;
      view.cat = 'all';
      root.querySelector('[data-store-q]').value = '';
      root.querySelector('[data-change="stocked"]').checked = false;
      applyView();
    },
    shelf: (el) => {
      const sh = el.closest('[data-shelf]');
      if (sh.classList.contains('force-open')) return;
      const set = closedShelves();
      const nowClosed = !sh.classList.contains('closed');
      sh.classList.toggle('closed', nowClosed);
      el.setAttribute('aria-expanded', String(!nowClosed));
      if (nowClosed) set.add(sh.dataset.shelf); else set.delete(sh.dataset.shelf);
      saveClosed(set);
    },
    res: (el) => {
      const r = res.find((x) => x.id === el.dataset.id);
      if (r) openResSheet(r, d, can, refresh, activeRes);
    },
    sell: (el) => openSaleModal(activeRes, refresh, el.dataset.id),
    prices: () => openPricesModal(activeRes, refresh),
    'more-sales': (el) => { el.closest('.card-b').querySelectorAll('li[hidden]').forEach((li) => { li.hidden = false; }); el.parentElement.remove(); },
    move: (el) => openMoveModal(activeRes, refresh, el.dataset.id),
    request: () => openRequestModal(activeRes, refresh),
    'more-moves': (el) => { el.closest('.card-b').querySelectorAll('tr[hidden]').forEach((tr) => { tr.hidden = false; }); el.parentElement.remove(); },
    handle: (el) => openHandleModal(d.requests.find((r) => r.id === el.dataset.id), refresh),
    'req-del': async (el) => {
      if (!(await confirmBox({ title: 'Supprimer la demande ?', text: 'Elle sera retirée de la liste.', confirm: 'Supprimer', danger: true }))) return;
      await busy(el, async () => { await q(sb.from('supply_requests').delete().eq('id', el.dataset.id)); await refresh(); }, 'Demande supprimée.');
    },
  });
}
