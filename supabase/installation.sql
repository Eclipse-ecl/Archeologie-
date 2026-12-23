-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║               SECTION ARCHÉOLOGIQUE : installation Supabase           ║
-- ╚══════════════════════════════════════════════════════════════════════╝
--
--  1. Supabase → SQL Editor → New query → colle TOUT ce fichier → Run.
--     (Tu peux le relancer plus tard sans perdre de données.)
--
--  2. Une seule option à changer ensuite dans Supabase :
--     Authentication → Sign In / Providers → Email
--     → décoche « Confirm email » → Save.
--     Les comptes du site se créent avec un identifiant + mot de passe,
--     sans vraie adresse e-mail : la confirmation par e-mail doit être coupée.
--
--  3. Le PREMIER compte créé sur le site devient automatiquement Gérance.
--
-- ─────────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto with schema extensions;

-- ═════════════════════════════ TABLES ═════════════════════════════════════

-- Les quatre branches de la section
create table if not exists public.branches (
  id          text primary key,
  name        text not null,
  gem         text not null default '',
  color       text not null default '#d8b26a',
  tagline     text not null default '',
  description text not null default '',
  motto       text not null default '',
  sort_order  int  not null default 0
);

insert into public.branches (id, name, gem, color, tagline, description, sort_order) values
  ('arcanes',     'Arcanes',     'Lapis-lazuli', '#7f8cff', 'La branche principale',
   'Elle part sur les sites de fouilles et mène les expéditions.', 1),
  ('vestiges',    'Vestiges',    'Grenat',       '#d4506f', 'La mémoire de la section',
   'Elle retrace l''histoire et laisse une trace écrite de chaque découverte.', 2),
  ('rayonnement', 'Rayonnement', 'Turquoise',    '#2fb5a0', 'Recrutement et relations',
   'Elle fait connaître l''archéologie et mène les recrutements. Elle est le lien avec les sections extérieures.', 3),
  ('exploration', 'Exploration', 'Cornaline',    '#df7a3a', 'Les éclaireurs',
   'Elle s''occupe des missions dangereuses et part en éclaireur.', 4)
on conflict (id) do nothing;

-- Rayonnement n'est pas la logistique : son texte est corrigé s'il n'a pas été réécrit depuis.
update public.branches set tagline = 'Recrutement et relations'
 where id = 'rayonnement' and tagline = 'La logistique';
update public.branches
   set description = 'Elle fait connaître l''archéologie et mène les recrutements. Elle est le lien avec les sections extérieures.'
 where id = 'rayonnement' and description = 'Elle gère le stock, les ventes, le matériel et l''approvisionnement.';

-- Profils des membres (un par compte)
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text not null unique,
  display_name  text not null,
  branch        text references public.branches(id) on delete set null,
  branches      text[] not null default '{}',
  role          text not null default 'membre' check (role in ('membre','chef','gerance')),
  grade         text not null default '',
  status        text not null default 'en_attente'
                check (status in ('en_attente','actif','suspendu','ancien','refuse')),
  branch_wish   text references public.branches(id) on delete set null,
  branch_wishes text[] not null default '{}',
  motivation    text not null default '',
  bio           text not null default '',
  avatar_hue    int  not null default 38 check (avatar_hue between 0 and 359),
  joined_at     timestamptz,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);
-- Branches d'un membre : branch est la principale (celle dont un chef est chef),
-- branches les contient toutes, la principale comprise.
alter table public.profiles add column if not exists branches text[] not null default '{}';
update public.profiles set branches = array[branch] where branch is not null and branches = '{}';

-- Branches souhaitées à l'inscription (plusieurs possibles). branch_wish garde la première.
alter table public.profiles add column if not exists branch_wishes text[] not null default '{}';
-- Intendance : la Gérance donne à qui elle veut le droit de gérer l'entrepôt, les ventes et les prix.
alter table public.profiles add column if not exists stock_manager boolean not null default false;
update public.profiles set branch_wishes = array[branch_wish]
 where branch_wish is not null and branch_wishes = '{}';

-- Paramètres généraux (une seule ligne)
create table if not exists public.settings (
  id                int primary key default 1 check (id = 1),
  section_name      text   not null default 'Section Archéologique',
  currency          text   not null default 'Ryō',
  timezone          text   not null default 'Europe/Paris',
  share_mineure     int    not null default 40    check (share_mineure between 0 and 100),
  share_majeure     int    not null default 50    check (share_majeure between 0 and 100),
  share_legendaire  int    not null default 60    check (share_legendaire between 0 and 100),
  rate_1            int    not null default 25    check (rate_1 >= 0),
  rate_2            int    not null default 60    check (rate_2 >= 0),
  rate_3            int    not null default 100   check (rate_3 >= 0),
  rate_4            int    not null default 125   check (rate_4 >= 0),
  rate_5            int    not null default 150   check (rate_5 >= 0),
  leader_bonus_pct  int    not null default 20    check (leader_bonus_pct >= 0),
  economy_pct       int    not null default 30    check (economy_pct between 0 and 100),
  daily_tier        text   not null default 'mineure' check (daily_tier in ('mineure','majeure','legendaire')),
  stock_alert       int    not null default 10    check (stock_alert >= 0),
  updated_at        timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;
-- Planning : les membres peuvent-ils y ajouter des rendez-vous ? Sinon, seuls la Gérance et les chefs.
alter table public.settings add column if not exists planning_open boolean not null default false;
-- Salaires : chaque expédition reverse à ses participants une part de la valeur de son butin
-- (en %, selon le rang). Le salaire fixe par rang, le taux horaire et le bonus coffre disparaissent :
-- le butin dit déjà ce que l'expédition a rapporté.
alter table public.settings add column if not exists share_mineure int not null default 40
  check (share_mineure between 0 and 100);
alter table public.settings add column if not exists share_majeure int not null default 50
  check (share_majeure between 0 and 100);
alter table public.settings add column if not exists share_legendaire int not null default 60
  check (share_legendaire between 0 and 100);
alter table public.settings drop column if exists pay_mineure;
alter table public.settings drop column if exists pay_majeure;
alter table public.settings drop column if exists pay_legendaire;
alter table public.settings drop column if exists pay_per_hour;
alter table public.settings drop column if exists chest_bonus_pct;
-- Économie : à chaque paie, une part de la valeur du butin des expéditions clôturées part à l'économie
-- (30 % au départ) et la section garde le reste. La réserve, qui envoyait à l'économie tout ce qui
-- dépassait après les salaires, disparaît : le coffre de la section n'est plus vidé à chaque paie.
alter table public.settings add column if not exists economy_pct int not null default 30
  check (economy_pct between 0 and 100);
update public.settings set economy_pct = greatest(0, 100 - greatest(share_mineure, share_majeure, share_legendaire))
 where economy_pct + greatest(share_mineure, share_majeure, share_legendaire) > 100;
alter table public.settings drop column if exists treasury_reserve;

-- Ressources du stock
create table if not exists public.resources (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  icon        text not null default 'generic',
  price       int  not null default 0 check (price >= 0),
  sellable    boolean not null default true,
  quantity    int  not null default 0 check (quantity >= 0),
  unit        text not null default 'unité',
  description text not null default '',
  sort_order  int  not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
-- Les ressources n'ont plus de rareté
alter table public.resources drop column if exists rarity;

-- Ressources qui ne se revendent pas (le Sac de voleur) : pas de prix, refusées dans une vente.
-- Sur une base déjà installée, la colonne arrive ici, et un Sac de voleur créé à la main passe « ne se revend pas » une seule fois.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'resources' and column_name = 'sellable') then
    alter table public.resources add column sellable boolean not null default true;
    update public.resources set sellable = false, price = 0 where lower(btrim(name)) = 'sac de voleur';
  end if;
end $$;

-- Rangement de l'entrepôt : chaque ressource a une catégorie (minerais, lingots, matériaux, plans, objets),
-- et l'alerte de stock bas peut être coupée ressource par ressource.
-- Sur une base déjà installée, les colonnes arrivent ici et les ressources existantes sont rangées une seule fois.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'resources' and column_name = 'category') then
    alter table public.resources add column category text not null default 'objets'
      check (category in ('minerais', 'lingots', 'materiaux', 'plans', 'objets'));
    update public.resources set category = case
      when lower(btrim(name)) like 'plan %' or icon like 'plan%' then 'plans'
      when lower(btrim(name)) like 'lingot%' or icon like 'lingot-%' then 'lingots'
      when icon in ('chakra', 'fer', 'titane', 'or', 'cuivre') then 'minerais'
      when icon in ('charbon', 'resine', 'bois', 'peau') then 'materiaux'
      else 'objets' end;
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'resources' and column_name = 'low_alert') then
    alter table public.resources add column low_alert boolean not null default true;
    -- Les plans et les objets ne déclenchent pas l'alerte de stock bas
    update public.resources set low_alert = false where category in ('plans', 'objets');
  end if;
end $$;

insert into public.resources (name, icon, price, sort_order, category) values
  ('Chakra métal',   'chakra',  500, 1, 'minerais'),
  ('Minerai de fer', 'fer',      50, 2, 'minerais'),
  ('Titane',         'titane',  200, 3, 'minerais'),
  ('Pépite d''or',   'or',      300, 4, 'minerais'),
  ('Charbon',        'charbon',  20, 5, 'materiaux'),
  ('Résine',         'resine',   40, 6, 'materiaux'),
  ('Bois',           'bois',     15, 7, 'materiaux')
on conflict (name) do nothing;

-- Lingots, ajoutés après coup : une base déjà installée les reçoit aussi, à la suite des autres ressources.
insert into public.resources (name, icon, price, sort_order, category)
select v.name, v.icon, v.price, (select coalesce(max(sort_order), 0) from public.resources) + v.n, 'lingots'
from (values (1, 'Lingot de fer',    'lingot-fer',    150),
             (2, 'Lingot de titane', 'lingot-titane', 600),
             (3, 'Lingot d''or',     'lingot-or',     900)) as v(n, name, icon, price)
where not exists (select 1 from public.resources r where lower(btrim(r.name)) = lower(v.name));

-- Peau, Cuivre et Sac de voleur, ajoutés après coup de la même façon. Le sac ne se revend pas.
insert into public.resources (name, icon, price, sellable, sort_order, category, low_alert)
select v.name, v.icon, v.price, v.sellable, (select coalesce(max(sort_order), 0) from public.resources) + v.n,
       v.category, v.category <> 'objets'
from (values (1, 'Peau',          'peau',   35, true,  'materiaux'),
             (2, 'Cuivre',        'cuivre', 80, true,  'minerais'),
             (3, 'Sac de voleur', 'sac',     0, false, 'objets')) as v(n, name, icon, price, sellable, category)
where not exists (select 1 from public.resources r where lower(btrim(r.name)) = lower(v.name));

-- Plans, ajoutés après coup : les plans anciens, puis les plans de pièces du T2 au T4 (la boucle commence au T3).
-- Les prix sont des exemples, la Gérance et Rayonnement les changent avec « Prix ». Pas d'alerte de stock bas.
insert into public.resources (name, icon, price, sort_order, category, low_alert)
select v.name, v.icon, v.price, (select coalesce(max(sort_order), 0) from public.resources) + v.n, 'plans', false
from (values ( 1, 'Plan ancien T2',     'plan-ancien-t2',   600),
             ( 2, 'Plan ancien T3',     'plan-ancien-t3',  1200),
             ( 3, 'Plan ancien T4',     'plan-ancien-t4',  2500),
             ( 4, 'Plan de botte T2',   'plan-botte-t2',    250),
             ( 5, 'Plan de gant T2',    'plan-gant-t2',     250),
             ( 6, 'Plan de haut T2',    'plan-haut-t2',     250),
             ( 7, 'Plan de bas T2',     'plan-bas-t2',      250),
             ( 8, 'Plan de bague T2',   'plan-bague-t2',    250),
             ( 9, 'Plan de collier T2', 'plan-collier-t2',  250),
             (10, 'Plan de botte T3',   'plan-botte-t3',    500),
             (11, 'Plan de gant T3',    'plan-gant-t3',     500),
             (12, 'Plan de haut T3',    'plan-haut-t3',     500),
             (13, 'Plan de bas T3',     'plan-bas-t3',      500),
             (14, 'Plan de bague T3',   'plan-bague-t3',    500),
             (15, 'Plan de collier T3', 'plan-collier-t3',  500),
             (16, 'Plan de boucle T3',  'plan-boucle-t3',   500),
             (17, 'Plan de botte T4',   'plan-botte-t4',   1000),
             (18, 'Plan de gant T4',    'plan-gant-t4',    1000),
             (19, 'Plan de haut T4',    'plan-haut-t4',    1000),
             (20, 'Plan de bas T4',     'plan-bas-t4',     1000),
             (21, 'Plan de bague T4',   'plan-bague-t4',   1000),
             (22, 'Plan de collier T4', 'plan-collier-t4', 1000),
             (23, 'Plan de boucle T4',  'plan-boucle-t4',  1000)) as v(n, name, icon, price)
where not exists (select 1 from public.resources r where lower(btrim(r.name)) = lower(v.name));

-- Atlas : lieux d'expédition connus de la section (le lieu du jour est tiré au sort en jeu)
create table if not exists public.locations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 2 and 80),
  region      text not null default '',
  description text not null default '',
  danger      int  not null default 2 check (danger between 1 and 5),
  notes       text not null default '',
  created_by  uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Le tirage au sort se fait en jeu : l'Atlas n'a plus de lieux « dans le tirage »
alter table public.locations drop column if exists in_draw;

-- Expéditions
create table if not exists public.expeditions (
  id               uuid primary key default gen_random_uuid(),
  num              bigint generated by default as identity unique,
  title            text not null check (char_length(title) between 2 and 90),
  kind             text not null default 'speciale' check (kind in ('quotidienne','speciale')),
  tier             text not null default 'mineure' check (tier in ('mineure','majeure','legendaire')),
  location_id      uuid references public.locations(id) on delete set null,
  location_name    text not null default '',
  branch           text references public.branches(id) on delete set null,
  restricted       boolean not null default false,
  description      text not null default '',
  scheduled_at     timestamptz,
  max_participants int check (max_participants is null or max_participants > 0),
  status           text not null default 'ouverte'
                   check (status in ('ouverte','en_cours','terminee','cloturee','annulee')),
  started_at       timestamptz,
  ended_at         timestamptz,
  duration_minutes int check (duration_minutes is null or duration_minutes >= 0),
  chest_opened     boolean,
  findings         text not null default '',
  debrief          text not null default '',
  day              date,
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  closed_at        timestamptz,
  closed_by        uuid references public.profiles(id) on delete set null
);
create unique index if not exists expeditions_one_daily
  on public.expeditions(day) where kind = 'quotidienne' and status <> 'annulee';
create index if not exists expeditions_status_idx on public.expeditions(status, created_at desc);

-- Paies (calcul des salaires validé par la gérance)
create table if not exists public.payrolls (
  id              uuid primary key default gen_random_uuid(),
  num             bigint generated by default as identity unique,
  label           text   not null default '',
  note            text   not null default '',
  total_salaries  bigint not null default 0,
  economy_amount  bigint not null default 0,
  balance_before  bigint not null default 0,
  balance_after   bigint not null default 0,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);

-- Participants des expéditions (= le « casier » de chacun)
create table if not exists public.expedition_participants (
  expedition_id uuid not null references public.expeditions(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  is_leader     boolean not null default false,
  absent        boolean not null default false,
  joined_at     timestamptz not null default now(),
  added_by      uuid references public.profiles(id) on delete set null,
  payroll_id    uuid references public.payrolls(id) on delete set null,
  pay_amount    bigint,
  primary key (expedition_id, user_id)
);
create index if not exists participants_user_idx on public.expedition_participants(user_id);

-- Part de l'économie de chaque expédition : versée une seule fois, avec la paie qui suit sa clôture.
-- economy_amount garde le montant calculé à ce moment-là (les prix peuvent changer ensuite).
alter table public.expeditions add column if not exists economy_payroll_id uuid
  references public.payrolls(id) on delete set null;
alter table public.expeditions add column if not exists economy_amount bigint;
-- Expéditions déjà payées avant ce changement : l'ancienne paie a déjà réglé l'économie.
update public.expeditions e set economy_payroll_id = x.pid
  from (select ep.expedition_id, (array_agg(ep.payroll_id order by p.created_at desc))[1] as pid
        from public.expedition_participants ep join public.payrolls p on p.id = ep.payroll_id
        group by ep.expedition_id) x
 where x.expedition_id = e.id and e.economy_payroll_id is null and e.status = 'cloturee';

-- Avis du chef d'expédition sur l'implication de chacun
create table if not exists public.participation_reviews (
  expedition_id uuid not null,
  user_id       uuid not null,
  rating        int  not null check (rating between 1 and 5),
  comment       text not null default '',
  reviewer      uuid references public.profiles(id) on delete set null,
  updated_at    timestamptz not null default now(),
  primary key (expedition_id, user_id),
  foreign key (expedition_id, user_id)
    references public.expedition_participants(expedition_id, user_id) on delete cascade
);

-- Butin rapporté
create table if not exists public.expedition_loot (
  expedition_id uuid not null references public.expeditions(id) on delete cascade,
  resource_id   uuid not null references public.resources(id) on delete restrict,
  quantity      int  not null check (quantity > 0),
  primary key (expedition_id, resource_id)
);

-- Énigmes et épreuves notées par la section
-- Énigmes et épreuves : question = texte de l'énigme ou description de l'épreuve,
-- answer = réponse de l'énigme ou façon de réussir l'épreuve
create table if not exists public.riddles (
  id            uuid primary key default gen_random_uuid(),
  expedition_id uuid references public.expeditions(id) on delete set null,
  location_id   uuid references public.locations(id) on delete set null,
  kind          text not null default 'enigme' check (kind in ('enigme','epreuve')),
  title         text not null default '' check (char_length(title) <= 120),
  question      text not null check (char_length(question) between 2 and 3000),
  answer        text not null default '',
  notes         text not null default '',
  solved        boolean not null default false,
  solved_by     uuid references public.profiles(id) on delete set null,
  difficulty    int  not null default 2 check (difficulty between 1 and 5),
  created_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);
alter table public.riddles add column if not exists kind text not null default 'enigme' check (kind in ('enigme','epreuve'));
alter table public.riddles add column if not exists title text not null default '' check (char_length(title) <= 120);
create index if not exists riddles_kind_idx on public.riddles(kind, created_at desc);

-- Ventes
create table if not exists public.sales (
  id           uuid primary key default gen_random_uuid(),
  num          bigint generated by default as identity unique,
  buyer        text   not null default '',
  note         text   not null default '',
  total        bigint not null default 0,
  sold_by      uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  from_stock   boolean not null default true,  -- false : vente faite en jeu sans passer par l'entrepôt du site
  -- Remise accordée à l'acheteur (10 %), avec sa raison : total = montant encaissé, remise déduite
  discount_pct    int  not null default 0 check (discount_pct between 0 and 100),
  discount_reason text not null default ''
);
alter table public.sales add column if not exists from_stock boolean not null default true;
alter table public.sales add column if not exists discount_pct int not null default 0 check (discount_pct between 0 and 100);
alter table public.sales add column if not exists discount_reason text not null default '';

create table if not exists public.sale_items (
  id          bigint generated by default as identity primary key,
  sale_id     uuid not null references public.sales(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete restrict,
  quantity    int  not null check (quantity > 0),
  unit_price  int  not null check (unit_price >= 0),
  subtotal    bigint generated always as (quantity::bigint * unit_price) stored
);

-- Historique des prix de vente
create table if not exists public.price_history (
  id          bigint generated by default as identity primary key,
  resource_id uuid not null references public.resources(id) on delete cascade,
  old_price   int  not null,
  new_price   int  not null,
  changed_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists price_history_date_idx on public.price_history(created_at desc);

-- Mouvements de stock (le stock d'une ressource = somme de ses mouvements)
create table if not exists public.stock_movements (
  id            bigint generated by default as identity primary key,
  resource_id   uuid not null references public.resources(id) on delete cascade,
  delta         int  not null check (delta <> 0),
  kind          text not null check (kind in ('expedition','vente','depot','retrait','ajustement','annulation')),
  expedition_id uuid references public.expeditions(id) on delete set null,
  sale_id       uuid references public.sales(id) on delete set null,
  note          text not null default '',
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists stock_movements_date_idx on public.stock_movements(created_at desc);

-- Trésorerie : grand livre (solde = somme des montants)
create table if not exists public.treasury (
  id          bigint generated by default as identity primary key,
  amount      bigint not null check (amount <> 0),
  kind        text   not null check (kind in ('vente','salaires','economie','depense','apport','ajustement','annulation')),
  label       text   not null default '',
  sale_id     uuid references public.sales(id) on delete set null,
  payroll_id  uuid references public.payrolls(id) on delete set null,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists treasury_date_idx on public.treasury(created_at desc);

-- Lignes de paie
create table if not exists public.payroll_lines (
  id             bigint generated by default as identity primary key,
  payroll_id     uuid   not null references public.payrolls(id) on delete cascade,
  user_id        uuid   references public.profiles(id) on delete set null,
  amount         bigint not null check (amount >= 0),
  computed       bigint not null default 0,
  participations int    not null default 0,
  details        jsonb  not null default '[]'::jsonb,
  paid           boolean not null default false,
  paid_at        timestamptz,
  paid_by        uuid references public.profiles(id) on delete set null
);

-- Chroniques (Vestiges)
create table if not exists public.chronicles (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 2 and 140),
  body          text not null default '',
  expedition_id uuid references public.expeditions(id) on delete set null,
  status        text not null default 'brouillon' check (status in ('brouillon','publiee')),
  author        uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  published_at  timestamptz
);

-- Rapports de reconnaissance (Exploration)
create table if not exists public.scout_reports (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations(id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 140),
  body        text not null default '',
  danger      int  not null default 2 check (danger between 1 and 5),
  author      uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Tableau d'annonces (par branche ; branche vide = annonce de toute la section)
create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  branch     text references public.branches(id) on delete cascade,
  title      text not null check (char_length(title) between 2 and 140),
  body       text not null default '',
  pinned     boolean not null default false,
  author     uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Demandes à l'entrepôt (traitées par la Gérance et l'intendance)
create table if not exists public.supply_requests (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 2 and 140),
  details      text not null default '',
  resource_id  uuid references public.resources(id) on delete set null,
  quantity     int  check (quantity is null or quantity > 0),
  status       text not null default 'ouverte' check (status in ('ouverte','en_cours','livree','refusee')),
  requested_by uuid default auth.uid() references public.profiles(id) on delete set null,
  handled_by   uuid references public.profiles(id) on delete set null,
  response     text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Notifications personnelles
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null default 'info',
  title      text not null,
  body       text not null default '',
  link       text not null default '',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

-- Journal d'activité
create table if not exists public.activity_log (
  id         bigint generated by default as identity primary key,
  actor      uuid references public.profiles(id) on delete set null,
  action     text not null,
  summary    text not null,
  link       text not null default '',
  scope      text not null default 'section' check (scope in ('section','gerance')),
  branch     text references public.branches(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_date_idx on public.activity_log(created_at desc);

-- Battement de cœur : la tâche automatique GitHub ping ici chaque jour
-- pour que le projet Supabase gratuit ne se mette pas en pause.
create table if not exists public.heartbeat (
  id        int primary key default 1 check (id = 1),
  last_ping timestamptz,
  pings     bigint not null default 0,
  source    text   not null default ''
);
insert into public.heartbeat (id) values (1) on conflict (id) do nothing;

-- Planning de la section. Les heures sont celles du fuseau de la section.
-- Un rendez-vous répété revient chaque semaine le même jour, jusqu'à repeat_until s'il y en a une ;
-- skipped garde les dates annulées une par une.
create table if not exists public.planning (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 2 and 80),
  kind         text not null default 'autre'
               check (kind in ('reunion','fouille','expedition','entrainement','ecriture','evenement','autre')),
  branch       text references public.branches(id) on delete set null,
  branch_only  boolean not null default false,
  day          date not null,
  start_time   time,
  end_time     time,
  place        text not null default '' check (char_length(place) <= 80),
  details      text not null default '' check (char_length(details) <= 1000),
  host         uuid references public.profiles(id) on delete set null,
  weekly       boolean not null default false,
  repeat_until date,
  skipped      date[] not null default '{}',
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (repeat_until is null or repeat_until >= day)
);
create index if not exists planning_day_idx on public.planning(day);

-- Carnet des relations de Rayonnement : les sections extérieures à l'archéologie et les échanges avec elles.
create table if not exists public.section_relations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  contact     text not null default '' check (char_length(contact) <= 120),
  status      text not null default 'neutre' check (status in ('alliee', 'cordiale', 'neutre', 'tendue')),
  notes       text not null default '' check (char_length(notes) <= 3000),
  created_by  uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists section_relations_name_idx on public.section_relations (lower(name));

create table if not exists public.relation_events (
  id          uuid primary key default gen_random_uuid(),
  relation_id uuid not null references public.section_relations(id) on delete cascade,
  kind        text not null default 'rencontre' check (kind in ('rencontre', 'accord', 'evenement', 'incident')),
  happened_on date not null default current_date,
  summary     text not null check (char_length(summary) between 2 and 1000),
  author      uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists relation_events_rel_idx on public.relation_events (relation_id, happened_on desc);

-- Casier : ce que chacun y ajoute à la main (objets gardés, activités hors expédition, notes).
-- Ces ajouts ne comptent ni dans la paie ni dans les classements.
create table if not exists public.locker_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null default 'objet' check (kind in ('objet', 'activite', 'note')),
  title       text not null check (char_length(title) between 2 and 120),
  resource_id uuid references public.resources(id) on delete set null,
  quantity    int check (quantity is null or quantity between 1 and 1000000),
  minutes     int check (minutes is null or minutes between 1 and 100000),
  happened_on date not null default current_date,
  details     text not null default '' check (char_length(details) <= 2000),
  is_private  boolean not null default false,
  created_by  uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists locker_items_user_idx on public.locker_items (user_id, happened_on desc);

-- Demandes des membres.
-- Changement de branche (kind « branche ») : changer de branche principale, rejoindre une branche en plus
-- ou en quitter une. Le chef de la branche visée ou la Gérance décide.
-- Changement de grade (kind « grade ») : demandé par le membre ou proposé par son chef de branche.
-- La Gérance décide.
create table if not exists public.member_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('branche', 'grade')),
  action        text check (action in ('changer', 'rejoindre', 'quitter')),
  branch        text references public.branches(id) on delete cascade,
  from_branch   text references public.branches(id) on delete set null,
  keep_old      boolean not null default false,
  grade         text check (grade is null or char_length(grade) between 1 and 40),
  old_grade     text not null default '',
  message       text not null default '' check (char_length(message) <= 600),
  status        text not null default 'en_attente'
                check (status in ('en_attente', 'acceptee', 'refusee', 'annulee')),
  created_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  decided_by    uuid references public.profiles(id) on delete set null,
  decided_at    timestamptz,
  decision_note text not null default '' check (char_length(decision_note) <= 600),
  created_at    timestamptz not null default now(),
  check ((kind = 'branche' and action is not null and branch is not null and grade is null)
      or (kind = 'grade' and grade is not null and action is null and branch is null))
);
create index if not exists member_requests_user_idx on public.member_requests (user_id, created_at desc);
create index if not exists member_requests_pending_idx on public.member_requests (status, kind, branch);
-- Une seule demande en attente par personne et par branche visée (et une seule demande de grade)
create unique index if not exists member_requests_one_pending on public.member_requests (user_id, kind, coalesce(branch, ''))
  where status = 'en_attente';

-- Ancien vocabulaire : les notifications et le journal déjà enregistrés passent de « candidature » à « inscription ».
update public.notifications
   set kind = 'inscription', title = replace(title, 'Nouvelle candidature : ', 'Nouvelle inscription : '),
       body = 'Une inscription attend ta validation.', link = '#/gerance/inscriptions'
 where kind = 'candidature';
update public.notifications
   set body = replace(body, 'Ta candidature est acceptée.', 'Ton inscription est validée.')
 where kind = 'bienvenue' and body like 'Ta candidature est acceptée.%';
update public.activity_log
   set action = 'membre.inscription', summary = 'a envoyé son inscription', link = '#/gerance/inscriptions'
 where action = 'membre.candidature';
update public.activity_log
   set summary = replace(summary, 'a refusé la candidature de ', 'a refusé l''inscription de '),
       link = '#/gerance/inscriptions'
 where action = 'membre.refuse' and summary like 'a refusé la candidature de %';

-- Les comptes du site n'attendent plus de confirmation par e-mail : ceux qui sont restés bloqués
-- (créés quand « Confirm email » était activé dans Supabase) deviennent utilisables.
update auth.users set email_confirmed_at = now()
 where email_confirmed_at is null and raw_user_meta_data ? 'username';

-- ═════════════════════════════ NOUVEAUTÉS ═════════════════════════════════
-- Ce qui change sur le site et les annonces de la Gérance. Chacun les voit une fois dans une fenêtre
-- à son arrivée sur le site, puis peut les relire sur la page Nouveautés.
create table if not exists public.news (
  id         bigint generated by default as identity primary key,
  slug       text unique,
  title      text not null check (char_length(title) between 2 and 120),
  body       text not null default '' check (char_length(body) <= 4000),
  hidden     boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists news_created_idx on public.news(created_at desc, id desc);

-- Dernière nouveauté publiée (0 s'il n'y en a aucune)
create or replace function public._news_head() returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(max(id), 0) from public.news;
$$;

-- Dernière nouveauté vue par chacun. Les comptes qui existent déjà partent de 0 et verront la fenêtre ;
-- un compte créé plus tard part de la dernière nouveauté publiée, et seules les suivantes s'affichent pour lui.
alter table public.profiles add column if not exists news_seen_id bigint not null default public._news_head();

-- Premières nouveautés. Ajoutées une seule fois : une nouveauté que la Gérance supprime ne revient pas.
insert into public.news (slug, title, body, created_at) values
  ('2026-12-demandes', 'Demandes de branche et de grade', $t$- Sur la page Demandes, tu peux demander à changer de branche ou à en rejoindre une en plus, et aussi à quitter une de tes branches. Le chef de la branche concernée ou la Gérance accepte ou refuse.
- Tu peux demander un nouveau grade. C'est la Gérance qui décide, et tu reçois une notification avec sa réponse.
- Les chefs de branche accueillent eux-mêmes les nouvelles inscriptions dans leur branche.
- Dans le menu, le nombre à côté de Demandes compte celles qui attendent ta décision.$t$, '2026-12-23 15:04+00'),
  ('2026-12-economie', 'Salaires et part de l''économie', $t$- Le salaire d'une expédition se calcule maintenant sur la valeur de son butin, aux prix de l'entrepôt. Les participants se partagent une part de ce butin (plus grande pour une Légendaire que pour une Mineure), selon l'avis du chef d'expédition.
- Une autre part du butin va à l'économie avec la paie. La section garde le reste dans son coffre.

Sur chaque expédition, la carte Salaires montre ces parts et ta part prévue.$t$, '2026-12-23 16:36+00')
on conflict (slug) do nothing;

-- ═════════════════════════════ OUTILS ═════════════════════════════════════

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'actif');
$$;

create or replace function public.is_gerance() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and status = 'actif' and role = 'gerance');
$$;

create or replace function public.my_branch() returns text
language sql stable security definer set search_path = public as $$
  select branch from public.profiles where id = auth.uid() and status = 'actif';
$$;

-- Toutes les branches du membre connecté (la principale et les autres)
create or replace function public.my_branches() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select branches from public.profiles where id = auth.uid() and status = 'actif'), '{}');
$$;

create or replace function public.in_branch(p_branch text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_gerance() or (p_branch is not null and p_branch = any(public.my_branches())), false);
$$;

create or replace function public.is_chef_of(p_branch text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_gerance() or exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'actif' and role = 'chef' and branch = p_branch), false);
$$;

-- Comparaison de noms sans majuscules ni accents (« Section medicale » = « Section médicale »)
create or replace function public._fold(p text) returns text
language sql immutable set search_path = public as $$
  select translate(lower(btrim(coalesce(p, ''))), 'àáâäãåçèéêëìíîïñòóôöõùúûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy');
$$;

create or replace function public.can_manage_stock() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_gerance() or exists (
    select 1 from public.profiles where id = auth.uid() and status = 'actif' and stock_manager), false);
