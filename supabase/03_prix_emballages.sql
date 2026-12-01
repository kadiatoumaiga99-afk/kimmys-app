-- Kimmy's · 03 · Noms et prix d'achat des emballages (donnés par KIM le 01/12/2026)
-- À coller dans Supabase > SQL Editor, puis « Run ». Peut être relancé sans risque.

update emballages set nom = 'Cup sauce moyenne' where nom = 'Pot sauce cup M';
update emballages set nom = 'Cup sauce mini'    where nom = 'Mini sauce cup';

update emballages e set dernier_prix_unitaire = v.prix
from (values
  ('Bol plastique M',          130),
  ('Bol rond carton',          250),
  ('Carton box mixte',         300),
  ('Carton petit four blanc',  600),
  ('Cup carton individuel',     30),
  ('Cup sauce mini',            30),
  ('Cup sauce XXL',            110),
  ('Plateau aluminium XXL',   3500),
  ('Cup sauce moyenne',         15)
) as v(nom, prix)
where e.nom = v.nom;

-- Vérification : la liste doit afficher les 9 emballages avec leur prix
select nom, dernier_prix_unitaire as prix_unitaire from emballages order by nom;
