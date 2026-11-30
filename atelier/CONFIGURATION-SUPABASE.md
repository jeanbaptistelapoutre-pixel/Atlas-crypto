# Configuration Supabase — Atelier Atlas

Dernière mise à jour : 30 novembre 2026. Les contrôles Supabase en lecture seule ci-dessous datent du 29 novembre 2026, sauf mention contraire.

## État confirmé

La PR #12 a été fusionnée en squash le 30 novembre 2026. Le HEAD actuel de `main` est `51307d0d1005e5fb7bfe2d25949d06bb1140268c`, avec le déploiement Vercel Production `dpl_CfsB6ggTR27Y2xAZ9qQuxxPDQm6Q` en état `READY`. Les livraisons précédentes #7, #8, #9, #10, #13 et #14 sont également fusionnées.

Dernier contrôle de santé Supabase documenté le 29 novembre 2026 : les projets atelier-atlas-dev (clddyqyewsimspmizlnc) et atelier-atlas-prod (ymouldtdcifoojhgjcox) étaient tous deux ACTIVE_HEALTHY, en région Paris (eu-west-3), sous PostgreSQL 17.12.

La recette Auth Production et la sauvegarde cloud initiale ont été effectuées. Les comptages en lecture seule du 29 novembre montrent :
- DEV : 2 comptes Auth, 2 profils et 2 portefeuilles spot-main.
- PROD : 1 compte Auth, 1 profil et 1 portefeuille spot-main (version 2).

Le dernier contrôle HTTP documenté avant la fusion de la PR #12 (après la livraison #14) a confirmé HTTP 200 pour /, /atelier/, /laboratoire-bitcoin.html et /api/atelier-config. Après la fusion #12, Vercel confirme le déploiement Production `READY`. Le contrôle Runtime effectué immédiatement après ce passage à READY n'a retourné aucune erreur, mais cette vérification très précoce ne constitue pas une observation prolongée de stabilité ; les quatre codes HTTP n'ont pas été contrôlés une seconde fois après cette dernière fusion. L'API est conçue pour renvoyer uniquement l'URL et la clé Publishable du projet Production, avec `cache-control: no-store`.

La confirmation e-mail reste activée. Le SMTP intégré Supabase est encore utilisé pour les essais ; il n'est pas adapté à une ouverture publique des inscriptions. Aucun SMTP personnalisé avec domaine d'envoi vérifié n'est configuré.

La configuration Supabase est résolue côté serveur par /api/atelier-config. Le navigateur ne contient plus d'URL ni de clé de projet en dur dans atelier/js/supabase-config.js.

## 1. Variables d'environnement Vercel

Le projet Vercel `atlas-crypto` utilise les variables suivantes :

| Variable | Rôle |
|---|---|
| `ATLAS_SUPABASE_URL` | URL HTTPS du projet Supabase ciblé |
| `ATLAS_SUPABASE_PUBLISHABLE_KEY` | Clé Publishable `sb_publishable_...` du projet |
| `ATLAS_SUPABASE_ENV` | Marqueur obligatoire : `development` ou `production` |

L'URL et la clé Publishable sont enregistrées comme variables chiffrées dans Vercel ; le marqueur d'environnement est une variable non sensible. La clé Publishable est prévue pour être utilisée dans un navigateur : elle n'est pas une clé secrète. Aucune clé `sb_secret_...`, `service_role` ou aucun mot de passe PostgreSQL ne doit être renseigné dans ces variables.

### Preview — environnement DEV isolé par branche

Les trois variables sont définies sur la cible Vercel **Preview**, avec une portée par branche. La branche historique `feature/atelier-auth` a conservé son environnement DEV. La branche `fix/atelier-performance-chart-readability-v2`, utilisée pour la PR #12 désormais fusionnée, disposait également de trois variables Preview limitées à cette branche et ciblant explicitement `atelier-atlas-dev` :

- `ATLAS_SUPABASE_URL` → projet `atelier-atlas-dev` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → clé Publishable de développement ;
- `ATLAS_SUPABASE_ENV` → `development`.

La Preview de la PR #12 utilisait donc le projet Supabase DEV uniquement ; aucune variable Supabase PROD n'était ajoutée à sa portée. La branche est désormais fusionnée et ne constitue plus une PR active. Les valeurs des variables ne sont pas exposées dans ce document.