$$;

create or replace function public.can_manage_expedition(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_gerance() or exists (
    select 1 from public.expeditions e
    where e.id = p_id and public.is_active()
      and (e.created_by = auth.uid() or (e.branch is not null and public.is_chef_of(e.branch)))
  ), false);
$$;

-- Profil de l'appelant, avec contrôle « compte actif »
create or replace function public._me() returns public.profiles
language plpgsql stable security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null then raise exception 'Connexion requise.'; end if;
  if p.status <> 'actif' then raise exception 'Ton compte n''est pas actif.'; end if;
  return p;
end $$;

create or replace function public._gerance() returns public.profiles
language plpgsql stable security definer set search_path = public as $$
declare p public.profiles := public._me();
begin
  if p.role <> 'gerance' then raise exception 'Action réservée à la Gérance.'; end if;
  return p;
end $$;

create or replace function public._money(p_amount bigint) returns text
language sql stable security definer set search_path = public as $$
  select replace(to_char(coalesce(p_amount, 0), 'FM999,999,999,999,990'), ',', chr(8239))
         || ' ' || coalesce((select currency from public.settings where id = 1), '');
$$;

create or replace function public._tier_label(p_tier text) returns text
language sql immutable set search_path = public as $$
  select case p_tier when 'majeure' then 'majeure' when 'legendaire' then 'légendaire' else 'mineure' end;
$$;

create or replace function public._today() returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select timezone from public.settings where id = 1), 'Europe/Paris'))::date;
$$;

create or replace function public._log(p_action text, p_summary text, p_link text default '',
                                       p_scope text default 'section', p_branch text default null,
                                       p_actor uuid default auth.uid())
returns void language sql security definer set search_path = public as $$
  insert into public.activity_log (actor, action, summary, link, scope, branch)
  values (p_actor, p_action, p_summary, coalesce(p_link, ''), coalesce(p_scope, 'section'), p_branch);
$$;

create or replace function public._notify(p_user uuid, p_kind text, p_title text,
                                          p_body text default '', p_link text default '')
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select p_user, p_kind, p_title, coalesce(p_body, ''), coalesce(p_link, '')
  where p_user is not null and exists (select 1 from public.profiles where id = p_user);
$$;

create or replace function public._notify_many(p_users uuid[], p_kind text, p_title text,
                                               p_body text default '', p_link text default '')
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, p_kind, p_title, coalesce(p_body, ''), coalesce(p_link, '')
  from public.profiles p where p.id = any(p_users);
$$;

-- Identifiants des membres actifs (d'une branche si précisée), sauf p_except
create or replace function public._active_ids(p_branch text default null, p_except uuid default null)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.profiles
  where status = 'actif' and (p_branch is null or p_branch = any(branches)) and id is distinct from p_except;
$$;

create or replace function public._mini(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'display_name', p.display_name, 'username', p.username,
           'branch', p.branch, 'branches', p.branches, 'role', p.role, 'grade', p.grade, 'avatar_hue', p.avatar_hue,
           'status', p.status)
  from public.profiles p where p.id = p_id;
$$;

create or replace function public.treasury_balance() returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::bigint from public.treasury;
$$;

-- Salaires : chaque expédition clôturée reverse à ses participants une part de la valeur de son butin.
-- L'ancien calcul (salaire fixe par rang) est remplacé.
drop function if exists public.participation_pay(text, int, boolean, boolean, boolean, int);

-- Valeur du butin d'une expédition, aux prix actuels de l'entrepôt (ressources qui se revendent)
create or replace function public.expedition_loot_value(p_exp uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(el.quantity::bigint * r.price), 0)::bigint
  from public.expedition_loot el
  join public.resources r on r.id = el.resource_id
  where el.expedition_id = p_exp and r.sellable;
$$;

-- Part du butin reversée aux participants (en %), selon le rang de l'expédition
create or replace function public._share_pct(p_tier text) returns int
language sql stable security definer set search_path = public as $$
  select case p_tier when 'majeure' then s.share_majeure when 'legendaire' then s.share_legendaire
                     else s.share_mineure end
  from public.settings s where s.id = 1;
$$;

-- Part du butin versée à l'économie (en %). Plafonnée pour que participants et économie
-- ne prennent jamais plus que tout le butin.
create or replace function public._economy_pct(p_tier text) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, least(s.economy_pct, 100 - public._share_pct(p_tier)))
  from public.settings s where s.id = 1;
$$;

-- Part de l'économie d'une expédition : le montant versé avec la paie, sinon celui des réglages actuels
create or replace function public.expedition_economy(p_exp uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(e.economy_amount,
                  round(public.expedition_loot_value(e.id) * public._economy_pct(e.tier) / 100.0)::bigint)
  from public.expeditions e where e.id = p_exp;
$$;

-- Parts de l'économie pas encore versées : les expéditions clôturées depuis la dernière paie
create or replace function public._pending_economy()
returns table (expedition_id uuid, num bigint, title text, tier text, ended timestamptz,
               loot_value bigint, economy_pct int, amount bigint)
language sql stable security definer set search_path = public as $$
  select e.id, e.num, e.title, e.tier, coalesce(e.closed_at, e.ended_at),
         public.expedition_loot_value(e.id), public._economy_pct(e.tier),
         round(public.expedition_loot_value(e.id) * public._economy_pct(e.tier) / 100.0)::bigint
  from public.expeditions e
  where e.status = 'cloturee' and e.economy_payroll_id is null
  order by coalesce(e.closed_at, e.ended_at), e.num;
$$;

-- Salaire de chaque participant : la part du butin, partagée selon un poids.
-- Poids = effet de l'avis (3 sur 5 sans avis) × bonus du chef d'expédition. Un absent pèse 0.
-- Les montants sont arrondis à l'unité inférieure, puis les Ryō restants vont un par un aux plus gros restes :
-- la somme des salaires est exactement la part prévue.
create or replace function public.expedition_shares(p_exp uuid)
returns table (user_id uuid, weight numeric, amount bigint)
language sql stable security definer set search_path = public as $$
  with s as (select * from public.settings where id = 1),
  w as (
    select ep.user_id,
           case when ep.absent then 0::numeric else
             (case r.rating when 1 then s.rate_1 when 2 then s.rate_2 when 4 then s.rate_4
                            when 5 then s.rate_5 else s.rate_3 end)::numeric / 100
             * (case when ep.is_leader then 1 + s.leader_bonus_pct / 100.0 else 1 end) end as wt
    from public.expedition_participants ep
    cross join s
    left join public.participation_reviews r on r.expedition_id = ep.expedition_id and r.user_id = ep.user_id
    where ep.expedition_id = p_exp),
  pool as (select round(public.expedition_loot_value(e.id) * public._share_pct(e.tier) / 100.0) as v
           from public.expeditions e where e.id = p_exp),
  tot as (select coalesce(sum(wt), 0) as t from w),
  ex as (select w.user_id, w.wt,
                case when tot.t > 0 then pool.v * w.wt / tot.t else 0 end as exact
         from w cross join pool cross join tot),
  fl as (select ex.*, floor(ex.exact) as base,
                row_number() over (order by ex.exact - floor(ex.exact) desc, ex.wt desc, ex.user_id) as rn
         from ex),
  rest as (select coalesce((select v from pool), 0) - coalesce(sum(base), 0) as n from fl where wt > 0)
  select fl.user_id, round(fl.wt, 4),
         (fl.base + case when fl.wt > 0 and fl.rn <= (select n from rest) then 1 else 0 end)::bigint
  from fl;
$$;

-- Résumé du calcul pour une expédition : valeur du butin, part des participants et de l'économie, présents
create or replace function public.expedition_pay_info(p_exp uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'loot_value', public.expedition_loot_value(e.id),
    'share_pct', public._share_pct(e.tier),
    'pool', round(public.expedition_loot_value(e.id) * public._share_pct(e.tier) / 100.0)::bigint,
    'economy_pct', public._economy_pct(e.tier),
    'economy', public.expedition_economy(e.id),
    'economy_paid', e.economy_payroll_id is not null,
    'economy_payroll', (select pr.num from public.payrolls pr where pr.id = e.economy_payroll_id),
    'present', (select count(*) from public.expedition_participants ep where ep.expedition_id = e.id and not ep.absent),
    'paid', (select coalesce(sum(ep.pay_amount), 0) from public.expedition_participants ep
             where ep.expedition_id = e.id and ep.payroll_id is not null))
  from public.expeditions e where e.id = p_exp;
$$;

-- ═════════════════════════════ DÉCLENCHEURS ═══════════════════════════════

-- Création du profil à l'inscription. Le tout premier compte devient Gérance.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_user    text;
  v_base    text;
  v_display text;
  v_wish    text;
  v_wishes  text[];
  v_first   boolean;
  v_i       int := 0;
begin
  v_user := lower(coalesce(nullif(meta->>'username', ''), split_part(coalesce(new.email, ''), '@', 1)));
  v_user := regexp_replace(v_user, '[^a-z0-9._-]', '', 'g');
  if char_length(v_user) < 3 then
    v_user := v_user || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  v_user := left(v_user, 24);
  v_base := v_user;
  while exists (select 1 from public.profiles where username = v_user) loop
    v_i := v_i + 1;
    v_user := left(v_base, 20) || v_i::text;
  end loop;

  v_display := left(coalesce(nullif(btrim(meta->>'display_name'), ''), v_user), 40);
  -- Branches souhaitées : la liste branch_wishes, ou l'ancien champ branch_wish seul.
  -- Seules les branches qui existent sont gardées, dans l'ordre des branches.
  select coalesce(array_agg(b.id order by b.sort_order, b.id), '{}') into v_wishes
  from public.branches b
  where b.id in (select jsonb_array_elements_text(case when jsonb_typeof(meta->'branch_wishes') = 'array'
                                                       then meta->'branch_wishes' else '[]'::jsonb end)
                 union select meta->>'branch_wish');
  v_wish := v_wishes[1];
  v_first := not exists (select 1 from public.profiles where role = 'gerance' and status = 'actif');

  insert into public.profiles (id, username, display_name, branch_wish, branch_wishes, status, role,
                               joined_at, branch, avatar_hue)
  values (new.id, v_user, v_display, v_wish, v_wishes,
          case when v_first then 'actif' else 'en_attente' end,
          case when v_first then 'gerance' else 'membre' end,
          case when v_first then now() end,
          case when v_first then v_wish end,
          abs(hashtext(new.id::text)) % 360);

  if v_first then
    perform public._log('membre.fondateur', 'a ouvert le registre de la section (Gérance)',
                        '#/membres', 'section', null, new.id);
  else
    perform public._notify_many(
      (select coalesce(array_agg(id), '{}') from public.profiles where status = 'actif' and role = 'gerance'),
      'inscription', 'Nouvelle inscription : ' || v_display,
      'Une inscription attend ta validation.', '#/gerance/inscriptions');
    perform public._notify_many(
      (select coalesce(array_agg(id), '{}') from public.profiles
       where status = 'actif' and role = 'chef' and branch = any(v_wishes)),
      'inscription', 'Nouvelle inscription : ' || v_display,
      'Cette personne souhaite rejoindre ta branche. Tu peux valider son inscription.', '#/demandes');
    perform public._log('membre.inscription', 'a envoyé son inscription',
                        '#/gerance/inscriptions', 'gerance', null, new.id);
  end if;
  return new;
end $$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Branches d'un membre : branches contient toujours la principale, sans doublon, dans l'ordre des branches.
-- Si seule la principale change, elle remplace l'ancienne et les autres branches restent.
create or replace function public._profile_branches() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Seule la branche principale change, vers une branche où la personne n'est pas encore :
  -- c'est un déménagement, l'ancienne principale est retirée.
  if tg_op = 'UPDATE' and new.branches is not distinct from old.branches
     and new.branch is distinct from old.branch
     and not (coalesce(new.branch, '') = any(coalesce(new.branches, '{}'))) then
    new.branches := array_remove(old.branches, old.branch);
  end if;
  select coalesce(array_agg(b.id order by b.sort_order, b.id), '{}') into new.branches
  from public.branches b
  where b.id = any(coalesce(new.branches, '{}') || new.branch);
  if new.branch is null or not (new.branch = any(new.branches)) then
    new.branch := new.branches[1];
  end if;
  return new;
end $$;

create or replace trigger profiles_branches
  before insert or update of branch, branches on public.profiles
  for each row execute function public._profile_branches();

-- « Arcanes », « Arcanes et Exploration », « Arcanes, Vestiges et Exploration »
create or replace function public._branch_names(p_ids text[]) returns text
language sql stable security definer set search_path = public as $$
  with n as (select b.name, row_number() over (order by b.sort_order, b.id) as i, count(*) over () as c
             from public.branches b where b.id = any(coalesce(p_ids, '{}')))
  select string_agg(case when i = 1 then '' when i = c then ' et ' else ', ' end || name, '' order by i) from n;
$$;

-- Chaque mouvement de stock met à jour la quantité (refusé si le stock passerait sous zéro)
create or replace function public._apply_stock_movement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.resources set quantity = quantity + new.delta where id = new.resource_id;
  return new;
end $$;

create or replace trigger stock_movements_apply
  after insert on public.stock_movements
  for each row execute function public._apply_stock_movement();

-- À la création : auteur et date imposés par le serveur
create or replace function public._guard_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if auth.uid() is not null then
    if tg_table_name in ('chronicles', 'scout_reports', 'posts') then
      new.author := auth.uid();
    elsif tg_table_name in ('riddles', 'locations') then
      new.created_by := auth.uid();
    elsif tg_table_name = 'supply_requests' then
      new.requested_by := auth.uid();
      new.status := 'ouverte';
      new.handled_by := null;
      new.response := '';
    end if;
  end if;
  if tg_table_name = 'posts' then
    if new.pinned and not (public.is_gerance() or public.is_chef_of(coalesce(new.branch, 'rayonnement'))) then
      new.pinned := false;
    end if;
  end if;
  return new;
end $$;

-- À la modification : on ne peut changer ni l'auteur ni la date de création
-- (seule la mise à vide est permise : c'est ce qui se passe quand un compte est supprimé)
create or replace function public._guard_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := old.created_at;
  if tg_table_name in ('chronicles', 'scout_reports', 'posts') then
    if new.author is not null then new.author := old.author; end if;
  elsif tg_table_name in ('riddles', 'locations') then
    if new.created_by is not null then new.created_by := old.created_by; end if;
  elsif tg_table_name = 'supply_requests' then
    if new.requested_by is not null then new.requested_by := old.requested_by; end if;
  end if;
  if tg_table_name = 'posts' then
    new.branch := old.branch;
    new.updated_at := now();
    if new.pinned is distinct from old.pinned
       and not (public.is_gerance() or public.is_chef_of(coalesce(new.branch, 'rayonnement'))) then
      new.pinned := old.pinned;
    end if;
  elsif tg_table_name in ('locations', 'supply_requests') then
    new.updated_at := now();
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['chronicles','scout_reports','posts','riddles','locations','supply_requests'] loop
    execute format('create or replace trigger %I before insert on public.%I
                    for each row execute function public._guard_insert()', 'a_guard_insert_' || t, t);
    execute format('create or replace trigger %I before update on public.%I
                    for each row execute function public._guard_update()', 'a_guard_update_' || t, t);
  end loop;
end $$;

-- Chroniques : date de publication + annonce à toute la section
create or replace function public._chronicle_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.status = 'publiee' and (tg_op = 'INSERT' or old.status is distinct from 'publiee') then
    new.published_at := now();
  elsif new.status = 'brouillon' then
    new.published_at := null;
  end if;
  return new;
end $$;

create or replace function public._chronicle_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'publiee' and (tg_op = 'INSERT' or old.status is distinct from 'publiee') then
    perform public._log('chronique.publiee', format('a publié la chronique « %s »', new.title),
                        '#/archives/' || new.id);
    perform public._notify_many(public._active_ids(null, auth.uid()), 'chronique',
                                'Nouvelle chronique : ' || new.title,
                                'Les Vestiges ont ajouté une page aux archives.', '#/archives/' || new.id);
  end if;
  return null;
end $$;

create or replace trigger b_chronicles_before before insert or update on public.chronicles
  for each row execute function public._chronicle_before();
create or replace trigger chronicles_after after insert or update on public.chronicles
  for each row execute function public._chronicle_after();

-- Rapport de reconnaissance : met à jour le niveau de danger du lieu
create or replace function public._scout_report_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_loc text;
begin
  update public.locations set danger = new.danger, updated_at = now()
  where id = new.location_id returning name into v_loc;
  perform public._log('reconnaissance', format('a déposé un rapport de reconnaissance%s',
                      case when v_loc is not null then format(' sur « %s »', v_loc) else '' end),
                      '#/atlas');
  return null;
end $$;

create or replace trigger scout_reports_after after insert on public.scout_reports
  for each row execute function public._scout_report_after();

-- Nouveau lieu dans l'Atlas
create or replace function public._location_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public._log('lieu.ajoute', format('a ajouté « %s » à l''Atlas', new.name), '#/atlas');
  return null;
end $$;

create or replace trigger locations_after after insert on public.locations
  for each row execute function public._location_after();

-- Nouvelle annonce : notification aux personnes concernées
create or replace function public._post_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_bname text;
begin
  if new.branch is null then
    perform public._notify_many(public._active_ids(null, new.author), 'annonce',
                                'Annonce : ' || new.title, left(new.body, 160), '#/qg');
    perform public._log('annonce', format('a publié une annonce : « %s »', new.title), '#/qg');
  else
    select name into v_bname from public.branches where id = new.branch;
    perform public._notify_many(public._active_ids(new.branch, new.author), 'annonce',
                                v_bname || ' : ' || new.title, left(new.body, 160),
                                '#/branche/' || new.branch);
    perform public._log('annonce', format('a publié « %s » sur le tableau de la branche', new.title),
                        '#/branche/' || new.branch, 'section', new.branch);
  end if;
  return null;
end $$;

create or replace trigger posts_after after insert on public.posts
  for each row execute function public._post_after();

-- Changement de prix : gardé dans l'historique
create or replace function public._price_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.price is distinct from old.price then
    insert into public.price_history (resource_id, old_price, new_price, changed_by)
    values (new.id, old.price, new.price, auth.uid());
  end if;
  return null;
end $$;
drop trigger if exists price_after on public.resources;
create trigger price_after after update of price on public.resources
  for each row execute function public._price_after();

-- Nouvelle demande à l'entrepôt : prévient la Gérance et l'intendance
create or replace function public._supply_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  select coalesce(array_agg(id), '{}') into v_ids from public.profiles
  where status = 'actif' and (role = 'gerance' or stock_manager) and id is distinct from new.requested_by;
  perform public._notify_many(v_ids, 'logistique', 'Demande à l''entrepôt : ' || new.title,
                              left(new.details, 160), '#/entrepot');
  perform public._log('logistique.demande', format('a fait une demande à l''entrepôt : « %s »', new.title),
                      '#/entrepot');
  return null;
end $$;

create or replace trigger supply_requests_after after insert on public.supply_requests
  for each row execute function public._supply_after();

-- ═════════════════════════════ PLANNING ═════════════════════════════════════

-- « lundi 14 décembre », « mardi 1er avril »
create or replace function public._fr_day(p date) returns text
language sql immutable set search_path = public as $$
  select (array['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'])[extract(isodow from p)::int]
      || ' ' || extract(day from p)::int || case when extract(day from p) = 1 then 'er' else '' end
      || ' ' || (array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre',
                       'novembre','décembre'])[extract(month from p)::int];
$$;

-- « le lundi 14 décembre à 21:00 », « chaque lundi à 21:00, dès le 14 décembre »
create or replace function public._plan_when(p_day date, p_start time, p_weekly boolean) returns text
language sql immutable set search_path = public as $$
  select case when p_weekly
              then 'chaque ' || split_part(public._fr_day(p_day), ' ', 1) || coalesce(' à ' || to_char(p_start, 'HH24:MI'), '')
                   || ', dès le ' || substr(public._fr_day(p_day), strpos(public._fr_day(p_day), ' ') + 1)
              else 'le ' || public._fr_day(p_day) || coalesce(' à ' || to_char(p_start, 'HH24:MI'), '') end;
$$;

-- Ajouter au planning pour une branche (null : toute la section) : la Gérance, un chef pour sa branche
-- principale ou toute la section, et les membres pour leurs branches si la Gérance l'a ouvert.
create or replace function public._can_plan(p_branch text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_gerance() or exists (
    select 1 from public.profiles me join public.settings s on s.id = 1
    where me.id = auth.uid() and me.status = 'actif'
      and ((me.role = 'chef' and (p_branch is null or p_branch = me.branch))
           or (s.planning_open and (p_branch is null or p_branch = any(me.branches))))), false);
$$;

-- Modifier un rendez-vous : la Gérance, le chef de sa branche et la personne qui l'a créé
create or replace function public._can_edit_plan(p public.planning) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_gerance() or exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.status = 'actif'
      and (p.created_by = me.id or (me.role = 'chef' and p.branch is not null and p.branch = me.branch))), false);
$$;

-- Les rendez-vous entre deux dates : une entrée par jour où ils ont lieu, rangées par date puis par heure
create or replace function public._planning_items(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.item order by x.d, x.start_time nulls first, x.title), '[]'::jsonb)
  from (
    select d::date as d, p.start_time, p.title, jsonb_build_object(
      'id', p.id, 'date', d::date, 'title', p.title, 'kind', p.kind, 'branch', p.branch,
      'branch_only', p.branch_only,
      'start_time', to_char(p.start_time, 'HH24:MI'), 'end_time', to_char(p.end_time, 'HH24:MI'),
      'place', p.place, 'details', p.details, 'host', public._mini(p.host),
      'weekly', p.weekly, 'day', p.day, 'repeat_until', p.repeat_until,
      'cancelled', d::date = any(p.skipped),
      'can_edit', public._can_edit_plan(p),
      'created_by', public._mini(p.created_by), 'updated_at', p.updated_at) as item
    from public.planning p
    cross join lateral generate_series(
      greatest(p.day, p_from)::timestamp,
      least(case when p.weekly then coalesce(p.repeat_until, p_to) else p.day end, p_to)::timestamp,
      interval '1 day') as d
    where p.day <= p_to
      and (p.weekly or p.day >= p_from)
      and (not p.weekly or extract(isodow from d) = extract(isodow from p.day))
      and (not p.branch_only or p.branch is null or public.in_branch(p.branch))
  ) x;
