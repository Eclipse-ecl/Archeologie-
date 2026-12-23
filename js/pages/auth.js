// Connexion et inscription (création de compte).
import { sb, html, join, bind, usernameToEmail, normalizeLogin, friendly, state, q } from '../core.js';
import { icon, sceneArt } from '../icons.js';
import { safeColor } from '../ui.js';

const DEFAULT_BRANCHES = [
  { id: 'arcanes', name: 'Arcanes', color: '#7f8cff', tagline: 'La branche principale', description: 'Elle part sur les sites de fouilles et mène les expéditions.' },
  { id: 'vestiges', name: 'Vestiges', color: '#d4506f', tagline: 'La mémoire de la section', description: "Elle retrace l'histoire et laisse une trace écrite de chaque découverte." },
  { id: 'rayonnement', name: 'Rayonnement', color: '#2fb5a0', tagline: 'Recrutement et relations', description: "Elle fait connaître l'archéologie et mène les recrutements. Elle est le lien avec les sections extérieures." },
  { id: 'exploration', name: 'Exploration', color: '#df7a3a', tagline: 'Les éclaireurs', description: "Elle s'occupe des missions dangereuses et part en éclaireur." },
];

function authError(e) {
  const m = String((e && e.message) || e || '');
  if (/already registered|already exists|User already/i.test(m)) return 'Cet identifiant est déjà pris.';
  if (/Invalid login credentials/i.test(m)) return 'Identifiant ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) {
    return "Ce compte attend encore une confirmation par e-mail dans Supabase. La Gérance doit relancer le script d'installation : il débloque les comptes de la section.";
  }
  if ((e && e.code === 'PGRST202') || /Could not find the function public\.register/i.test(m)) {
    return "La base n'est pas à jour : la Gérance doit relancer le script d'installation dans Supabase (SQL Editor, puis Run).";
  }
  if (/Password should be at least|password.*characters/i.test(m)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/weak|pwned|leaked/i.test(m)) return 'Mot de passe trop faible : choisis-en un plus long, avec des chiffres.';
  if (/Signups not allowed|signup.*disabled/i.test(m)) {
    return 'Les inscriptions sont fermées dans Supabase (Authentication → Sign In / Providers → « Allow new users to sign up »).';
  }
  if (/rate limit|too many/i.test(m)) return "Trop d'essais d'un coup. Patiente quelques minutes avant de réessayer.";
  if (/invalid format|Unable to validate email|email address.*invalid|is invalid/i.test(m)) {
    return "Supabase refuse l'adresse interne de ce compte. Vérifie l'identifiant (lettres, chiffres, espaces, point, tiret) ou change EMAIL_DOMAIN dans js/config.js.";
  }
  return friendly(e);
}