URL Preview stable déjà autorisée dans Supabase Auth pour `feature/atelier-auth` :

`https://atlas-crypto-git-feature-atelier-auth-jeanbaptistelapoutre-6483.vercel.app/atelier/`

Preview de validation de la PR #12 après synchronisation avec `main` (commit `f75a66b75076418fa8eb85484d66fdc8bc7aa768`, déploiement READY) :

`https://atlas-crypto-5d1humh9v-jeanbaptistelapoutre-6483.vercel.app/atelier/`

Il s'agit de l'URL d'un déploiement Preview précis, pas d'un alias stable à réutiliser automatiquement pour de futures branches. Si une URL d'authentification change, sa nouvelle URL doit être ajoutée aux Redirect URLs du projet Supabase DEV après vérification.

### Production — projet actif et déployé

Le projet Supabase `atelier-atlas-prod` a été créé dans l'organisation `atelier-atlas`, en région Paris (`eu-west-3`). Son état a été vérifié : `ACTIVE_HEALTHY`.

Les trois variables sont définies sur la cible Vercel **Production uniquement** :

- `ATLAS_SUPABASE_URL` → URL du projet `atelier-atlas-prod` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → clé Publishable de production ;
- `ATLAS_SUPABASE_ENV` → `production`.

Les deux premières valeurs sont chiffrées dans Vercel. Aucun secret/service_role n'est utilisé côté navigateur. La configuration Preview reste distincte de Production et doit être attribuée explicitement aux branches de développement qui en ont besoin ; ne jamais supposer qu'une nouvelle branche possède déjà les variables DEV.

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

## 4. Migrations, schéma et historique

Les trois fichiers de migration versionnés dans GitHub sont :

1. supabase/migrations/20261128230000_profiles.sql
   - crée public.profiles ;
   - active RLS et limite la lecture/modification au profil de l'utilisateur connecté ;
   - crée automatiquement un profil à l'inscription.

2. supabase/migrations/20261128232000_portfolio_cloud.sql
   - crée public.user_portfolios ;
   - active RLS et révoque les privilèges SQL directs des rôles navigateur ;
   - crée les RPC get_my_portfolio, save_my_portfolio et delete_my_portfolio ;
   - utilise auth.uid() pour identifier le propriétaire ;
   - impose un contrôle de version optimiste et des limites de taille/structure.

3. supabase/migrations/20261129001000_harden_rls_event_trigger_acl.sql
   - retire les droits EXECUTE navigateur sur public.rls_auto_enable() lorsqu'elle existe ;
   - conserve le déclencheur DDL ;
   - reste sans effet sur un environnement où cette fonction optionnelle est absente.

### État du schéma observé le 29 novembre

Les contrôles SQL en lecture seule confirment que DEV et PROD possèdent les tables profiles et user_portfolios, les colonnes attendues, les déclencheurs profiles_set_updated_at et on_atelier_user_created, ainsi que RLS activé sur les deux tables.

profiles dispose des politiques SELECT/UPDATE basées sur auth.uid(). user_portfolios ne possède volontairement aucune politique de table : les privilèges directs des rôles navigateur sont révoqués et les opérations passent uniquement par les fonctions RPC.

Les trois fonctions RPC sont SECURITY DEFINER de façon intentionnelle. Le code actuellement présent dans les deux bases :
- refuse un appel sans utilisateur authentifié ;
- détermine le propriétaire avec auth.uid() et non avec un identifiant fourni par le navigateur ;
- filtre les opérations sur ce propriétaire ;
- fixe search_path à vide ;
- applique le contrôle de version et les validations de structure.

Les vérifications de privilèges confirment que anon ne peut pas exécuter ces RPC et que les rôles navigateur n'ont pas de droit SQL SELECT direct sur user_portfolios. Le rôle authenticated peut appeler les RPC, ce qui explique l'avertissement Security Advisor associé aux fonctions SECURITY DEFINER.

### Historique de migrations — synchronisé et revérifié le 29 novembre

Les projets DEV (atelier-atlas-dev) et PROD (atelier-atlas-prod) présentent désormais exactement les mêmes trois versions dans leur historique Supabase :

1. 20261128230000 — profiles
2. 20261128232000 — portfolio_cloud
3. 20261129001000 — harden_rls_event_trigger_acl