$$;

-- ═════════════════════════════ ACTIONS : MEMBRES ══════════════════════════

create or replace function public._duration(p_minutes int) returns text
language sql immutable set search_path = public as $$
  select case when p_minutes is null then '?'
              when p_minutes < 60 then p_minutes || ' min'
              else (p_minutes / 60) || ' h ' || lpad((p_minutes % 60)::text, 2, '0') end;
$$;

create or replace function public.touch() returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_seen_at = now() where id = auth.uid();
$$;

create or replace function public.update_my_profile(p_display_name text, p_bio text default '',
                                                    p_avatar_hue int default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if char_length(btrim(coalesce(p_display_name, ''))) < 2 then
    raise exception 'Le nom doit faire au moins 2 caractères.';
  end if;
  update public.profiles set
    display_name = left(btrim(p_display_name), 40),
    bio          = left(coalesce(p_bio, ''), 1500),
    avatar_hue   = greatest(0, least(359, coalesce(p_avatar_hue, avatar_hue)))
  where id = auth.uid();
end $$;

drop function if exists public.approve_member(uuid, text, text, text);
-- Validation d'une inscription.
-- La Gérance choisit tout : branches, rôle, grade.
-- Un chef de branche accueille dans sa branche une personne qui l'a souhaitée : elle y entre comme membre,
-- sans grade. Les autres branches qu'elle a souhaitées deviennent des demandes « rejoindre »,
-- que leurs chefs décident.
create or replace function public.approve_member(p_user uuid, p_branch text, p_role text default 'membre',
                                                 p_grade text default '', p_branches text[] default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  t       public.profiles;
  v_ger   boolean := me.role = 'gerance';
  v_new   text[];
  v_names text;
  v_w     text;
  v_bname text;
begin
  if not v_ger and me.role <> 'chef' then
    raise exception 'Action réservée à la Gérance et aux chefs de branche.';
  end if;
  select * into t from public.profiles where id = p_user for update;
  if t.id is null then raise exception 'Membre introuvable.'; end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch) then
    raise exception 'Branche inconnue.';
  end if;
  if coalesce(p_role, 'membre') not in ('membre', 'chef', 'gerance') then raise exception 'Rôle inconnu.'; end if;
  if not v_ger then
    if t.status <> 'en_attente' then raise exception 'Cette inscription n''est plus en attente.'; end if;
    if p_branch is distinct from me.branch then
      raise exception 'Tu peux seulement accueillir quelqu''un dans ta branche.';
    end if;
    if not (me.branch = any(coalesce(t.branch_wishes, '{}'))) then
      raise exception 'Cette personne n''a pas demandé ta branche.';
    end if;
    p_role := 'membre';
    p_grade := '';
    p_branches := array[me.branch];
  end if;
  update public.profiles
     set status = 'actif', branch = p_branch,
         branches = case when p_branch is null then '{}' else coalesce(p_branches, '{}') end,
         role = coalesce(p_role, 'membre'), grade = left(coalesce(p_grade, ''), 40),
         joined_at = coalesce(joined_at, now())
   where id = p_user
  returning branches into v_new;
  v_names := public._branch_names(v_new);
  perform public._notify(p_user, 'bienvenue', 'Bienvenue dans la section !',
    case when cardinality(v_new) > 1 then 'Ton inscription est validée. Tu rejoins les branches ' || v_names || '.'
         when cardinality(v_new) = 1 then 'Ton inscription est validée. Tu rejoins la branche ' || v_names || '.'
         else 'Ton inscription est validée.' end, '#/qg');
  perform public._log('membre.accepte',
    format('a accueilli %s dans la section%s', t.display_name,
           case when cardinality(v_new) > 1 then ' (branches ' || v_names || ')'
                when cardinality(v_new) = 1 then ' (branche ' || v_names || ')' else '' end),
    '#/casier/' || p_user);
  -- Accueil par un chef : les autres branches souhaitées attendent l'accord de leurs chefs
  if not v_ger then
    foreach v_w in array coalesce(t.branch_wishes, '{}') loop
      continue when v_w = me.branch;
      insert into public.member_requests (user_id, kind, action, branch, from_branch, message, created_by)
      values (p_user, 'branche', 'rejoindre', v_w, me.branch, 'Branche demandée à l''inscription.', p_user)
      on conflict do nothing;
      select name into v_bname from public.branches where id = v_w;
      perform public._notify_many(public._request_deciders(v_w, p_user, false), 'demande',
        t.display_name || ' veut rejoindre la branche ' || v_bname,
        'Branche demandée à l''inscription. ' || t.display_name || ' fait déjà partie de la branche '
          || (select name from public.branches where id = me.branch) || '.',
        '#/demandes');
    end loop;
  end if;
end $$;

-- Refus d'une inscription. La Gérance refuse le compte. Un chef retire seulement sa branche des souhaits :
-- la personne reste en attente pour les autres branches demandées, ou passe en refusée s'il n'en reste aucune.
create or replace function public.reject_member(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  t      public.profiles;
  v_left text[];
begin
  if me.role not in ('gerance', 'chef') then
    raise exception 'Action réservée à la Gérance et aux chefs de branche.';
  end if;
  select * into t from public.profiles where id = p_user for update;
  if t.id is null then raise exception 'Membre introuvable.'; end if;
  if t.status <> 'en_attente' then raise exception 'Cette personne n''est pas en attente.'; end if;
  if me.role = 'chef' then
    if not (me.branch = any(coalesce(t.branch_wishes, '{}'))) then
      raise exception 'Cette personne n''a pas demandé ta branche.';
    end if;
    v_left := array_remove(t.branch_wishes, me.branch);
    update public.profiles
       set branch_wishes = v_left, branch_wish = v_left[1],
           status = case when cardinality(v_left) = 0 then 'refuse' else status end
     where id = p_user;
    perform public._log('membre.refuse',
      format('a refusé %s pour la branche %s', t.display_name, (select name from public.branches where id = me.branch)),
      '#/gerance/inscriptions', 'gerance');
    return;
  end if;
  update public.profiles set status = 'refuse' where id = p_user;
  perform public._log('membre.refuse', format('a refusé l''inscription de %s', t.display_name),
                      '#/gerance/inscriptions', 'gerance');
end $$;

-- ───────────────────────── Demandes des membres ─────────────────────────

-- Qui décide d'une demande de branche : les chefs de la branche visée, sinon la Gérance
-- (la Gérance seule quand p_gerance_only, par exemple un chef qui veut changer de branche).
create or replace function public._request_deciders(p_branch text, p_user uuid, p_gerance_only boolean default false)
returns uuid[] language sql stable security definer set search_path = public as $$
  select case
    when not coalesce(p_gerance_only, false) and exists (
      select 1 from public.profiles where status = 'actif' and role = 'chef' and branch = p_branch and id <> p_user)
    then (select array_agg(id) from public.profiles
          where status = 'actif' and role = 'chef' and branch = p_branch and id <> p_user)
    else (select coalesce(array_agg(id), '{}') from public.profiles
          where status = 'actif' and role = 'gerance' and id <> p_user) end;
$$;

-- Texte d'une demande de branche : « passer dans la branche Vestiges », « rejoindre », « quitter »
create or replace function public._request_text(p_action text, p_branch text) returns text
language sql stable security definer set search_path = public as $$
  select case p_action when 'changer' then 'passer dans la branche ' when 'rejoindre' then 'rejoindre la branche '
                       else 'quitter la branche ' end || coalesce((select name from public.branches where id = p_branch), '?');
$$;

-- Demande de changement de branche, faite par le membre lui-même.
-- changer : la branche visée devient la principale (l'ancienne est quittée, sauf si p_keep_old)
-- rejoindre : une branche en plus ; quitter : une branche en plus, jamais la principale.
create or replace function public.request_branch(p_action text, p_branch text, p_keep_old boolean default false,
                                                 p_message text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  v_id   uuid;
  v_name text;
  v_msg  text := left(btrim(coalesce(p_message, '')), 600);
begin
  if me.role = 'gerance' then raise exception 'La Gérance change ses branches dans Gérance → Rôles.'; end if;
  if p_action not in ('changer', 'rejoindre', 'quitter') then raise exception 'Demande inconnue.'; end if;
  select name into v_name from public.branches where id = p_branch;
  if v_name is null then raise exception 'Branche inconnue.'; end if;
  if p_action = 'changer' and p_branch = me.branch then raise exception 'C''est déjà ta branche principale.'; end if;
  if p_action = 'rejoindre' and p_branch = any(me.branches) then
    raise exception 'Tu fais déjà partie de la branche %.', v_name;
  end if;
  if p_action = 'quitter' then
    if not (p_branch = any(me.branches)) then raise exception 'Tu ne fais pas partie de la branche %.', v_name; end if;
    if p_branch = me.branch then
      raise exception 'Pour quitter ta branche principale, demande à passer dans une autre branche.';
    end if;
  end if;
  if p_action = 'changer' and exists (select 1 from public.member_requests where user_id = me.id and kind = 'branche'
                                       and action = 'changer' and status = 'en_attente') then
    raise exception 'Tu as déjà une demande de changement de branche en attente.';
  end if;
  if exists (select 1 from public.member_requests where user_id = me.id and kind = 'branche' and branch = p_branch
             and status = 'en_attente') then
    raise exception 'Tu as déjà une demande en attente pour la branche %.', v_name;
  end if;
  insert into public.member_requests (user_id, kind, action, branch, from_branch, keep_old, message, created_by)
  values (me.id, 'branche', p_action, p_branch, me.branch, p_action = 'changer' and coalesce(p_keep_old, false),
          v_msg, me.id)
  returning id into v_id;
  perform public._notify_many(public._request_deciders(p_branch, me.id, me.role = 'chef' and p_action = 'changer'),
    'demande', me.display_name || ' demande à ' || public._request_text(p_action, p_branch),
    coalesce(nullif(v_msg, ''), 'Une demande attend ta décision.'), '#/demandes');
  return v_id;
end $$;

-- Demande de grade : le membre pour lui-même, ou son chef de branche pour lui. La Gérance décide.
create or replace function public.request_grade(p_grade text, p_user uuid default null, p_message text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me    public.profiles := public._me();
  t     public.profiles;
  v_g   text := btrim(coalesce(p_grade, ''));
  v_msg text := left(btrim(coalesce(p_message, '')), 600);
  v_id  uuid;
begin
  if me.role = 'gerance' then raise exception 'La Gérance change les grades directement dans Gérance → Rôles.'; end if;
  select * into t from public.profiles where id = coalesce(p_user, me.id);
  if t.id is null or t.status <> 'actif' then raise exception 'Membre introuvable.'; end if;
  if t.id <> me.id and not (me.role = 'chef' and t.branch = me.branch) then
    raise exception 'Tu peux proposer un grade seulement pour un membre de ta branche.';
  end if;
  if t.role = 'gerance' then raise exception 'Le grade de la Gérance se change dans Gérance → Rôles.'; end if;
  if char_length(v_g) = 0 then raise exception 'Indique le grade demandé.'; end if;
  if char_length(v_g) > 40 then raise exception 'Un grade fait 40 caractères au plus.'; end if;
  if public._fold(v_g) = public._fold(coalesce(t.grade, '')) then
    raise exception '%', case when t.id = me.id then 'Tu as déjà ce grade.' else t.display_name || ' a déjà ce grade.' end;
  end if;
  if exists (select 1 from public.member_requests where user_id = t.id and kind = 'grade' and status = 'en_attente') then
    raise exception 'Une demande de grade est déjà en attente pour %.',
      case when t.id = me.id then 'toi' else t.display_name end;
  end if;
  insert into public.member_requests (user_id, kind, grade, old_grade, message, created_by)
  values (t.id, 'grade', v_g, coalesce(t.grade, ''), v_msg, me.id)
  returning id into v_id;
  perform public._notify_many(public._request_deciders(null, t.id, true), 'demande',
    'Grade : ' || t.display_name || ' → ' || v_g,
    case when t.id <> me.id then 'Proposé par ' || me.display_name || '. ' else '' end
      || coalesce(nullif(v_msg, ''), 'Une demande de grade attend ta décision.'), '#/demandes');
  if t.id <> me.id then
    perform public._notify(t.id, 'demande', 'Proposition de grade : ' || v_g,
      me.display_name || ' propose de te faire passer ' || v_g || '. La Gérance doit valider.', '#/demandes');
  end if;
  return v_id;
end $$;

-- Réponse à une demande. Grade : la Gérance. Branche : le chef de la branche visée ou la Gérance
-- (la Gérance seule pour un chef qui veut changer de branche : il ne dirige plus sa branche après).
create or replace function public.decide_request(p_id uuid, p_accept boolean, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  r       public.member_requests;
  t       public.profiles;
  v_name  text;
  v_note  text := left(btrim(coalesce(p_note, '')), 600);
  v_what  text;
  v_title text;
  v_body  text;
begin
  select * into r from public.member_requests where id = p_id for update;
  if r.id is null then raise exception 'Demande introuvable.'; end if;
  if r.status <> 'en_attente' then raise exception 'Cette demande a déjà reçu une réponse.'; end if;
  select * into t from public.profiles where id = r.user_id for update;
  select name into v_name from public.branches where id = r.branch;
  if r.kind = 'grade' then
    if me.role <> 'gerance' then raise exception 'Seule la Gérance valide les changements de grade.'; end if;
    v_what := 'passer ' || r.grade;
  else
    if r.user_id = me.id then raise exception 'Tu ne peux pas décider de ta propre demande.'; end if;
    if not (me.role = 'gerance'
            or (me.role = 'chef' and me.branch = r.branch and not (t.role = 'chef' and r.action = 'changer'))) then
      raise exception '%', case when t.role = 'chef' and r.action = 'changer'
                                then 'Un chef qui change de branche : seule la Gérance décide.'
                                else 'Seuls le chef de la branche ' || v_name || ' et la Gérance décident de cette demande.' end;
    end if;
    v_what := public._request_text(r.action, r.branch);
  end if;
  if p_accept then
    if t.status <> 'actif' then raise exception 'Ce compte n''est plus actif : refuse la demande.'; end if;
    if r.kind = 'grade' then
      update public.profiles set grade = r.grade where id = t.id;
      v_title := 'Nouveau grade : ' || r.grade;
      v_body := 'La Gérance a validé ton passage au grade ' || r.grade || '.';
    elsif r.action = 'changer' then
      if t.branch is distinct from r.branch then
        update public.profiles
           set branches = (case when r.keep_old then t.branches else array_remove(t.branches, t.branch) end) || r.branch,
               branch = r.branch,
               role = case when t.role = 'chef' then 'membre' else t.role end
         where id = t.id;
      end if;
      v_title := 'Tu passes dans la branche ' || v_name;
      v_body := 'Ta demande est acceptée : ' || v_name || ' est maintenant ta branche principale.'
        || case when t.role = 'chef' then ' Tu n''es plus chef de branche.' else '' end;
    elsif r.action = 'rejoindre' then
      update public.profiles set branches = t.branches || r.branch where id = t.id;
      v_title := 'Tu rejoins la branche ' || v_name;
      v_body := 'Ta demande est acceptée : tu fais maintenant partie de la branche ' || v_name || '.';
    else
      if r.branch = t.branch then
        raise exception '% est maintenant sa branche principale : passe par Gérance → Rôles.', v_name;
      end if;
      update public.profiles set branches = array_remove(t.branches, r.branch) where id = t.id;
      v_title := 'Tu quittes la branche ' || v_name;
      v_body := 'Ta demande est acceptée : tu ne fais plus partie de la branche ' || v_name || '.';
    end if;
  else
    v_title := 'Demande refusée';
    v_body := 'Ta demande pour ' || v_what || ' est refusée'
      || case when v_note <> '' then ' : ' || v_note else '.' end;
  end if;
  update public.member_requests
     set status = case when p_accept then 'acceptee' else 'refusee' end,
         decided_by = me.id, decided_at = now(), decision_note = v_note
   where id = r.id;
  perform public._notify(r.user_id, 'demande', v_title, v_body, '#/demandes');
  if r.created_by is not null and r.created_by <> r.user_id and r.created_by <> me.id then
    perform public._notify(r.created_by, 'demande',
      case when p_accept then 'Proposition acceptée' else 'Proposition refusée' end,
      t.display_name || ' : ' || v_what || case when p_accept then ', c''est validé.' else ', refusé.' end
        || case when not p_accept and v_note <> '' then ' ' || v_note else '' end, '#/demandes');
  end if;
  perform public._log(case when p_accept then 'demande.acceptee' else 'demande.refusee' end,
    format('a %s que %s puisse %s', case when p_accept then 'accepté' else 'refusé' end, t.display_name, v_what),
    '#/demandes', 'gerance');
end $$;

-- Annulation d'une demande en attente : la personne concernée, celui qui l'a faite, ou la Gérance
create or replace function public.cancel_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  r  public.member_requests;
begin
  select * into r from public.member_requests where id = p_id for update;
  if r.id is null then raise exception 'Demande introuvable.'; end if;
  if r.status <> 'en_attente' then raise exception 'Cette demande a déjà reçu une réponse.'; end if;
  if r.user_id <> me.id and r.created_by is distinct from me.id and me.role <> 'gerance' then
    raise exception 'Seule la personne qui a fait la demande peut l''annuler.';
  end if;
  update public.member_requests set status = 'annulee', decided_by = me.id, decided_at = now() where id = p_id;
end $$;

drop function if exists public.update_member(uuid, text, text, text, text);
drop function if exists public.update_member(uuid, text, text, text, text, text[]);
-- p_stock_manager : droit « Intendance » (gérer l'entrepôt). Absent : le droit ne change pas.
create or replace function public.update_member(p_user uuid, p_branch text, p_role text, p_grade text,
                                                p_status text, p_branches text[] default null,
                                                p_stock_manager boolean default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  t  public.profiles;
  v_new text[];
  v_b   record;
begin
  select * into t from public.profiles where id = p_user for update;
  if t.id is null then raise exception 'Membre introuvable.'; end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch) then
    raise exception 'Branche inconnue.';
  end if;
  if p_role not in ('membre', 'chef', 'gerance') then raise exception 'Rôle inconnu.'; end if;
  if p_status not in ('en_attente', 'actif', 'suspendu', 'ancien', 'refuse') then raise exception 'Statut inconnu.'; end if;
  if t.role = 'gerance' and t.status = 'actif' and (p_role <> 'gerance' or p_status <> 'actif')
     and (select count(*) from public.profiles where role = 'gerance' and status = 'actif') <= 1 then
    raise exception 'Il doit rester au moins une personne à la Gérance.';
  end if;
  -- p_branches absent (ancienne page) : les autres branches restent, seule la principale change.
  update public.profiles set
    branch = p_branch,
    branches = case when p_branch is null then '{}'
                    when p_branches is null then array_remove(t.branches, t.branch)
                    else p_branches end,
    role = p_role, grade = left(coalesce(p_grade, ''), 40), status = p_status,
    stock_manager = coalesce(p_stock_manager, stock_manager),
    joined_at = case when p_status = 'actif' then coalesce(joined_at, now()) else joined_at end
  where id = p_user
  returning branches into v_new;
  if p_stock_manager is not null and p_stock_manager is distinct from t.stock_manager then
    perform public._notify(p_user, 'role',
      case when p_stock_manager then 'Tu fais partie de l''intendance' else 'Tu ne fais plus partie de l''intendance' end,
      case when p_stock_manager then 'Tu gères maintenant l''entrepôt : ventes, prix, mouvements et demandes.'
           else 'La gestion de l''entrepôt revient à la Gérance et à l''intendance.' end, '#/entrepot');
  end if;
  if p_role is distinct from t.role then
    perform public._notify(p_user, 'role', 'Ton rôle a changé',
      'Tu es maintenant ' || case p_role when 'gerance' then 'à la Gérance' when 'chef' then 'chef de branche'
                                         else 'membre' end || '.', '#/casier');
  end if;
  for v_b in select b.id, b.name from public.branches b
             where b.id = any(v_new) and not (b.id = any(coalesce(t.branches, '{}'))) order by b.sort_order loop
    perform public._notify(p_user, 'branche', 'Nouvelle branche : ' || v_b.name,
                           'Tu fais désormais partie de la branche ' || v_b.name || '.', '#/branche/' || v_b.id);
  end loop;
  perform public._log('membre.modifie', format('a mis à jour la fiche de %s', t.display_name),
                      '#/casier/' || p_user, 'gerance');
end $$;

create or replace function public.set_member_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  v_name text;
begin
  if char_length(coalesce(p_password, '')) < 6 then
    raise exception 'Le mot de passe doit faire au moins 6 caractères.';
  end if;
  select display_name into v_name from public.profiles where id = p_user;
  if v_name is null then raise exception 'Membre introuvable.'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user;
  if not found then raise exception 'Compte introuvable.'; end if;
  perform public._log('membre.mot_de_passe', format('a réinitialisé le mot de passe de %s', v_name),
                      '#/gerance/membres', 'gerance');
end $$;

create or replace function public.delete_member(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  v_name text;
begin
  if p_user = me.id then raise exception 'Tu ne peux pas supprimer ton propre compte.'; end if;
  select display_name into v_name from public.profiles where id = p_user;
  if v_name is null then raise exception 'Membre introuvable.'; end if;
  delete from auth.users where id = p_user;
  perform public._log('membre.supprime', format('a supprimé le compte de %s', v_name),
                      '#/gerance/membres', 'gerance');
end $$;

-- Inscription depuis le site. Le compte est créé déjà confirmé : Supabase n'envoie aucun e-mail,
-- donc ni le réglage « Confirm email » ni la limite de 2 e-mails par heure ne bloquent les inscriptions.
-- Le déclencheur on_auth_user_created crée ensuite la fiche du membre, en attente de validation.
drop function if exists public.register(text, text, text, text);
create or replace function public.register(p_email text, p_display_name text, p_password text,
                                           p_branch_wish text default null, p_branch_wishes text[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_user   text := split_part(lower(btrim(coalesce(p_email, ''))), '@', 1);
  v_name   text := left(btrim(coalesce(p_display_name, '')), 40);
  v_wishes text[];
  v_id     uuid := gen_random_uuid();
begin
  if v_email !~ '^[a-z0-9._-]{3,24}@[a-z0-9-]+(\.[a-z0-9-]+)+$' or v_user ~ '(^\.|\.$|\.\.)' then
    raise exception 'L''identifiant doit faire 3 à 24 caractères : lettres, chiffres, espaces, point, tiret ou tiret bas.';
  end if;
  if char_length(v_name) < 2 then raise exception 'Indique le nom à afficher.'; end if;
  if char_length(coalesce(p_password, '')) < 6 then
    raise exception 'Le mot de passe doit faire au moins 6 caractères.';
  end if;
  if octet_length(p_password) > 72 then raise exception 'Le mot de passe est trop long (72 caractères au plus).'; end if;
  select coalesce(array_agg(b.id order by b.sort_order, b.id), '{}') into v_wishes
  from public.branches b
  where b.id = any(coalesce(p_branch_wishes, '{}') || coalesce(p_branch_wish, ''));
  if exists (select 1 from auth.users where lower(email) = v_email)
     or exists (select 1 from public.profiles where username = v_user) then
    raise exception 'Cet identifiant est déjà pris.';
  end if;
  -- Garde-fous contre les robots, assez larges pour que toute la section s'inscrive le même soir.
  if (select count(*) from auth.users where created_at > now() - interval '10 minutes') >= 50 then
    raise exception 'Beaucoup d''inscriptions en même temps : réessaie dans quelques minutes.';
  end if;
  if (select count(*) from public.profiles where status = 'en_attente') >= 200 then
    raise exception 'Trop d''inscriptions attendent déjà leur validation. Réessaie quand la Gérance les aura traitées.';
  end if;

  begin
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
            extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
            '{"provider": "email", "providers": ["email"]}'::jsonb,
            jsonb_build_object('username', v_user, 'display_name', v_name, 'branch_wishes', to_jsonb(v_wishes)),
            now(), now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at,
                                 created_at, updated_at)
    values (v_id::text, v_id,
            jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
            'email', null, now(), now());
  exception when unique_violation then
    raise exception 'Cet identifiant est déjà pris.';
  end;
  return jsonb_build_object('id', v_id, 'email', v_email);
end $$;

-- ═════════════════════════════ ACTIONS : EXPÉDITIONS ══════════════════════

-- Expédition verrouillée pour modification, si l'appelant en a le droit
create or replace function public._managed_expedition(p_id uuid) returns public.expeditions
language plpgsql security definer set search_path = public as $$
declare e public.expeditions;
begin
  perform public._me();
  select * into e from public.expeditions where id = p_id for update;
  if e.id is null then raise exception 'Expédition introuvable.'; end if;
  if not public.can_manage_expedition(p_id) then
    raise exception 'Seul le chef de cette expédition (ou la Gérance) peut faire ça.';
  end if;
  return e;
end $$;

create or replace function public.create_expedition(
  p_title text, p_tier text default 'mineure', p_location_id uuid default null,
  p_location_name text default '', p_branch text default null, p_restricted boolean default false,
  p_description text default '', p_scheduled_at timestamptz default null, p_max int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  v_id    uuid;
  v_loc   text;
  v_title text := left(btrim(coalesce(p_title, '')), 90);
  v_place text;
begin
  if char_length(v_title) < 2 then raise exception 'Donne un nom à l''expédition.'; end if;
  if p_tier not in ('mineure', 'majeure', 'legendaire') then raise exception 'Rang d''expédition inconnu.'; end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch) then
    raise exception 'Branche inconnue.';
  end if;
  if coalesce(p_restricted, false) and p_branch is null then
    raise exception 'Choisis la branche à qui l''expédition est réservée.';
  end if;
  if p_location_id is not null then
    select name into v_loc from public.locations where id = p_location_id;
    if v_loc is null then raise exception 'Lieu introuvable.'; end if;
  end if;
  v_place := left(coalesce(v_loc, btrim(coalesce(p_location_name, ''))), 120);

  insert into public.expeditions (title, kind, tier, location_id, location_name, branch, restricted,
                                  description, scheduled_at, max_participants, created_by)
  values (v_title, 'speciale', p_tier, p_location_id, v_place, p_branch, coalesce(p_restricted, false),
          left(coalesce(p_description, ''), 4000), p_scheduled_at, nullif(p_max, 0), me.id)
  returning id into v_id;

  insert into public.expedition_participants (expedition_id, user_id, is_leader, added_by)
  values (v_id, me.id, true, me.id);

  perform public._log('expedition.lancee',
    format('a lancé l''expédition %s « %s »', public._tier_label(p_tier), v_title), '#/expedition/' || v_id);
  perform public._notify_many(
    public._active_ids(case when coalesce(p_restricted, false) then p_branch end, me.id), 'expedition',
    'Nouvelle expédition : ' || v_title,
    format('%s lance une expédition %s%s. Ouvre-la pour participer.', me.display_name,
           public._tier_label(p_tier), case when v_place <> '' then ' à ' || v_place else '' end),
    '#/expedition/' || v_id);
  return v_id;
end $$;

create or replace function public.update_expedition(
  p_id uuid, p_title text, p_tier text, p_location_id uuid, p_location_name text, p_branch text,
  p_restricted boolean, p_description text, p_scheduled_at timestamptz, p_max int)
returns void language plpgsql security definer set search_path = public as $$
declare
  e     public.expeditions := public._managed_expedition(p_id);
  v_loc text;
  v_new text;
  v_ids uuid[];
begin
  if e.status in ('cloturee', 'annulee') then raise exception 'Cette expédition est verrouillée.'; end if;
  if char_length(btrim(coalesce(p_title, ''))) < 2 then raise exception 'Donne un nom à l''expédition.'; end if;
  if p_tier not in ('mineure', 'majeure', 'legendaire') then raise exception 'Rang d''expédition inconnu.'; end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch) then
    raise exception 'Branche inconnue.';
  end if;
  if coalesce(p_restricted, false) and p_branch is null then
    raise exception 'Choisis la branche à qui l''expédition est réservée.';
  end if;
  if p_location_id is not null then
    select name into v_loc from public.locations where id = p_location_id;
    if v_loc is null then raise exception 'Lieu introuvable.'; end if;
  end if;
  update public.expeditions set
    title = left(btrim(p_title), 90), tier = p_tier, location_id = p_location_id,
    location_name = left(coalesce(v_loc, btrim(coalesce(p_location_name, ''))), 120),
    branch = p_branch, restricted = coalesce(p_restricted, false),
    description = left(coalesce(p_description, ''), 4000), scheduled_at = p_scheduled_at,
    max_participants = nullif(p_max, 0)
  where id = p_id
  returning location_name into v_new;
  -- Nouveau lieu : les inscrits sont prévenus
  if e.location_id is distinct from p_location_id or e.location_name is distinct from v_new then
    select coalesce(array_agg(user_id), '{}') into v_ids from public.expedition_participants
    where expedition_id = p_id and user_id <> auth.uid();
    perform public._notify_many(v_ids, 'expedition',
      'Nouveau lieu : ' || coalesce(nullif(v_new, ''), 'non précisé'),
      format('Le lieu de l''expédition n°%s change : « %s ».', e.num, coalesce(nullif(v_new, ''), 'non précisé')),
      '#/expedition/' || p_id);
  end if;
end $$;

-- Expédition du jour : le lieu est tiré au sort en jeu, puis noté ici (une seule par jour pour toute la section)
drop function if exists public.draw_daily();
drop function if exists public.redraw_daily(uuid);
create or replace function public.launch_daily(p_location_id uuid default null, p_location_name text default '',
                                               p_description text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  s      public.settings;
  v_day  date := public._today();
  v_old  public.expeditions;
  v_id   uuid;
  v_name text;
begin
  select * into v_old from public.expeditions
  where kind = 'quotidienne' and day = v_day and status <> 'annulee';
  if v_old.id is not null then
    return jsonb_build_object('id', v_old.id, 'existing', true, 'location_name', v_old.location_name);
  end if;

  if p_location_id is not null then
    select name into v_name from public.locations where id = p_location_id;
    if v_name is null then raise exception 'Ce lieu n''est plus dans l''Atlas.'; end if;
  else
    v_name := left(btrim(coalesce(p_location_name, '')), 120);
    if char_length(v_name) < 2 then raise exception 'Indique le lieu tiré au sort en jeu.'; end if;
  end if;

  select * into s from public.settings where id = 1;
  begin
    insert into public.expeditions (title, kind, tier, location_id, location_name, description, day, created_by)
    values ('Expédition du ' || to_char(v_day, 'DD/MM/YYYY'), 'quotidienne', s.daily_tier,
            p_location_id, v_name, left(coalesce(p_description, ''), 4000), v_day, me.id)
    returning id into v_id;
  exception when unique_violation then
    select * into v_old from public.expeditions
    where kind = 'quotidienne' and day = v_day and status <> 'annulee';
    return jsonb_build_object('id', v_old.id, 'existing', true, 'location_name', v_old.location_name);
  end;

  insert into public.expedition_participants (expedition_id, user_id, is_leader, added_by)
  values (v_id, me.id, true, me.id);
  perform public._log('expedition.jour', format('a lancé l''expédition du jour : « %s »', v_name),
                      '#/expedition/' || v_id);
  perform public._notify_many(public._active_ids(null, me.id), 'expedition',
    'Expédition du jour : ' || v_name,
    format('Le lieu tiré au sort en jeu est « %s ». Inscris-toi pour en être.', v_name), '#/expedition/' || v_id);
  return jsonb_build_object('id', v_id, 'existing', false, 'location_name', v_name);
end $$;

create or replace function public.join_expedition(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  e  public.expeditions;
  n  int;
begin
  select * into e from public.expeditions where id = p_id for update;
  if e.id is null then raise exception 'Expédition introuvable.'; end if;
  if e.status not in ('ouverte', 'en_cours') then
    raise exception 'Les inscriptions sont fermées pour cette expédition.';
  end if;
  if e.restricted and not coalesce(e.branch = any(me.branches), false) and me.role <> 'gerance' then
    raise exception 'Cette expédition est réservée à la branche %.',
      (select name from public.branches where id = e.branch);
  end if;
  if exists (select 1 from public.expedition_participants where expedition_id = p_id and user_id = me.id) then
    return;
  end if;
  if e.max_participants is not null then
    select count(*) into n from public.expedition_participants where expedition_id = p_id;
    if n >= e.max_participants then raise exception 'L''expédition est complète.'; end if;
  end if;
  insert into public.expedition_participants (expedition_id, user_id, added_by) values (p_id, me.id, me.id);
  perform public._log('expedition.participe', format('participe à « %s »', e.title), '#/expedition/' || p_id);
  if e.created_by is distinct from me.id then
    perform public._notify(e.created_by, 'participant', me.display_name || ' rejoint ton expédition',
                           e.title, '#/expedition/' || p_id);
  end if;
end $$;

create or replace function public.leave_expedition(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  e  public.expeditions;
  ep public.expedition_participants;
begin
  select * into e from public.expeditions where id = p_id for update;
  if e.id is null then raise exception 'Expédition introuvable.'; end if;
  select * into ep from public.expedition_participants where expedition_id = p_id and user_id = me.id;
  if ep.user_id is null then return; end if;
  if e.status not in ('ouverte', 'en_cours') then
    raise exception 'Trop tard pour se désinscrire : l''expédition est terminée.';
  end if;
  if ep.is_leader then
    raise exception 'Tu mènes cette expédition : passe le commandement à quelqu''un ou annule-la.';
  end if;
  delete from public.expedition_participants where expedition_id = p_id and user_id = me.id;
end $$;

create or replace function public.add_participant(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  e public.expeditions := public._managed_expedition(p_id);
  t public.profiles;
begin
  if e.status in ('cloturee', 'annulee') then raise exception 'Cette expédition est verrouillée.'; end if;
  select * into t from public.profiles where id = p_user and status = 'actif';
  if t.id is null then raise exception 'Membre introuvable.'; end if;
  insert into public.expedition_participants (expedition_id, user_id, added_by)
  values (p_id, p_user, auth.uid()) on conflict do nothing;
  if found and p_user <> auth.uid() then
    perform public._notify(p_user, 'participant', 'Tu fais partie de « ' || e.title || ' »',
                           'Le chef d''expédition t''a ajouté·e à la liste.', '#/expedition/' || p_id);
  end if;
end $$;

create or replace function public.remove_participant(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e public.expeditions := public._managed_expedition(p_id);
begin
  if e.status in ('cloturee', 'annulee') then raise exception 'Cette expédition est verrouillée.'; end if;
  if exists (select 1 from public.expedition_participants
             where expedition_id = p_id and user_id = p_user and is_leader) then
    raise exception 'Impossible de retirer le chef d''expédition.';
  end if;
  delete from public.expedition_participants where expedition_id = p_id and user_id = p_user;
end $$;

create or replace function public.transfer_expedition(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e public.expeditions := public._managed_expedition(p_id);
begin
  if e.status in ('cloturee', 'annulee') then raise exception 'Cette expédition est verrouillée.'; end if;
  if not exists (select 1 from public.expedition_participants
                 where expedition_id = p_id and user_id = p_user and not absent) then
    raise exception 'La personne doit participer à l''expédition.';
  end if;
  update public.expedition_participants set is_leader = (user_id = p_user) where expedition_id = p_id;
  update public.expeditions set created_by = p_user where id = p_id;
  perform public._notify(p_user, 'commandement', 'Tu mènes « ' || e.title || ' »',
                         'Le commandement de l''expédition t''a été confié.', '#/expedition/' || p_id);
end $$;

create or replace function public.start_expedition(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  e     public.expeditions := public._managed_expedition(p_id);
  v_ids uuid[];
begin
  if e.status <> 'ouverte' then raise exception 'L''expédition a déjà commencé.'; end if;
  update public.expeditions set status = 'en_cours', started_at = now() where id = p_id;
  select coalesce(array_agg(user_id), '{}') into v_ids from public.expedition_participants
  where expedition_id = p_id and user_id <> auth.uid();
  perform public._notify_many(v_ids, 'depart', 'Départ : ' || e.title,
    'L''expédition vient de partir' || case when e.location_name <> '' then ' pour ' || e.location_name else '' end || '.',
    '#/expedition/' || p_id);
  perform public._log('expedition.depart', format('a donné le départ de « %s »', e.title), '#/expedition/' || p_id);
end $$;

create or replace function public.end_expedition(p_id uuid, p_minutes int default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  e     public.expeditions := public._managed_expedition(p_id);
  v_min int;
begin
  if e.status not in ('ouverte', 'en_cours') then raise exception 'L''expédition est déjà rentrée.'; end if;
  if p_minutes is not null and (p_minutes < 0 or p_minutes > 10080) then raise exception 'Durée invalide.'; end if;
  if e.status = 'en_cours' then
    v_min := coalesce(p_minutes, greatest(1, round(extract(epoch from (now() - e.started_at)) / 60.0)::int));
    update public.expeditions set status = 'terminee', ended_at = now(), duration_minutes = v_min where id = p_id;
  else
    v_min := coalesce(p_minutes, 0);
    update public.expeditions set status = 'terminee', started_at = now() - make_interval(mins => v_min),
           ended_at = now(), duration_minutes = v_min where id = p_id;
  end if;
  perform public._log('expedition.retour',
    format('a signalé le retour de « %s » (%s)', e.title, public._duration(v_min)), '#/expedition/' || p_id);
end $$;

create or replace function public.save_report(p_id uuid, p_chest boolean, p_findings text, p_debrief text,
                                              p_minutes int, p_loot jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare e public.expeditions := public._managed_expedition(p_id);
begin
  if e.status not in ('en_cours', 'terminee') then
    raise exception 'Le compte-rendu se remplit au retour, avant la clôture.';
  end if;
  if p_minutes is not null and (p_minutes < 0 or p_minutes > 10080) then raise exception 'Durée invalide.'; end if;
  update public.expeditions set
    chest_opened = p_chest,
    findings = left(coalesce(p_findings, ''), 4000),
    debrief = left(coalesce(p_debrief, ''), 8000),
    duration_minutes = coalesce(p_minutes, duration_minutes)
  where id = p_id;
  if p_loot is not null then
    delete from public.expedition_loot where expedition_id = p_id;
    insert into public.expedition_loot (expedition_id, resource_id, quantity)
    select p_id, x.resource_id, sum(x.quantity)
    from jsonb_to_recordset(p_loot) as x(resource_id uuid, quantity int)
    where x.quantity > 0 and exists (select 1 from public.resources r where r.id = x.resource_id)
    group by x.resource_id;
  end if;
  if p_chest is true and e.chest_opened is distinct from true then
    perform public._log('expedition.coffre', format('a ouvert le coffre de « %s »', e.title),
                        '#/expedition/' || p_id);
  end if;
end $$;

create or replace function public.rate_participant(p_id uuid, p_user uuid, p_rating int, p_comment text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  e  public.expeditions := public._managed_expedition(p_id);
  me public.profiles := public._me();
  ep public.expedition_participants;
begin
  if e.status not in ('terminee', 'cloturee') then
    raise exception 'Les avis se donnent au retour de l''expédition.';
  end if;
  select * into ep from public.expedition_participants where expedition_id = p_id and user_id = p_user;
  if ep.user_id is null then raise exception 'Cette personne ne participe pas à l''expédition.'; end if;
  if p_user = me.id and me.role <> 'gerance' then raise exception 'Tu ne peux pas te noter toi-même.'; end if;
  if ep.payroll_id is not null then raise exception 'Participation déjà payée : l''avis est verrouillé.'; end if;
  if p_rating is null then
    delete from public.participation_reviews where expedition_id = p_id and user_id = p_user;
    return;
  end if;
  if p_rating not between 1 and 5 then raise exception 'La note va de 1 à 5.'; end if;
  insert into public.participation_reviews (expedition_id, user_id, rating, comment, reviewer, updated_at)
  values (p_id, p_user, p_rating, left(coalesce(p_comment, ''), 1000), me.id, now())
  on conflict (expedition_id, user_id) do update
    set rating = excluded.rating, comment = excluded.comment, reviewer = excluded.reviewer, updated_at = now();
  perform public._notify(p_user, 'avis',
    'Avis reçu : ' || p_rating || '/5',
    format('%s a évalué ton implication dans « %s ».', me.display_name, e.title), '#/expedition/' || p_id);
end $$;

create or replace function public.set_absent(p_id uuid, p_user uuid, p_absent boolean) returns void
language plpgsql security definer set search_path = public as $$
declare e public.expeditions := public._managed_expedition(p_id);
begin
  if e.status = 'annulee' then raise exception 'Expédition annulée.'; end if;
  update public.expedition_participants set absent = coalesce(p_absent, false)
  where expedition_id = p_id and user_id = p_user and payroll_id is null;
  if not found then raise exception 'Participation introuvable ou déjà payée.'; end if;
end $$;

create or replace function public.close_expedition(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  e       public.expeditions := public._managed_expedition(p_id);
  me      public.profiles := public._me();
  v_value bigint;
  v_ids   uuid[];
begin
  if e.status <> 'terminee' then raise exception 'Signale d''abord le retour de l''expédition.'; end if;
  insert into public.stock_movements (resource_id, delta, kind, expedition_id, created_by, note)
  select l.resource_id, l.quantity, 'expedition', p_id, me.id, 'Butin de l''expédition n°' || e.num
  from public.expedition_loot l where l.expedition_id = p_id;
  select coalesce(sum(l.quantity::bigint * r.price), 0) into v_value
  from public.expedition_loot l join public.resources r on r.id = l.resource_id where l.expedition_id = p_id;
  update public.expeditions set status = 'cloturee', closed_at = now(), closed_by = me.id where id = p_id;
  select coalesce(array_agg(user_id), '{}') into v_ids from public.expedition_participants
  where expedition_id = p_id and user_id <> me.id;
  perform public._notify_many(v_ids, 'cloture', 'Expédition clôturée : ' || e.title,
    format('Le butin (≈ %s) est à l''entrepôt. Ta participation comptera dans la prochaine paie.', public._money(v_value)),
    '#/expedition/' || p_id);
  perform public._log('expedition.cloturee',
    format('a clôturé « %s » : butin déposé à l''entrepôt (≈ %s)', e.title, public._money(v_value)),
    '#/expedition/' || p_id);
end $$;

create or replace function public.reopen_expedition(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  e  public.expeditions;
begin
  select * into e from public.expeditions where id = p_id for update;
  if e.id is null then raise exception 'Expédition introuvable.'; end if;
  if e.status <> 'cloturee' then raise exception 'Seule une expédition clôturée peut être rouverte.'; end if;
  if exists (select 1 from public.expedition_participants where expedition_id = p_id and payroll_id is not null) then
    raise exception 'Impossible : des participations ont déjà été payées.';
  end if;
  if exists (select 1 from public.expedition_loot l join public.resources r on r.id = l.resource_id
             where l.expedition_id = p_id and r.quantity < l.quantity) then
    raise exception 'Impossible : une partie du butin a déjà quitté l''entrepôt.';
  end if;
  insert into public.stock_movements (resource_id, delta, kind, expedition_id, created_by, note)
  select l.resource_id, -l.quantity, 'annulation', p_id, me.id, 'Réouverture de l''expédition n°' || e.num
  from public.expedition_loot l where l.expedition_id = p_id;
  update public.expeditions set status = 'terminee', closed_at = null, closed_by = null where id = p_id;
  perform public._log('expedition.rouverte', format('a rouvert « %s » (butin retiré de l''entrepôt)', e.title),
                      '#/expedition/' || p_id, 'gerance');
end $$;

create or replace function public.cancel_expedition(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  e     public.expeditions := public._managed_expedition(p_id);
  v_ids uuid[];
begin
  if e.status not in ('ouverte', 'en_cours', 'terminee') then
    raise exception 'Cette expédition ne peut plus être annulée.';
  end if;
  -- Partie, elle a eu lieu : seule la Gérance peut encore l'annuler.
  if e.status <> 'ouverte' and not public.is_gerance() then
    raise exception 'Cette expédition a eu lieu : seule la Gérance peut l''annuler ou la supprimer.';
  end if;
  update public.expeditions set status = 'annulee' where id = p_id;
  select coalesce(array_agg(user_id), '{}') into v_ids from public.expedition_participants
  where expedition_id = p_id and user_id <> auth.uid();
  perform public._notify_many(v_ids, 'annulation', 'Expédition annulée : ' || e.title, '', '#/expedition/' || p_id);
  perform public._log('expedition.annulee', format('a annulé « %s »', e.title), '#/expedition/' || p_id);
end $$;

-- Supprimer une expédition du registre, réservé à la Gérance. Pour une expédition clôturée,
-- p_remove_loot retire aussi son butin de l'entrepôt.
create or replace function public.delete_expedition(p_id uuid, p_remove_loot boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare
  me    public.profiles := public._gerance();
  e     public.expeditions;
  v_ids uuid[];
begin
  select * into e from public.expeditions where id = p_id for update;
  if e.id is null then raise exception 'Expédition introuvable.'; end if;
  if e.status = 'cloturee' and coalesce(p_remove_loot, false) then
    if exists (select 1 from public.expedition_loot l join public.resources r on r.id = l.resource_id
               where l.expedition_id = p_id and r.quantity < l.quantity) then
      raise exception 'Impossible de retirer le butin : une partie a déjà quitté l''entrepôt.';
    end if;
    insert into public.stock_movements (resource_id, delta, kind, expedition_id, created_by, note)
    select l.resource_id, -l.quantity, 'annulation', p_id, me.id, 'Suppression de l''expédition n°' || e.num
    from public.expedition_loot l where l.expedition_id = p_id;
  end if;
  select coalesce(array_agg(user_id), '{}') into v_ids from public.expedition_participants
  where expedition_id = p_id and user_id <> me.id;
  -- les anciens liens vers la fiche mèneraient à une page vide
  update public.notifications set link = '' where link = '#/expedition/' || p_id;
  update public.activity_log set link = '' where link = '#/expedition/' || p_id;
  delete from public.expeditions where id = p_id;
  perform public._notify_many(v_ids, 'annulation', 'Expédition supprimée : ' || e.title,
    'La Gérance l''a retirée du registre : elle n''est plus dans ton casier.', '');
  perform public._log('expedition.supprimee',
    format('a supprimé l''expédition n°%s « %s »%s', e.num, e.title,
           case when e.status = 'cloturee' and coalesce(p_remove_loot, false) then ' et retiré son butin de l''entrepôt' else '' end),
    '', 'gerance');
end $$;

-- ═════════════════════════════ ACTIONS : STOCK & VENTES ═══════════════════

create or replace function public.stock_move(p_resource uuid, p_delta int, p_kind text, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  r       public.resources;
  v_delta int;
begin
  if not public.can_manage_stock() then raise exception 'Seules la Gérance et l''intendance gèrent l''entrepôt.'; end if;
  if p_kind not in ('depot', 'retrait', 'ajustement') then raise exception 'Type de mouvement inconnu.'; end if;
  if coalesce(p_delta, 0) = 0 then raise exception 'Indique une quantité.'; end if;
  select * into r from public.resources where id = p_resource for update;
  if r.id is null then raise exception 'Ressource introuvable.'; end if;
  v_delta := case p_kind when 'depot' then abs(p_delta) when 'retrait' then -abs(p_delta) else p_delta end;
  if r.quantity + v_delta < 0 then
    raise exception 'Stock insuffisant : il reste % × %.', r.quantity, r.name;
  end if;
  insert into public.stock_movements (resource_id, delta, kind, note, created_by)
  values (p_resource, v_delta, p_kind, left(coalesce(p_note, ''), 300), me.id);
  perform public._log('stock.' || p_kind,
    case p_kind when 'depot' then format('a déposé %s × %s à l''entrepôt', abs(v_delta), r.name)
                when 'retrait' then format('a retiré %s × %s de l''entrepôt', abs(v_delta), r.name)
                else format('a ajusté le stock de %s (%s%s)', r.name, case when v_delta > 0 then '+' else '' end, v_delta) end,
    '#/entrepot');
end $$;

drop function if exists public.record_sale(jsonb, text, text);
drop function if exists public.record_sale(jsonb, text, text, boolean);
-- p_from_stock = false : vente faite en jeu, les ressources ne sortent pas de l'entrepôt du site
-- p_discount : remise de 10 % sur toute la vente, avec une raison obligatoire (p_discount_reason)
create or replace function public.record_sale(p_items jsonb, p_buyer text default '', p_note text default '',
                                              p_from_stock boolean default true,
                                              p_discount boolean default false, p_discount_reason text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me       public.profiles := public._me();
  v_id     uuid;
  v_num    bigint;
  v_gross  bigint;
  v_total  bigint;
  v_bad    record;
  v_keep   text;
  v_stock  boolean := coalesce(p_from_stock, true);
  v_disc   boolean := coalesce(p_discount, false);
  v_pct    int     := case when coalesce(p_discount, false) then 10 else 0 end;
  v_reason text    := case when coalesce(p_discount, false) then left(btrim(coalesce(p_discount_reason, '')), 200) else '' end;
begin
  if not public.can_manage_stock() then
    raise exception 'Seules la Gérance et l''intendance peuvent enregistrer une vente.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Ajoute au moins une ressource à vendre.';
  end if;
  if v_disc and char_length(v_reason) < 2 then
    raise exception 'Indique la raison de la remise de 10 %%.';
  end if;
  select r.name into v_keep
  from jsonb_to_recordset(p_items) as x(resource_id uuid, quantity int, unit_price int)
  join public.resources r on r.id = x.resource_id
  where x.quantity > 0 and not r.sellable
  limit 1;
  if v_keep is not null then
    raise exception '% ne se revend pas : retire-le de la vente.', v_keep;
  end if;
  perform pg_advisory_xact_lock(424242);

  if v_stock then
    select r.name, r.quantity, sum(x.quantity) as wanted into v_bad
    from jsonb_to_recordset(p_items) as x(resource_id uuid, quantity int, unit_price int)
    join public.resources r on r.id = x.resource_id
    where x.quantity > 0
    group by r.id, r.name, r.quantity
    having sum(x.quantity) > r.quantity
    limit 1;
    if v_bad.name is not null then
      raise exception 'Stock insuffisant pour % : % en stock, % demandé(s). Coche « Vente hors entrepôt » si les ressources ne sont pas passées par le stock du site.',
        v_bad.name, v_bad.quantity, v_bad.wanted;
    end if;
  end if;

  insert into public.sales (buyer, note, sold_by, from_stock, discount_pct, discount_reason)
  values (left(btrim(coalesce(p_buyer, '')), 80), left(coalesce(p_note, ''), 500), me.id, v_stock, v_pct, v_reason)
  returning id, num into v_id, v_num;

  insert into public.sale_items (sale_id, resource_id, quantity, unit_price)
  select v_id, x.resource_id, x.quantity, greatest(0, coalesce(x.unit_price, r.price))
  from jsonb_to_recordset(p_items) as x(resource_id uuid, quantity int, unit_price int)
  join public.resources r on r.id = x.resource_id
  where x.quantity > 0;
  if not found then raise exception 'Aucune ligne de vente valide.'; end if;

  if v_stock then
    insert into public.stock_movements (resource_id, delta, kind, sale_id, created_by, note)
    select resource_id, -quantity, 'vente', v_id, me.id, 'Vente n°' || v_num
    from public.sale_items where sale_id = v_id;
  end if;

  -- Le total est ce que la section encaisse : la remise est déduite de la somme des lignes
  select coalesce(sum(subtotal), 0) into v_gross from public.sale_items where sale_id = v_id;
  v_total := round(v_gross * (100 - v_pct) / 100.0)::bigint;
  update public.sales set total = v_total where id = v_id;
  if v_total > 0 then
    insert into public.treasury (amount, kind, label, sale_id, created_by)
    values (v_total, 'vente',
            'Vente n°' || v_num || case when btrim(coalesce(p_buyer, '')) <> '' then ' à ' || btrim(p_buyer) else '' end
              || case when v_disc then ', remise de ' || v_pct || ' %' else '' end,
            v_id, me.id);
  end if;
  perform public._log('vente', format('a enregistré la vente n°%s (%s)%s%s', v_num, public._money(v_total),
                                      case when v_stock then '' else ', hors entrepôt' end,
                                      case when v_disc then format(', remise de %s %% : %s', v_pct, v_reason) else '' end),
                      '#/tresorerie');
  return v_id;
end $$;

-- Prix de vente : la Gérance et l'intendance les changent en une fois. p_prices = [{ "id": ..., "price": ... }]
create or replace function public.set_prices(p_prices jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  v_count int;
  v_list  text;
begin
  if not public.can_manage_stock() then
    raise exception 'Seules la Gérance et l''intendance peuvent changer les prix.';
  end if;
  if p_prices is null or jsonb_typeof(p_prices) <> 'array' then raise exception 'Liste de prix invalide.'; end if;
  if exists (select 1 from jsonb_to_recordset(p_prices) as x(id uuid, price bigint)
             where x.id is null or x.price is null or x.price < 0 or x.price > 1000000000) then
    raise exception 'Prix invalide : un nombre entier positif est attendu.';
  end if;
  with ch as (
    update public.resources r set price = x.price::int
    from jsonb_to_recordset(p_prices) as x(id uuid, price bigint)
    where r.id = x.id and r.sellable and r.price <> x.price
    returning r.name, r.price
  )
  select count(*), string_agg(format('%s à %s', name, public._money(price)), ', ' order by name)
  into v_count, v_list from ch;
  if v_count > 0 then
    perform public._log('prix', format('a changé le prix de vente : %s', v_list), '#/entrepot');
  end if;
  return v_count;
end $$;

create or replace function public.cancel_sale(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  s  public.sales;
begin
  perform pg_advisory_xact_lock(424242);
  select * into s from public.sales where id = p_id for update;
  if s.id is null then raise exception 'Vente introuvable.'; end if;
  if s.cancelled_at is not null then raise exception 'Cette vente est déjà annulée.'; end if;
  if s.total > public.treasury_balance() then
    raise exception 'Impossible : la trésorerie ne couvre plus le montant de cette vente.';
  end if;
  if s.from_stock then
    insert into public.stock_movements (resource_id, delta, kind, sale_id, created_by, note)
    select resource_id, quantity, 'annulation', p_id, me.id, 'Annulation de la vente n°' || s.num
    from public.sale_items where sale_id = p_id;
  end if;
  if s.total > 0 then
    insert into public.treasury (amount, kind, label, sale_id, created_by)
    values (-s.total, 'annulation', 'Annulation de la vente n°' || s.num, p_id, me.id);
  end if;
  update public.sales set cancelled_at = now(), cancelled_by = me.id where id = p_id;
  perform public._log('vente.annulee', format('a annulé la vente n°%s', s.num), '#/tresorerie');
end $$;

-- Anciennes versions : avec la rareté, sans le réglage « se revend », puis sans la catégorie
drop function if exists public.save_resource(uuid, text, text, text, int, text, text, int, boolean);
drop function if exists public.save_resource(uuid, text, text, int, text, text, int, boolean);
drop function if exists public.save_resource(uuid, text, text, int, text, text, int, boolean, boolean);
create or replace function public.save_resource(p_id uuid, p_name text, p_icon text, p_price int,
                                                p_unit text default 'unité', p_description text default '',
                                                p_sort int default 0, p_active boolean default true,
                                                p_sellable boolean default true, p_category text default null,
                                                p_low_alert boolean default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._gerance();
  old_r  public.resources;
  v_id   uuid;
  v_sell boolean := coalesce(p_sellable, true);
  v_cat  text := nullif(btrim(coalesce(p_category, '')), '');
begin
  if char_length(btrim(coalesce(p_name, ''))) < 2 then raise exception 'Nom de ressource trop court.'; end if;
  if coalesce(p_price, -1) < 0 then raise exception 'Prix invalide.'; end if;
  if v_cat is not null and v_cat not in ('minerais', 'lingots', 'materiaux', 'plans', 'objets') then
    raise exception 'Catégorie inconnue : choisis minerais, lingots, matériaux, plans ou objets.';
  end if;
  -- Une ressource qui ne se revend pas n'a pas de prix
  if not v_sell then p_price := 0; end if;
  if p_id is null then
    -- Sans réglage précis, les plans et les objets ne déclenchent pas l'alerte de stock bas
    insert into public.resources (name, icon, price, sellable, unit, description, sort_order, active, category, low_alert)
    values (btrim(p_name), coalesce(nullif(p_icon, ''), 'generic'), p_price, v_sell,
            coalesce(nullif(btrim(p_unit), ''), 'unité'), coalesce(p_description, ''), coalesce(p_sort, 0),
            coalesce(p_active, true), coalesce(v_cat, 'objets'),
            coalesce(p_low_alert, coalesce(v_cat, 'objets') not in ('plans', 'objets')))
    returning id into v_id;
    perform public._log('ressource.ajoutee',
                        format('a ajouté la ressource %s (%s)', btrim(p_name),
                               case when v_sell then public._money(p_price) else 'ne se revend pas' end),
                        '#/entrepot');
  else
    select * into old_r from public.resources where id = p_id for update;
    if old_r.id is null then raise exception 'Ressource introuvable.'; end if;
    update public.resources set
      name = btrim(p_name), icon = coalesce(nullif(p_icon, ''), icon), price = p_price, sellable = v_sell,
      unit = coalesce(nullif(btrim(p_unit), ''), unit), description = coalesce(p_description, ''),
      sort_order = coalesce(p_sort, sort_order), active = coalesce(p_active, active),
      category = coalesce(v_cat, category), low_alert = coalesce(p_low_alert, low_alert)
    where id = p_id returning id into v_id;
    if old_r.sellable and not v_sell then
      perform public._log('ressource.prix', format('a retiré %s des ventes : elle ne se revend plus', btrim(p_name)),
                          '#/entrepot');
    elsif old_r.price <> p_price then
      perform public._log('ressource.prix',
        format('a fixé le prix de %s à %s (avant : %s)', btrim(p_name), public._money(p_price), public._money(old_r.price)),
        '#/entrepot');
    end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'Une ressource porte déjà ce nom.';
end $$;

create or replace function public.delete_resource(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  r  public.resources;
begin
  select * into r from public.resources where id = p_id for update;
  if r.id is null then raise exception 'Ressource introuvable.'; end if;
  if r.quantity > 0 or exists (select 1 from public.expedition_loot where resource_id = p_id)
     or exists (select 1 from public.sale_items where resource_id = p_id) then
    raise exception 'Cette ressource a un historique : désactive-la plutôt que de la supprimer.';
  end if;
  delete from public.resources where id = p_id;
  perform public._log('ressource.supprimee', format('a supprimé la ressource %s', r.name), '#/entrepot', 'gerance');
end $$;

create or replace function public.handle_supply_request(p_id uuid, p_status text, p_response text default null,
                                                        p_withdraw boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  r  public.supply_requests;
begin
  if not public.can_manage_stock() then raise exception 'Réservé à la Gérance et à l''intendance.'; end if;
  select * into r from public.supply_requests where id = p_id for update;
  if r.id is null then raise exception 'Demande introuvable.'; end if;
  if p_status not in ('ouverte', 'en_cours', 'livree', 'refusee') then raise exception 'Statut inconnu.'; end if;
  if p_status = 'livree' and coalesce(p_withdraw, false) and r.status <> 'livree'
     and r.resource_id is not null and r.quantity is not null then
    perform public.stock_move(r.resource_id, r.quantity, 'retrait', 'Demande à l''entrepôt : ' || r.title);
  end if;
  update public.supply_requests
     set status = p_status, response = left(coalesce(p_response, response), 1000), handled_by = me.id
   where id = p_id;
  if p_status <> r.status then
    perform public._notify(r.requested_by, 'logistique',
      'Demande « ' || r.title || ' » : ' ||
      case p_status when 'livree' then 'livrée' when 'refusee' then 'refusée' when 'en_cours' then 'en cours'
                    else 'rouverte' end,
      coalesce(p_response, ''), '#/entrepot');
  end if;
end $$;

-- ═════════════════════════════ ACTIONS : TRÉSORERIE & PAIE ════════════════

create or replace function public.add_treasury_entry(p_kind text, p_amount bigint, p_label text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  me       public.profiles := public._gerance();
  v_amount bigint;
begin
  perform pg_advisory_xact_lock(424242);
  if coalesce(p_amount, 0) = 0 then raise exception 'Indique un montant.'; end if;
  v_amount := case p_kind when 'depense' then -abs(p_amount) when 'economie' then -abs(p_amount)
                          when 'apport' then abs(p_amount) when 'ajustement' then p_amount end;
  if v_amount is null then raise exception 'Type d''opération inconnu.'; end if;
  if v_amount < 0 and public.treasury_balance() + v_amount < 0 then
    raise exception 'Fonds insuffisants : la trésorerie contient %.', public._money(public.treasury_balance());
  end if;
  insert into public.treasury (amount, kind, label, created_by)
  values (v_amount, p_kind, left(coalesce(nullif(btrim(p_label), ''),
          case p_kind when 'depense' then 'Dépense' when 'economie' then 'Versement à l''économie'
                      when 'apport' then 'Apport' else 'Ajustement' end), 160), me.id);
  perform public._log('tresorerie.' || p_kind,
    case p_kind when 'economie' then format('a versé %s à l''économie', public._money(abs(v_amount)))
                when 'depense' then format('a enregistré une dépense de %s', public._money(abs(v_amount)))
                when 'apport' then format('a enregistré un apport de %s', public._money(abs(v_amount)))
                else format('a ajusté la trésorerie (%s)', public._money(v_amount)) end,
    '#/tresorerie');
end $$;

-- Participations à payer (expéditions clôturées, pas encore payées).
-- Le montant est la part de chacun dans le butin de l'expédition (voir expedition_shares).
drop function if exists public._unpaid_participations();
create or replace function public._unpaid_participations()
returns table (user_id uuid, expedition_id uuid, num bigint, title text, tier text, kind text,
               minutes int, chest boolean, is_leader boolean, absent boolean, rating int,
               amount bigint, ended timestamptz, loot_value bigint, share_pct int)
language sql stable security definer set search_path = public as $$
  select ep.user_id, e.id, e.num, e.title, e.tier, e.kind, e.duration_minutes, e.chest_opened,
         ep.is_leader, ep.absent, r.rating,
         coalesce(sh.amount, 0)::bigint,
         coalesce(e.ended_at, e.closed_at),
         public.expedition_loot_value(e.id), public._share_pct(e.tier)
  from public.expedition_participants ep
  join public.expeditions e on e.id = ep.expedition_id
  left join public.participation_reviews r on r.expedition_id = ep.expedition_id and r.user_id = ep.user_id
  left join lateral (select x.amount from public.expedition_shares(e.id) x where x.user_id = ep.user_id) sh on true
  where e.status = 'cloturee' and ep.payroll_id is null;
$$;

-- Paie : les salaires des lignes, plus la part de l'économie des expéditions clôturées depuis la dernière paie.
-- p_economy_amount : montant versé à l'économie (vide = le montant calculé).
-- p_economy_expeditions : les expéditions dont la part est réglée (vide = toutes celles en attente).
drop function if exists public.validate_payroll(jsonb, text, text, boolean);
create or replace function public.validate_payroll(p_lines jsonb, p_label text default '', p_note text default '',
                                                   p_economy_amount bigint default null,
                                                   p_economy_expeditions uuid[] default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me        public.profiles := public._gerance();
  v_balance bigint;
  v_total   bigint;
  v_due     bigint;
  v_econ    bigint;
  v_exps    int;
  v_id      uuid;
  v_num     bigint;
  v_users   uuid[];
  rec       record;
begin
  perform pg_advisory_xact_lock(424242);
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then raise exception 'Aucune ligne de paie.'; end if;
  if p_economy_amount is not null and p_economy_amount < 0 then
    raise exception 'La part de l''économie ne peut pas être négative.';
  end if;

  select coalesce(array_agg(distinct x.user_id), '{}'), coalesce(sum(greatest(x.amount, 0)), 0)
    into v_users, v_total
  from jsonb_to_recordset(p_lines) as x(user_id uuid, amount bigint)
  where exists (select 1 from public.profiles p where p.id = x.user_id);

  select coalesce(sum(pe.amount), 0), count(*) into v_due, v_exps
  from public._pending_economy() pe
  where p_economy_expeditions is null or pe.expedition_id = any(p_economy_expeditions);
  v_econ := coalesce(p_economy_amount, v_due);

  if coalesce(array_length(v_users, 1), 0) = 0 and v_econ = 0 then raise exception 'Aucun membre à payer.'; end if;
  v_balance := public.treasury_balance();
  if v_total + v_econ > v_balance then
    raise exception 'Fonds insuffisants : il manque % pour payer les salaires et la part de l''économie. Vends des ressources avant de payer.',
      public._money(v_total + v_econ - v_balance);
  end if;

  insert into public.payrolls (label, note, created_by, balance_before)
  values (left(coalesce(p_label, ''), 120), left(coalesce(p_note, ''), 1000), me.id, v_balance)
  returning id, num into v_id, v_num;

  insert into public.payroll_lines (payroll_id, user_id, amount, computed, participations, details)
  select v_id, x.user_id, greatest(x.amount, 0), coalesce(c.computed, 0), coalesce(c.n, 0), coalesce(c.details, '[]'::jsonb)
  from (select distinct on (user_id) user_id, amount
        from jsonb_to_recordset(p_lines) as y(user_id uuid, amount bigint)
        where user_id = any(v_users)) x
  left join (
    select u.user_id, sum(u.amount) as computed, count(*) as n,
           jsonb_agg(jsonb_build_object('expedition_id', u.expedition_id, 'num', u.num, 'title', u.title,
                     'tier', u.tier, 'minutes', u.minutes, 'chest', u.chest, 'leader', u.is_leader,
                     'absent', u.absent, 'rating', u.rating, 'amount', u.amount,
                     'loot_value', u.loot_value, 'share_pct', u.share_pct) order by u.ended) as details
    from public._unpaid_participations() u group by u.user_id
  ) c on c.user_id = x.user_id;

  update public.expedition_participants ep
     set payroll_id = v_id, pay_amount = u.amount
    from public._unpaid_participations() u
   where ep.expedition_id = u.expedition_id and ep.user_id = u.user_id and u.user_id = any(v_users);

  -- Part de l'économie réglée : chaque expédition garde le montant calculé et le numéro de cette paie
  update public.expeditions e
     set economy_payroll_id = v_id, economy_amount = pe.amount
    from public._pending_economy() pe
   where e.id = pe.expedition_id
     and (p_economy_expeditions is null or pe.expedition_id = any(p_economy_expeditions));

  if v_total > 0 then
    insert into public.treasury (amount, kind, label, payroll_id, created_by)
    values (-v_total, 'salaires', 'Salaires de la paie n°' || v_num, v_id, me.id);
  end if;
  if v_econ > 0 then
    insert into public.treasury (amount, kind, label, payroll_id, created_by)
    values (-v_econ, 'economie', 'Part de l''économie (paie n°' || v_num || ')', v_id, me.id);
  end if;
  update public.payrolls set total_salaries = v_total, economy_amount = v_econ,
         balance_after = v_balance - v_total - v_econ
   where id = v_id;

  for rec in select user_id, amount, participations from public.payroll_lines where payroll_id = v_id and amount > 0 loop
    perform public._notify(rec.user_id, 'salaire', 'Salaire : ' || public._money(rec.amount),
      format('Paie n°%s : %s participation(s) prise(s) en compte.', v_num, rec.participations), '#/casier');
  end loop;
  perform public._log('paie',
    format('a validé la paie n°%s : %s de salaires%s', v_num, public._money(v_total),
           case when v_econ > 0 then ', ' || public._money(v_econ) || ' versés à l''économie' else '' end),
    '#/tresorerie');
  return v_id;
end $$;

create or replace function public.set_payslip_paid(p_line bigint, p_paid boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles := public._gerance();
begin
  update public.payroll_lines
     set paid = coalesce(p_paid, false),
         paid_at = case when p_paid then now() end,
         paid_by = case when p_paid then me.id end
   where id = p_line;
  if not found then raise exception 'Ligne de paie introuvable.'; end if;
end $$;

-- ═════════════════════════════ ACTIONS : DIVERS ═══════════════════════════

create or replace function public.save_settings(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._gerance();
  v_over text;
begin
  if p ? 'timezone' and not exists (select 1 from pg_timezone_names where name = p->>'timezone') then
    raise exception 'Fuseau horaire inconnu.';
  end if;
  if p ? 'daily_tier' and p->>'daily_tier' not in ('mineure', 'majeure', 'legendaire') then
    raise exception 'Rang inconnu.';
  end if;
  if exists (select 1 from unnest(array['share_mineure', 'share_majeure', 'share_legendaire']) k
             where p ? k and (p->>k)::int not between 0 and 100) then
    raise exception 'La part du butin reversée aux participants va de 0 à 100 %%.';
  end if;
  if p ? 'economy_pct' and (p->>'economy_pct')::int not between 0 and 100 then
    raise exception 'La part versée à l''économie va de 0 à 100 %%.';
  end if;
  select t.label into v_over
  from public.settings s,
       lateral (values ('Mineure', coalesce((p->>'share_mineure')::int, s.share_mineure)),
                       ('Majeure', coalesce((p->>'share_majeure')::int, s.share_majeure)),
                       ('Légendaire', coalesce((p->>'share_legendaire')::int, s.share_legendaire))) t(label, share)
  where s.id = 1 and t.share + coalesce((p->>'economy_pct')::int, s.economy_pct) > 100
  limit 1;
  if v_over is not null then
    raise exception 'Pour une expédition %, la part des participants et celle de l''économie dépassent 100 %% du butin.', v_over;
  end if;
  update public.settings set
    section_name     = coalesce(nullif(btrim(p->>'section_name'), ''), section_name),
    currency         = coalesce(nullif(btrim(p->>'currency'), ''), currency),
    timezone         = coalesce(nullif(p->>'timezone', ''), timezone),
    share_mineure    = coalesce((p->>'share_mineure')::int, share_mineure),
    share_majeure    = coalesce((p->>'share_majeure')::int, share_majeure),
    share_legendaire = coalesce((p->>'share_legendaire')::int, share_legendaire),
    rate_1           = coalesce((p->>'rate_1')::int, rate_1),
    rate_2           = coalesce((p->>'rate_2')::int, rate_2),
    rate_3           = coalesce((p->>'rate_3')::int, rate_3),
    rate_4           = coalesce((p->>'rate_4')::int, rate_4),
    rate_5           = coalesce((p->>'rate_5')::int, rate_5),
    leader_bonus_pct = coalesce((p->>'leader_bonus_pct')::int, leader_bonus_pct),
    economy_pct      = coalesce((p->>'economy_pct')::int, economy_pct),
    daily_tier       = coalesce(nullif(p->>'daily_tier', ''), daily_tier),
    stock_alert      = coalesce((p->>'stock_alert')::int, stock_alert),
    planning_open    = coalesce((p->>'planning_open')::boolean, planning_open),
    updated_at       = now()
  where id = 1;
  perform public._log('parametres', 'a modifié les paramètres de la section', '#/gerance/parametres', 'gerance');
end $$;

create or replace function public.save_branch(p_id text, p_tagline text, p_description text, p_motto text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._me();
  if not public.is_chef_of(p_id) then raise exception 'Réservé au chef de la branche et à la Gérance.'; end if;
  update public.branches set tagline = left(coalesce(p_tagline, ''), 120),
         description = left(coalesce(p_description, ''), 1500), motto = left(coalesce(p_motto, ''), 160)
   where id = p_id;
  if not found then raise exception 'Branche inconnue.'; end if;
end $$;

create or replace function public.mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

-- Ping quotidien (tâche GitHub) : empêche la mise en pause du projet gratuit
create or replace function public.keep_alive(p_source text default 'auto') returns jsonb
language sql security definer set search_path = public as $$
  update public.heartbeat
     set last_ping = now(), pings = pings + 1, source = left(coalesce(p_source, 'auto'), 40)
   where id = 1
  returning jsonb_build_object('ok', true, 'last_ping', last_ping, 'pings', pings);
$$;


-- ═════════════════════════════ PLANNING ═════════════════════════════════════

create or replace function public.save_planning(
  p_id uuid, p_title text, p_kind text, p_branch text, p_day date,
  p_start time default null, p_end time default null, p_place text default '', p_details text default '',
  p_host uuid default null, p_weekly boolean default false, p_repeat_until date default null,
  p_branch_only boolean default false, p_notify boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  old_p   public.planning;
  v_id    uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_place text := left(btrim(coalesce(p_place, '')), 80);
  v_week  boolean := coalesce(p_weekly, false);
  v_until date := case when coalesce(p_weekly, false) then p_repeat_until end;
  v_only  boolean := coalesce(p_branch_only, false) and p_branch is not null;
  v_when  text;
begin
  if char_length(v_title) < 2 or char_length(v_title) > 80 then
    raise exception 'Le titre doit faire entre 2 et 80 caractères.';
  end if;
  if p_day is null then raise exception 'Choisis une date.'; end if;
  if coalesce(p_kind, '') not in ('reunion','fouille','expedition','entrainement','ecriture','evenement','autre') then
    raise exception 'Type de rendez-vous inconnu.';
  end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch) then
    raise exception 'Branche inconnue.';
  end if;
  if p_end is not null and p_start is null then raise exception 'Indique aussi l''heure de début.'; end if;
  if v_until is not null and v_until < p_day then
    raise exception 'La fin de la répétition tombe avant la première date.';
  end if;
  if p_host is not null and not exists (select 1 from public.profiles where id = p_host and status = 'actif') then
    raise exception 'Responsable introuvable.';
  end if;
  if p_id is not null then
    select * into old_p from public.planning where id = p_id for update;
    if old_p.id is null then raise exception 'Rendez-vous introuvable.'; end if;
    if not public._can_edit_plan(old_p) then raise exception 'Tu ne peux pas modifier ce rendez-vous.'; end if;
  end if;
  -- Ajouter, ou changer un rendez-vous de branche, demande le droit d'ajouter pour la nouvelle branche.
  -- Sans changer de branche, la personne qui l'a ajouté peut toujours le modifier.
  if (p_id is null or p_branch is distinct from old_p.branch) and not public._can_plan(p_branch) then
    raise exception '%', case when p_branch is null then 'Tu ne peux pas ajouter de rendez-vous au planning.'
      else 'Tu ne peux pas ajouter de rendez-vous pour la branche '
           || (select name from public.branches where id = p_branch) || '.' end;
  end if;

  if p_id is null then
    insert into public.planning (title, kind, branch, branch_only, day, start_time, end_time, place, details, host,
                                 weekly, repeat_until, created_by)
    values (v_title, p_kind, p_branch, v_only, p_day, p_start, p_end, v_place, left(coalesce(p_details, ''), 1000),
            p_host, v_week, v_until, me.id)
    returning id into v_id;
  else
    update public.planning set
      title = v_title, kind = p_kind, branch = p_branch, branch_only = v_only,
      day = p_day, start_time = p_start, end_time = p_end, place = v_place,
      details = left(coalesce(p_details, ''), 1000), host = p_host, weekly = v_week, repeat_until = v_until,
      -- les dates annulées qui ne tombent plus sur le rendez-vous sont oubliées
      skipped = array(select x from unnest(skipped) as x
                      where case when v_week then x >= p_day and extract(isodow from x) = extract(isodow from p_day)
                                                  and (v_until is null or x <= v_until)
                                 else x = p_day end order by x),
      updated_at = now()
    where id = p_id returning id into v_id;
  end if;

  v_when := public._plan_when(p_day, p_start, v_week);
  if coalesce(p_notify, false) then
    perform public._notify_many(public._active_ids(p_branch, me.id), 'planning',
      case when p_id is null then 'Au planning : ' else 'Planning modifié : ' end || v_title,
      upper(left(v_when, 1)) || substr(v_when, 2) || case when v_place <> '' then ' · ' || v_place else '' end,
      '#/planning?d=' || p_day);
  end if;
  perform public._log(case when p_id is null then 'planning.ajout' else 'planning.modif' end,
    format(case when p_id is null then 'a ajouté « %s » au planning, %s' else 'a modifié « %s » au planning, %s' end,
           v_title, v_when),
    '#/planning?d=' || p_day, 'section', case when v_only then p_branch end);
  return v_id;
end $$;

create or replace function public.delete_planning(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  p  public.planning;
begin
  select * into p from public.planning where id = p_id for update;
  if p.id is null then raise exception 'Rendez-vous introuvable.'; end if;
  if not public._can_edit_plan(p) then raise exception 'Tu ne peux pas supprimer ce rendez-vous.'; end if;
  delete from public.planning where id = p_id;
  perform public._log('planning.suppression', format('a retiré « %s » du planning', p.title),
                      '#/planning?d=' || p.day, 'section', case when p.branch_only then p.branch end);
end $$;

-- Annuler un jour précis (ou le rétablir). Les membres concernés sont prévenus si on le demande.
create or replace function public.toggle_planning_date(p_id uuid, p_date date, p_notify boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  me    public.profiles := public._me();
  p     public.planning;
  v_off boolean;
  v_day text;
begin
  select * into p from public.planning where id = p_id for update;
  if p.id is null then raise exception 'Rendez-vous introuvable.'; end if;
  if not public._can_edit_plan(p) then raise exception 'Tu ne peux pas modifier ce rendez-vous.'; end if;
  if p_date is null
     or (not p.weekly and p_date <> p.day)
     or (p.weekly and (p_date < p.day or (p.repeat_until is not null and p_date > p.repeat_until)
                       or extract(isodow from p_date) <> extract(isodow from p.day))) then
    raise exception 'Ce rendez-vous n''a pas lieu ce jour-là.';
  end if;
  v_off := not (p_date = any(p.skipped));
  update public.planning
     set skipped = case when v_off then array_append(skipped, p_date) else array_remove(skipped, p_date) end,
         updated_at = now()
   where id = p_id;
  v_day := public._fr_day(p_date);
  if coalesce(p_notify, false) then
    perform public._notify_many(public._active_ids(p.branch, me.id), 'planning',
      case when v_off then 'Annulé : ' else 'De nouveau prévu : ' end || p.title,
      upper(left(v_day, 1)) || substr(v_day, 2) || coalesce(' à ' || to_char(p.start_time, 'HH24:MI'), ''),
      '#/planning?d=' || p_date);
  end if;
  perform public._log(case when v_off then 'planning.annule' else 'planning.retabli' end,
    format(case when v_off then 'a annulé « %s » du %s' else 'a remis « %s » du %s au planning' end, p.title, v_day),
    '#/planning?d=' || p_date, 'section', case when p.branch_only then p.branch end);
  return v_off;
end $$;

-- ═════════════════════════════ ACTIONS : RAYONNEMENT ══════════════════════
-- Carnet des relations avec les sections extérieures : écrit par les membres de Rayonnement et la Gérance.

create or replace function public.save_relation(p_id uuid, p_name text, p_contact text default '',
                                                p_status text default 'neutre', p_notes text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  old    public.section_relations;
  v_id   uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_stat text := coalesce(nullif(p_status, ''), 'neutre');
begin
  if not (public.is_active() and public.in_branch('rayonnement')) then
    raise exception 'Réservé aux membres de Rayonnement et à la Gérance.';
  end if;
  if char_length(v_name) < 2 then raise exception 'Donne le nom de la section.'; end if;
  if char_length(v_name) > 80 then raise exception 'Nom trop long (80 caractères au plus).'; end if;
  if v_stat not in ('alliee', 'cordiale', 'neutre', 'tendue') then raise exception 'Relation inconnue.'; end if;
  if exists (select 1 from public.section_relations
             where public._fold(name) = public._fold(v_name) and id is distinct from p_id) then
    raise exception 'La section « % » est déjà dans le carnet.',
      (select name from public.section_relations where public._fold(name) = public._fold(v_name) limit 1);
  end if;
  if p_id is null then
    insert into public.section_relations (name, contact, status, notes, created_by, updated_by)
    values (v_name, left(btrim(coalesce(p_contact, '')), 120), v_stat, left(coalesce(p_notes, ''), 3000), me.id, me.id)
    returning id into v_id;
    perform public._log('relation.ajout', format('a ajouté la section %s au carnet des relations', v_name),
                        '#/branche/rayonnement', 'section', 'rayonnement');
  else
    select * into old from public.section_relations where id = p_id for update;
    if old.id is null then raise exception 'Section introuvable.'; end if;
    update public.section_relations
       set name = v_name, contact = left(btrim(coalesce(p_contact, '')), 120), status = v_stat,
           notes = left(coalesce(p_notes, ''), 3000), updated_by = me.id, updated_at = now()
     where id = p_id;
    v_id := p_id;
    if old.status <> v_stat then
      perform public._log('relation.statut',
        format('a noté la relation avec %s comme %s', v_name,
               case v_stat when 'alliee' then 'alliée' when 'cordiale' then 'en bons termes'
                           when 'tendue' then 'tendue' else 'neutre' end),
        '#/branche/rayonnement', 'section', 'rayonnement');
    end if;
  end if;
  return v_id;
end $$;

create or replace function public.delete_relation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  r  public.section_relations;
begin
  select * into r from public.section_relations where id = p_id;
  if r.id is null then raise exception 'Section introuvable.'; end if;
  if not (public.is_active() and (r.created_by = me.id or public.is_chef_of('rayonnement'))) then
    raise exception 'Seuls la personne qui l''a ajoutée, le chef de Rayonnement et la Gérance peuvent la retirer.';
  end if;
  delete from public.section_relations where id = p_id;
  perform public._log('relation.retrait', format('a retiré la section %s du carnet des relations', r.name),
                      '#/branche/rayonnement', 'section', 'rayonnement');
end $$;

-- Un échange avec une section : rencontre, accord, événement commun ou incident.
create or replace function public.save_relation_event(p_id uuid, p_relation uuid, p_kind text, p_date date,
                                                      p_summary text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  ev     public.relation_events;
  v_id   uuid;
  v_text text := btrim(coalesce(p_summary, ''));
  v_kind text := coalesce(nullif(p_kind, ''), 'rencontre');
  v_date date := coalesce(p_date, current_date);
begin
  if not (public.is_active() and public.in_branch('rayonnement')) then
    raise exception 'Réservé aux membres de Rayonnement et à la Gérance.';
  end if;
  if v_kind not in ('rencontre', 'accord', 'evenement', 'incident') then raise exception 'Type d''échange inconnu.'; end if;
  if char_length(v_text) < 2 then raise exception 'Raconte l''échange en quelques mots.'; end if;
  if char_length(v_text) > 1000 then raise exception 'Texte trop long (1 000 caractères au plus).'; end if;
  if v_date > current_date + 1 then
    raise exception 'Note un échange qui a déjà eu lieu. Pour un rendez-vous à venir, passe par le planning.';
  end if;
  if p_id is null then
    if not exists (select 1 from public.section_relations where id = p_relation) then
      raise exception 'Section introuvable.';
    end if;
    insert into public.relation_events (relation_id, kind, happened_on, summary, author)
    values (p_relation, v_kind, v_date, v_text, me.id)
    returning id into v_id;
  else
    select * into ev from public.relation_events where id = p_id for update;
    if ev.id is null then raise exception 'Échange introuvable.'; end if;
    if not (ev.author = me.id or public.is_chef_of('rayonnement')) then
      raise exception 'Seuls son auteur, le chef de Rayonnement et la Gérance peuvent modifier cet échange.';
    end if;
    update public.relation_events set kind = v_kind, happened_on = v_date, summary = v_text where id = p_id;
    v_id := p_id;
  end if;
  return v_id;
end $$;

create or replace function public.delete_relation_event(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  ev public.relation_events;
begin
  select * into ev from public.relation_events where id = p_id;
  if ev.id is null then raise exception 'Échange introuvable.'; end if;
  if not (public.is_active() and (ev.author = me.id or public.is_chef_of('rayonnement'))) then
    raise exception 'Seuls son auteur, le chef de Rayonnement et la Gérance peuvent supprimer cet échange.';
  end if;
  delete from public.relation_events where id = p_id;
end $$;

-- ═════════════════════════════ ACTIONS : CASIER ═══════════════════════════
-- Ajouts à la main : chacun dans son casier, la Gérance dans celui de n'importe qui.
-- Ils ne touchent ni l'entrepôt ni la paie.

create or replace function public.save_locker_item(
  p_id uuid, p_user uuid, p_kind text, p_title text, p_resource uuid default null, p_quantity int default null,
  p_minutes int default null, p_date date default null, p_details text default '', p_private boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  old     public.locker_items;
  v_user  uuid;
  v_id    uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_kind  text := coalesce(nullif(p_kind, ''), 'objet');
  v_res   uuid := case when coalesce(nullif(p_kind, ''), 'objet') = 'objet' then p_resource end;
  v_qty   int  := case when coalesce(nullif(p_kind, ''), 'objet') = 'objet' then coalesce(p_quantity, 1) end;
  v_min   int  := case when p_kind = 'activite' then p_minutes end;
begin
  if not public.is_active() then raise exception 'Ton compte n''est pas actif.'; end if;
  if p_id is not null then
    select * into old from public.locker_items where id = p_id for update;
    if old.id is null then raise exception 'Élément introuvable.'; end if;
    if old.created_by is distinct from me.id and me.role <> 'gerance' then
      raise exception 'Seuls son auteur et la Gérance peuvent modifier cet élément.';
    end if;
    v_user := old.user_id;
  else
    v_user := coalesce(p_user, me.id);
    if v_user <> me.id and me.role <> 'gerance' then
      raise exception 'Seule la Gérance peut ajouter quelque chose dans le casier d''un autre membre.';
    end if;
    if not exists (select 1 from public.profiles where id = v_user and status in ('actif', 'ancien', 'suspendu')) then
      raise exception 'Membre introuvable.';
    end if;
  end if;
  if v_kind not in ('objet', 'activite', 'note') then raise exception 'Type inconnu.'; end if;
  if char_length(v_title) < 2 then raise exception 'Donne un titre.'; end if;
  if char_length(v_title) > 120 then raise exception 'Titre trop long (120 caractères au plus).'; end if;
  if v_res is not null and not exists (select 1 from public.resources where id = v_res) then
    raise exception 'Ressource introuvable.';
  end if;
  if v_qty is not null and (v_qty < 1 or v_qty > 1000000) then raise exception 'Quantité invalide.'; end if;
  if v_min is not null and (v_min < 1 or v_min > 100000) then raise exception 'Durée invalide.'; end if;
  if p_date is not null and p_date > current_date + 1 then raise exception 'La date ne peut pas être dans le futur.'; end if;
  if char_length(coalesce(p_details, '')) > 2000 then raise exception 'Détails trop longs (2 000 caractères au plus).'; end if;
  if p_id is null then
    insert into public.locker_items (user_id, kind, title, resource_id, quantity, minutes, happened_on, details,
                                     is_private, created_by)
    values (v_user, v_kind, v_title, v_res, v_qty, v_min, coalesce(p_date, current_date), coalesce(p_details, ''),
            coalesce(p_private, false), me.id)
    returning id into v_id;
    if v_user <> me.id then
      perform public._notify(v_user, 'casier', 'Ajout dans ton casier : ' || v_title,
                             'Ajouté par ' || me.display_name || '.', '#/casier');
    end if;
  else
    update public.locker_items
       set kind = v_kind, title = v_title, resource_id = v_res, quantity = v_qty, minutes = v_min,
           happened_on = coalesce(p_date, happened_on), details = coalesce(p_details, ''),
           is_private = coalesce(p_private, is_private), updated_at = now()
     where id = p_id;
    v_id := p_id;
  end if;
  return v_id;
end $$;

create or replace function public.delete_locker_item(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  it public.locker_items;
begin
  select * into it from public.locker_items where id = p_id;
  if it.id is null then raise exception 'Élément introuvable.'; end if;
  if not public.is_active() or (it.created_by is distinct from me.id and me.role <> 'gerance') then
    raise exception 'Seuls son auteur et la Gérance peuvent retirer cet élément.';
  end if;
  delete from public.locker_items where id = p_id;
end $$;

-- ═════════════════════════════ NOUVEAUTÉS ═════════════════════════════════
-- Tout ce qui est publié jusqu'ici compte comme lu pour moi
create or replace function public.mark_news_seen() returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles := public._me();
begin
  update public.profiles set news_seen_id = greatest(news_seen_id, public._news_head()) where id = me.id;
end $$;

-- Écrire (p_id vide) ou modifier une nouveauté : réservé à la Gérance
create or replace function public.save_news(p_id bigint, p_title text, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  me   public.profiles := public._gerance();
  v_t  text := btrim(coalesce(p_title, ''));
  v_b  text := btrim(coalesce(p_body, ''));
  v_id bigint;
begin
  if char_length(v_t) < 2 then raise exception 'Donne un titre à la nouveauté.'; end if;
  if char_length(v_t) > 120 then raise exception 'Le titre fait 120 caractères au plus.'; end if;
  if char_length(v_b) > 4000 then raise exception 'Le texte fait 4 000 caractères au plus.'; end if;
  if p_id is null then
    insert into public.news (title, body, created_by) values (v_t, v_b, me.id) returning id into v_id;
    -- L'auteur l'a déjà lue : pas de fenêtre pour lui
    update public.profiles set news_seen_id = greatest(news_seen_id, v_id) where id = me.id;
    perform public._log('nouveaute', format('a publié la nouveauté « %s »', v_t), '#/nouveautes');
  else
    update public.news set title = v_t, body = v_b, updated_at = now()
     where id = p_id and not hidden returning id into v_id;
    if v_id is null then raise exception 'Nouveauté introuvable.'; end if;
    perform public._log('nouveaute', format('a modifié la nouveauté « %s »', v_t), '#/nouveautes');
  end if;
  return v_id;
end $$;

-- Supprimer une nouveauté. Celles fournies avec le site sont seulement cachées,
-- pour qu'une relance du script ne les remette pas.
create or replace function public.delete_news(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  n  public.news;
begin
  select * into n from public.news where id = p_id and not hidden;
  if n.id is null then raise exception 'Nouveauté introuvable.'; end if;
  if n.slug is not null then
    update public.news set hidden = true where id = p_id;
  else
    delete from public.news where id = p_id;
  end if;
  perform public._log('nouveaute', format('a supprimé la nouveauté « %s »', n.title), '#/nouveautes');
end $$;

-- ═════════════════════════════ LECTURES (pages du site) ═══════════════════

create or replace function public._expedition_card(e public.expeditions, p_viewer uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id, 'num', e.num, 'title', e.title, 'kind', e.kind, 'tier', e.tier, 'status', e.status,
    'location_id', e.location_id, 'location_name', e.location_name,
    'danger', (select l.danger from public.locations l where l.id = e.location_id),
    'branch', e.branch, 'restricted', e.restricted, 'description', left(e.description, 240),
    'scheduled_at', e.scheduled_at, 'started_at', e.started_at, 'ended_at', e.ended_at,
    'duration_minutes', e.duration_minutes, 'chest_opened', e.chest_opened, 'day', e.day,
    'created_at', e.created_at, 'closed_at', e.closed_at, 'max_participants', e.max_participants,
    'leader', public._mini(e.created_by),
    'count', (select count(*) from public.expedition_participants x where x.expedition_id = e.id),
    'members', coalesce((select jsonb_agg(public._mini(x.user_id) order by x.is_leader desc, x.joined_at)
                         from (select * from public.expedition_participants y where y.expedition_id = e.id
                               order by y.is_leader desc, y.joined_at limit 8) x), '[]'::jsonb),
    'joined', exists (select 1 from public.expedition_participants x
                      where x.expedition_id = e.id and x.user_id = p_viewer),
    'loot_value', (select coalesce(sum(l.quantity::bigint * r.price), 0) from public.expedition_loot l
                   join public.resources r on r.id = l.resource_id where l.expedition_id = e.id),
    'loot_units', (select coalesce(sum(l.quantity), 0) from public.expedition_loot l where l.expedition_id = e.id),
    'riddles', (select count(*) from public.riddles q where q.expedition_id = e.id and q.kind = 'enigme'),
    'riddles_solved', (select count(*) from public.riddles q where q.expedition_id = e.id and q.kind = 'enigme' and q.solved),
    'trials', (select count(*) from public.riddles q where q.expedition_id = e.id and q.kind = 'epreuve'),
    'trials_done', (select count(*) from public.riddles q where q.expedition_id = e.id and q.kind = 'epreuve' and q.solved)
  );
$$;

-- Démarrage du site : mon profil + paramètres (fonctionne aussi pour un compte en attente)
create or replace function public.get_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.profiles;
begin
  if auth.uid() is null then return null; end if;
  select * into p from public.profiles where id = auth.uid();
  if p.id is null then return null; end if;
  return jsonb_build_object(
    'profile', to_jsonb(p),
    -- heure du serveur : les chronos des expéditions se calent dessus
    'now', now(),
    'settings', (select to_jsonb(s) from public.settings s where s.id = 1),
    'branches', (select jsonb_agg(to_jsonb(b) order by b.sort_order) from public.branches b),
    'unread', (select count(*) from public.notifications where user_id = p.id and read_at is null),
    'news_unseen', (select count(*) from public.news n where n.id > p.news_seen_id and not n.hidden),
    'pending', case when p.role = 'gerance' and p.status = 'actif'
                    then (select count(*) from public.profiles where status = 'en_attente') else 0 end,
    'can_manage_stock', p.status = 'actif' and (p.role = 'gerance' or p.stock_manager),
    -- Ce qui attend ma décision dans la page Demandes : toutes les demandes pour la Gérance
    -- (les inscriptions ont leur propre compteur), les inscriptions et demandes de sa branche pour un chef
    'to_validate', case
      when p.status <> 'actif' then 0
      when p.role = 'gerance' then (select count(*) from public.member_requests where status = 'en_attente')
      when p.role = 'chef' then
        (select count(*) from public.profiles x where x.status = 'en_attente' and p.branch = any(x.branch_wishes))
        + (select count(*) from public.member_requests mr join public.profiles u on u.id = mr.user_id
           where mr.status = 'en_attente' and mr.kind = 'branche' and mr.branch = p.branch and mr.user_id <> p.id
             and not (u.role = 'chef' and mr.action = 'changer'))
      else 0 end,
    'to_close', case when p.status = 'actif' then
                  (select count(*) from public.expeditions e where e.status = 'terminee'
                     and (p.role = 'gerance' or e.created_by = p.id
                          or (p.role = 'chef' and e.branch is not null and e.branch = p.branch))) else 0 end
  );
end $$;

create or replace function public.get_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me    public.profiles := public._me();
  s     public.settings;
  v_day date := public._today();
begin
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'today', v_day,
    -- les six prochains rendez-vous du planning, sur sept jours
    'planning', coalesce((select jsonb_agg(q.e order by q.i) from (
                  select t.e, t.i from jsonb_array_elements(public._planning_items(v_day, v_day + 6)) with ordinality as t(e, i)
                  where not (t.e->>'cancelled')::boolean order by t.i limit 6) q), '[]'::jsonb),
    'daily', (select public._expedition_card(e, me.id) from public.expeditions e
              where e.kind = 'quotidienne' and e.day = v_day and e.status <> 'annulee' limit 1),
    'active', coalesce((select jsonb_agg(public._expedition_card(e, me.id)
                                         order by (e.status = 'en_cours') desc, e.scheduled_at nulls last, e.created_at desc)
                        from public.expeditions e
                        where e.status in ('ouverte', 'en_cours')
                          and not (e.kind = 'quotidienne' and e.day = v_day)), '[]'::jsonb),
    'to_close', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'title', e.title,
                                                              'ended_at', e.ended_at) order by e.ended_at)
                          from public.expeditions e
                          where e.status = 'terminee' and public.can_manage_expedition(e.id)), '[]'::jsonb),
    'balance', public.treasury_balance(),
    'economy_due', (select coalesce(sum(amount), 0) from public._pending_economy()),
    'stock_value', (select coalesce(sum(quantity::bigint * price), 0) from public.resources where active),
    'stock', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'icon', icon,
                                                           'quantity', quantity, 'price', price, 'sellable', sellable,
                                                           'category', category, 'low_alert', low_alert)
                                        order by sort_order, name)
                       from public.resources where active), '[]'::jsonb),
    'month_sales', (select coalesce(sum(amount), 0) from public.treasury
                    where sale_id is not null and kind in ('vente', 'annulation')
                      and created_at >= date_trunc('month', now() at time zone s.timezone) at time zone s.timezone),
    'leaders', coalesce((select jsonb_agg(public._mini(x.user_id) || jsonb_build_object('count', x.n, 'minutes', x.mins)
                                          order by x.n desc, x.mins desc)
                         from (select ep.user_id, count(*) as n, coalesce(sum(e.duration_minutes), 0) as mins
                               from public.expedition_participants ep
                               join public.expeditions e on e.id = ep.expedition_id
                               join public.profiles p on p.id = ep.user_id and p.status = 'actif'
                               where not ep.absent and e.status in ('terminee', 'cloturee')
                                 and coalesce(e.ended_at, e.created_at) > now() - interval '30 days'
                               group by ep.user_id
                               order by count(*) desc, coalesce(sum(e.duration_minutes), 0) desc
                               limit 5) x), '[]'::jsonb),
    'activity', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'summary', a.summary,
                                                              'link', a.link, 'created_at', a.created_at,
                                                              'branch', a.branch, 'actor', public._mini(a.actor))
                                           order by a.created_at desc, a.id desc)
                          from (select * from public.activity_log x
                                where x.scope = 'section' and (x.branch is null or public.in_branch(x.branch))
                                order by x.created_at desc, x.id desc limit 14) a), '[]'::jsonb),
    'announcements', coalesce((select jsonb_agg(jsonb_build_object('id', po.id, 'title', po.title, 'body', po.body,
                                                                   'pinned', po.pinned, 'created_at', po.created_at,
                                                                   'author', public._mini(po.author),
                                                                   'can_edit', me.status = 'actif'
                                                                     and (me.role = 'gerance' or coalesce(po.author = me.id, false)))
                                                order by po.pinned desc, po.created_at desc)
                               from (select * from public.posts where branch is null
                                     order by pinned desc, created_at desc limit 4) po), '[]'::jsonb),
    'chronicle', (select jsonb_build_object('id', c.id, 'title', c.title, 'excerpt', left(c.body, 320),
                                            'published_at', c.published_at, 'author', public._mini(c.author))
                  from public.chronicles c where c.status = 'publiee'
                  order by c.published_at desc limit 1),
    'my', jsonb_build_object(
      'month', (select count(*) from public.expedition_participants ep
                join public.expeditions e on e.id = ep.expedition_id
                where ep.user_id = me.id and not ep.absent and e.status in ('terminee', 'cloturee')
                  and coalesce(e.ended_at, e.created_at) > now() - interval '30 days'),
      'unpaid', (select coalesce(sum(u.amount), 0) from public._unpaid_participations() u where u.user_id = me.id),
      'unread', (select count(*) from public.notifications where user_id = me.id and read_at is null)
    ),
    'pending', case when me.role = 'gerance' then (select count(*) from public.profiles where status = 'en_attente') end,
    -- annonces à toute la section : la Gérance et Rayonnement (la mise en avant de l'archéologie)
    'can_post', me.status = 'actif' and (me.role = 'gerance' or 'rayonnement' = any(me.branches)),
    'can_pin', me.status = 'actif' and (me.role = 'gerance' or (me.role = 'chef' and me.branch = 'rayonnement'))
  );
end $$;

create or replace function public.list_expeditions(p_filter text default 'actives', p_search text default '',
                                                   p_limit int default 80)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me  public.profiles := public._me();
  v_q text := btrim(coalesce(p_search, ''));
begin
  return coalesce((
    select jsonb_agg(public._expedition_card(e, me.id) order by e.created_at desc)
    from public.expeditions e
    where e.id in (
      select x.id from public.expeditions x
      where case coalesce(p_filter, 'actives')
              when 'actives' then x.status in ('ouverte', 'en_cours')
              when 'retour' then x.status = 'terminee'
              when 'cloturees' then x.status = 'cloturee'
              when 'annulees' then x.status = 'annulee'
              when 'quotidiennes' then x.kind = 'quotidienne'
              when 'miennes' then exists (select 1 from public.expedition_participants y
                                          where y.expedition_id = x.id and y.user_id = me.id)
              else true end
        and (v_q = '' or x.title ilike '%' || v_q || '%' or x.location_name ilike '%' || v_q || '%'
             or x.num::text = v_q)
      order by x.created_at desc
      limit greatest(1, least(coalesce(p_limit, 80), 300)))
  ), '[]'::jsonb);
end $$;

create or replace function public.get_expedition(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me       public.profiles := public._me();
  e        public.expeditions;
  v_manage boolean;
  v_ger    boolean;
  v_count  int;
begin
  select * into e from public.expeditions where id = p_id;
  if e.id is null then raise exception 'Expédition introuvable.'; end if;
  v_manage := public.can_manage_expedition(p_id);
  v_ger := me.role = 'gerance';
  select count(*) into v_count from public.expedition_participants where expedition_id = p_id;
  return jsonb_build_object(
    'expedition', to_jsonb(e) || jsonb_build_object(
      'leader', public._mini(e.created_by),
      'closer', public._mini(e.closed_by),
      'location', (select jsonb_build_object('id', l.id, 'name', l.name, 'region', l.region, 'danger', l.danger,
                                             'description', l.description)
                   from public.locations l where l.id = e.location_id),
      'count', v_count),
    'participants', coalesce((
      select jsonb_agg(public._mini(ep.user_id) || jsonb_build_object(
               'is_leader', ep.is_leader, 'absent', ep.absent, 'joined_at', ep.joined_at,
               'paid', ep.payroll_id is not null,
               'rating',  case when v_manage or v_ger or ep.user_id = me.id then r.rating end,
               'comment', case when v_manage or v_ger or ep.user_id = me.id then r.comment end,
               'pay',     case when v_manage or v_ger or ep.user_id = me.id then
                            coalesce(ep.pay_amount, sh.amount, 0) end)
             order by ep.is_leader desc, ep.joined_at)
      from public.expedition_participants ep
      left join public.participation_reviews r on r.expedition_id = ep.expedition_id and r.user_id = ep.user_id
      left join public.expedition_shares(p_id) sh on sh.user_id = ep.user_id
      where ep.expedition_id = p_id), '[]'::jsonb),
    'loot', coalesce((select jsonb_agg(jsonb_build_object('resource_id', r.id, 'name', r.name, 'icon', r.icon,
                                                          'quantity', l.quantity, 'price', r.price, 'sellable', r.sellable,
                                                          'value', l.quantity::bigint * r.price)
                                       order by r.sort_order, r.name)
                      from public.expedition_loot l join public.resources r on r.id = l.resource_id
                      where l.expedition_id = p_id), '[]'::jsonb),
    'riddles', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'title', q.title,
                                                             'question', q.question, 'answer', q.answer,
                                                             'notes', q.notes, 'solved', q.solved,
                                                             'difficulty', q.difficulty,
                                                             'solver', public._mini(q.solved_by),
                                                             'solved_by', q.solved_by,
                                                             'mine', coalesce(q.created_by = me.id, false),
                                                             'can_edit', coalesce(q.created_by = me.id, false) or v_ger
                                                                         or v_manage or public.in_branch('arcanes'))
                                          order by q.created_at)
                         from public.riddles q where q.expedition_id = p_id), '[]'::jsonb),
    'chronicles', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'status', c.status,
                                                                'author', public._mini(c.author))
                                             order by c.created_at)
                            from public.chronicles c
                            where c.expedition_id = p_id
                              and (c.status = 'publiee' or c.author = me.id or public.in_branch('vestiges'))), '[]'::jsonb),
    'can_manage', v_manage,
    'is_gerance', v_ger,
    'can_write_chronicle', public.in_branch('vestiges'),
    'joined', exists (select 1 from public.expedition_participants where expedition_id = p_id and user_id = me.id),
    'can_join', coalesce(e.status in ('ouverte', 'en_cours')
                         and (not e.restricted or coalesce(e.branch = any(me.branches), false) or v_ger)
                         and (e.max_participants is null or v_count < e.max_participants), false),
    'candidates', case when v_manage then coalesce((
                    select jsonb_agg(public._mini(p.id) order by p.display_name) from public.profiles p
                    where p.status = 'actif'
                      and not exists (select 1 from public.expedition_participants x
                                      where x.expedition_id = p_id and x.user_id = p.id)), '[]'::jsonb) end,
    'resources', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'icon', r.icon,
                                                               'price', r.price, 'sellable', r.sellable,
                                                               'category', r.category)
                                            order by r.sort_order, r.name)
                           from public.resources r where r.active), '[]'::jsonb),
    'locations', case when v_manage then coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name)
                                                                    order by l.name)
                                                   from public.locations l), '[]'::jsonb) end,
    'pay_rules', (select jsonb_build_object('leader_bonus_pct', s.leader_bonus_pct,
                                            'rate_1', s.rate_1, 'rate_2', s.rate_2, 'rate_3', s.rate_3,
                                            'rate_4', s.rate_4, 'rate_5', s.rate_5,
                                            'share_mineure', s.share_mineure, 'share_majeure', s.share_majeure,
                                            'share_legendaire', s.share_legendaire,
                                            'economy_pct', s.economy_pct)
                  from public.settings s where s.id = 1),
    'pay_info', public.expedition_pay_info(p_id)
  );
end $$;

create or replace function public.get_locker(p_user uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  t      public.profiles;
  v_full boolean;
begin
  select * into t from public.profiles where id = coalesce(p_user, me.id);
  if t.id is null or (t.status not in ('actif', 'ancien', 'suspendu') and t.id <> me.id and me.role <> 'gerance') then
    raise exception 'Membre introuvable.';
  end if;
  v_full := t.id = me.id or me.role = 'gerance';
  return (
    with parts as (
      select e.*, ep.is_leader, ep.absent, ep.payroll_id, ep.pay_amount, r.rating, r.comment as review_comment,
             coalesce(sh.amount, 0)::bigint as estimate
      from public.expedition_participants ep
      join public.expeditions e on e.id = ep.expedition_id
      left join public.participation_reviews r on r.expedition_id = ep.expedition_id and r.user_id = ep.user_id
      left join lateral (select x.amount from public.expedition_shares(e.id) x where x.user_id = ep.user_id) sh on true
      where ep.user_id = t.id and e.status <> 'annulee'
    ),
    done as (select * from parts where status in ('terminee', 'cloturee') and not absent)
    select jsonb_build_object(
      'profile', to_jsonb(t) - case when v_full then '-' else 'motivation' end,
      'full', v_full,
      'is_me', t.id = me.id,
      'stats', jsonb_build_object(
        'expeditions', (select count(*) from done),
        'led', (select count(*) from done where is_leader),
        'minutes', (select coalesce(sum(duration_minutes), 0) from done),
        'legendary', (select count(*) from done where tier = 'legendaire'),
        'major', (select count(*) from done where tier = 'majeure'),
        'daily', (select count(*) from done where kind = 'quotidienne'),
        'chests', (select count(*) from done where chest_opened),
        'absences', (select count(*) from parts where absent),
        'upcoming', (select count(*) from parts where status in ('ouverte', 'en_cours')),
        'riddles_solved', (select count(*) from public.riddles where solved_by = t.id and kind = 'enigme'),
        'trials_done', (select count(*) from public.riddles where solved_by = t.id and kind = 'epreuve'),
        'chronicles', (select count(*) from public.chronicles where author = t.id and status = 'publiee'),
        'reports', (select count(*) from public.scout_reports where author = t.id),
        'loot_value', (select coalesce(sum(l.quantity::bigint * r.price), 0) from public.expedition_loot l
                       join public.resources r on r.id = l.resource_id
                       where l.expedition_id in (select id from done where status = 'cloturee')),
        'avg_rating', case when v_full then (select round(avg(rating)::numeric, 2) from done where rating is not null) end,
        'rated', case when v_full then (select count(*) from done where rating is not null) end,
        'five_stars', case when v_full then (select count(*) from done where rating = 5) end,
        'earned', case when v_full then (select coalesce(sum(amount), 0) from public.payroll_lines where user_id = t.id) end,
        'unpaid', case when v_full then (select coalesce(sum(estimate), 0) from parts
                                         where status = 'cloturee' and payroll_id is null) end,
        'pending', case when v_full then (select coalesce(sum(estimate), 0) from parts where status = 'terminee') end
      ),
      'loot', coalesce((select jsonb_agg(jsonb_build_object('name', r.name, 'icon', r.icon, 'sellable', r.sellable,
                                                            'quantity', q.qty, 'value', q.qty * r.price)
                                         order by r.sort_order, r.name)
                        from (select l.resource_id, sum(l.quantity)::bigint as qty from public.expedition_loot l
                              where l.expedition_id in (select id from done where status = 'cloturee')
                              group by l.resource_id) q
                        join public.resources r on r.id = q.resource_id), '[]'::jsonb),
      'history', coalesce((select jsonb_agg(jsonb_build_object(
          'id', p.id, 'num', p.num, 'title', p.title, 'kind', p.kind, 'tier', p.tier, 'status', p.status,
          'location_name', p.location_name, 'branch', p.branch, 'started_at', p.started_at,
          'ended_at', p.ended_at, 'scheduled_at', p.scheduled_at, 'created_at', p.created_at,
          'duration_minutes', p.duration_minutes, 'chest_opened', p.chest_opened,
          'is_leader', p.is_leader, 'absent', p.absent, 'paid', p.payroll_id is not null,
          'rating', case when v_full then p.rating end,
          'comment', case when v_full then p.review_comment end,
          'pay', case when v_full then coalesce(p.pay_amount, p.estimate) end,
          'count', (select count(*) from public.expedition_participants x where x.expedition_id = p.id),
          'loot', coalesce((select jsonb_agg(jsonb_build_object('name', r.name, 'icon', r.icon, 'quantity', l.quantity)
                                             order by r.sort_order, r.name)
                            from public.expedition_loot l join public.resources r on r.id = l.resource_id
                            where l.expedition_id = p.id), '[]'::jsonb))
        order by coalesce(p.ended_at, p.started_at, p.scheduled_at, p.created_at) desc)
        from parts p), '[]'::jsonb),
      'can_add', me.status = 'actif' and (t.id = me.id or me.role = 'gerance'),
      'items', coalesce((select jsonb_agg(jsonb_build_object(
                           'id', li.id, 'kind', li.kind, 'title', li.title, 'quantity', li.quantity,
                           'minutes', li.minutes, 'happened_on', li.happened_on, 'details', li.details,
                           'is_private', li.is_private, 'resource_id', li.resource_id, 'resource', r.name, 'icon', r.icon,
                           'created_at', li.created_at, 'updated_at', li.updated_at,
                           'author', case when li.created_by is distinct from li.user_id then public._mini(li.created_by) end,
                           'can_edit', me.status = 'actif' and (coalesce(li.created_by = me.id, false) or me.role = 'gerance'))
                         order by li.happened_on desc, li.created_at desc)
                         from public.locker_items li left join public.resources r on r.id = li.resource_id
                         where li.user_id = t.id and (not li.is_private or v_full)), '[]'::jsonb),
      'payslips', case when v_full then coalesce((
          select jsonb_agg(jsonb_build_object('id', pl.id, 'payroll_num', pr.num, 'label', pr.label,
                                              'date', pr.created_at, 'amount', pl.amount, 'computed', pl.computed,
                                              'participations', pl.participations, 'paid', pl.paid,
                                              'paid_at', pl.paid_at)
                           order by pr.created_at desc)
          from public.payroll_lines pl join public.payrolls pr on pr.id = pl.payroll_id
          where pl.user_id = t.id), '[]'::jsonb) end
    )
  );
end $$;

create or replace function public.get_members() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles := public._me();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'display_name', p.display_name, 'username', p.username, 'branch', p.branch,
             'branches', p.branches, 'role', p.role, 'grade', p.grade, 'status', p.status, 'avatar_hue', p.avatar_hue,
             'joined_at', p.joined_at, 'last_seen_at', p.last_seen_at, 'bio', left(p.bio, 220),
             'expeditions', (select count(*) from public.expedition_participants ep
                             join public.expeditions e on e.id = ep.expedition_id
                             where ep.user_id = p.id and not ep.absent and e.status in ('terminee', 'cloturee')),
             'month', (select count(*) from public.expedition_participants ep
                       join public.expeditions e on e.id = ep.expedition_id
                       where ep.user_id = p.id and not ep.absent and e.status in ('terminee', 'cloturee')
                         and coalesce(e.ended_at, e.created_at) > now() - interval '30 days'),
             'led', (select count(*) from public.expedition_participants ep
                     join public.expeditions e on e.id = ep.expedition_id
                     where ep.user_id = p.id and ep.is_leader and e.status in ('terminee', 'cloturee')),
             'minutes', (select coalesce(sum(e.duration_minutes), 0) from public.expedition_participants ep
                         join public.expeditions e on e.id = ep.expedition_id
                         where ep.user_id = p.id and not ep.absent and e.status in ('terminee', 'cloturee')))
           order by case p.role when 'gerance' then 0 when 'chef' then 1 else 2 end, p.display_name)
    from public.profiles p where p.status in ('actif', 'ancien')), '[]'::jsonb);
end $$;

create or replace function public.get_branch(p_branch text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  b  public.branches;
  s  public.settings;
begin
  select * into b from public.branches where id = p_branch;
  if b.id is null then raise exception 'Branche inconnue.'; end if;
  if not public.in_branch(p_branch) then
    raise exception 'Accès réservé aux membres de la branche %.', b.name;
  end if;
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'branch', to_jsonb(b),
    'can_edit', public.is_chef_of(p_branch),
    'is_member', coalesce(p_branch = any(me.branches), false),
    'members', coalesce((
      select jsonb_agg(public._mini(p.id) || jsonb_build_object(
               -- un chef d'une autre branche est simple membre ici
               'role', case when p.role = 'chef' and p.branch is distinct from p_branch then 'membre' else p.role end,
               'main', p.branch = p_branch,
               'joined_at', p.joined_at, 'last_seen_at', p.last_seen_at,
               'month', (select count(*) from public.expedition_participants ep
                         join public.expeditions e on e.id = ep.expedition_id
                         where ep.user_id = p.id and not ep.absent and e.status in ('terminee', 'cloturee')
                           and coalesce(e.ended_at, e.created_at) > now() - interval '30 days'),
               'total', (select count(*) from public.expedition_participants ep
                         join public.expeditions e on e.id = ep.expedition_id
                         where ep.user_id = p.id and not ep.absent and e.status in ('terminee', 'cloturee')))
             order by case when p.role = 'chef' and p.branch = p_branch then 0 when p.role = 'gerance' then 1 else 2 end,
                      p.display_name)
      from public.profiles p where p_branch = any(p.branches) and p.status = 'actif'), '[]'::jsonb),
    'posts', coalesce((
      select jsonb_agg(jsonb_build_object('id', po.id, 'title', po.title, 'body', po.body, 'pinned', po.pinned,
                                          'created_at', po.created_at, 'updated_at', po.updated_at,
                                          'author', public._mini(po.author),
                                          'can_edit', coalesce(po.author = me.id, false) or public.is_chef_of(p_branch))
                       order by po.pinned desc, po.created_at desc)
      from (select * from public.posts where branch = p_branch order by pinned desc, created_at desc limit 40) po), '[]'::jsonb),
    'expeditions', coalesce((
      select jsonb_agg(public._expedition_card(e, me.id) order by e.created_at desc)
      from public.expeditions e
      where e.id in (select x.id from public.expeditions x where x.branch = p_branch and x.status <> 'annulee'
                     order by x.created_at desc limit 12)), '[]'::jsonb),
    'stats', jsonb_build_object(
      'members', (select count(*) from public.profiles where p_branch = any(branches) and status = 'actif'),
      'led', (select count(*) from public.expeditions where branch = p_branch and status in ('terminee', 'cloturee')),
      'participations_30', (select count(*) from public.expedition_participants ep
                            join public.expeditions e on e.id = ep.expedition_id
                            join public.profiles p on p.id = ep.user_id
                            where p_branch = any(p.branches) and not ep.absent and e.status in ('terminee', 'cloturee')
                              and coalesce(e.ended_at, e.created_at) > now() - interval '30 days'),
      'minutes_30', (select coalesce(sum(e.duration_minutes), 0) from public.expedition_participants ep
                     join public.expeditions e on e.id = ep.expedition_id
                     join public.profiles p on p.id = ep.user_id
                     where p_branch = any(p.branches) and not ep.absent and e.status in ('terminee', 'cloturee')
                       and coalesce(e.ended_at, e.created_at) > now() - interval '30 days'),
      'loot_value', (select coalesce(sum(l.quantity::bigint * r.price), 0) from public.expedition_loot l
                     join public.resources r on r.id = l.resource_id
                     join public.expeditions e on e.id = l.expedition_id
                     where e.branch = p_branch and e.status = 'cloturee')
    ),
    'module', case p_branch
      when 'arcanes' then jsonb_build_object(
        'yields', coalesce((
          select jsonb_agg(t.y order by (t.y->>'value')::bigint desc, t.y->>'name')
          from (select jsonb_build_object(
                         'location_id', l.id, 'name', l.name, 'region', l.region, 'danger', l.danger,
                         'visits', count(e.id),
                         'chests', count(e.id) filter (where e.chest_opened),
                         'minutes', coalesce(sum(e.duration_minutes), 0),
                         'last', max(coalesce(e.ended_at, e.created_at)),
                         'value', coalesce((select sum(el.quantity::bigint * r.price) from public.expedition_loot el
                                            join public.resources r on r.id = el.resource_id
                                            join public.expeditions e2 on e2.id = el.expedition_id
                                            where e2.location_id = l.id and e2.status = 'cloturee'), 0),
                         'top', (select r.name from public.expedition_loot el
                                 join public.resources r on r.id = el.resource_id
                                 join public.expeditions e2 on e2.id = el.expedition_id
                                 where e2.location_id = l.id and e2.status = 'cloturee'
                                 group by r.id, r.name order by sum(el.quantity::bigint * r.price) desc limit 1)) as y
                from public.locations l
                left join public.expeditions e on e.location_id = l.id and e.status = 'cloturee'
                group by l.id) t), '[]'::jsonb))
      when 'vestiges' then jsonb_build_object(
        'drafts', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'updated_at', c.updated_at,
                                                                'author', public._mini(c.author),
                                                                'expedition_id', c.expedition_id)
                                             order by c.updated_at desc)
                            from public.chronicles c where c.status = 'brouillon'), '[]'::jsonb),
        'published', (select count(*) from public.chronicles where status = 'publiee'),
        'missing', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'title', e.title,
                                                                 'tier', e.tier, 'kind', e.kind,
                                                                 'location_name', e.location_name,
                                                                 'closed_at', e.closed_at)
                                              order by e.closed_at desc)
                             from (select * from public.expeditions x
                                   where x.status = 'cloturee'
                                     and not exists (select 1 from public.chronicles c where c.expedition_id = x.id)
                                   order by x.closed_at desc limit 15) e), '[]'::jsonb))
      when 'rayonnement' then jsonb_build_object(
        -- Mise en avant : les annonces publiées pour toute la section
        'announcements', coalesce((select jsonb_agg(jsonb_build_object('id', po.id, 'title', po.title, 'body', po.body,
                                                                       'pinned', po.pinned, 'created_at', po.created_at,
                                                                       'author', public._mini(po.author))
                                                    order by po.created_at desc)
                                   from (select * from public.posts where branch is null
                                         order by created_at desc limit 5) po), '[]'::jsonb),
        -- Recrutement : inscriptions en attente (la Gérance les valide) et arrivées récentes
        'pending', coalesce((select jsonb_agg(public._mini(p.id) || jsonb_build_object(
                                                'wishes', p.branch_wishes, 'created_at', p.created_at)
                                              order by p.created_at)
                             from public.profiles p where p.status = 'en_attente'), '[]'::jsonb),
        'arrivals', coalesce((select jsonb_agg(public._mini(p.id) || jsonb_build_object('joined_at', p.joined_at)
                                               order by p.joined_at desc)
                              from (select * from public.profiles x
                                    where x.status = 'actif' and x.joined_at > now() - interval '60 days'
                                    order by x.joined_at desc limit 12) p), '[]'::jsonb),
        'recruit', jsonb_build_object(
          'active', (select count(*) from public.profiles where status = 'actif'),
          'arrivals_30', (select count(*) from public.profiles where status = 'actif' and joined_at > now() - interval '30 days'),
          'arrivals_90', (select count(*) from public.profiles where status = 'actif' and joined_at > now() - interval '90 days'),
          'pending', (select count(*) from public.profiles where status = 'en_attente'),
          'former', (select count(*) from public.profiles where status = 'ancien'),
          'by_branch', (select jsonb_object_agg(b2.id, (select count(*) from public.profiles p
                                                        where p.status = 'actif' and b2.id = any(p.branches)))
                        from public.branches b2)),
        -- Relations avec les sections extérieures à l'archéologie
        'can_delete_any', public.is_chef_of('rayonnement'),
        'relations', coalesce((select jsonb_agg(jsonb_build_object(
                                 'id', r.id, 'name', r.name, 'contact', r.contact, 'status', r.status, 'notes', r.notes,
                                 'created_at', r.created_at, 'updated_at', r.updated_at,
                                 'updated_by', public._mini(r.updated_by),
                                 'last_contact', (select max(ev.happened_on) from public.relation_events ev
                                                  where ev.relation_id = r.id),
                                 'count', (select count(*) from public.relation_events ev where ev.relation_id = r.id),
                                 'can_delete', coalesce(r.created_by = me.id, false) or public.is_chef_of('rayonnement'),
                                 'events', coalesce((select jsonb_agg(jsonb_build_object(
                                                       'id', ev.id, 'kind', ev.kind, 'happened_on', ev.happened_on,
                                                       'summary', ev.summary, 'author', public._mini(ev.author),
                                                       'can_edit', coalesce(ev.author = me.id, false)
                                                                   or public.is_chef_of('rayonnement'))
                                                     order by ev.happened_on desc, ev.created_at desc)
                                                     from (select * from public.relation_events x where x.relation_id = r.id
                                                           order by x.happened_on desc, x.created_at desc limit 30) ev),
                                                    '[]'::jsonb))
                                 order by lower(r.name))
                               from public.section_relations r), '[]'::jsonb))
      when 'exploration' then jsonb_build_object(
        'reports', coalesce((select jsonb_agg(jsonb_build_object('id', sr.id, 'title', sr.title, 'body', sr.body,
                                                                 'danger', sr.danger, 'created_at', sr.created_at,
                                                                 'location_id', sr.location_id,
                                                                 'location', l.name, 'author', public._mini(sr.author),
                                                                 'can_edit', coalesce(sr.author = me.id, false)
                                                                             or public.is_chef_of('exploration'))
                                              order by sr.created_at desc)
                             from (select * from public.scout_reports order by created_at desc limit 30) sr
                             left join public.locations l on l.id = sr.location_id), '[]'::jsonb),
        'locations', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'region', l.region,
                                                                   'danger', l.danger,
                                                                   'last_report', (select max(created_at) from public.scout_reports
                                                                                   where location_id = l.id),
                                                                   'reports', (select count(*) from public.scout_reports
                                                                               where location_id = l.id))
                                                order by l.danger desc, l.name)
                               from public.locations l), '[]'::jsonb))
      else '{}'::jsonb end
  );
end $$;

create or replace function public.get_stock() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  s  public.settings;
begin
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'resources', coalesce((
      select jsonb_agg(to_jsonb(r) || jsonb_build_object(
               'value', r.quantity::bigint * r.price,
               'in_30', (select coalesce(sum(m.delta), 0) from public.stock_movements m
                         where m.resource_id = r.id and m.delta > 0 and m.created_at > now() - interval '30 days'),
               'out_30', (select coalesce(-sum(m.delta), 0) from public.stock_movements m
                          where m.resource_id = r.id and m.delta < 0 and m.created_at > now() - interval '30 days'),
               'looted', (select coalesce(sum(l.quantity), 0) from public.expedition_loot l
                          join public.expeditions e on e.id = l.expedition_id
                          where l.resource_id = r.id and e.status = 'cloturee'),
               'sold', (select coalesce(sum(si.quantity), 0) from public.sale_items si
                        join public.sales sa on sa.id = si.sale_id
                        where si.resource_id = r.id and sa.cancelled_at is null))
             order by r.active desc, r.sort_order, r.name)
      from public.resources r), '[]'::jsonb),
    'movements', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'delta', m.delta, 'kind', m.kind, 'note', m.note,
                                          'created_at', m.created_at, 'resource', r.name, 'icon', r.icon,
                                          'resource_id', m.resource_id,
                                          'actor', public._mini(m.created_by), 'expedition_id', m.expedition_id,
                                          'expedition_num', e.num, 'sale_num', sa.num)
                       order by m.created_at desc, m.id desc)
      from (select * from public.stock_movements order by created_at desc, id desc limit 80) m
      join public.resources r on r.id = m.resource_id
      left join public.expeditions e on e.id = m.expedition_id
      left join public.sales sa on sa.id = m.sale_id), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'details', q.details, 'quantity', q.quantity,
                                          'status', q.status, 'response', q.response, 'created_at', q.created_at,
                                          'updated_at', q.updated_at, 'resource_id', q.resource_id,
                                          'resource', r.name, 'icon', r.icon,
                                          'requester', public._mini(q.requested_by),
                                          'handler', public._mini(q.handled_by),
                                          'mine', coalesce(q.requested_by = me.id, false))
                       order by (q.status in ('ouverte', 'en_cours')) desc, q.created_at desc)
      from (select * from public.supply_requests order by created_at desc limit 40) q
      left join public.resources r on r.id = q.resource_id), '[]'::jsonb),
    'sales', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', sa.id, 'num', sa.num, 'buyer', sa.buyer, 'note', sa.note, 'total', sa.total,
               'from_stock', sa.from_stock, 'created_at', sa.created_at, 'cancelled_at', sa.cancelled_at,
               'seller', public._mini(sa.sold_by),
               'discount_pct', sa.discount_pct, 'discount_reason', sa.discount_reason,
               'gross', (select coalesce(sum(si.subtotal), 0) from public.sale_items si where si.sale_id = sa.id),
               'items', coalesce((select jsonb_agg(jsonb_build_object('name', r.name, 'icon', r.icon,
                                                                      'quantity', si.quantity, 'unit_price', si.unit_price,
                                                                      'subtotal', si.subtotal) order by si.id)
                                  from public.sale_items si join public.resources r on r.id = si.resource_id
                                  where si.sale_id = sa.id), '[]'::jsonb))
             order by sa.created_at desc)
      from (select * from public.sales order by created_at desc limit 30) sa), '[]'::jsonb),
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'resource', r.name, 'icon', r.icon, 'old_price', h.old_price,
                                          'new_price', h.new_price, 'created_at', h.created_at,
                                          'actor', public._mini(h.changed_by))
                       order by h.created_at desc, h.id desc)
      from (select * from public.price_history order by created_at desc, id desc limit 30) h
      join public.resources r on r.id = h.resource_id), '[]'::jsonb),
    'can_manage', public.can_manage_stock(),
    'is_gerance', me.role = 'gerance',
    'alert', s.stock_alert
  );
