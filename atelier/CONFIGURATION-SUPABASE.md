# Configuration Supabase — Atelier Atlas

Dernière vérification : 28 novembre 2026.

La configuration Supabase est résolue côté serveur par `/api/atelier-config`. Le navigateur ne contient plus d'URL ni de clé de projet en dur dans `atelier/js/supabase-config.js`.

## 1. Variables d'environnement Vercel

Le projet Vercel `atlas-crypto` utilise les variables suivantes :

| Variable | Rôle |
|---|---|
| `ATLAS_SUPABASE_URL` | URL HTTPS du projet Supabase ciblé |
| `ATLAS_SUPABASE_PUBLISHABLE_KEY` | Clé Publishable `sb_publishable_...` du projet |
| `ATLAS_SUPABASE_ENV` | Marqueur obligatoire : `development` ou `production` |

L'URL et la clé Publishable sont enregistrées comme variables chiffrées dans Vercel ; le marqueur d'environnement est une variable non sensible. La clé Publishable est prévue pour être utilisée dans un navigateur : elle n'est pas une clé secrète. Aucune clé `sb_secret_...`, `service_role` ou aucun mot de passe PostgreSQL ne doit être renseigné dans ces variables.

### Preview — configurée pour la branche active

Les trois variables sont définies sur la cible Vercel **Preview**, avec une portée limitée à la branche `feature/atelier-auth` :

- `ATLAS_SUPABASE_URL` → projet `atelier-atlas-dev` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → clé Publishable de développement ;
- `ATLAS_SUPABASE_ENV` → `development`.

La Preview continue donc d'utiliser le projet de développement déjà validé. Les valeurs ne sont pas exposées dans ce document.

URL Preview stable déjà autorisée dans Supabase Auth :

`https://atlas-crypto-git-feature-atelier-auth-jeanbaptistelapoutre-6483.vercel.app/atelier/`

Si l'alias Preview change, sa nouvelle URL devra être ajoutée aux Redirect URLs du projet Supabase dev.

### Production — volontairement non configurée

Aucune variable Supabase n'est définie pour la cible Vercel **Production** à ce stade. C'est intentionnel : le projet Supabase de production doit d'abord être créé et initialisé.

Après sa création, définir les trois variables sur **Production uniquement** :

- `ATLAS_SUPABASE_URL` → URL du nouveau projet `atelier-atlas-prod` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → sa clé Publishable ;
- `ATLAS_SUPABASE_ENV` → `production`.

Ne jamais ajouter les identifiants du projet prod à la cible Preview, ni ceux du projet dev à la cible Production.

## 2. Contrôle côté serveur

Le fichier `api/atelier-config.js` expose uniquement les propriétés `url` et `publishableKey` sur une requête GET :

- le serveur lit les variables d'environnement Vercel ;
- il vérifie que `ATLAS_SUPABASE_ENV` correspond à `VERCEL_ENV` : Preview exige `development`, Production exige `production` ;
- il exige une URL HTTPS d'un projet `.supabase.co` ;
- il refuse toute clé qui ne commence pas par `sb_publishable_` ;
- il renvoie `503` sans détail interne si la configuration est absente ou incohérente ;
- il désactive le cache de la réponse.

Le fichier `atelier/js/supabase-config.js` attend cette réponse avant que `auth-gate.js` ne crée le client Supabase. Ainsi, une Production sans configuration valide échoue de façon fermée au lieu de se connecter par défaut à la base de développement.

## 3. Développement local

Pour utiliser l'Atelier localement avec `vercel dev`, renseigner les trois variables dans un fichier local non commité, par exemple `.env.local`, avec les valeurs du projet `atelier-atlas-dev` :

```dotenv
ATLAS_SUPABASE_ENV=development
ATLAS_SUPABASE_URL=https://<project-ref>.supabase.co
ATLAS_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<development-key>
```

Ne jamais commiter `.env.local`. Ne pas utiliser de clé secrète.