La réconciliation a été effectuée avec `supabase migration repair` pour corriger les entrées de suivi, sans rejouer le SQL des migrations. Le contrôle après réparation via Supabase `list_migrations` a confirmé la même liste dans les deux environnements.

**Cette opération est terminée.** Ne pas relancer `migration repair`, `db push` ou une migration déjà appliquée sur ces versions. Pour une évolution future, créer une nouvelle migration versionnée, la revoir et la valider d'abord sur DEV avant toute décision concernant PROD.

### Déclencheur technique RLS

La fonction public.rls_auto_enable() et son déclencheur DDL optionnel existent sur DEV uniquement. L'exécution est révoquée à PUBLIC, anon et authenticated, tandis que le déclencheur reste attaché. La migration ACL est idempotente et n'a pas d'effet sur PROD si la fonction n'y existe pas.

## 5. Recettes et contrôles réalisés

### Développement (DEV)

Deux comptes de test distincts ont été créés et confirmés. Les contrôles antérieurs ont vérifié :
- deux profils et deux portefeuilles isolés ;
- absence de lecture et d'écriture croisées ;
- persistance après actualisation, déconnexion et reconnexion ;
- refus des appels non authentifiés et des opérations sur le portefeuille d'un autre compte ;
- détection des conflits de version et rejet d'une version obsolète ;
- nettoyage des données temporaires de test.

Le contrôle SQL en lecture seule du 29 novembre retrouve 2 comptes Auth, 2 profils et 2 portefeuilles spot-main.

### Production (PROD)

La recette initiale Production a été effectuée après la fusion : création/confirmation de compte, connexion, profil, sauvegarde cloud et persistance ont été validés selon le dossier de livraison. Le contrôle SQL en lecture seule du 29 novembre confirme 1 compte Auth, 1 profil et 1 portefeuille spot-main, actuellement en version 2.

Cela confirme le fonctionnement initial de la sauvegarde cloud en Production ; cela ne remplace pas encore la recette exhaustive de tous les scénarios Spot ni une recette multi-comptes Production.

### Vercel et qualité

- Déploiement Production après fusion de la PR #12 : `dpl_CfsB6ggTR27Y2xAZ9qQuxxPDQm6Q`, état `READY`, branche `main`, commit `51307d0d1005e5fb7bfe2d25949d06bb1140268c`.
- PR #9 : correctif de limitation des requêtes historiques Binance après HTTP 418/429, fusionné et déployé.
- PR #10 : récupération de l'interface après erreurs Supabase/réseau pendant la déconnexion, fusionnée et déployée.
- PR #13 : synchronisation documentaire après les correctifs Binance et Auth, fusionnée.
- PR #14 : initialisation cloud maintenue lorsque `localStorage` est bloqué, fusionnée et déployée.
- PR #12 : graphique de performance et maturité des données, fusionnée le 30 novembre 2026 par squash dans le commit `51307d0d1005e5fb7bfe2d25949d06bb1140268c`.
- CI PR #12 sur le HEAD Preview `f75a66b75076418fa8eb85484d66fdc8bc7aa768` : exécution #61 réussie, 90 tests, 0 échec ; syntaxe JavaScript et `git diff --check` validés.
- CI après fusion sur `main` : workflow push terminé avec succès, 90 tests, 0 échec ; syntaxe JavaScript et `git diff --check` validés.
- Preview finale de la PR #12 : READY, `https://atlas-crypto-5d1humh9v-jeanbaptistelapoutre-6483.vercel.app/atelier/`, cible Supabase DEV configurée par variables Preview propres à la branche.
- Contrôle Runtime Vercel effectué immédiatement après le passage du déploiement à READY : aucun Runtime error/fatal n'a été retourné. Le contrôle ayant eu lieu quelques secondes après le déploiement, il ne constitue pas une observation prolongée de stabilité.

La PR #12 est fermée et fusionnée. Les fichiers d'interface de son correctif graphique ont été conservés après synchronisation ; les changements récents importés de `main` concernaient le stockage local, ses tests et la documentation.

La recette visuelle desktop/mobile avait été confirmée sur le code d'interface avant synchronisation. La synchronisation n'a pas modifié ces fichiers ; aucune nouvelle inspection visuelle complète n'a été effectuée après synchronisation. La CI valide les tests automatisés mais ne remplace pas une recette manuelle complète du portefeuille Spot.

