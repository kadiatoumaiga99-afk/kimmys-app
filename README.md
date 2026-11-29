# Kimmy's – application de gestion

Application (PWA) de gestion de Kimmy's : ventes, caisse unique, dépenses, avances, production avec saisie unique des achats, stock des emballages et ingrédients, événements.

- **Front** : Vite + React, installable sur iPhone/Android (« Sur l'écran d'accueil »).
- **Données** : Supabase (`supabase/01_kimmys_base.sql` crée tables, règles d'accès et catalogue de départ ; `02_roles_utilisatrices.sql` donne les rôles).
- **Connexion** : identifiant simple (`hadizatou`, `binta`…) complété en `@kimmys.app`, ou e-mail complet.

## Commandes

```bash
npm install
npm run dev        # appli branchée sur la vraie base (.env)
npm run demo       # mode démo : données d'exemple en mémoire
npm run build      # version à mettre en ligne (dist/)
```

La mise en ligne se fait toute seule sur GitHub Pages à chaque envoi sur `main` (`.github/workflows/deploy.yml`).

La clé dans `.env` est la clé *publishable* de Supabase : elle est faite pour être dans l'appli. La sécurité repose sur les règles d'accès (RLS) de la base. Ne jamais mettre ici la clé *secret / service_role*.
