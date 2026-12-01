-- Kimmy's · 06 · Une dépense notée pour un jour passé sort de la caisse de CE jour-là
-- (navigation jour par jour dans la Caisse). À coller dans Supabase > SQL Editor, puis « Run ».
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
select 'ok' as resultat;