## 6. Étapes restantes avant ouverture publique

Les PR #7, #8, #9, #10, #13, #14 et #12 sont fusionnées. Les priorités restantes portent désormais sur l'intégrité des données, la robustesse du portefeuille, l'architecture de marché et la préparation à l'ouverture publique.

Priorités de consolidation :

1. **Renforcer la validation comptable côté serveur des RPC du portefeuille** : créer une nouvelle migration versionnée sur DEV, valider chronologie, identifiants, montants, quantités, frais et soldes reconstruits, puis tester des portefeuilles valides et invalides. Conserver le modèle RPC-only et les règles RLS. Toute livraison Production fera l'objet d'une décision séparée.
2. **Effectuer le contrôle final de lecture du portefeuille Production après la livraison du 30 novembre** : connexion au compte existant, chargement des positions et de l'historique, sans achat, vente, suppression ni import destructif.
3. **Poursuivre l'audit ciblé du portefeuille Spot** : données absentes ou périmées, cas limites de frais et quantités, expiration de session, erreurs réseau/Supabase, accessibilité clavier, responsive et messages d'erreur. Ne pas répéter les recettes déjà documentées sans motif technique.
4. **Préparer un proxy/cache marché côté serveur** et une limitation centralisée avant une montée en charge : les cours et l'historique Binance sont encore demandés depuis le navigateur et le verrou local ne coordonne pas les appareils partageant une IP.
5. **Configurer un SMTP personnalisé** avec domaine d'envoi vérifié avant ouverture publique des inscriptions. Garder la confirmation e-mail activée et tester confirmation ainsi que récupération de mot de passe.
6. **Réexaminer les protections Auth et la confidentialité** : protection contre les mots de passe compromis selon le plan, politique de confidentialité et conservation des données.
7. **Vérifier la protection de la branche `main`** et rendre la CI obligatoire avant fusion si le plan et les paramètres du dépôt le permettent.

Après consolidation du portefeuille, la feuille de route produit reste : Journal de trading, Replay de marché, Défis interactifs, connexion progressive des modules, puis approfondissement des 18 chapitres introductifs restants.

## 7. Sécurité — règles à conserver

- Ne jamais placer une clé sb_secret_... ou service_role dans le JavaScript client, le dépôt ou une variable publique.
- Ne jamais désactiver RLS sur une table contenant des données utilisateurs.
- Les fonctions RPC doivent continuer à dériver le propriétaire de auth.uid(), jamais d'un identifiant transmis par le navigateur.
- Les droits SQL directs des rôles anon et authenticated sur user_portfolios doivent rester révoqués.
- Ne pas supprimer l'avertissement RLS sur user_portfolios en ajoutant des politiques d'accès direct : le modèle choisi est RPC-only.
- Ne jamais réaccorder EXECUTE à PUBLIC, anon ou authenticated sur rls_auto_enable().
- Ne pas supprimer les RPC SECURITY DEFINER sans concevoir et tester une alternative qui conserve la sécurité des données.
- Garder la confirmation e-mail activée. Ne pas considérer le SMTP intégré comme adapté à une ouverture publique.
- Conserver une sauvegarde JSON de secours tant que la synchronisation cloud n'a pas été durablement validée.

### Security Advisors — état du 29 novembre

Les deux projets signalent :
- un avertissement sur l'exécution des trois RPC SECURITY DEFINER par authenticated : attendu avec le modèle actuel, à conserver sous revue du code ;
- la protection contre les mots de passe compromis désactivée : amélioration à étudier ;
- un signal informatif « RLS activé sans politique » sur user_portfolios : attendu puisque les accès directs sont révoqués.

Le contrôle performance ne remonte aucune alerte sur DEV. Sur PROD, un index user_portfolios_user_updated_idx est signalé comme inutilisé ; le volume actuel est faible, donc ne pas le supprimer sans mesurer les usages futurs. Les contrôles de santé ne remontent aucune alerte sur les deux projets.

Ces alertes ne constituent pas une autorisation à assouplir RLS ou les privilèges SQL. Toute modification de sécurité doit être accompagnée d'une revue SQL et de tests d'accès multi-comptes.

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
