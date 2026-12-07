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
