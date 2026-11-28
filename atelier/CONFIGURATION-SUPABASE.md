# Configuration Supabase — Atelier Atlas

Dernière vérification : 28 novembre 2026.

État de la configuration Production : projet créé, migrations appliquées et variables Vercel Production configurées. La recette Auth réelle et la validation finale restent à effectuer.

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

### Production — projet créé et variables configurées

Le projet Supabase `atelier-atlas-prod` a été créé dans l'organisation `atelier-atlas`, en région Paris (`eu-west-3`). Son état a été vérifié : `ACTIVE_HEALTHY`.

Les trois variables sont définies sur la cible Vercel **Production uniquement** :

- `ATLAS_SUPABASE_URL` → URL du projet `atelier-atlas-prod` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → clé Publishable de production ;
- `ATLAS_SUPABASE_ENV` → `production`.

Les deux premières valeurs sont chiffrées dans Vercel. Aucun secret/service_role n'est utilisé côté navigateur. La configuration Preview demeure limitée à `feature/atelier-auth` et continue de cibler `atelier-atlas-dev`.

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

## 4. Migrations exécutées dans les projets de développement et de production

Les deux migrations suivantes ont été exécutées, dans le même ordre, dans `atelier-atlas-dev` et `atelier-atlas-prod` :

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

Sur le projet de production, le contrôle après migration a confirmé les deux tables attendues et RLS actif sur chacune. `profiles` possède les politiques SELECT/UPDATE basées sur `auth.uid()`. `user_portfolios` ne possède volontairement aucune politique de table : les privilèges directs des rôles navigateur sont révoqués et l'accès passe par les trois fonctions RPC réservées à `authenticated`.

Les fonctions de portefeuille sont `SECURITY DEFINER` de façon intentionnelle pour effectuer les opérations sur la table sans ouvrir de privilèges SQL directs. Elles fixent `search_path` à vide et déterminent systématiquement le propriétaire via `auth.uid()`. Les Security Advisors les signalent comme avertissement car elles sont appelables par les utilisateurs authentifiés ; ce motif doit rester soumis à revue spécifique et à tests d'isolation multi-comptes. Le conseil RLS « table sans politique » sur `user_portfolios` est également attendu avec ce modèle RPC-only. Aucun avertissement de santé n'a été remonté ; un index non encore utilisé est normal sur la base fraîchement créée.

## 5. Vérifications déjà réalisées sur la Preview

- Création de compte, confirmation e-mail, connexion et déconnexion.
- Création automatique du profil.
- Migration du portefeuille local existant vers Supabase.
- Présence de l'enregistrement dans `user_portfolios`.
- Achat Spot simulé, actualisation de la page et conservation de la transaction.
- Connexion depuis un second navigateur avec le même compte et récupération du même portefeuille.
- Sauvegarde JSON de secours exportée et conservée par le propriétaire du projet.

Ces validations concernent uniquement le projet de développement.

## 6. Étapes restantes avant fusion

**La PR #7 doit rester en brouillon jusqu'à la validation de la configuration Auth et de la recette fonctionnelle complète.**

1. Dans Supabase Auth, activer le provider Email et conserver la confirmation d'adresse.
2. Configurer le Site URL `https://atlas-crypto-three.vercel.app` et les Redirect URLs, notamment `https://atlas-crypto-three.vercel.app/atelier/`.
3. Vérifier les modèles d'e-mail de confirmation et de récupération, ainsi que les limites d'envoi adaptées aux tests.
4. Créer un compte de test Production et valider inscription, confirmation, connexion, récupération, lecture, sauvegarde, conflit et suppression.
5. Effectuer la recette d'isolation avec deux comptes distincts ; vérifier qu'aucun portefeuille ne peut être lu ou modifié par un autre compte.
6. Vérifier que la Preview utilise toujours `atelier-atlas-dev` et que la cible Production utilise exclusivement `atelier-atlas-prod`.
7. Refaire un test fonctionnel Preview après le chargeur asynchrone, puis contrôler l'encyclopédie publique et le laboratoire Bitcoin sur Preview.
8. Mettre à jour la PR #7, demander une revue finale et ne la marquer prête à fusionner qu'une fois la recette passée.

La création du projet, l'application des migrations et la configuration des variables Vercel Production sont déjà terminées.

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
