// Mon profil : nom affiché, présentation, couleur, mot de passe.
import { html, join, rpc, sb, state, bind, fmtDate, busy, ROLES, initials, AppError, friendly, branchesOf } from '../core.js';
import { icon } from '../icons.js';
import { pageHead, avatar, branchChip, roleTag } from '../ui.js';
import { refreshMe } from '../app.js';

export async function render(ctx) {
  const me = state.me;
  ctx.root.innerHTML = String(html`
    ${pageHead({
      icon: 'user',
      eyebrow: 'Compte',
      title: 'Mon profil',
      desc: 'Ce que les autres membres voient de toi, et ton mot de passe.',
      actions: html`<a class="btn btn-outline" href="#/casier">${icon('locker')}Mon casier</a>`,
    })}
    <div class="grid g-main">
      <form class="card" data-form="profile" novalidate>
        <div class="card-h"><h2>${icon('user')}Identité</h2></div>
        <div class="card-b form">
          <div class="profile-preview">
            <span data-preview>${avatar(me, 'xl', { ring: true })}</span>
            <div style="min-width:0"><b data-prev-name class="wrap-any">${me.display_name}</b>
              <div class="small faint">@${me.username}</div>
              <div class="row-wrap" style="margin-top:8px">${join(branchesOf(me), (id) => branchChip(id))}${roleTag(me.role)}</div></div>
          </div>
          <div class="field"><label for="pf-n">Nom affiché</label><input class="input" id="pf-n" name="display_name" maxlength="40" required value="${me.display_name}" data-input="prev"></div>
          <div class="field"><label for="pf-h">Couleur du médaillon</label>
            <div class="hue-picker"><span class="avatar" data-hue-dot style="--h:${me.avatar_hue}">${initials(me.display_name)}</span>
              <input class="hue-range" id="pf-h" name="avatar_hue" type="range" min="0" max="359" step="1" value="${me.avatar_hue}" data-input="prev" data-num></div></div>
          <div class="field"><label for="pf-b">Présentation</label><textarea class="textarea" id="pf-b" name="bio" maxlength="600" placeholder="Ton personnage, ta spécialité, ce que tu cherches dans les fouilles…">${me.bio || ''}</textarea>
            <span class="hint">Visible sur ton casier et dans la liste des membres.</span></div>
          <div class="form-error" role="alert"></div>
          <div><button class="btn btn-gold" type="submit">${icon('check')}Enregistrer</button></div>
        </div>
      </form>
      <div class="stack-lg">
        <section class="card">
          <div class="card-h"><h2>${icon('shield')}Compte</h2></div>
          <div class="card-b"><dl class="kv">
            <dt>Identifiant</dt><dd>@${me.username}</dd>
            <dt>Rôle</dt><dd>${me.grade ? `${me.grade} · ` : ''}${ROLES[me.role] || me.role}</dd>
            <dt>Membre depuis</dt><dd>${me.joined_at ? fmtDate(me.joined_at) : fmtDate(me.created_at)}</dd>
          </dl>
          <p class="xsmall faint mt">La branche, le rôle et le grade sont gérés par la Gérance.</p></div>
        </section>
        <form class="card" data-form="password" novalidate>
          <div class="card-h"><h2>${icon('key')}Mot de passe</h2></div>
          <div class="card-b form">
            <div class="field"><label for="pw-a">Nouveau mot de passe</label><input class="input" id="pw-a" name="pw" type="password" minlength="6" maxlength="72" autocomplete="new-password" required></div>
            <div class="field"><label for="pw-b">Confirmation</label><input class="input" id="pw-b" name="pw2" type="password" minlength="6" maxlength="72" autocomplete="new-password" required></div>
            <div class="form-error" role="alert"></div>
            <div><button class="btn btn-outline" type="submit">${icon('lock')}Changer le mot de passe</button></div>
          </div>
        </form>
      </div>
    </div>`);

  const showErr = (f, m) => { const e = f.querySelector('.form-error'); e.textContent = m; e.classList.toggle('show', !!m); };
  const prev = ctx.root.querySelector('[data-preview]');
  const dot = ctx.root.querySelector('[data-hue-dot]');
  const nameOut = ctx.root.querySelector('[data-prev-name]');
  bind(ctx.root, {
    prev: () => {
      const f = ctx.root.querySelector('form[data-form="profile"]');
      const name = f.querySelector('[name=display_name]').value.trim() || me.username;
      const hue = Number(f.querySelector('[name=avatar_hue]').value) || 0;
      prev.innerHTML = String(avatar({ ...me, display_name: name, avatar_hue: hue }, 'xl', { ring: true }));
      dot.style.setProperty('--h', hue);
      dot.textContent = initials(name);
      nameOut.textContent = name;
    },
    'form:profile': async (f, v) => {
      showErr(f, '');
      if (!v.display_name || v.display_name.length < 2) { showErr(f, 'Le nom affiché doit faire au moins 2 caractères.'); return; }
      await busy(f.querySelector('[type=submit]'), async () => {
        await rpc('update_my_profile', { p_display_name: v.display_name, p_bio: v.bio || '', p_avatar_hue: Math.round(v.avatar_hue || 0) });
        await refreshMe();
      }, 'Profil enregistré.');
    },
    'form:password': async (f, v) => {
      showErr(f, '');
      if (!v.pw || v.pw.length < 6) { showErr(f, 'Six caractères minimum.'); return; }
      if (v.pw !== v.pw2) { showErr(f, 'Les deux mots de passe ne sont pas identiques.'); return; }
      await busy(f.querySelector('[type=submit]'), async () => {
        const { error } = await sb.auth.updateUser({ password: v.pw });
        if (error) {
          const m = /same|different from the old/i.test(error.message) ? "C'est déjà ton mot de passe actuel."
            : /weak|short|characters/i.test(error.message) ? 'Mot de passe trop faible : allonge-le ou ajoute des chiffres.' : friendly(error);
          throw new AppError(m);
        }
        f.reset();
      }, 'Mot de passe changé.');
    },
  });
}