end $$;

create or replace function public.get_treasury() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me public.profiles := public._me();
  s  public.settings;
begin
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'balance', public.treasury_balance(),
    'economy_pct', s.economy_pct,
    'economy_due', (select coalesce(sum(amount), 0) from public._pending_economy()),
    'can_manage', me.role = 'gerance',
    'can_sell', public.can_manage_stock(),
    'ledger', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'amount', t.amount, 'kind', t.kind, 'label', t.label,
                                          'created_at', t.created_at, 'actor', public._mini(t.created_by),
                                          'sale_id', t.sale_id, 'payroll_id', t.payroll_id)
                       order by t.created_at desc, t.id desc)
      from (select * from public.treasury order by created_at desc, id desc limit 200) t), '[]'::jsonb),
    'sales', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', sa.id, 'num', sa.num, 'buyer', sa.buyer, 'note', sa.note, 'total', sa.total,
               'created_at', sa.created_at, 'cancelled_at', sa.cancelled_at, 'seller', public._mini(sa.sold_by),
               'from_stock', sa.from_stock,
               'discount_pct', sa.discount_pct, 'discount_reason', sa.discount_reason,
               'gross', (select coalesce(sum(si.subtotal), 0) from public.sale_items si where si.sale_id = sa.id),
               'items', coalesce((select jsonb_agg(jsonb_build_object('resource_id', si.resource_id, 'name', r.name,
                                                                      'icon', r.icon, 'quantity', si.quantity,
                                                                      'unit_price', si.unit_price, 'subtotal', si.subtotal)
                                                   order by si.id)
                                  from public.sale_items si join public.resources r on r.id = si.resource_id
                                  where si.sale_id = sa.id), '[]'::jsonb))
             order by sa.created_at desc)
      from (select * from public.sales order by created_at desc limit 80) sa), '[]'::jsonb),
    'totals', (select jsonb_build_object(
                 'sales', coalesce(sum(amount) filter (where sale_id is not null and kind in ('vente', 'annulation')), 0),
                 'salaries', coalesce(-sum(amount) filter (where kind = 'salaires'), 0),
                 'economy', coalesce(-sum(amount) filter (where kind = 'economie'), 0),
                 'expenses', coalesce(-sum(amount) filter (where kind = 'depense'), 0),
                 'contributions', coalesce(sum(amount) filter (where kind = 'apport'), 0),
                 'adjustments', coalesce(sum(amount) filter (where kind = 'ajustement'), 0))
               from public.treasury),
    'months', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(g.m, 'YYYY-MM'),
               'income',   (select coalesce(sum(t.amount), 0) from public.treasury t
                            where t.amount > 0 and date_trunc('month', t.created_at at time zone s.timezone) = g.m),
               'outcome',  (select coalesce(-sum(t.amount), 0) from public.treasury t
                            where t.amount < 0 and date_trunc('month', t.created_at at time zone s.timezone) = g.m),
               'sales',    (select coalesce(sum(t.amount), 0) from public.treasury t
                            where t.sale_id is not null and t.kind in ('vente', 'annulation')
                              and date_trunc('month', t.created_at at time zone s.timezone) = g.m),
               'salaries', (select coalesce(-sum(t.amount), 0) from public.treasury t
                            where t.kind = 'salaires' and date_trunc('month', t.created_at at time zone s.timezone) = g.m),
               'economy',  (select coalesce(-sum(t.amount), 0) from public.treasury t
                            where t.kind = 'economie' and date_trunc('month', t.created_at at time zone s.timezone) = g.m))
             order by g.m)
      from generate_series(date_trunc('month', now() at time zone s.timezone) - interval '5 months',
                           date_trunc('month', now() at time zone s.timezone), interval '1 month') as g(m)), '[]'::jsonb),
    'payrolls', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'num', p.num, 'label', p.label, 'note', p.note,
                                          'total_salaries', p.total_salaries, 'economy_amount', p.economy_amount,
                                          'balance_before', p.balance_before, 'balance_after', p.balance_after,
                                          'created_at', p.created_at, 'author', public._mini(p.created_by),
                                          'lines', (select count(*) from public.payroll_lines where payroll_id = p.id),
                                          'paid_lines', (select count(*) from public.payroll_lines
                                                         where payroll_id = p.id and paid))
                       order by p.created_at desc)
      from public.payrolls p), '[]'::jsonb),
    'resources', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'icon', r.icon,
                                                               'price', r.price, 'quantity', r.quantity,
                                                               'sellable', r.sellable, 'category', r.category)
                                            order by r.sort_order, r.name)
                           from public.resources r where r.active), '[]'::jsonb)
  );
