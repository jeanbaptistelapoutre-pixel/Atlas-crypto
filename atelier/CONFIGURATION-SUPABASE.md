# Configuration Supabase — Atelier Atlas

Dernière mise à jour : 30 novembre 2026. Les contrôles Supabase en lecture seule ci-dessous datent du 29 novembre 2026, sauf mention contraire.

## État confirmé

La PR #16 (validation comptable serveur) a été fusionnée le 30 novembre 2026. Le HEAD actuel de `main` est `44b232d3b7e2baa51bcdf167d7ecebcd22056a09` et le déploiement Vercel Production `dpl_2gJzZWBVYodvi7Dxsstg2E6Koxb8` est `READY`. La CI #74 de `main` a réussi, avec les tests JavaScript, la syntaxe et `git diff --check`. Le service de marché centralisé décrit ci-dessous reste sur une branche Preview séparée ; il n'est pas intégré à `main` ni déployé en Production. Aucune variable Vercel Production, migration SQL Production ou Edge Function Production n'a été modifiée.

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

### Preview — branche `feat/market-data-edge-cache`

Les trois variables Preview sont présentes et limitées à cette branche :
- `ATLAS_SUPABASE_URL` → `atelier-atlas-dev` ;
- `ATLAS_SUPABASE_PUBLISHABLE_KEY` → clé Publishable DEV ;
- `ATLAS_SUPABASE_ENV` → `development`.

Dernière Preview intégrant les comparaisons facultatives et le graphique interactif (déploiement `dpl_6iqnfoNztdbZfwAtyht4PNPAzRKU`, commit `bec450427b931606f4e12746be1d34575c6cbb4b`, état READY) :

`https://atlas-crypto-8sqxhvvrp-jeanbaptistelapoutre-6483.vercel.app/atelier/`

Le contrôle HTTP de `/api/atelier-config` sur cette version a répondu 200, avec uniquement `url` et `publishableKey`, et l'URL correspond exactement au projet Supabase DEV. La page `/atelier/` et le JavaScript de l'Atelier répondent HTTP 200. Le HTML embarque les interrupteurs de comparaison, le tooltip, son aide et l'accessibilité clavier. La recette visuelle authentifiée reste à effectuer : survol ordinateur, appui/glissement mobile, valeurs du tooltip et affichage facultatif des comparaisons BTC/ETH.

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

Huit migrations sont désormais versionnées sur la branche de développement. Les cinq premières couvrent le profil, le portefeuille cloud et son renforcement comptable. Les sixième à huitième ajoutent le cache, le verrou de marché partagé et l'attente contrôlée en cas de contention ; ces cinq dernières migrations ont été appliquées uniquement sur DEV :

1. `supabase/migrations/20261128230000_profiles.sql`
   - crée `public.profiles` ;
   - active RLS et limite la lecture/modification au profil de l'utilisateur connecté ;
   - crée automatiquement un profil à l'inscription.

2. `supabase/migrations/20261128232000_portfolio_cloud.sql`
   - crée `public.user_portfolios` ;
   - active RLS et révoque les privilèges SQL directs des rôles navigateur ;
   - crée les RPC `get_my_portfolio`, `save_my_portfolio` et `delete_my_portfolio` ;
   - utilise `auth.uid()` pour identifier le propriétaire ;
   - impose un contrôle de version optimiste et des limites de taille/structure.

3. `supabase/migrations/20261129001000_harden_rls_event_trigger_acl.sql`
   - retire les droits EXECUTE navigateur sur `public.rls_auto_enable()` lorsqu'elle existe ;
   - conserve le déclencheur DDL ;
   - reste sans effet sur un environnement où cette fonction optionnelle est absente.

