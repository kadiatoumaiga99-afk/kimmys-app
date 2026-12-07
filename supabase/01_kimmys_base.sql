-- =====================================================================
-- KIMMY'S - Base de données de l'application de gestion
-- À coller en entier dans Supabase > SQL Editor > New query, puis "Run".
-- Peut être relancé sans danger sur un projet vide.
-- Montants en FCFA entiers. Fuseau Africa/Bamako.
-- =====================================================================

set timezone to 'Africa/Bamako';

-- ---------------------------------------------------------------------
-- 1. Listes de valeurs
-- ---------------------------------------------------------------------
do $$ begin
  create type role_kimmys as enum ('gerante','comptable','stock','cuisinier','commercial');
exception when duplicate_object then null; end $$;

do $$ begin
  create type moyen_paiement as enum ('especes','orange_money','wave','banque');
exception when duplicate_object then null; end $$;

do $$ begin
  create type type_mouvement as enum (
    'solde_initial',        -- soldes de départ
    'vente',                -- vente encaissée
    'acompte_evenement',    -- acompte / solde d'un événement
    'depense',              -- dépense payée directement depuis la caisse
    'avance',               -- argent remis le matin pour les courses
    'retour_avance',        -- monnaie rendue le soir
    'transfert',            -- entre moyens (2 lignes liées)
    'livraison_a_reverser', -- client paie la livraison sur l'OM de Kimmy's
    'reversement_livreur',  -- remise de cet argent au livreur
    'remise_kim',           -- argent remis à KIM
    'epargne',              -- versement d'épargne du 15
    'ajustement'            -- écart constaté à la clôture
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type motif_stock as enum ('achat','vente','production','perte','inventaire','ajustement','annulation');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 2. Utilisatrices
-- ---------------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nom text not null default '',
  role role_kimmys not null default 'stock',
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

-- Rôle de la personne connectée
create or replace function mon_role() returns role_kimmys
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and actif
$$;
create or replace function est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mon_role() in ('gerante','comptable'), false)
$$;
create or replace function est_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select mon_role() is not null
$$;
create or replace function est_comptable() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mon_role() = 'comptable', false)
$$;

-- Chaque compte créé dans Authentication reçoit automatiquement sa fiche
create or replace function creer_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, nom)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nom', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function creer_profil();

-- ---------------------------------------------------------------------
-- 3. Listes modifiables
-- ---------------------------------------------------------------------
create table if not exists categories_depense (
  id serial primary key,
  nom text not null unique,
  actif boolean not null default true
);

create table if not exists fournisseurs (
  id serial primary key,
  nom text not null,
  telephone text,
  type text,
  actif boolean not null default true
);

