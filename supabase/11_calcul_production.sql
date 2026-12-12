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