4. `supabase/migrations/20261130163811_harden_portfolio_accounting_validation.sql` — nouvelle migration DEV uniquement
   - crée le validateur interne `private.validate_portfolio_payload(jsonb)` ;
   - reconstruit le journal de transactions dans l'ordre chronologique et recalcule cash, frais, quantités détenues, coût restant et P&L réalisé ;
   - contrôle les identifiants, actifs autorisés, dates, prix, quantités, notionnels, frais et montants nets ;
   - remplace `public.save_my_portfolio` pour appeler ce validateur avant toute insertion ou mise à jour ;
   - conserve l'API RPC, la propriété via `auth.uid()`, le contrôle de version et le modèle RPC-only ;
   - ne modifie ni les données existantes, ni les politiques RLS, ni les privilèges SQL directs sur `public.user_portfolios`.

5. `supabase/migrations/20261130165535_correct_portfolio_validator_volatility.sql` — DEV uniquement
   - déclare `private.validate_portfolio_payload(jsonb)` `STABLE` plutôt que `IMMUTABLE`, car le validateur utilise `pg_catalog.to_char(timestamp without time zone, text)`, que PostgreSQL classe `STABLE` ;
   - conserve le même corps de fonction, le même `search_path` vide et les mêmes privilèges.

6. `supabase/migrations/20261130173907_shared_market_data_cache.sql` — DEV uniquement
   - crée les tables privées `private.market_data_cache` et `private.market_data_request_state` ;
   - stocke les cours groupés et les clôtures journalières avec dates d'expiration et durée de conservation des données périmées ;
   - ajoute les RPC de cache et de réservation/libération d'un créneau amont ;
   - révoque les accès SQL des rôles navigateur et réserve l'exécution des RPC à `service_role`.

7. `supabase/migrations/20261130182138_weighted_market_data_gate.sql` — DEV uniquement
   - remplace la signature de `market_data_release_upstream_slot` pour accepter un intervalle minimal d'appel dépendant du poids de la requête ;
   - permet au lot des huit tickers d'utiliser un intervalle plus conservateur que la récupération d'une série de clôtures ;
   - conserve le verrou global et le backoff partagé sur HTTP 418/429 ;
   - garde l'exécution de cette RPC réservée à `service_role`.

8. `supabase/migrations/20261130185629_explain_market_data_lock_contention.sql` — DEV uniquement
   - retourne une raison explicite quand le créneau partagé est indisponible : `lease_busy`, `spacing`, `cooldown` ou `unavailable` ;
   - permet à l'Edge Function d'attendre brièvement la fin d'un appel normal ou l'intervalle de cadence ;
   - distingue une vraie période de refroidissement Binance 418/429, qui doit être respectée sans nouvelle tentative ;
   - conserve les privilèges : la RPC reste réservée à `service_role`.

Le script `supabase/tests/portfolio_validation.sql` couvre le journal comptable. Le script `supabase/tests/market_data_cache.sql` couvre les droits des RPC de cache, l'aller-retour cache lecture/écriture et le cycle de vie du verrou pondéré. Il vérifie des portefeuilles valides, des altérations comptables, la volatilité `STABLE`, l'inaccessibilité du schéma `private` aux rôles navigateur et la persistance RPC, puis contrôle que les portefeuilles DEV déjà présents passent le nouveau validateur.

### État du schéma observé le 29 novembre

Les contrôles SQL en lecture seule confirment que DEV et PROD possèdent les tables profiles et user_portfolios, les colonnes attendues, les déclencheurs profiles_set_updated_at et on_atelier_user_created, ainsi que RLS activé sur les deux tables.

profiles dispose des politiques SELECT/UPDATE basées sur auth.uid(). user_portfolios ne possède volontairement aucune politique de table : les privilèges directs des rôles navigateur sont révoqués et les opérations passent uniquement par les fonctions RPC.

Les trois RPC publiques restent SECURITY DEFINER de façon intentionnelle. Elles :
- refusent un appel sans utilisateur authentifié ;
- déterminent le propriétaire avec `auth.uid()` et non avec un identifiant fourni par le navigateur ;
- filtrent les opérations sur ce propriétaire ;
- fixent `search_path` à vide ;
- appliquent le contrôle de version.