create table if not exists livreurs (
  id serial primary key,
  nom text not null,
  telephone text,
  actif boolean not null default true
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  telephone text unique,
  quartier text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Catalogue, emballages, ingrédients, recettes
-- ---------------------------------------------------------------------
create table if not exists categories_produit (
  id serial primary key,
  nom text not null unique,
  ordre int not null default 0,
  photo_path text
);

create table if not exists produits (
  id serial primary key,
  nom text not null unique,
  composition text,
  prix integer not null check (prix >= 0),
  categorie_id int references categories_produit(id),
  photo_path text,
  pieces_par_box int,            -- pour le coût de revient
  actif boolean not null default true,
  ordre int not null default 0
);

create table if not exists emballages (
  id serial primary key,
  nom text not null unique,
  unite text not null default 'pièce',
  seuil_alerte numeric(12,3) not null default 0,
  dernier_prix_unitaire numeric(12,2),
  photo_path text,
  actif boolean not null default true
);

create table if not exists ingredients (
  id serial primary key,
  nom text not null unique,
  unite text not null,
  type text not null default 'ingredient' check (type in ('ingredient','energie')),
  categorie_depense_id int references categories_depense(id),
  seuil_alerte numeric(12,3) not null default 0,
  dernier_prix_unitaire numeric(12,2),
  photo_path text,
  actif boolean not null default true
);

-- Emballages consommés par chaque produit vendu
create table if not exists produit_emballages (
  produit_id int references produits(id) on delete cascade,
  emballage_id int references emballages(id),
  quantite numeric(12,3) not null check (quantite > 0),
  primary key (produit_id, emballage_id)
);

-- Fiches recettes (remplies par l'équipe dans l'appli)
create table if not exists recettes (
  id serial primary key,
  nom text not null unique,             -- ex. « Nems panés »
  pieces_obtenues int,                  -- ex. 240 pièces pour ces quantités
  note text
);
create table if not exists recette_lignes (
  id serial primary key,
  recette_id int not null references recettes(id) on delete cascade,
  ingredient_id int not null references ingredients(id),
  quantite numeric(12,3) not null check (quantite > 0)
);

-- ---------------------------------------------------------------------
-- 5. Événements
-- ---------------------------------------------------------------------
create table if not exists evenements (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  client_id uuid references clients(id),
  date_evenement date,
  lieu text,
  montant_total integer not null default 0,
  description text,
  statut text not null default 'a_venir' check (statut in ('a_venir','en_cours','termine','annule')),
  client_nom text, client_tel text, heure_livraison text, conditions text,
  created_by uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 6. Ventes (les commandes restent sur WhatsApp ; ici, ce qui est encaissé)
-- ---------------------------------------------------------------------
create table if not exists ventes (
  id uuid primary key default gen_random_uuid(),   -- généré par le téléphone (hors connexion)
  client_id uuid references clients(id),
  client_nom text,
  mode text not null default 'retrait' check (mode in ('retrait','livraison')),
  livreur_id int references livreurs(id),
  quartier text,
  frais_livraison integer not null default 0,      -- pour info, hors chiffre d'affaires
  evenement_id uuid references evenements(id),
  remise integer not null default 0,
  motif_remise text,
  total integer not null default 0,                -- calculé automatiquement
  note text,
  created_by uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now(),
  annule_le timestamptz, annule_par uuid references profiles(id), motif_annulation text
);

create table if not exists vente_lignes (
  id serial primary key,
  vente_id uuid not null references ventes(id) on delete cascade,
  produit_id int not null references produits(id),
  quantite int not null check (quantite > 0),
  prix_unitaire integer not null            -- prix au moment de la vente
);

create table if not exists vente_paiements (
  id serial primary key,
  vente_id uuid not null references ventes(id) on delete cascade,
  moyen moyen_paiement not null,
  montant integer not null check (montant > 0)
);

-- ---------------------------------------------------------------------
-- 7. Avances du matin, dépenses, caisse
-- ---------------------------------------------------------------------
create table if not exists avances (
  id uuid primary key default gen_random_uuid(),
  date_jour date not null default current_date,
  remise_a uuid references profiles(id),      -- la personne qui fait les courses
  remise_a_nom text,
  moyen moyen_paiement not null default 'especes',
  montant integer not null check (montant > 0),
  cloturee boolean not null default false,
  created_by uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists caisse_mouvements (
  id uuid primary key default gen_random_uuid(),
  date_heure timestamptz not null default now(),
  type type_mouvement not null,
  moyen moyen_paiement not null,
  montant integer not null check (montant <> 0),   -- + entrée / - sortie
  libelle text,
  categorie_id int references categories_depense(id),
  evenement_id uuid references evenements(id),
  vente_id uuid references ventes(id),
  avance_id uuid references avances(id),
  depense_id uuid,
  livreur_id int references livreurs(id),
  transfert_groupe uuid,
  justificatif_path text,                          -- photo reçu / bordereau
  created_by uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now(),
  annule_le timestamptz, annule_par uuid references profiles(id), motif_annulation text
);

create table if not exists depenses (
  id uuid primary key default gen_random_uuid(),
  date_jour date not null default current_date,
  libelle text not null,                           -- écrit à la main
  categorie_id int not null references categories_depense(id),
  montant integer not null check (montant > 0),
  moyen moyen_paiement not null default 'especes',
  avance_id uuid references avances(id),           -- payé avec l'avance du matin
  fournisseur_id int references fournisseurs(id),
  evenement_id uuid references evenements(id),
  production_id uuid,
  ingredient_id int references ingredients(id),
  emballage_id int references emballages(id),
  quantite numeric(12,3),
  justificatif_path text,
  note text,
  created_by uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now(),
  annule_le timestamptz, annule_par uuid references profiles(id), motif_annulation text,
  check (ingredient_id is null or emballage_id is null)
);

-- ---------------------------------------------------------------------
-- 8. Production et stock
-- ---------------------------------------------------------------------
create table if not exists productions (
  id uuid primary key default gen_random_uuid(),
  date_jour date not null default current_date,
  type text not null default 'journaliere' check (type in ('journaliere','evenement')),
  recette_id int references recettes(id),
  libelle text not null,                 -- ex. « Nems panés »
  pieces integer,
  evenement_id uuid references evenements(id),
  note text,
  created_by uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);

-- Une ligne = un ingrédient utilisé, pris dans le stock OU acheté aujourd'hui
create table if not exists production_lignes (
  id serial primary key,
  production_id uuid not null references productions(id) on delete cascade,
  ingredient_id int references ingredients(id),
  libelle text not null,                 -- libre si ce n'est pas un ingrédient suivi
  quantite numeric(12,3),
  achete boolean not null default false,
  prix integer check (prix is null or prix > 0),
  moyen moyen_paiement default 'especes',
  avance_id uuid references avances(id),
  categorie_id int references categories_depense(id),
  justificatif_path text,
  depense_id uuid references depenses(id)
);

create table if not exists stock_mouvements (
  id uuid primary key default gen_random_uuid(),
  date_heure timestamptz not null default now(),
  emballage_id int references emballages(id),
  ingredient_id int references ingredients(id),
  quantite numeric(12,3) not null,       -- + entrée / - sortie
  motif motif_stock not null,
  note text,
  vente_id uuid references ventes(id),
  depense_id uuid references depenses(id),
  production_id uuid references productions(id),
  created_by uuid default auth.uid() references profiles(id),
  check ((emballage_id is null) <> (ingredient_id is null))
);

-- ---------------------------------------------------------------------
-- 9. Clôture du soir
-- ---------------------------------------------------------------------
create table if not exists clotures (
  date_jour date primary key,
  attendu jsonb not null,      -- {"especes":148000,"orange_money":...}
  compte jsonb not null,
  commentaire text,
  cloture_par uuid default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 10. Automatismes (« on remplit une seule fois »)
-- ---------------------------------------------------------------------

-- Vente : prix figé, total calculé, emballages retirés du stock
create or replace function vente_ligne_apres() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into stock_mouvements (emballage_id, quantite, motif, vente_id, created_by)
  select pe.emballage_id, -pe.quantite * new.quantite, 'vente', new.vente_id, auth.uid()
  from produit_emballages pe where pe.produit_id = new.produit_id;
  update ventes v set total = (select coalesce(sum(quantite*prix_unitaire),0) from vente_lignes where vente_id = v.id) - v.remise
  where v.id = new.vente_id;
  return new;
end $$;
drop trigger if exists t_vente_ligne on vente_lignes;
create trigger t_vente_ligne after insert on vente_lignes for each row execute function vente_ligne_apres();

create or replace function vente_ligne_avant() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.prix_unitaire is null then
    select prix into new.prix_unitaire from produits where id = new.produit_id;
  end if;
  return new;
end $$;
drop trigger if exists t_vente_ligne_avant on vente_lignes;
create trigger t_vente_ligne_avant before insert on vente_lignes for each row execute function vente_ligne_avant();

-- Paiement d'une vente : l'argent entre dans la caisse sur le bon moyen
create or replace function vente_paiement_apres() returns trigger
language plpgsql security definer set search_path = public as $$
declare v ventes;
begin
  select * into v from ventes where id = new.vente_id;
  insert into caisse_mouvements (type, moyen, montant, libelle, vente_id, evenement_id, created_by)
  values ((case when v.evenement_id is null then 'vente' else 'acompte_evenement' end)::type_mouvement,
          new.moyen, new.montant, coalesce('Vente ' || v.client_nom, 'Vente'), v.id, v.evenement_id, auth.uid());
  return new;
end $$;
drop trigger if exists t_vente_paiement on vente_paiements;
create trigger t_vente_paiement after insert on vente_paiements for each row execute function vente_paiement_apres();

-- Avance du matin : l'argent sort de la caisse (seule la comptable)
create or replace function avance_apres() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into caisse_mouvements (type, moyen, montant, libelle, avance_id, created_by)
  values ('avance', new.moyen, -new.montant,
          'Avance courses ' || coalesce(new.remise_a_nom, (select nom from profiles where id = new.remise_a), ''),
          new.id, auth.uid());
  return new;
end $$;
drop trigger if exists t_avance on avances;
create trigger t_avance after insert on avances for each row execute function avance_apres();

-- Dépense : sort de la caisse si payée directement ; stock augmenté si quantité ; dernier prix retenu
create or replace function depense_apres() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avance_id is null then
    insert into caisse_mouvements (date_heure, type, moyen, montant, libelle, categorie_id, evenement_id, depense_id, justificatif_path, created_by)
    values (case when new.date_jour < (now() at time zone 'UTC')::date then new.date_jour + time '18:00' else now() end,
            'depense', new.moyen, -new.montant, new.libelle, new.categorie_id, new.evenement_id, new.id, new.justificatif_path, new.created_by);
  end if;
  if new.quantite is not null and new.quantite > 0 then
    if new.ingredient_id is not null then
      insert into stock_mouvements (ingredient_id, quantite, motif, depense_id, production_id, created_by)
      values (new.ingredient_id, new.quantite, 'achat', new.id, new.production_id, new.created_by);
      update ingredients set dernier_prix_unitaire = round(new.montant / new.quantite, 2) where id = new.ingredient_id;
    elsif new.emballage_id is not null then
      insert into stock_mouvements (emballage_id, quantite, motif, depense_id, created_by)
      values (new.emballage_id, new.quantite, 'achat', new.id, new.created_by);
      update emballages set dernier_prix_unitaire = round(new.montant / new.quantite, 2) where id = new.emballage_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists t_depense on depenses;
create trigger t_depense after insert on depenses for each row execute function depense_apres();

-- Fiche production : chaque ligne « achetée » devient une dépense (bonne catégorie),
-- chaque ingrédient utilisé sort du stock.
create or replace function production_ligne_avant() returns trigger
language plpgsql security definer set search_path = public as $$
declare p productions; cat int; dep uuid;
begin
  select * into p from productions where id = new.production_id;
  if new.ingredient_id is not null and (new.libelle is null or new.libelle = '') then
    select nom into new.libelle from ingredients where id = new.ingredient_id;
  end if;
  if new.achete and coalesce(new.prix,0) > 0 then
    if new.avance_id is null and not est_comptable() then
      raise exception 'Achat payé directement depuis la caisse : seule la comptable peut l''enregistrer. Choisir « Avance du matin ».';
    end if;
    cat := coalesce(new.categorie_id,
                    (select categorie_depense_id from ingredients where id = new.ingredient_id),
                    (select id from categories_depense where nom = 'Dépenses diverses'));
    new.categorie_id := cat;
    insert into depenses (date_jour, libelle, categorie_id, montant, moyen, avance_id, evenement_id,
                          production_id, ingredient_id, quantite, justificatif_path, created_by)
    values (p.date_jour, new.libelle, cat, new.prix, coalesce(new.moyen,'especes'), new.avance_id, p.evenement_id,
            p.id, new.ingredient_id, new.quantite, new.justificatif_path, auth.uid())
    returning id into dep;
    new.depense_id := dep;
  end if;
  if new.ingredient_id is not null and coalesce(new.quantite,0) > 0 then
    insert into stock_mouvements (ingredient_id, quantite, motif, production_id, created_by)
    values (new.ingredient_id, -new.quantite, 'production', p.id, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists t_production_ligne on production_lignes;
create trigger t_production_ligne before insert on production_lignes for each row execute function production_ligne_avant();

-- Annulations (rien ne s'efface : on annule, et tout suit)
create or replace function vente_annulee() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.annule_le is null and new.annule_le is not null then
    update caisse_mouvements set annule_le = new.annule_le, annule_par = new.annule_par,
           motif_annulation = new.motif_annulation
     where vente_id = new.id and annule_le is null;
    insert into stock_mouvements (emballage_id, quantite, motif, vente_id, note, created_by)
    select emballage_id, -quantite, 'annulation', vente_id, 'Vente annulée', auth.uid()
      from stock_mouvements where vente_id = new.id and motif = 'vente';
  end if;
  return new;
end $$;
drop trigger if exists t_vente_annulee on ventes;
create trigger t_vente_annulee after update of annule_le on ventes for each row execute function vente_annulee();

create or replace function depense_annulee() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.annule_le is null and new.annule_le is not null then
    update caisse_mouvements set annule_le = new.annule_le, annule_par = new.annule_par,
           motif_annulation = new.motif_annulation
     where depense_id = new.id and annule_le is null;
    insert into stock_mouvements (ingredient_id, emballage_id, quantite, motif, depense_id, note, created_by)
    select ingredient_id, emballage_id, -quantite, 'annulation', depense_id, 'Dépense annulée', auth.uid()
      from stock_mouvements where depense_id = new.id and motif = 'achat';
  end if;
  return new;
end $$;
drop trigger if exists t_depense_annulee on depenses;
create trigger t_depense_annulee after update of annule_le on depenses for each row execute function depense_annulee();

-- ---------------------------------------------------------------------
-- 11. Vues (soldes, stock, événements, avances)
-- ---------------------------------------------------------------------
create or replace view v_solde_caisse with (security_invoker = on) as
  select moyen, sum(montant)::bigint as solde
  from caisse_mouvements where annule_le is null group by moyen;

create or replace view v_stock with (security_invoker = on) as
  select 'emballage' as genre, e.id, e.nom, e.unite, e.seuil_alerte, e.photo_path,
         coalesce(sum(s.quantite),0) as quantite,
         coalesce(sum(s.quantite),0) < e.seuil_alerte as alerte
  from emballages e left join stock_mouvements s on s.emballage_id = e.id
  where e.actif group by e.id
  union all
  select i.type, i.id, i.nom, i.unite, i.seuil_alerte, i.photo_path,
         coalesce(sum(s.quantite),0), coalesce(sum(s.quantite),0) < i.seuil_alerte
  from ingredients i left join stock_mouvements s on s.ingredient_id = i.id
  where i.actif group by i.id;

create or replace view v_avances with (security_invoker = on) as
  select a.*, coalesce(d.depense,0)::int as depense,
         coalesce(r.rendu,0)::int as rendu,
         (a.montant - coalesce(d.depense,0) - coalesce(r.rendu,0))::int as reste
  from avances a
  left join (select avance_id, sum(montant) depense from depenses where annule_le is null group by avance_id) d on d.avance_id = a.id
  left join (select avance_id, sum(montant) rendu from caisse_mouvements
             where type = 'retour_avance' and annule_le is null group by avance_id) r on r.avance_id = a.id;

create or replace view v_evenements with (security_invoker = on) as
  select e.*,
    coalesce((select sum(montant) from caisse_mouvements c where c.evenement_id = e.id and c.montant > 0 and c.annule_le is null),0)::int as encaisse,
    (e.montant_total - coalesce((select sum(montant) from caisse_mouvements c where c.evenement_id = e.id and c.montant > 0 and c.annule_le is null),0))::int as reste_a_encaisser,
    coalesce((select sum(montant) from depenses d where d.evenement_id = e.id and d.annule_le is null),0)::int as depenses,
    (e.montant_total - coalesce((select sum(montant) from depenses d where d.evenement_id = e.id and d.annule_le is null),0))::int as marge_prevue
  from evenements e;

create or replace view v_a_reverser with (security_invoker = on) as
  select l.id as livreur_id, l.nom, coalesce(sum(c.montant),0)::int as a_reverser
  from livreurs l join caisse_mouvements c on c.livreur_id = l.id and c.annule_le is null
   and c.type in ('livraison_a_reverser','reversement_livreur')
  group by l.id having sum(c.montant) <> 0;

-- ---------------------------------------------------------------------
-- 12. Droits d'accès (sécurité dans la base, pas seulement dans l'appli)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','categories_depense','fournisseurs','livreurs','clients','categories_produit',
    'produits','emballages','ingredients','produit_emballages','recettes','recette_lignes','evenements','ventes',
    'vente_lignes','vente_paiements','avances','caisse_mouvements','depenses','productions','production_lignes',
    'stock_mouvements','clotures']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists lire on %I', t);
    execute format('drop policy if exists ajouter on %I', t);
    execute format('drop policy if exists modifier on %I', t);
  end loop;
end $$;

-- Lecture pour toute l'équipe
create policy lire on profiles for select using (est_equipe());
create policy lire on categories_depense for select using (est_equipe());
create policy lire on fournisseurs for select using (est_equipe());
create policy lire on livreurs for select using (est_equipe());
create policy lire on clients for select using (est_equipe());
create policy lire on categories_produit for select using (est_equipe());
create policy lire on produits for select using (est_equipe());
create policy lire on emballages for select using (est_equipe());
create policy lire on ingredients for select using (est_equipe());
create policy lire on produit_emballages for select using (est_equipe());
create policy lire on recettes for select using (est_equipe());
create policy lire on recette_lignes for select using (est_equipe());
create policy lire on ventes for select using (est_equipe());
create policy lire on vente_lignes for select using (est_equipe());
create policy lire on vente_paiements for select using (est_equipe());
create policy lire on productions for select using (est_equipe());
create policy lire on production_lignes for select using (est_equipe());
create policy lire on stock_mouvements for select using (est_equipe());
-- Réservé à KIM et à la comptable (caisse, événements, clôtures)
create policy lire on evenements for select using (est_admin());
create policy lire on caisse_mouvements for select using (est_admin());
create policy lire on clotures for select using (est_admin());
-- Dépenses et avances : KIM / comptable voient tout, les autres seulement les leurs
create policy lire on depenses for select using (est_admin() or created_by = auth.uid());
create policy lire on avances for select using (est_admin() or remise_a = auth.uid());

-- Ajouts
create policy ajouter on clients for insert with check (est_equipe());
create policy ajouter on ventes for insert with check (est_equipe());
create policy ajouter on vente_lignes for insert with check (est_equipe());
create policy ajouter on vente_paiements for insert with check (est_equipe());
create policy ajouter on productions for insert with check (est_equipe());
create policy ajouter on production_lignes for insert with check (est_equipe());
create policy ajouter on stock_mouvements for insert with check (est_equipe() and motif in ('perte','inventaire','ajustement'));
create policy ajouter on recettes for insert with check (est_equipe());
create policy ajouter on recette_lignes for insert with check (est_equipe());
-- Dépense : chacune avec l'avance reçue ; payée directement par la caisse = comptable seule
create policy ajouter on depenses for insert with check (est_equipe() and (avance_id is not null or est_comptable()));
-- Sorties d'argent : comptable seule. KIM peut enregistrer des entrées (ex. solde initial).
create policy ajouter on avances for insert with check (est_comptable());
create policy ajouter on caisse_mouvements for insert with check (est_comptable() or (est_admin() and montant > 0));
create policy ajouter on clotures for insert with check (est_admin());
create policy ajouter on evenements for insert with check (est_admin());
create policy ajouter on categories_depense for insert with check (est_admin());
create policy ajouter on fournisseurs for insert with check (est_admin());
create policy ajouter on livreurs for insert with check (est_admin());
create policy ajouter on categories_produit for insert with check (est_admin());
create policy ajouter on produits for insert with check (est_admin());
create policy ajouter on produit_emballages for insert with check (est_admin());
create policy ajouter on emballages for insert with check (est_admin() or mon_role() = 'stock');
create policy ajouter on ingredients for insert with check (est_admin() or mon_role() = 'stock');

-- Modifications
create policy modifier on profiles for update using (est_admin());
create policy modifier on clients for update using (est_equipe());
create policy modifier on recettes for update using (est_equipe());
create policy modifier on recette_lignes for update using (est_equipe());
create policy modifier on emballages for update using (est_equipe());      -- photo, seuil
create policy modifier on ingredients for update using (est_equipe());
create policy modifier on evenements for update using (est_admin());
create policy modifier on categories_depense for update using (est_admin());
create policy modifier on fournisseurs for update using (est_admin());
create policy modifier on livreurs for update using (est_admin());
create policy modifier on categories_produit for update using (est_admin());
create policy modifier on produits for update using (est_admin());
create policy modifier on produit_emballages for update using (est_admin());
create policy modifier on clotures for update using (est_admin());
create policy modifier on avances for update using (est_comptable());
-- Annulation seulement (pas de changement de montant) : KIM / comptable
create policy modifier on ventes for update using (est_admin());
create policy modifier on depenses for update using (est_admin());
create policy modifier on caisse_mouvements for update using (est_admin());
revoke update on ventes, depenses, caisse_mouvements from authenticated;
grant update (annule_le, annule_par, motif_annulation) on ventes, depenses, caisse_mouvements to authenticated;
-- Une recette peut perdre une ligne ; le reste ne s'efface jamais
drop policy if exists supprimer on recette_lignes;
create policy supprimer on recette_lignes for delete using (est_equipe());
drop policy if exists supprimer on produit_emballages;
create policy supprimer on produit_emballages for delete using (est_admin());

-- ---------------------------------------------------------------------
-- 13. Photos (produits, emballages, ingrédients, reçus, bordereaux)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('photos','photos', false)
  on conflict (id) do nothing;
drop policy if exists "kimmys photos lire" on storage.objects;
drop policy if exists "kimmys photos ajouter" on storage.objects;
drop policy if exists "kimmys photos modifier" on storage.objects;
create policy "kimmys photos lire" on storage.objects for select using (bucket_id = 'photos' and public.est_equipe());
create policy "kimmys photos ajouter" on storage.objects for insert with check (bucket_id = 'photos' and public.est_equipe());
create policy "kimmys photos modifier" on storage.objects for update using (bucket_id = 'photos' and public.est_equipe());

-- ---------------------------------------------------------------------
-- 14. Données de départ
-- ---------------------------------------------------------------------
insert into categories_depense (nom) values
  ('Matières premières'),('Emballages'),('Gaz / charbon'),('Salaires'),('Loyer'),('Électricité'),('Eau'),
  ('Transport'),('Crédit téléphone / forfait'),('Frais de livraison payés par Kimmy''s'),('Dépenses diverses')
on conflict (nom) do nothing;

insert into categories_produit (nom, ordre) values
  ('Nems panés',1),('Nems simples',2),('Box mixtes',3),('Petits fours',4),('Mini box',5),('Précuits',6)
on conflict (nom) do nothing;

insert into emballages (nom, seuil_alerte) values
  ('Bol rond carton',30),('Carton box mixte',25),('Carton petit four blanc',10),('Cup carton individuel',30),
  ('Cup sauce moyenne',60),('Cup sauce mini',30),('Plateau aluminium XXL',5),('Cup sauce XXL',10),('Bol plastique M',20)
on conflict (nom) do nothing;

insert into ingredients (nom, unite, type, categorie_depense_id)
select v.nom, v.unite, v.type, c.id from (values
  ('Feuilles','paquet','ingredient','Matières premières'),('Oignons','kg','ingredient','Matières premières'),
  ('Viande','kg','ingredient','Matières premières'),('Poulet','kg','ingredient','Matières premières'),
  ('Fromage','kg','ingredient','Matières premières'),('Frites','kg','ingredient','Matières premières'),
  ('Vermicelles','paquet','ingredient','Matières premières'),('Épices','sachet','ingredient','Matières premières'),
  ('Huile','litre','ingredient','Matières premières'),('Mayonnaise','pot','ingredient','Matières premières'),
  ('Chapelure','paquet','ingredient','Matières premières'),
  ('Gaz','bouteille','energie','Gaz / charbon'),('Charbon','sac','energie','Gaz / charbon')
) as v(nom, unite, type, cat) join categories_depense c on c.nom = v.cat
on conflict (nom) do nothing;

insert into produits (nom, composition, prix, categorie_id, pieces_par_box, ordre)
select v.nom, v.compo, v.prix, c.id, v.pieces, v.ordre from (values
  ('Box nems panés 8 p.','8 nems panés + frites + sauce',5000,'Nems panés',8,1),
  ('Box nems panés 20 p.','20 nems panés + frites + sauce',10000,'Nems panés',20,2),
  ('Plateau nems panés XXL 40 p.','40 nems panés + frites + salade + 2 cups sauce XXL',20000,'Nems panés',40,3),
  ('Box nems simples 10 p.','10 nems + salade + frites + 2 sauces',5000,'Nems simples',10,4),
  ('Box nems simples 20 p.','20 nems + salade + frites + 2 sauces',10000,'Nems simples',20,5),
  ('Box mixte pané + simple','Nems panés + nems simples',10000,'Box mixtes',null,6),
  ('Box mixte pané + tortilla','Nems panés + tortilla + frites + 2 sauces',10000,'Box mixtes',null,7),
  ('Box mixte pané + tortilla + croque monsieur','+ frites + sauce',12500,'Box mixtes',null,8),
  ('Box tortilla','Tortilla + frites + sauces',5000,'Box mixtes',null,9),
  ('Box petits fours 45 p.','45 petits fours',20000,'Petits fours',45,10),
  ('Mini box individuelle 4 p.','4 pièces',3000,'Mini box',4,11),
  ('Mini box individuelle 6 p.','6 pièces',5000,'Mini box',6,12),
  ('Nems panés précuits 12 p.','12 nems panés précuits',5000,'Précuits',12,13),
  ('Nems simples précuits 15 p.','15 nems simples précuits',5000,'Précuits',15,14),
  ('Nems simples précuits 20 p.','20 nems simples précuits',7000,'Précuits',20,15)
) as v(nom, compo, prix, cat, pieces, ordre) join categories_produit c on c.nom = v.cat
on conflict (nom) do nothing;

insert into produit_emballages (produit_id, emballage_id, quantite)
select p.id, e.id, v.q from (values
  ('Box nems panés 8 p.','Bol rond carton',1),('Box nems panés 8 p.','Cup sauce moyenne',1),
  ('Box nems panés 20 p.','Carton box mixte',1),('Box nems panés 20 p.','Cup sauce moyenne',2),
  ('Box nems simples 10 p.','Bol rond carton',1),('Box nems simples 10 p.','Cup sauce moyenne',2),
  ('Box nems simples 20 p.','Carton box mixte',1),('Box nems simples 20 p.','Cup sauce moyenne',2),
  ('Box mixte pané + simple','Carton box mixte',1),('Box mixte pané + simple','Cup sauce moyenne',2),
  ('Box mixte pané + tortilla','Carton box mixte',1),('Box mixte pané + tortilla','Cup sauce moyenne',2),
  ('Box mixte pané + tortilla + croque monsieur','Carton box mixte',1),('Box mixte pané + tortilla + croque monsieur','Cup sauce moyenne',2),
  ('Box tortilla','Bol rond carton',1),('Box tortilla','Cup sauce moyenne',1),
  ('Box petits fours 45 p.','Carton petit four blanc',1),('Box petits fours 45 p.','Cup sauce moyenne',2),
  ('Mini box individuelle 4 p.','Cup carton individuel',1),('Mini box individuelle 4 p.','Cup sauce mini',1),
  ('Mini box individuelle 6 p.','Cup carton individuel',1),('Mini box individuelle 6 p.','Cup sauce mini',1),
  ('Plateau nems panés XXL 40 p.','Plateau aluminium XXL',1),('Plateau nems panés XXL 40 p.','Cup sauce XXL',2),
  ('Nems panés précuits 12 p.','Bol plastique M',1),('Nems simples précuits 15 p.','Bol plastique M',1),
  ('Nems simples précuits 20 p.','Bol plastique M',1)
) as v(prod, emb, q)
join produits p on p.nom = v.prod join emballages e on e.nom = v.emb
on conflict do nothing;

insert into recettes (nom) values ('Nems panés'),('Nems simples'),('Tortilla'),('Petits fours'),('Croque monsieur'),('Frites')
on conflict (nom) do nothing;

-- Fin. Si tout s'est bien passé, Supabase affiche « Success. No rows returned ».
