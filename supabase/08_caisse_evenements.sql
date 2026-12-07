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