end $$;

create or replace function public.get_payroll_preview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  s  public.settings;
begin
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'lines', coalesce((
      select jsonb_agg(public._mini(c.user_id) || jsonb_build_object('computed', c.computed, 'participations', c.n,
                                                                     'details', c.details)
                       order by c.computed desc)
      from (select u.user_id, sum(u.amount) as computed, count(*) as n,
                   jsonb_agg(jsonb_build_object('expedition_id', u.expedition_id, 'num', u.num, 'title', u.title,
                                                'tier', u.tier, 'kind', u.kind, 'minutes', u.minutes, 'chest', u.chest,
                                                'leader', u.is_leader, 'absent', u.absent, 'rating', u.rating,
                                                'amount', u.amount, 'ended', u.ended, 'loot_value', u.loot_value,
                                                'share_pct', u.share_pct) order by u.ended) as details
            from public._unpaid_participations() u
            join public.profiles p on p.id = u.user_id
            group by u.user_id) c), '[]'::jsonb),
    'total', (select coalesce(sum(amount), 0) from public._unpaid_participations()),
    'expeditions', (select count(distinct expedition_id) from public._unpaid_participations()),
    'waiting', (select count(*) from public.expeditions where status = 'terminee'),
    'balance', public.treasury_balance(),
    'economy', jsonb_build_object(
      'pct', s.economy_pct,
      'total', (select coalesce(sum(amount), 0) from public._pending_economy()),
      'expeditions', coalesce((select jsonb_agg(jsonb_build_object('id', pe.expedition_id, 'num', pe.num,
                                                                  'title', pe.title, 'tier', pe.tier,
                                                                  'loot_value', pe.loot_value,
                                                                  'pct', pe.economy_pct, 'amount', pe.amount)
                                                order by pe.ended, pe.num)
                               from public._pending_economy() pe), '[]'::jsonb)),
    'settings', to_jsonb(s),
    'members', coalesce((select jsonb_agg(public._mini(p.id) order by p.display_name)
                         from public.profiles p where p.status = 'actif'), '[]'::jsonb)
  );
