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
