-- =====================================================================
-- KIMMY'S - Donner son rôle à chaque utilisatrice
-- À lancer APRÈS avoir créé les comptes dans Authentication > Users.
-- Remplacer seulement l'e-mail de KIM par le sien, puis "Run".
-- Hadizatou, Binta et Hawa n'ont pas d'e-mail : identifiants internes @kimmys.app
-- (aucun e-mail ne leur est jamais envoyé ; dans l'appli elles tapent juste « hadizatou », « binta » ou « hawa »).
-- =====================================================================

update profiles set role = 'gerante',   nom = 'KIM'               where email = 'email-de-kim@exemple.com';
update profiles set role = 'comptable', nom = 'Hadizatou Touré'   where email = 'hadizatou@kimmys.app';
update profiles set role = 'stock',     nom = 'Binta'             where email = 'binta@kimmys.app';
update profiles set role = 'stock',     nom = 'Hawa'              where email = 'hawa@kimmys.app';

-- Vérification : la liste doit montrer les 4 personnes avec le bon rôle
select nom, email, role from profiles order by role;