end $$;

create or replace function public.get_payroll(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me public.profiles := public._gerance();
  p  public.payrolls;
begin
  select * into p from public.payrolls where id = p_id;
  if p.id is null then raise exception 'Paie introuvable.'; end if;
  return to_jsonb(p) || jsonb_build_object(
    'author', public._mini(p.created_by),
    'lines', coalesce((select jsonb_agg(coalesce(public._mini(pl.user_id), '{}'::jsonb) || jsonb_build_object(
                                          'line_id', pl.id, 'amount', pl.amount, 'computed', pl.computed,
                                          'participations', pl.participations, 'details', pl.details,
                                          'paid', pl.paid, 'paid_at', pl.paid_at)
                                        order by pl.amount desc)
                       from public.payroll_lines pl where pl.payroll_id = p_id), '[]'::jsonb),
    'economy_expeditions', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'title', e.title,
                                                                         'tier', e.tier, 'amount', e.economy_amount)
                                                      order by e.num)
                                     from public.expeditions e where e.economy_payroll_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.get_atlas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles := public._me();
begin
  return jsonb_build_object(
    'locations', coalesce((
      select jsonb_agg(to_jsonb(l) || jsonb_build_object(
               'visits', (select count(*) from public.expeditions e
                          where e.location_id = l.id and e.status in ('terminee', 'cloturee')),
               'last_visit', (select max(coalesce(e.ended_at, e.started_at)) from public.expeditions e
                              where e.location_id = l.id and e.status in ('terminee', 'cloturee')),
               'value', (select coalesce(sum(el.quantity::bigint * r.price), 0) from public.expedition_loot el
                         join public.resources r on r.id = el.resource_id
                         join public.expeditions e on e.id = el.expedition_id
                         where e.location_id = l.id and e.status = 'cloturee'),
               'chests', (select count(*) from public.expeditions e where e.location_id = l.id and e.chest_opened),
               'riddles', (select count(*) from public.riddles q
                           where q.kind = 'enigme' and (q.location_id = l.id
                              or q.expedition_id in (select x.id from public.expeditions x where x.location_id = l.id))),
               'trials', (select count(*) from public.riddles q
                          where q.kind = 'epreuve' and (q.location_id = l.id
                             or q.expedition_id in (select x.id from public.expeditions x where x.location_id = l.id))),
               'reports', coalesce((select jsonb_agg(jsonb_build_object('id', sr.id, 'title', sr.title, 'body', sr.body,
                                                                        'danger', sr.danger, 'created_at', sr.created_at,
                                                                        'author', public._mini(sr.author))
                                                     order by sr.created_at desc)
                                    from public.scout_reports sr where sr.location_id = l.id), '[]'::jsonb),
               'author', public._mini(l.created_by))
             order by l.name)
      from public.locations l), '[]'::jsonb),
    'can_edit', public.is_gerance() or coalesce(me.branch in ('arcanes', 'exploration'), false),
    'can_report', public.in_branch('exploration'),
    'can_delete', public.is_gerance()
  );
