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
