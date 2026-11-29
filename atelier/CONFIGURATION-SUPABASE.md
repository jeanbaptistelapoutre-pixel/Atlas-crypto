# Configuration Supabase — Atelier Atlas

Dernière vérification : 29 novembre 2026.

## État confirmé

La PR #7 a été fusionnée le 28 novembre 2026 à 22:56:28 UTC. Le commit de fusion 65ff7592f1b0d64208956eb60d9da55903ce7837 est le HEAD actuel de main et correspond au déploiement Vercel Production dpl_6uSvAgcQeixLioUAz9fe5DBabnop (état READY).

Les projets Supabase atelier-atlas-dev (clddyqyewsimspmizlnc) et atelier-atlas-prod (ymouldtdcifoojhgjcox) sont tous deux ACTIVE_HEALTHY, en région Paris (eu-west-3), sous PostgreSQL 17.12.

La recette Auth Production et la sauvegarde cloud initiale ont été effectuées. Les comptages en lecture seule du 29 novembre montrent :
- DEV : 2 comptes Auth, 2 profils et 2 portefeuilles spot-main.
- PROD : 1 compte Auth, 1 profil et 1 portefeuille spot-main (version 2).

Les routes Production /, /atelier/, /laboratoire-bitcoin.html et /api/atelier-config ont répondu HTTP 200 lors du contrôle. L'API renvoie la configuration du projet PROD, uniquement l'URL et la clé Publishable destinées au navigateur, avec cache-control: no-store.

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

### Preview — configurée pour la branche active

Les trois variables sont définies sur la cible Vercel **Preview**, avec une portée limitée à la branche `feature/atelier-auth` :

- `ATLAS_SUPABASE_URL` → projet `atelier-atlas-dev` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → clé Publishable de développement ;
- `ATLAS_SUPABASE_ENV` → `development`.

La Preview continue donc d'utiliser le projet de développement déjà validé. Les valeurs ne sont pas exposées dans ce document.

URL Preview stable déjà autorisée dans Supabase Auth :

`https://atlas-crypto-git-feature-atelier-auth-jeanbaptistelapoutre-6483.vercel.app/atelier/`

Si l'alias Preview change, sa nouvelle URL devra être ajoutée aux Redirect URLs du projet Supabase dev.

### Production — projet actif et déployé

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

- Déploiement Production : dpl_6uSvAgcQeixLioUAz9fe5DBabnop, état READY, branche main, commit 65ff7592f1b0d64208956eb60d9da55903ce7837.
- /, /atelier/, /laboratoire-bitcoin.html et /api/atelier-config : HTTP 200 lors du contrôle du 29 novembre.
- /api/atelier-config renvoie l'URL PROD et la clé Publishable prévue pour le navigateur, avec cache-control: no-store.
- GitHub Actions sur main, workflow Atelier quality gate : syntaxe validée, 85 tests réussis, 0 échec, contrôle git diff --check réussi.
- PR #8 (documentation), exécution 39 : workflow terminé avec succès.
- PR #9 (historique Binance), exécution 41 : workflow terminé avec succès, 86 tests, 0 échec. Preview READY : https://atlas-crypto-4zr2s0s4s-jeanbaptistelapoutre-6483.vercel.app/
- PR #10 (déconnexion), exécution 42 : workflow terminé avec succès, 87 tests, 0 échec. Preview READY : https://atlas-crypto-ivybe8ty3-jeanbaptistelapoutre-6483.vercel.app/
- PR #11 (graphique de performance), exécution 49 : workflow terminé avec succès, 86 tests, 0 échec. Preview READY : https://atlas-crypto-i0u1u9eyq-jeanbaptistelapoutre-6483.vercel.app/atelier/

Les PR #9, #10 et #11 sont encore ouvertes. Les aperçus #9 et #10 peuvent construire les changements applicatifs, mais la configuration Preview Supabase DEV n'est pas généralisée à ces branches ; ne pas considérer les parcours Auth testés sur ces aperçus. La Preview de la PR #11 est explicitement reliée au projet Supabase DEV par trois variables Vercel limitées à sa branche. Les PR #9, #10 et #11 ne modifient ni le schéma Supabase ni les variables Vercel Production.

La recette interactive du graphique sur la PR #11 a confirmé une clôture disponible et un état cohérent pour les périodes 7J, 30J, 90J et Tout. L'ajout du repère de maturité et de la note méthodologique est encore en cours de validation visuelle.

La CI confirme les tests automatisés ; elle ne constitue pas une recette manuelle complète du portefeuille Spot.

## 6. Étapes restantes avant ouverture publique

La PR #7 est déjà fusionnée et déployée. Il ne reste donc aucune étape de fusion ou de mise en production pour cette livraison.

Priorités de consolidation :

1. **Achever la recette fonctionnelle du portefeuille Spot sur DEV** : les achats, la vente partielle et la vente totale BTC/ETH ont commencé à être vérifiés ; terminer les contrôles de frais et P&L sur plusieurs cas, valorisation, historique, benchmark, conflits de version, import/export, session expirée, erreurs réseau et stockage local indisponible. Les tests destructifs restent sur DEV ou un compte explicitement prévu à cet effet.
2. **Finaliser la vérification visuelle de la PR #11** sur bureau et mobile : repère de maturité, note Atlas vs benchmarks, infobulles et défilement responsive. La PR reste en brouillon jusqu'à cette recette.
3. **Revoir et décider séparément des PR #9 et #10** (historique Binance après HTTP 418/429 ; récupération de déconnexion), puis contrôler chaque déploiement Production après fusion.
4. **Finaliser la PR #8 de documentation**, puis vérifier le déploiement correspondant si elle est fusionnée.
5. **Préparer un proxy/cache marché côté serveur** et une limitation centralisée avant une montée en charge : les requêtes Binance sont encore lancées depuis le navigateur et le verrou local ne coordonne pas plusieurs appareils ou utilisateurs partageant une IP.
6. **Configurer un SMTP personnalisé** avec un domaine d'envoi vérifié avant toute ouverture publique des inscriptions. Garder la confirmation e-mail activée.
7. **Réexaminer les recommandations de sécurité Auth**, notamment la protection contre les mots de passe compromis, selon les fonctionnalités du plan utilisé.
8. **Vérifier la protection de la branche main** et configurer des règles de revue et de CI requises si cela est possible avec le plan et les paramètres du dépôt.
9. Finaliser les contrôles responsive, l'accessibilité clavier, les messages d'erreur, les performances et la documentation utilisateur du portefeuille Spot.

Après consolidation du portefeuille, la feuille de route reste : Journal de trading, Replay de marché, Défis interactifs, connexion progressive des modules, puis approfondissement des 18 chapitres introductifs restants.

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