end $$;

create or replace function public.get_codex() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles := public._me();
begin
  return jsonb_build_object(
    'riddles', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', q.id, 'kind', q.kind, 'title', q.title,
               'question', q.question, 'answer', q.answer, 'notes', q.notes, 'solved', q.solved,
               'difficulty', q.difficulty, 'created_at', q.created_at,
               'expedition_id', q.expedition_id, 'expedition_num', e.num, 'expedition_title', e.title,
               'location_id', coalesce(q.location_id, e.location_id),
               'location_name', coalesce(l.name, nullif(e.location_name, '')),
               'solver', public._mini(q.solved_by), 'solved_by', q.solved_by, 'author', public._mini(q.created_by),
               'can_edit', coalesce(q.created_by = me.id, false) or me.role = 'gerance'
                           or public.in_branch('arcanes')
                           or (q.expedition_id is not null and public.can_manage_expedition(q.expedition_id)))
             order by q.created_at desc)
      from public.riddles q
      left join public.expeditions e on e.id = q.expedition_id
      left join public.locations l on l.id = coalesce(q.location_id, e.location_id)), '[]'::jsonb),
    'locations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name)
                           from public.locations), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(public._mini(p.id) order by p.display_name)
                         from public.profiles p where p.status = 'actif'), '[]'::jsonb)
  );