Sur DEV, la quatrième migration ajoute `private.validate_portfolio_payload(jsonb)`, une fonction interne SECURITY INVOKER, également avec `search_path` vide. Le schéma `private` n'accorde pas USAGE à `anon` ou `authenticated`, et la fonction n'accorde EXECUTE qu'à son propriétaire PostgreSQL. La RPC `save_my_portfolio`, exécutée dans son contexte SECURITY DEFINER existant, appelle ce validateur. L'interface Data API publique ne reçoit donc pas un nouvel endpoint d'écriture ou de lecture direct.

Les migrations six et sept ajoutent un cache partagé et un état de réservation amont dans `private`. Les quatre RPC `market_data_cache_read`, `market_data_cache_write`, `market_data_acquire_upstream_slot` et `market_data_release_upstream_slot` sont des points d'entrée réservés à `service_role` ; `anon` et `authenticated` n'ont ni USAGE sur `private`, ni EXECUTE sur ces RPC. La fonction Edge `market-data` authentifie l'utilisateur, utilise la clé serveur uniquement côté Edge et passe par ces RPC. Le navigateur n'accède jamais directement aux tables privées.

Ces deux migrations et la fonction Edge `market-data` sont DEV uniquement. Production conserve ses trois migrations initiales et n'a ni ces tables, ni ces RPC, ni cette fonction Edge tant qu'une livraison distincte n'a pas été revue et approuvée.

Les vérifications de privilèges confirment que anon ne peut pas exécuter ces RPC et que les rôles navigateur n'ont pas de droit SQL SELECT direct sur user_portfolios. Le rôle authenticated peut appeler les RPC, ce qui explique l'avertissement Security Advisor associé aux fonctions SECURITY DEFINER.

### Historique des migrations — séparation DEV / Production

Les trois premières migrations restent communes aux deux projets. Les quatrième à septième sont volontairement appliquées uniquement sur DEV à ce stade :

| Version | Nom | atelier-atlas-dev | atelier-atlas-prod |
|---|---|---|---|
| 20261128230000 | profiles | appliquée | appliquée |
| 20261128232000 | portfolio_cloud | appliquée | appliquée |
| 20261129001000 | harden_rls_event_trigger_acl | appliquée | appliquée |
| 20261130163811 | harden_portfolio_accounting_validation | **appliquée et testée** | **non appliquée** |
| 20261130165535 | correct_portfolio_validator_volatility | **appliquée et testée** | **non appliquée** |
| 20261130173907 | shared_market_data_cache | **appliquée et testée** | **non appliquée** |
| 20261130182138 | weighted_market_data_gate | **appliquée et testée** | **non appliquée** |
| 20261130185629 | explain_market_data_lock_contention | **appliquée et testée** | **non appliquée** |

Le contrôle Supabase `list_migrations` effectué le 30 novembre confirme huit versions dans DEV et trois dans Production. Cet écart est intentionnel : il permet de valider l'intégrité comptable et l'infrastructure de marché sans modifier la base Production.

La migration `20261130163811` a été exécutée sur DEV via l'outil de migration Supabase, puis `20261130165535` a corrigé sa volatilité déclarée en `STABLE`. Le script SQL `supabase/tests/portfolio_validation.sql` a ensuite été exécuté sans erreur :
- cas valides : portefeuille vide, achat, portefeuille historique sans `feeBps` sur les transactions et vente partielle ;
- cas invalides rejetés : cash, notionnel, frais, taux de frais, identifiants dupliqués, ordre ou dates incohérents, actif non autorisé, vente excessive, quantité et coût de position incohérents, actif supplémentaire, P&L, frais cumulés et version de schéma inconnue ;
- test d'intégration de la RPC réelle : refus d'une sauvegarde incohérente, création valide en version 1, rejet d'une version obsolète, mise à jour valide en version 2, puis suppression du portefeuille temporaire ;
- vérification des données existantes DEV : 2 portefeuilles valides sur 2, 0 invalide, 9 transactions au total.

