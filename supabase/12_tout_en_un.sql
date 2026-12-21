-- Kimmy's · TOUT-EN-UN (scripts 07 à 11). Tout copier, coller dans Supabase > SQL Editor, puis Run. Peut être relancé sans risque.

-- Kimmy's · 07 · Événements & précommandes : client, téléphone, heure de livraison, conditions
-- À coller dans Supabase > SQL Editor, puis « Run ». Peut être relancé sans risque.
alter table evenements add column if not exists client_nom text;
alter table evenements add column if not exists client_tel text;
alter table evenements add column if not exists heure_livraison text;
alter table evenements add column if not exists conditions text;

-- la vue doit être recréée pour voir les nouvelles colonnes
drop view if exists v_evenements;
create view v_evenements with (security_invoker = on) as
  select e.*,
    coalesce((select sum(montant) from caisse_mouvements c where c.evenement_id = e.id and c.montant > 0 and c.annule_le is null),0)::int as encaisse,
    (e.montant_total - coalesce((select sum(montant) from caisse_mouvements c where c.evenement_id = e.id and c.montant > 0 and c.annule_le is null),0))::int as reste_a_encaisser,
    coalesce((select sum(montant) from depenses d where d.evenement_id = e.id and d.annule_le is null),0)::int as depenses,
    (e.montant_total - coalesce((select sum(montant) from depenses d where d.evenement_id = e.id and d.annule_le is null),0))::int as marge_prevue
  from evenements e;
grant select on v_evenements to authenticated;

select 'ok' as resultat;

-- Kimmy's · 08 · Caisse événements à part + ventes sur un jour passé
-- À coller dans Supabase > SQL Editor, puis « Run ». Peut être relancé sans risque.
-- La « caisse événements » utilise en base le moyen 'wave' (plus utilisé depuis la caisse unique).

-- 1) Paiement d'une vente : date du jour de la vente si elle est notée après coup ;
--    l'argent d'un événement va dans la caisse événements
create or replace function vente_paiement_apres() returns trigger
language plpgsql security definer set search_path = public as $$
declare v ventes;
begin
  select * into v from ventes where id = new.vente_id;
  insert into caisse_mouvements (date_heure, type, moyen, montant, libelle, vente_id, evenement_id, created_by)
  values (case when v.created_at::date < (now() at time zone 'UTC')::date then v.created_at else now() end,
          (case when v.evenement_id is null then 'vente' else 'acompte_evenement' end)::type_mouvement,
          (case when v.evenement_id is null then new.moyen::text else 'wave' end)::moyen_paiement,
          new.montant, coalesce('Vente ' || v.client_nom, 'Vente'), v.id, v.evenement_id, auth.uid());
  return new;
end $$;

-- 2) Ventes notées après coup : les emballages sortent du stock à la date de la vente
create or replace function vente_stock_date() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.vente_id is not null and new.motif = 'vente' then
    select case when v.created_at::date < (now() at time zone 'UTC')::date then v.created_at else new.date_heure end
      into new.date_heure from ventes v where v.id = new.vente_id;
  end if;
  return new;
end $$;
drop trigger if exists t_vente_stock_date on stock_mouvements;
create trigger t_vente_stock_date before insert on stock_mouvements for each row execute function vente_stock_date();

-- 3) Ce qui a déjà été saisi pour les événements passe dans la caisse événements
update caisse_mouvements set moyen = 'wave'
 where evenement_id is not null and annule_le is null and moyen <> 'wave'
   and type in ('acompte_evenement', 'depense');
update depenses set moyen = 'wave'
 where evenement_id is not null and avance_id is null and annule_le is null and moyen <> 'wave';

-- Vérification : caisse de tous les jours / caisse événements
select case when moyen = 'wave' then 'Caisse événements' else 'Caisse de tous les jours' end as caisse, sum(solde) as solde
  from v_solde_caisse group by 1;

-- 09 : KIM (gérante) peut aussi noter les dépenses et sortir l'argent des caisses,
-- comme la comptable. À lancer une seule fois dans Supabase > SQL Editor > Run.
create or replace function est_comptable() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mon_role() in ('gerante','comptable'), false)
$$;
select 'Script 09 OK : KIM peut noter les dépenses' as resultat;

-- 10 : fiche de production dans chaque événement / grande commande.
-- À lancer une seule fois dans Supabase > SQL Editor > Run (après les scripts 07, 08 et 09).
alter table evenements add column if not exists fiche jsonb;

-- la vue des événements doit être recréée pour inclure la nouvelle colonne
drop view if exists v_evenements;
create view v_evenements with (security_invoker = on) as
  select e.*,
    coalesce((select sum(montant) from caisse_mouvements c where c.evenement_id = e.id and c.montant > 0 and c.annule_le is null),0)::int as encaisse,
    (e.montant_total - coalesce((select sum(montant) from caisse_mouvements c where c.evenement_id = e.id and c.montant > 0 and c.annule_le is null),0))::int as reste_a_encaisser,
    coalesce((select sum(montant) from depenses d where d.evenement_id = e.id and d.annule_le is null),0)::int as depenses,
    (e.montant_total - coalesce((select sum(montant) from depenses d where d.evenement_id = e.id and d.annule_le is null),0))::int as marge_prevue
  from evenements e;
grant select on v_evenements to authenticated;

select 'Script 10 OK : fiche de production des événements' as resultat;

-- 11 : réglages partagés de l'appli (compositions des produits et rendements pour le calcul de production).
-- À lancer une seule fois dans Supabase > SQL Editor > Run.
create table if not exists reglages (
  cle text primary key,
  valeur jsonb not null,
  maj_le timestamptz not null default now(),
  maj_par uuid default auth.uid() references profiles(id)
);
alter table reglages enable row level security;
drop policy if exists lire on reglages;
drop policy if exists ajouter on reglages;
drop policy if exists modifier on reglages;
create policy lire on reglages for select using (est_equipe());
create policy ajouter on reglages for insert with check (est_admin());
create policy modifier on reglages for update using (est_admin());
grant select, insert, update on reglages to authenticated;
select 'Script 11 OK : calcul de production' as resultat;

-- 13 : retour à UNE SEULE caisse. L'argent des événements (avances, soldes, dépenses)
-- va dans la caisse normale, avec le nom de l'événement dans le libellé.
create or replace function vente_paiement_apres() returns trigger
language plpgsql security definer set search_path = public as $$
declare v ventes;
begin
  select * into v from ventes where id = new.vente_id;
  insert into caisse_mouvements (date_heure, type, moyen, montant, libelle, vente_id, evenement_id, created_by)
  values (case when v.created_at::date < (now() at time zone 'UTC')::date then v.created_at else now() end,
          (case when v.evenement_id is null then 'vente' else 'acompte_evenement' end)::type_mouvement,
          new.moyen, new.montant, coalesce('Vente ' || v.client_nom, 'Vente'), v.id, v.evenement_id, auth.uid());
  return new;
end $$;
-- ce qui était dans la caisse événements revient dans la caisse
update caisse_mouvements set moyen = 'especes' where moyen = 'wave';
update depenses set moyen = 'especes' where moyen = 'wave';
select 'Script 13 OK : une seule caisse' as resultat;

select 'TOUT EST OK' as resultat;