end $$;

create or replace function public.get_archives() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me      public.profiles := public._me();
  v_write boolean := public.in_branch('vestiges');
begin
  return jsonb_build_object(
    'chronicles', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'title', c.title, 'body', c.body, 'status', c.status, 'created_at', c.created_at,
               'updated_at', c.updated_at, 'published_at', c.published_at, 'author', public._mini(c.author),
               'expedition_id', c.expedition_id,
               'expedition', case when e.id is not null then
                               jsonb_build_object('id', e.id, 'num', e.num, 'title', e.title, 'tier', e.tier,
                                                  'kind', e.kind, 'location_name', e.location_name,
                                                  'ended_at', e.ended_at) end,
               'can_edit', v_write or coalesce(c.author = me.id, false))
             order by coalesce(c.published_at, c.updated_at) desc)
      from public.chronicles c left join public.expeditions e on e.id = c.expedition_id
      where c.status = 'publiee' or c.author = me.id or v_write), '[]'::jsonb),
    'can_write', v_write,
    'can_delete_any', public.is_chef_of('vestiges'),
    'expeditions', case when v_write then coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'title', e.title) order by e.created_at desc)
      from (select * from public.expeditions where status in ('terminee', 'cloturee')
            order by created_at desc limit 80) e), '[]'::jsonb) end
  );
end $$;

create or replace function public.get_admin() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles := public._gerance();
begin
  return jsonb_build_object(
    'pending', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at)
                         from public.profiles p where p.status = 'en_attente'), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(to_jsonb(p) || jsonb_build_object(
               'expeditions', (select count(*) from public.expedition_participants ep
                               join public.expeditions e on e.id = ep.expedition_id
                               where ep.user_id = p.id and not ep.absent and e.status in ('terminee', 'cloturee')))
             order by case p.status when 'actif' then 0 when 'suspendu' then 1 when 'ancien' then 2 else 3 end,
                      case p.role when 'gerance' then 0 when 'chef' then 1 else 2 end, p.display_name)
      from public.profiles p where p.status <> 'en_attente'), '[]'::jsonb),
    'settings', (select to_jsonb(s) from public.settings s where s.id = 1),
    -- Salaires et revenus des 30 derniers jours (expéditions clôturées) : ce que le butin vaut,
    -- ce qui revient aux participants (payé ou à payer), ce qui reste à la section
    'pay_stats', (
      select jsonb_build_object(
        'expeditions', count(*),
        'loot', coalesce(sum(public.expedition_loot_value(e.id)), 0),
        'wages', coalesce(sum((select coalesce(sum(coalesce(ep.pay_amount, sh.amount, 0)), 0)
                               from public.expedition_participants ep
                               left join public.expedition_shares(e.id) sh on sh.user_id = ep.user_id
                               where ep.expedition_id = e.id)), 0),
        'economy_due', coalesce(sum(public.expedition_economy(e.id)), 0),
        'sales', (select coalesce(sum(x.total), 0) from public.sales x
                  where x.cancelled_at is null and x.created_at > now() - interval '30 days'),
        'paid', (select coalesce(sum(pr.total_salaries), 0) from public.payrolls pr
                 where pr.created_at > now() - interval '30 days'),
        'economy', (select coalesce(sum(pr.economy_amount), 0) from public.payrolls pr
                    where pr.created_at > now() - interval '30 days'))
      from public.expeditions e
      where e.status = 'cloturee' and coalesce(e.closed_at, e.ended_at) > now() - interval '30 days'),
    'heartbeat', (select to_jsonb(h) from public.heartbeat h where h.id = 1),
    'resources', coalesce((select jsonb_agg(to_jsonb(r) order by r.sort_order, r.name) from public.resources r), '[]'::jsonb),
    'branches', coalesce((select jsonb_agg(to_jsonb(b) order by b.sort_order) from public.branches b), '[]'::jsonb),
    'log', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'summary', a.summary, 'link', a.link,
                                          'scope', a.scope, 'branch', a.branch, 'created_at', a.created_at,
                                          'actor', public._mini(a.actor))
                       order by a.created_at desc, a.id desc)
      from (select * from public.activity_log order by created_at desc, id desc limit 200) a), '[]'::jsonb),
    'counts', jsonb_build_object(
      'waiting_close', (select count(*) from public.expeditions where status = 'terminee'),
      'unpaid', (select count(*) from public._unpaid_participations()),
      'unpaid_total', (select coalesce(sum(amount), 0) from public._unpaid_participations()),
      'unpaid_members', (select count(distinct user_id) from public._unpaid_participations()))
  );
end $$;

create or replace function public.get_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me   public.profiles := public._me();
  v_tz text := coalesce((select timezone from public.settings where id = 1), 'Europe/Paris');
begin
  return jsonb_build_object(
    'weeks', coalesce((
      select jsonb_agg(jsonb_build_object(
               'week', to_char(w.wk, 'YYYY-MM-DD'),
               'mineure', (select count(*) from public.expeditions e where e.status in ('terminee', 'cloturee')
                           and e.tier = 'mineure'
                           and date_trunc('week', coalesce(e.ended_at, e.created_at) at time zone v_tz) = w.wk),
               'majeure', (select count(*) from public.expeditions e where e.status in ('terminee', 'cloturee')
                           and e.tier = 'majeure'
                           and date_trunc('week', coalesce(e.ended_at, e.created_at) at time zone v_tz) = w.wk),
               'legendaire', (select count(*) from public.expeditions e where e.status in ('terminee', 'cloturee')
                              and e.tier = 'legendaire'
                              and date_trunc('week', coalesce(e.ended_at, e.created_at) at time zone v_tz) = w.wk),
               'sales', (select coalesce(sum(t.amount), 0) from public.treasury t
                         where t.sale_id is not null and t.kind in ('vente', 'annulation')
                           and date_trunc('week', t.created_at at time zone v_tz) = w.wk),
               'loot', (select coalesce(sum(m.delta::bigint * r.price), 0) from public.stock_movements m
                        join public.resources r on r.id = m.resource_id
                        where m.kind = 'expedition' and date_trunc('week', m.created_at at time zone v_tz) = w.wk))
             order by w.wk)
      from generate_series(date_trunc('week', now() at time zone v_tz) - interval '11 weeks',
                           date_trunc('week', now() at time zone v_tz), interval '1 week') as w(wk)), '[]'::jsonb),
    'resources', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'icon', r.icon, 'price', r.price,
               'sellable', r.sellable, 'quantity', r.quantity, 'category', r.category,
               'looted', (select coalesce(sum(l.quantity), 0) from public.expedition_loot l
                          join public.expeditions e on e.id = l.expedition_id
                          where l.resource_id = r.id and e.status = 'cloturee'),
               'sold', (select coalesce(sum(si.quantity), 0) from public.sale_items si
                        join public.sales sa on sa.id = si.sale_id
                        where si.resource_id = r.id and sa.cancelled_at is null),
               'revenue', (select round(coalesce(sum(si.subtotal * (100 - sa.discount_pct)), 0) / 100.0)::bigint
                           from public.sale_items si
                           join public.sales sa on sa.id = si.sale_id
                           where si.resource_id = r.id and sa.cancelled_at is null))
             order by r.sort_order, r.name)
      from public.resources r where r.active), '[]'::jsonb),
    'branches', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'color', b.color,
               'members', (select count(*) from public.profiles p where b.id = any(p.branches) and p.status = 'actif'),
               'participations', (select count(*) from public.expedition_participants ep
                                  join public.expeditions e on e.id = ep.expedition_id
                                  join public.profiles p on p.id = ep.user_id
                                  where b.id = any(p.branches) and not ep.absent and e.status in ('terminee', 'cloturee')
                                    and coalesce(e.ended_at, e.created_at) > now() - interval '90 days'))
             order by b.sort_order)
      from public.branches b), '[]'::jsonb),
    'totals', jsonb_build_object(
      'expeditions', (select count(*) from public.expeditions where status in ('terminee', 'cloturee')),
      'legendary', (select count(*) from public.expeditions where status in ('terminee', 'cloturee') and tier = 'legendaire'),
      'chests', (select count(*) from public.expeditions where status in ('terminee', 'cloturee') and chest_opened),
      'minutes', (select coalesce(sum(duration_minutes), 0) from public.expeditions where status in ('terminee', 'cloturee')),
      'loot_value', (select coalesce(sum(m.delta::bigint * r.price), 0) from public.stock_movements m
                     join public.resources r on r.id = m.resource_id where m.kind = 'expedition'),
      'sales', (select coalesce(sum(amount), 0) from public.treasury where sale_id is not null and kind in ('vente', 'annulation')),
      'salaries', (select coalesce(-sum(amount), 0) from public.treasury where kind = 'salaires'),
      'economy', (select coalesce(-sum(amount), 0) from public.treasury where kind = 'economie'),
      'members', (select count(*) from public.profiles where status = 'actif'),
      'riddles', (select count(*) from public.riddles where kind = 'enigme'),
      'riddles_solved', (select count(*) from public.riddles where kind = 'enigme' and solved),
      'trials', (select count(*) from public.riddles where kind = 'epreuve'),
      'trials_done', (select count(*) from public.riddles where kind = 'epreuve' and solved),
      'locations', (select count(*) from public.locations))
  );
end $$;


-- ═════════════════════════════ PLANNING ═════════════════════════════════════

-- Expéditions prévues entre deux dates (date prévue, ou jour de l'expédition quotidienne)
create or replace function public._planning_expeditions(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public._expedition_card(e, auth.uid()) || jsonb_build_object(
           'date', coalesce((e.scheduled_at at time zone s.timezone)::date, e.day),
           'time', to_char(e.scheduled_at at time zone s.timezone, 'HH24:MI'))
         order by coalesce((e.scheduled_at at time zone s.timezone)::date, e.day), e.scheduled_at nulls first), '[]'::jsonb)
  from public.expeditions e
  join public.settings s on s.id = 1
  where e.status <> 'annulee'
    and coalesce((e.scheduled_at at time zone s.timezone)::date, case when e.kind = 'quotidienne' then e.day end)
        between p_from and p_to;
$$;

create or replace function public.get_planning(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me   public.profiles := public._me();
  v_to date;
begin
  if p_from is null or p_to is null or p_to < p_from then raise exception 'Période invalide.'; end if;
  v_to := least(p_to, p_from + 62);
  return jsonb_build_object(
    'today', public._today(),
    'from', p_from,
    'to', v_to,
    'can_add', public._can_plan(null),
    'branches_allowed', coalesce((select jsonb_agg(b.id order by b.sort_order) from public.branches b
                                  where public._can_plan(b.id)), '[]'::jsonb),
    'open', (select planning_open from public.settings where id = 1),
    'events', public._planning_items(p_from, v_to),
    'expeditions', public._planning_expeditions(p_from, v_to),
    'members', coalesce((select jsonb_agg(public._mini(p.id) order by p.display_name)
                         from public.profiles p where p.status = 'actif'), '[]'::jsonb)
  );
end $$;

-- ───────────────────────── Demandes des membres ─────────────────────────
create or replace function public._req_json(r public.member_requests) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(r) || jsonb_build_object(
    'user', public._mini(r.user_id),
    'author', case when r.created_by is distinct from r.user_id then public._mini(r.created_by) end,
    'decider', public._mini(r.decided_by));
$$;

-- Page Demandes : mes demandes, ce que je peux décider (chef ou Gérance), les inscriptions de ma branche
create or replace function public.get_requests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me     public.profiles := public._me();
  v_ger  boolean := me.role = 'gerance';
  v_chef boolean := me.role = 'chef';
begin
  return jsonb_build_object(
    'mine', coalesce((
      select jsonb_agg(public._req_json(r) order by r.created_at desc)
      from public.member_requests r
      where r.id in (select x.id from public.member_requests x where x.user_id = me.id or x.created_by = me.id
                     order by x.created_at desc limit 40)), '[]'::jsonb),
    'to_decide', coalesce((
      select jsonb_agg(public._req_json(r) || jsonb_build_object('user_branches', u.branches, 'user_branch', u.branch,
                                                                 'user_grade', u.grade, 'user_role', u.role)
                       order by r.created_at)
      from public.member_requests r join public.profiles u on u.id = r.user_id
      where r.status = 'en_attente' and r.user_id <> me.id
        and (v_ger or (v_chef and r.kind = 'branche' and r.branch = me.branch
                       and not (u.role = 'chef' and r.action = 'changer')))), '[]'::jsonb),
    -- Pour un chef : ce qui concerne sa branche mais que la Gérance décide
    'watch', case when v_chef then coalesce((
      select jsonb_agg(public._req_json(r) order by r.created_at)
      from public.member_requests r join public.profiles u on u.id = r.user_id
      where r.status = 'en_attente' and r.user_id <> me.id and r.created_by is distinct from me.id
        and ((r.kind = 'grade' and u.branch = me.branch)
             or (r.kind = 'branche' and r.branch = me.branch and u.role = 'chef' and r.action = 'changer'))), '[]'::jsonb)
      else '[]'::jsonb end,
    'history', case when v_ger or v_chef then coalesce((
      select jsonb_agg(public._req_json(r) order by r.decided_at desc)
      from public.member_requests r
      where r.id in (select x.id from public.member_requests x join public.profiles u on u.id = x.user_id
                     where x.status in ('acceptee', 'refusee')
                       and (v_ger or (x.kind = 'branche' and x.branch = me.branch)
                            or (x.kind = 'grade' and u.branch = me.branch))
                     order by x.decided_at desc limit 20)), '[]'::jsonb)
      else '[]'::jsonb end,
    'inscriptions', case when v_ger or v_chef then coalesce((
      select jsonb_agg(public._mini(p.id) || jsonb_build_object('wishes', p.branch_wishes, 'created_at', p.created_at)
                       order by p.created_at)
      from public.profiles p
      where p.status = 'en_attente' and (v_ger or me.branch = any(p.branch_wishes))), '[]'::jsonb)
      else '[]'::jsonb end,
    'members', case when v_chef then coalesce((
      select jsonb_agg(public._mini(p.id) order by p.display_name)
      from public.profiles p
      where p.status = 'actif' and p.branch = me.branch and p.id <> me.id and p.role <> 'gerance'), '[]'::jsonb)
      else '[]'::jsonb end,
    'grades', coalesce((select jsonb_agg(x.g order by x.g)
                        from (select distinct p.grade as g from public.profiles p
                              where p.status = 'actif' and p.grade <> '') x), '[]'::jsonb),
    'can', jsonb_build_object('ask', not v_ger, 'propose', v_chef, 'inscriptions', v_ger or v_chef,
                              'grades', v_ger, 'decide', v_ger or v_chef),
    'me', jsonb_build_object('branch', me.branch, 'branches', me.branches, 'grade', me.grade, 'role', me.role)
  );
end $$;

-- Nouveautés : toutes celles qui sont publiées, et la dernière que j'ai vue
create or replace function public.get_news() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles := public._me();
begin
  return jsonb_build_object(
    'seen_id', me.news_seen_id,
    'can_edit', me.role = 'gerance',
    'news', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body,
                                                          'created_at', n.created_at, 'updated_at', n.updated_at,
                                                          'author', public._mini(n.created_by))
                                       order by n.created_at desc, n.id desc)
                      from public.news n where not n.hidden), '[]'::jsonb));
end $$;

-- ═════════════════════════════ SÉCURITÉ (RLS) ═════════════════════════════
-- Toutes les écritures sensibles passent par les fonctions ci-dessus.
-- Les tables ne sont lisibles que par les membres actifs (sauf exceptions).

do $$
declare
  t text;
  r record;
  tables text[] := array['branches','profiles','settings','resources','locations','expeditions','payrolls',
                         'expedition_participants','participation_reviews','expedition_loot','riddles','sales',
                         'sale_items','stock_movements','treasury','payroll_lines','chronicles','scout_reports',
                         'posts','supply_requests','notifications','activity_log','heartbeat','price_history',
                         'planning','section_relations','relation_events','locker_items','member_requests','news'];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename = any(tables) loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Publiques (page de connexion)
create policy "lecture publique" on public.branches for select to anon, authenticated using (true);
create policy "lecture publique" on public.settings for select to anon, authenticated using (true);

-- Profils
create policy "lecture" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_gerance()
         or (public.is_active() and status in ('actif', 'ancien', 'suspendu')));

-- Lecture réservée aux membres actifs
create policy "lecture membres" on public.resources               for select to authenticated using (public.is_active());
create policy "lecture membres" on public.stock_movements         for select to authenticated using (public.is_active());
create policy "lecture membres" on public.expeditions             for select to authenticated using (public.is_active());
create policy "lecture membres" on public.expedition_participants for select to authenticated using (public.is_active());
create policy "lecture membres" on public.expedition_loot         for select to authenticated using (public.is_active());
create policy "lecture membres" on public.sales                   for select to authenticated using (public.is_active());
create policy "lecture membres" on public.sale_items              for select to authenticated using (public.is_active());
create policy "lecture membres" on public.price_history           for select to authenticated using (public.is_active());
create policy "lecture membres" on public.treasury                for select to authenticated using (public.is_active());
create policy "lecture membres" on public.payrolls                for select to authenticated using (public.is_active());

create policy "lecture" on public.participation_reviews for select to authenticated
  using (user_id = auth.uid() or reviewer = auth.uid() or public.can_manage_expedition(expedition_id));
create policy "lecture" on public.payroll_lines for select to authenticated
  using (user_id = auth.uid() or public.is_gerance());

-- Atlas : Arcanes, Exploration et Gérance ajoutent et modifient les lieux
create policy "lecture" on public.locations for select to authenticated using (public.is_active());
create policy "lecture" on public.news for select to authenticated using (public.is_active() and not hidden);
create policy "ajout" on public.locations for insert to authenticated
  with check (public.in_branch('arcanes') or public.in_branch('exploration'));
create policy "modification" on public.locations for update to authenticated
  using (public.in_branch('arcanes') or public.in_branch('exploration'))
  with check (true);
create policy "suppression" on public.locations for delete to authenticated using (public.is_gerance());

-- Énigmes et épreuves : tout membre actif y contribue
create policy "lecture" on public.riddles for select to authenticated using (public.is_active());
create policy "ajout" on public.riddles for insert to authenticated with check (public.is_active());
create policy "modification" on public.riddles for update to authenticated
  using (public.is_active() and (created_by = auth.uid() or public.is_gerance()
         or public.in_branch('arcanes')
         or (expedition_id is not null and public.can_manage_expedition(expedition_id))))
  with check (true);
create policy "suppression" on public.riddles for delete to authenticated
  using (created_by = auth.uid() or public.is_gerance());

-- Chroniques : écrites par Vestiges, lues par tous une fois publiées
create policy "lecture" on public.chronicles for select to authenticated
  using ((status = 'publiee' and public.is_active()) or author = auth.uid() or public.in_branch('vestiges'));
create policy "ajout" on public.chronicles for insert to authenticated with check (public.in_branch('vestiges'));
create policy "modification" on public.chronicles for update to authenticated
  using (public.in_branch('vestiges') or (author = auth.uid() and public.is_active())) with check (true);
create policy "suppression" on public.chronicles for delete to authenticated
  using (author = auth.uid() or public.is_chef_of('vestiges'));

-- Rapports de reconnaissance : écrits par Exploration, lus par tous
create policy "lecture" on public.scout_reports for select to authenticated using (public.is_active());
create policy "ajout" on public.scout_reports for insert to authenticated with check (public.in_branch('exploration'));
create policy "modification" on public.scout_reports for update to authenticated
  using (author = auth.uid() or public.is_chef_of('exploration')) with check (true);
create policy "suppression" on public.scout_reports for delete to authenticated
  using (author = auth.uid() or public.is_chef_of('exploration'));

-- Tableaux d'annonces : chaque branche a le sien, visible uniquement par ses membres
create policy "lecture" on public.posts for select to authenticated
  using ((branch is null and public.is_active()) or public.in_branch(branch));
create policy "ajout" on public.posts for insert to authenticated
  with check ((branch is null and (public.is_gerance() or public.in_branch('rayonnement')))
              or (branch is not null and public.in_branch(branch)));
create policy "modification" on public.posts for update to authenticated
  using ((author = auth.uid() and public.is_active()) or (branch is null and public.is_gerance())
         or (branch is not null and public.is_chef_of(branch)))
  with check (true);
create policy "suppression" on public.posts for delete to authenticated
  using ((author = auth.uid() and public.is_active()) or (branch is null and public.is_gerance())
         or (branch is not null and public.is_chef_of(branch)));

-- Planning : lu par les membres actifs ; un rendez-vous réservé à une branche reste entre ses membres.
-- Les ajouts et modifications passent par save_planning, delete_planning et toggle_planning_date.
create policy "lecture" on public.planning for select to authenticated
  using (public.is_active() and (not branch_only or branch is null or public.in_branch(branch)));

-- Carnet des relations : réservé à Rayonnement et à la Gérance. Les écritures passent par save_relation & co.
create policy "lecture" on public.section_relations for select to authenticated using (public.in_branch('rayonnement'));
create policy "lecture" on public.relation_events for select to authenticated using (public.in_branch('rayonnement'));

-- Ajouts du casier : lus par les membres actifs, sauf ceux marqués privés (le membre et la Gérance seulement).
-- Les écritures passent par save_locker_item et delete_locker_item.
create policy "lecture" on public.locker_items for select to authenticated
  using (public.is_active() and (not is_private or user_id = auth.uid() or public.is_gerance()));

-- Demandes des membres : la personne concernée, celui qui l'a faite, le chef de la branche visée
-- (ou de la branche du membre pour un grade) et la Gérance. Les écritures passent par les fonctions.
create policy "lecture" on public.member_requests for select to authenticated
  using (public.is_active() and (user_id = auth.uid() or created_by = auth.uid() or public.is_gerance()
         or (kind = 'branche' and public.is_chef_of(branch))
         or (kind = 'grade' and public.is_chef_of((select p.branch from public.profiles p where p.id = user_id)))));

-- Demandes à l'entrepôt
create policy "lecture" on public.supply_requests for select to authenticated using (public.is_active());
create policy "ajout" on public.supply_requests for insert to authenticated with check (public.is_active());
create policy "suppression" on public.supply_requests for delete to authenticated
  using ((requested_by = auth.uid() and status = 'ouverte') or public.is_gerance());

-- Notifications : chacun les siennes
create policy "mes notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "marquer comme lue" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "supprimer" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Journal d'activité
create policy "lecture" on public.activity_log for select to authenticated
  using ((scope = 'section' and public.is_active() and (branch is null or public.in_branch(branch)))
         or public.is_gerance());

-- Battement de cœur
create policy "lecture gérance" on public.heartbeat for select to authenticated using (public.is_gerance());

-- ═════════════════════════════ DROITS ═════════════════════════════════════

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant select on public.branches, public.settings to anon;
grant insert, update, delete on public.locations, public.riddles, public.chronicles,
                                public.scout_reports, public.posts to authenticated;
grant insert, delete on public.supply_requests to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant delete on public.notifications to authenticated;

-- Fonctions : celles qui commencent par « _ » restent internes ;
-- les autres sont appelables par les membres connectés.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype and p.prokind = 'f' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if left(f.proname, 1) <> '_' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

grant execute on function public.is_active(), public.is_gerance(), public.my_branch(), public.my_branches(),
                          public.in_branch(text),
                          public.is_chef_of(text), public.can_manage_stock(), public.can_manage_expedition(uuid),
                          public.keep_alive(text), public.register(text, text, text, text, text[])
  to anon;

-- ═════════════════════════════ TEMPS RÉEL ═════════════════════════════════

do $$
declare t text;
begin
  foreach t in array array['expeditions','expedition_participants','expedition_loot','riddles','resources',
                           'treasury','notifications','posts','profiles','supply_requests','planning'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
exception when undefined_object then
  raise notice 'Publication supabase_realtime absente : temps réel ignoré.';
end $$;

notify pgrst, 'reload schema';

-- Installation terminée.