export async function renderAuth(container, { onLoggedIn }) {
  let branches = DEFAULT_BRANCHES;
  let sectionName = 'Section Archéologique';
  try {
    const [b, s] = await Promise.all([
      q(sb.from('branches').select('id,name,color,tagline,description').order('sort_order')),
      q(sb.from('settings').select('section_name').eq('id', 1).maybeSingle()),
    ]);
    if (b && b.length) branches = b;
    if (s && s.section_name) sectionName = s.section_name;
  } catch { /* base pas encore installée : on garde les valeurs par défaut */ }
  state.branches = branches;
  // Le lien d'inscription que Rayonnement donne aux recrues (…#/inscription) ouvre directement le formulaire
  let mode = /^#\/inscription\b/.test(location.hash) ? 'signup' : 'login';

  const art = html`<section class="auth-art">
    <div class="auth-scene" aria-hidden="true">${sceneArt('xMidYMax slice')}<div class="lamp"></div>
      <div class="twinkles"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="motes"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
    <img class="seal" src="assets/emblem.svg" alt="">
    <h1><span>Registre de la</span>${sectionName}</h1>
    <p class="lead">Les expéditions, les trouvailles, l'entrepôt et la paie de la section, au même endroit.</p>
    <div class="auth-branches">${join(branches, (b) => html`<div class="auth-branch" style="--c:${safeColor(b.color)}">
      <i class="gem"></i><b>${b.name}</b><span>${b.tagline || b.description}</span></div>`)}</div>
  </section>`;

  const loginForm = () => html`<form class="form" data-form="login" novalidate>
    <div><h2>Connexion</h2><p class="sub">Entre ton identifiant de membre.</p></div>
    <div class="form-error" role="alert"></div>
    <div class="field"><label for="a-user">Identifiant</label>
      <input class="input" id="a-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
    <div class="field"><label for="a-pass">Mot de passe</label>
      <input class="input" id="a-pass" name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn btn-gold btn-lg btn-block" type="submit" data-submit>${icon('unlock')}Entrer dans le registre</button>
    <p class="auth-foot">Mot de passe oublié ? La Gérance peut le réinitialiser depuis sa page.</p>
  </form>`;

  const signupForm = () => html`<form class="form" data-form="signup" novalidate>
    <div><h2>Rejoindre la section</h2><p class="sub">Ton inscription sera validée par le chef d'une branche que tu choisis, ou par la Gérance.</p></div>
    <div class="form-error" role="alert"></div>
    <div class="form-row">
      <div class="field"><label for="s-user">Identifiant</label>
        <input class="input" id="s-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="24" required placeholder="ex. Kaito Fujiwara">
        <span class="hint">Pour te connecter. 3 à 24 caractères, espaces et majuscules acceptés.</span></div>
      <div class="field"><label for="s-name">Nom affiché</label>
        <input class="input" id="s-name" name="display_name" maxlength="40" required placeholder="Nom de ton personnage">
        <span class="hint">Celui que verront les autres membres.</span></div>
    </div>
    <div class="form-row">
      <div class="field"><label for="s-pass">Mot de passe</label>
        <input class="input" id="s-pass" name="password" type="password" autocomplete="new-password" minlength="6" required></div>
      <div class="field"><label for="s-pass2">Confirmation</label>
        <input class="input" id="s-pass2" name="password2" type="password" autocomplete="new-password" minlength="6" required></div>
    </div>
    <div class="field"><span class="label" id="s-wish">Branches souhaitées</span>
      <div class="choice-grid branches" role="group" aria-labelledby="s-wish" aria-describedby="s-wish-hint">${join(branches, (b) => html`<label class="choice">
        <input type="checkbox" name="branch_wishes" value="${b.id}">
        <i class="gem" style="--c:${safeColor(b.color)}"></i>
        <span class="c-title">${b.name}</span><span class="c-sub">${b.tagline || ''}</span>
        <span class="c-check">${icon('check')}</span></label>`)}</div>
      <span class="hint" id="s-wish-hint">Coche une ou plusieurs branches. Le premier chef qui t'accueille te fait entrer dans sa branche, les autres pourront t'ajouter ensuite.</span>
    </div>
    <button class="btn btn-gold btn-lg btn-block" type="submit" data-submit>${icon('user-plus')}M'inscrire</button>
  </form>`;

  const draw = () => {
    container.innerHTML = String(html`<div class="auth">${art}
      <section class="auth-side"><div class="auth-card">
        <div class="seg" role="tablist">
          <button type="button" role="tab" class="${mode === 'login' ? 'on' : ''}" data-act="mode" data-mode="login" aria-selected="${mode === 'login'}">Connexion</button>
          <button type="button" role="tab" class="${mode === 'signup' ? 'on' : ''}" data-act="mode" data-mode="signup" aria-selected="${mode === 'signup'}">Inscription</button>
        </div>
        ${mode === 'login' ? loginForm() : signupForm()}
      </div></section></div>`);
    const root = container.firstElementChild;
    bind(root, {
      mode: (el) => { mode = el.dataset.mode; draw(); },
      'form:login': (f, d) => submit(f, async () => {
        if (!d.username || !d.password) throw new Error('Remplis les deux champs.');
        const { error } = await sb.auth.signInWithPassword({ email: usernameToEmail(d.username), password: d.password });
        if (error) throw error;
        await onLoggedIn();
      }),
      'form:signup': (f, d) => submit(f, async () => {
        const user = normalizeLogin(d.username);
        if (!/^[a-z0-9._-]{3,24}$/.test(user) || /^\.|\.$|\.\./.test(user)) throw new Error("L'identifiant doit faire 3 à 24 caractères : lettres, chiffres, espaces, point, tiret ou tiret bas.");
        if (!d.display_name || d.display_name.length < 2) throw new Error('Indique le nom à afficher.');
        if (!d.password || d.password.length < 6) throw new Error('Le mot de passe doit faire au moins 6 caractères.');
        if (d.password !== d.password2) throw new Error('Les deux mots de passe ne sont pas identiques.');
        const wishes = [...f.querySelectorAll('input[name="branch_wishes"]:checked')].map((i) => i.value);
        if (!wishes.length) throw new Error('Choisis au moins une branche.');
        // Le compte est créé par la base, déjà confirmé : Supabase n'envoie aucun e-mail.
        const email = usernameToEmail(user);
        const { error: regError } = await sb.rpc('register', {
          p_email: email, p_display_name: d.display_name.trim(), p_password: d.password, p_branch_wishes: wishes,
        });
        if (regError) throw regError;
        const { error } = await sb.auth.signInWithPassword({ email, password: d.password });
        if (error) throw error;
        await onLoggedIn();
      }),
    });
    const first = root.querySelector('form input');
    if (first && window.matchMedia('(min-width: 961px)').matches) first.focus();
  };

  async function submit(form, fn) {
    const err = form.querySelector('.form-error');
    const btn = form.querySelector('[data-submit]');
    err.classList.remove('show');
    btn.classList.add('busy');
    btn.disabled = true;
    try {
      await fn();
    } catch (e) {
      err.textContent = authError(e);
      err.classList.add('show');
    } finally {
      if (btn.isConnected) { btn.classList.remove('busy'); btn.disabled = false; }
    }
  }

  draw();
}