Le test d'intégration utilise une clé dédiée `validation-rpc-test-20261130`, crée puis supprime son propre portefeuille au sein du bloc de test. Le contrôle SQL réalisé après exécution confirme qu'aucune ligne de test ne subsiste et que les 2 portefeuilles existants et leurs 9 transactions sont inchangés. Le script contrôle désormais aussi que la fonction est `STABLE` et que les rôles `anon` et `authenticated` n'ont ni `USAGE` sur `private` ni `EXECUTE` sur le validateur.

Ne pas rejouer les anciennes migrations ni lancer `migration repair` pour aligner artificiellement les historiques. Ne pas appliquer les migrations quatre à sept en Production dans le cadre de cette branche. Toute livraison Production fera l'objet d'une décision distincte, après revue du diff, validation fonctionnelle sur Preview DEV et contrôle des prérequis.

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

Le contrôle SQL en lecture seule du 29 novembre retrouvait 2 comptes Auth, 2 profils et 2 portefeuilles spot-main. Après la migration de validation et le test utilisateur sur la Preview DEV, les contrôles du 30 novembre confirment 2 portefeuilles valides sur 2, 0 portefeuille invalide, 10 transactions au total et aucune ligne temporaire de test. L'utilisateur a confirmé la connexion, la sauvegarde cloud d'une opération fictive et sa persistance après actualisation.

### Production (PROD)

La recette initiale Production a été effectuée après la fusion : création/confirmation de compte, connexion, profil, sauvegarde cloud et persistance ont été validés selon le dossier de livraison. Le contrôle SQL en lecture seule du 29 novembre confirme 1 compte Auth, 1 profil et 1 portefeuille spot-main, actuellement en version 2.

Cela confirme le fonctionnement initial de la sauvegarde cloud en Production ; cela ne remplace pas encore la recette exhaustive de tous les scénarios Spot ni une recette multi-comptes Production.

### Vercel et qualité

