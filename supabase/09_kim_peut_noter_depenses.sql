-- 09 : KIM (gérante) peut aussi noter les dépenses et sortir l'argent des caisses,
-- comme la comptable. À lancer une seule fois dans Supabase > SQL Editor > Run.
create or replace function est_comptable() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mon_role() in ('gerante','comptable'), false)
$$;
select 'Script 09 OK : KIM peut noter les dépenses' as resultat;
