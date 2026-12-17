// ─────────────────────────────────────────────────────────────
//  Configuration du site : à modifier si tu changes de projet Supabase
//  (Supabase → Project Settings → API / Data API)
// ─────────────────────────────────────────────────────────────

export const SUPABASE_URL = 'https://ggqltmftqipwuvuwbpfc.supabase.co';

// Clé publique (« publishable » / anon). Elle est faite pour être visible :
// la sécurité est assurée par les règles de la base (RLS).
export const SUPABASE_KEY = 'sb_publishable_xoKRef38s-70AnYDTuX5bA_4-0rVq0K';

// Les comptes utilisent un identifiant, transformé en adresse interne
// « identifiant@archeologie.section » (aucun e-mail n'est jamais envoyé).
// Ne change pas cette valeur une fois que des comptes existent.
export const EMAIL_DOMAIN = 'archeologie.section';