- Production après nettoyage de `main` : commit `c2c5004a03464d451d2d1cf67fc8e08aa600709f`, déploiement `dpl_v888KpBiy5ytDAj98VS8g85NAUGi`, état `READY`. Le delta net de fichiers par rapport au HEAD précédent `ca7b49b...` est vide ; le fichier de migration DEV temporairement commité a été supprimé avant le déploiement final.
- Vérification post-nettoyage : `/`, `/atelier/` et `/api/atelier-config` répondent HTTP 200. La configuration Production correspond exactement au projet Supabase `atelier-atlas-prod` et à sa clé Publishable officielle.
- PR #9 : correctif de limitation des requêtes historiques Binance après HTTP 418/429, fusionné et déployé.
- PR #10 : récupération de l'interface après erreurs Supabase/réseau pendant la déconnexion, fusionnée et déployée.
- PR #13 : synchronisation documentaire après les correctifs Binance et Auth, fusionnée.
- PR #14 : initialisation cloud maintenue lorsque `localStorage` est bloqué, fusionnée et déployée.
- PR #12 : graphique de performance et maturité des données, fusionnée le 30 novembre 2026 par squash dans le commit `51307d0d1005e5fb7bfe2d25949d06bb1140268c`.
- PR #16 : validation comptable serveur, fusionnée le 30 novembre dans `44b232d3b7e2baa51bcdf167d7ecebcd22056a09`. Le validateur comptable est livré sur DEV uniquement ; Production conserve sa fonction de sauvegarde précédente.
- Branche `feat/market-data-edge-cache` : développement du proxy/cache serveur de marché. Elle est à jour sur le HEAD Production initial `44b232d3b7e2baa51bcdf167d7ecebcd22056a09`, sans retard sur `main`.
- Supabase DEV : Edge Function `market-data`, version 4, état ACTIVE, `verify_jwt=true`. La version 4 intègre l'attente bornée et raisonnée du verrou partagé ; les cooldowns 418/429 restent respectés et ne sont jamais contournés. Elle n'a pas été déployée en Production.
- PR #18 : ouverte en brouillon contre `main`, sans fusion. Elle contient également l'évolution UX du track record : courbe Atlas seule par défaut, comparateurs BTC et ETH facultatifs et indépendants, statistiques de benchmark affichées à la demande, curseur vertical et tooltip au survol/toucher, navigation clavier.
- CI GitHub Actions #120 sur le commit `bec450427b931606f4e12746be1d34575c6cbb4b` : succès ; 84 tests réussis, 0 échec ; syntaxe, `deno check` et `git diff --check` validés.
- Preview chart interaction : `/api/atelier-config`, `/atelier/` et `/atelier/js/app.js` renvoient tous HTTP 200. Les variables restent strictement limitées à la Preview DEV. Le rendu et les interactions authentifiés restent à valider manuellement.
- Migrations DEV/Production : DEV possède huit migrations ; Production conserve trois migrations. Les migrations `20261130173907`, `20261130182138` et `20261130185629` sont appliquées uniquement sur DEV.
- Diagnostic des captures utilisateur : les huit tickers Spot s'affichent correctement ; l'historique répond avec le message de contention. Les logs Edge montrent des appels authentifiés qui prennent environ 1,2 à 2,1 secondes. Le premier mécanisme d'attente ne sondait que pendant environ 800 ms, ce qui était trop court lorsque les appels ticker/history se chevauchaient. Le dernier état SQL contrôlé ne présentait ni bail actif, ni cooldown, et le dernier statut amont était HTTP 200 : aucun indice d'un blocage 418/429 pendant cette observation.
- Correctif : la RPC `market_data_acquire_upstream_slot` expose maintenant la raison de contention. La fonction Edge attend jusqu'à 5 secondes pour un bail ou un intervalle normal, mais retourne immédiatement en cas de cooldown 418/429.
- Tests SQL `supabase/tests/market_data_cache.sql` : succès dans une transaction annulée ; les cas couvrent maintenant `lease_busy`, `spacing` et `cooldown`. Les droits restent réservés à `service_role`, les rôles navigateur n'ont pas accès au schéma privé et aucune donnée de cache de test n'est conservée.
- GitHub Actions, exécution #109 sur le commit `02f10ad508a1f1f8882f464935e86205132453c6` : succès ; 84 tests JavaScript, 0 échec ; syntaxe JavaScript, `deno check supabase/functions/market-data/index.ts` et `git diff --check` validés. Le commit documentaire qui suit ne modifie aucun fichier applicatif ou SQL.
- Les variables Vercel Preview `ATLAS_SUPABASE_URL`, `ATLAS_SUPABASE_PUBLISHABLE_KEY` et `ATLAS_SUPABASE_ENV=development` sont ciblées explicitement sur la branche `feat/market-data-edge-cache`. Aucune variable Production n'a été modifiée.
- La Preview corrigée est disponible sur le commit `e9b67f6de88ffd8ee03221199977a860142d4be2`. La vérification statique HTTP 200 et la séparation DEV sont confirmées. La recette navigateur authentifiée de l'historique corrigé reste à confirmer par l'utilisateur.

La migration de validation comptable est versionnée dans la PR #16 et appliquée uniquement sur DEV. Production conserve ses trois migrations initiales. Aucun schéma, aucune fonction RPC, aucune donnée utilisateur et aucune variable Supabase/Vercel Production n'ont été modifiés par ces migrations.

La CI valide les tests automatisés ; elle ne remplace pas une recette manuelle exhaustive de tous les scénarios du portefeuille Spot.

## 6. Étapes restantes avant ouverture publique

Les PR #7, #8, #9, #10, #13, #14 et #12 sont fusionnées. Les priorités restantes portent désormais sur l'intégrité des données, la robustesse du portefeuille, l'architecture de marché et la préparation à l'ouverture publique.

Priorités de consolidation :

