# Configuration Supabase — Atelier Atlas

Dernière vérification : 28 novembre 2026.

État de la configuration Production : projet créé, migrations appliquées et variables Vercel Production configurées. La recette Auth Production reste à effectuer. Sur DEV, la recette multi-comptes (lecture, écriture, déconnexion, reconnexion et persistance après actualisation) est désormais validée.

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

Les trois migrations suivantes ont été exécutées, dans le même ordre, dans `atelier-atlas-dev` et `atelier-atlas-prod` :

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

3. `supabase/migrations/20261129001000_harden_rls_event_trigger_acl.sql`
   - retire les droits `EXECUTE` navigateur sur la fonction technique `rls_auto_enable()` lorsqu'elle existe ;
   - conserve le déclencheur DDL et son activation RLS automatique ;
   - n'a pas d'effet sur Production si la fonction optionnelle n'y est pas installée.

Sur le projet de production, le contrôle après migration a confirmé les deux tables attendues et RLS actif sur chacune. `profiles` possède les politiques SELECT/UPDATE basées sur `auth.uid()`. `user_portfolios` ne possède volontairement aucune politique de table : les privilèges directs des rôles navigateur sont révoqués et l'accès passe par les trois fonctions RPC réservées à `authenticated`.

Les fonctions de portefeuille sont `SECURITY DEFINER` de façon intentionnelle : elles permettent les opérations via RPC sans accorder de privilèges SQL directs sur la table. Elles fixent `search_path` à vide, refusent les appels non authentifiés et déterminent systématiquement le propriétaire via `auth.uid()` (aucun `user_id` n'est fourni par le navigateur). Les Security Advisors conservent un avertissement pour ces trois fonctions car le rôle `authenticated` doit pouvoir appeler les RPC. Ce signal reste documenté et soumis à revue du code SQL ; il ne doit pas être supprimé en ouvrant des droits directs sur la table. Le conseil RLS « table sans politique » sur `user_portfolios` est attendu avec ce modèle RPC-only.

La fonction technique `public.rls_auto_enable()` était présente uniquement sur DEV et attachée à l'événement DDL `ensure_rls`. La migration `20261129001000_harden_rls_event_trigger_acl.sql` retire EXECUTE à `PUBLIC`, `anon` et `authenticated`, sans détacher le déclencheur. Après migration, les rôles navigateur ne peuvent plus exécuter cette fonction ; un test a confirmé que le déclencheur reste actif et qu'une nouvelle table publique reçoit automatiquement RLS. Sur Production, cette fonction n'existait pas ; la migration est donc sans effet. Aucun avertissement de santé n'a été remonté ; l'index non encore utilisé est normal sur une base fraîche.


## 5. Vérifications déjà réalisées sur la Preview

- Création de compte, confirmation e-mail, connexion et déconnexion.
- Création automatique du profil.
- Migration du portefeuille local existant vers Supabase.
- Présence de l'enregistrement dans `user_portfolios`.
- Achat Spot simulé, actualisation de la page et conservation de la transaction.
- Connexion depuis un second navigateur avec le même compte et récupération du même portefeuille.
- Deux comptes distincts créés et confirmés sur DEV ; deux profils et deux portefeuilles distincts vérifiés dans Supabase.
- Test de lecture multi-comptes : le compte B ne voit que son propre portefeuille.
- Test d'écriture multi-comptes : une opération Spot créée avec le compte B n'apparaît pas dans le portefeuille du compte A.
- Test SQL RPC complémentaire sur DEV (contexte `auth.uid()` simulé avec les deux identifiants de test) : appel non authentifié refusé, lecture croisée refusée, suppression croisée refusée, création concurrente rejetée par le contrôle de version, mise à jour et suppression autorisées pour le propriétaire uniquement.
- Le portefeuille technique temporaire `atlas-security-check` a été supprimé à la fin du test ; vérification finale : 2 portefeuilles `spot-main`, 0 portefeuille de test résiduel.
- Persistance multi-comptes vérifiée manuellement : pour A et B, déconnexion puis reconnexion restaurent le bon portefeuille ; une actualisation de la page conserve les données du compte actif.
- Sauvegarde JSON de secours exportée et conservée par le propriétaire du projet.
- Sur la dernière Preview `8d81097d3be4e85ee70996e2203dfb9706a9d93f`, l'accueil `/`, l'Atelier `/atelier/` et le laboratoire Bitcoin `/laboratoire-bitcoin.html` répondent HTTP 200.
- Sur cette même Preview, `/api/atelier-config` répond HTTP 200, ne met pas la réponse en cache et renvoie la configuration DEV attendue.

Ces validations concernent uniquement le projet de développement.

## 6. Étapes restantes avant fusion

**La PR #7 doit rester en brouillon jusqu'à la recette Production et à la revue finale.**

1. Contrôler une dernière fois la séparation des environnements Vercel : Preview sur `atelier-atlas-dev`, Production sur `atelier-atlas-prod`.
2. Effectuer une revue finale du SQL des trois RPC `SECURITY DEFINER` et conserver les avertissements Security Advisors documentés ; ne pas ouvrir d'accès SQL direct à `user_portfolios`.
3. Terminer les contrôles visuels et fonctionnels de l'encyclopédie publique et du laboratoire Bitcoin sur Preview.
4. Après autorisation explicite de fusion et déploiement, effectuer la recette Auth Production : inscription et confirmation avec une adresse autorisée par le SMTP intégré, connexion, récupération, lecture, sauvegarde, conflit de version et suppression.
5. Avant l'ouverture publique, configurer un SMTP personnalisé avec un domaine d'envoi vérifié ; le SMTP intégré Supabase est réservé aux essais et n'est pas adapté à l'envoi libre vers le public.
6. Exécuter la CI finale, demander une revue et ne passer la PR en Ready qu'après résolution des points précédents.

La recette DEV multi-comptes (séparation des lectures et écritures, contrôle d'accès RPC, conflits de version, suppression propriétaire, déconnexion/reconnexion et persistance après actualisation) est terminée.

La fusion vers `main` et toute mise en production nécessitent ensuite un accord explicite du propriétaire du projet.

## 7. Sécurité — règles à conserver

- Ne jamais placer une clé `sb_secret_...` ou `service_role` dans le JavaScript client, le dépôt ou une variable publique.
- Ne jamais désactiver RLS sur une table contenant des données utilisateurs.
- Les fonctions RPC doivent continuer à dériver le propriétaire de `auth.uid()`, jamais d'un identifiant transmis par le navigateur.
- Les droits SQL directs des rôles `anon` et `authenticated` sur `user_portfolios` doivent rester révoqués.
- Ne jamais réaccorder `EXECUTE` à `PUBLIC`, `anon` ou `authenticated` sur `rls_auto_enable()` ; la migration idempotente protège aussi les environnements où cette fonction optionnelle est absente.
- La protection contre les mots de passe compromis est signalée désactivée sur DEV. Supabase indique que cette option HaveIBeenPwned est disponible sur les plans Pro et supérieurs ; sur Free, renforcer au minimum la longueur et les exigences du mot de passe, ou considérer cette protection comme une amélioration liée à une éventuelle montée en gamme.
- Toute nouvelle table utilisateur doit avoir une politique d'accès minimale et une migration versionnée.
- Garder une sauvegarde JSON tant que la synchronisation et l'accès multi-appareil n'ont pas été durablement validés.

## 8. Références

- `api/atelier-config.js`
- `atelier/js/supabase-config.js`
- `atelier/js/auth-gate.js`
- `supabase/migrations/20261128230000_profiles.sql`
- `supabase/migrations/20261128232000_portfolio_cloud.sql`
- `supabase/migrations/20261129001000_harden_rls_event_trigger_acl.sql`
- `atelier/CLOUD-PORTFOLIO-MIGRATION.md`
- [Supabase — Event Triggers](https://supabase.com/docs/guides/database/postgres/event-triggers)
- [Supabase — Password security](https://supabase.com/docs/guides/auth/password-security)
- Pull Request : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7