## 4. Migrations déjà exécutées dans le projet de développement

Les deux migrations suivantes ont été exécutées dans Supabase → SQL Editor :

1. `supabase/migrations/20261128230000_profiles.sql`
   - crée la table `profiles` ;
   - active RLS et limite la lecture/modification au profil de l'utilisateur connecté ;
   - crée automatiquement un profil à l'inscription.

2. `supabase/migrations/20261128232000_portfolio_cloud.sql`
   - crée la table privée `user_portfolios` ;
   - active RLS et révoque les privilèges SQL directs des rôles navigateur ;
   - crée les fonctions RPC `get_my_portfolio`, `save_my_portfolio` et `delete_my_portfolio` ;
   - utilise `auth.uid()` pour identifier le propriétaire ;
   - impose un contrôle de version optimiste et des limites de taille/structure.

Ces migrations doivent être appliquées dans le même ordre au nouveau projet de production, puis leurs droits/RLS doivent être contrôlés.

## 5. Vérifications déjà réalisées sur la Preview

- Création de compte, confirmation e-mail, connexion et déconnexion.
- Création automatique du profil.
- Migration du portefeuille local existant vers Supabase.
- Présence de l'enregistrement dans `user_portfolios`.
- Achat Spot simulé, actualisation de la page et conservation de la transaction.
- Connexion depuis un second navigateur avec le même compte et récupération du même portefeuille.
- Sauvegarde JSON de secours exportée et conservée par le propriétaire du projet.

Ces validations concernent uniquement le projet de développement.

## 6. Étapes obligatoires avant fusion

**La PR #7 doit rester en brouillon jusqu'à la validation de la configuration et de la recette de production.**

1. Créer un projet Supabase dédié à la production, par exemple `atelier-atlas-prod`, dans une région européenne.
2. Définir les trois variables Vercel sur la cible Production uniquement.
3. Appliquer les deux migrations SQL au nouveau projet, dans l'ordre, puis vérifier les droits et RLS.
4. Activer le provider Email et conserver la confirmation d'adresse.
5. Configurer le Site URL `https://atlas-crypto-three.vercel.app` et les Redirect URLs, notamment `https://atlas-crypto-three.vercel.app/atelier/`.
6. Créer un compte de test Production et valider inscription, confirmation, connexion, récupération, lecture, sauvegarde, conflit et suppression.
7. Vérifier que la Preview utilise toujours `atelier-atlas-dev` et que la cible Production utilise exclusivement `atelier-atlas-prod`.
8. Effectuer la recette de séparation de deux comptes distincts.
9. Contrôler l'encyclopédie publique et le laboratoire Bitcoin sur Preview.

La fusion vers `main` et toute mise en production nécessitent ensuite un accord explicite du propriétaire du projet.

## 7. Sécurité — règles à conserver

- Ne jamais placer une clé `sb_secret_...` ou `service_role` dans le JavaScript client, le dépôt ou une variable publique.
- Ne jamais désactiver RLS sur une table contenant des données utilisateurs.
- Les fonctions RPC doivent continuer à dériver le propriétaire de `auth.uid()`, jamais d'un identifiant transmis par le navigateur.
- Les droits SQL directs des rôles `anon` et `authenticated` sur `user_portfolios` doivent rester révoqués.
- Toute nouvelle table utilisateur doit avoir une politique d'accès minimale et une migration versionnée.
- Garder une sauvegarde JSON tant que la synchronisation et l'accès multi-appareil n'ont pas été durablement validés.

## 8. Références

- `api/atelier-config.js`
- `atelier/js/supabase-config.js`
- `atelier/js/auth-gate.js`
- `supabase/migrations/20261128230000_profiles.sql`
- `supabase/migrations/20261128232000_portfolio_cloud.sql`
- `atelier/CLOUD-PORTFOLIO-MIGRATION.md`
- Pull Request : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7