1. **Validation comptable côté serveur sur DEV — terminée** : les migrations `20261130163811` et `20261130165535` sont appliquées ; la fonction interne est `STABLE`, son accès est interdit aux rôles navigateur, et les tests SQL positifs/négatifs ainsi que l'intégration de la RPC réussissent. Les portefeuilles existants sont valides et le parcours utilisateur sur Preview est confirmé. La migration Production reste une décision et une opération distinctes.
2. **Effectuer le contrôle final de lecture du portefeuille Production après la livraison du 30 novembre** : connexion au compte existant, chargement des positions et de l'historique, sans achat, vente, suppression ni import destructif.
3. **Poursuivre l'audit ciblé du portefeuille Spot** : données absentes ou périmées, cas limites de frais et quantités, expiration de session, erreurs réseau/Supabase, accessibilité clavier, responsive et messages d'erreur. Ne pas répéter les recettes déjà documentées sans motif technique.
4. **Finaliser la recette du proxy/cache marché et du track record interactif sur DEV** : le diagnostic de contention est corrigé par un état de verrou plus explicite et une attente bornée à 5 secondes ; la migration, les tests SQL et l'Edge Function v4 sont en place. La Preview actuelle affiche la courbe Atlas seule par défaut et propose les comparaisons BTC/ETH à la demande. Il reste à tester avec un compte DEV les huit tickers, l'historique, le cache hit/miss, les appels simultanés et les interactions souris/tactile/clavier, puis le comportement 418/429 sans contourner le backoff. Le code Production reste inchangé tant que cette recette n'est pas terminée.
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

Les contrôles Supabase DEV du 30 novembre retrouvent les avertissements connus :
- exécution des trois RPC publiques SECURITY DEFINER par `authenticated` : attendue avec le modèle RPC actuel, à conserver sous revue du code ;
- protection contre les mots de passe compromis désactivée : amélioration à étudier selon les possibilités du plan ;
- signal informatif « RLS activé sans politique » sur `user_portfolios` : attendu puisque les accès directs sont révoqués.

La nouvelle fonction `private.validate_portfolio_payload(jsonb)` ne génère pas d'avertissement Advisor : elle n'est pas SECURITY DEFINER, les rôles navigateur n'ont pas USAGE sur son schéma et ne peuvent pas l'exécuter. Les contrôles DEV security, performance et health sont signalés complets. Les avertissements connus ne justifient pas d'assouplir les droits RLS ou RPC.

Le contrôle Production de l'index `user_portfolios_user_updated_idx` comme inutilisé reste une observation du 29 novembre ; ne pas le supprimer sans mesurer les usages futurs.

Ces alertes ne constituent pas une autorisation à assouplir RLS ou les privilèges SQL. Toute modification de sécurité doit être accompagnée d'une revue SQL et de tests d'accès multi-comptes.

## 8. Références

- `api/atelier-config.js`
- `atelier/js/supabase-config.js`
- `atelier/js/auth-gate.js`
- `supabase/migrations/20261128230000_profiles.sql`
- `supabase/migrations/20261128232000_portfolio_cloud.sql`
- `supabase/migrations/20261129001000_harden_rls_event_trigger_acl.sql`
- `supabase/migrations/20261130163811_harden_portfolio_accounting_validation.sql` (DEV uniquement à ce stade)
- `supabase/migrations/20261130165535_correct_portfolio_validator_volatility.sql` (DEV uniquement à ce stade)
- `supabase/migrations/20261130173907_shared_market_data_cache.sql` (DEV uniquement à ce stade)
- `supabase/migrations/20261130182138_weighted_market_data_gate.sql` (DEV uniquement à ce stade)
- `supabase/migrations/20261130185629_explain_market_data_lock_contention.sql` (DEV uniquement à ce stade)
- `supabase/functions/market-data/index.ts` (Edge Function DEV uniquement)
- `supabase/tests/portfolio_validation.sql`
- `supabase/tests/market_data_cache.sql`
- `atelier/CLOUD-PORTFOLIO-MIGRATION.md`
- [Supabase — Event Triggers](https://supabase.com/docs/guides/database/postgres/event-triggers)
- [Supabase — Password security](https://supabase.com/docs/guides/auth/password-security)
- Pull Request : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7
