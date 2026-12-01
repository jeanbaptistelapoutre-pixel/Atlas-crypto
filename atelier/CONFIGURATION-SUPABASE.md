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

Preview disponible pour revue visuelle (déploiement `dpl_E2dKfTb4ZmV21CLqG28RTjA1EUUK`, commit `5c8bf1522bc26efa3ff3e64734d907188578482c`, état READY) :

`https://atlas-crypto-98h5ksnsv-jeanbaptistelapoutre-6483.vercel.app/atelier/`

Les contrôles HTTP sur cette version confirment :
- `/api/atelier-config` : HTTP 200, uniquement `url` et `publishableKey`, URL du projet Supabase DEV exact et clé au format Publishable ;
- `/atelier/`, `/atelier/js/app.js` et `/atelier/atelier.css` : HTTP 200 ;
- HTML/JS/CSS présents pour le point Spot, le graphique interactif, les comparaisons facultatives et la répartition multicolore.

**Limite importante :** cette Preview est au commit `5c8bf...` et précède le correctif d'isolation des sessions cloud arrivé ensuite sur la branche. Elle peut servir à observer le graphique et le cercle, mais ne doit pas servir à valider le changement de compte, la sauvegarde en vol ou l'état final de livraison.

Le déploiement exact du HEAD courant de la branche n'est pas encore disponible. Les demandes manuelles de déploiement ont reçu HTTP 402 : limite gratuite Vercel `api-deployments-free-per-day` atteinte (plus de 100 déploiements API dans la journée ; Vercel indiquait de réessayer après 24 heures). Ne pas modifier le plan ou les paramètres de l'équipe sans décision du propriétaire.

Le code, les tests et la PR restent disponibles sur la branche de développement. Cette version ajoute :
- un instantané Spot issu exactement de la même valorisation que le tableau de bord, relié à la dernière clôture UTC par un trait en pointillés ;
- un tooltip horodaté qui indique la même valeur totale que le tableau de bord et le P&L depuis le capital initial ; l'instantané signale explicitement les cours en cache ;
- les séries de comparaison BTC/ETH, elles aussi prolongées par un instantané Spot lorsqu'elles sont activées ;
- un export CSV du track record qui distingue capital initial, clôtures UTC et instantané Spot ;
- une palette de couleurs distinctes pour USDC et les huit actifs ;
- une répartition interactive : survol, toucher, clic et clavier mettent en évidence une portion et affichent quantité, valeur et poids.

Les contrôles automatisés du HEAD applicatif de la PR #18 réussissent : **125 tests Node.js, 0 échec** et **6 tests Deno Edge, 0 échec** ; la syntaxe JavaScript, `deno check` et `git diff --check` passent également (GitHub Actions quality gate #433 sur le code `0d7790be6a76eff7452cb662ea2469cc43e0ebf1`). Les tests couvrent les en-têtes de réponse reconstruite, le repli sur un horodatage cache serveur vérifié et le rejet des horodatages intrajournaliers dans les caches historiques et le moteur de performance. La migration de l'ancienne clé locale est désormais sérialisée par le verrou exclusif inter-onglets `navigator.locks` : les clés et le propriétaire sont relus après acquisition du verrou, puis une seule copie par compte peut être créée. Deux tests reproduisent deux onglets réclamant simultanément la même sauvegarde et un changement de compte pendant qu'une demande attend le verrou. Si le navigateur ne fournit pas ce mécanisme, un marqueur de quarantaine persistant bloque toute attribution automatique ultérieure, même après passage à un navigateur compatible ; la clé historique reste intacte et sa récupération automatique est désactivée. Les tests couvrent également stockage local corrompu ou inaccessible, suppression locale partielle, marqueur account-scoped, quota plein et échec de nettoyage après suppression cloud.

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

Onze migrations sont désormais versionnées sur la branche de développement. Les trois premières créent le profil et le portefeuille cloud ; les migrations 4 et 5 renforcent la validation comptable ; les migrations 6 à 8 ajoutent le cache et le verrou de marché ; la migration 9 ajoute un marqueur de suppression cloud persistant ; les migrations 10 et 11 renforcent la durée du verrou partagé et la validation des horodatages comptables. Les migrations 4 à 11 ont été appliquées uniquement sur DEV :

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

9. `supabase/migrations/20261130220000_persist_portfolio_deletion_tombstones.sql` — DEV uniquement
   - ajoute `deleted_at` à `public.user_portfolios` ;
   - remplace la suppression physique par un marqueur cloud versionné, commun à tous les appareils du compte ;
   - remplace le payload supprimé par un objet minimal sans journal ni position, afin de ne pas conserver l'ancienne comptabilité dans le tombstone ;
   - fait renvoyer à `get_my_portfolio` un état `deleted` sans payload ; une sauvegarde explicite réactive la ligne via le contrôle de version ;
   - empêche la réimportation d'une ancienne copie locale après une fermeture d'onglet, une réponse HTTP perdue ou une reconnexion depuis un autre appareil.

10. `supabase/migrations/20261130221312_extend_market_data_upstream_lease.sql` — DEV uniquement
   - porte la durée maximale du bail partagé de marché à 45 secondes, avec un plafond serveur explicite ;
   - laisse le verrou global et les causes de contention `lease_busy`, `spacing` et `cooldown` inchangés ;
   - donne aux rafraîchissements historiques le temps de terminer leur lecture amont bornée et leur écriture de cache avant qu'un autre appel puisse reprendre le bail ;
   - conserve le backoff HTTP 418/429 et les privilèges `service_role` uniquement.

11. `supabase/migrations/20261130221524_reject_future_portfolio_timestamps.sql` — DEV uniquement
   - rend le validateur comptable `private.validate_portfolio_payload(jsonb)` `STABLE`, conformément à ses dépendances PostgreSQL ;
   - refuse les dates de création de portefeuille et les transactions situées à plus de cinq minutes dans le futur par rapport à l'heure de la transaction SQL ;
   - conserve le modèle RPC-only, le `search_path` vide et l'inaccessibilité du validateur aux rôles navigateur.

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

Les migrations six à huit ajoutent un cache partagé et un état de réservation amont dans `private`. Les quatre RPC `market_data_cache_read`, `market_data_cache_write`, `market_data_acquire_upstream_slot` et `market_data_release_upstream_slot` sont des points d'entrée réservés à `service_role` ; `anon` et `authenticated` n'ont ni USAGE sur `private`, ni EXECUTE sur ces RPC. La fonction Edge `market-data` authentifie l'utilisateur, utilise la clé serveur uniquement côté Edge et passe par ces RPC. Le navigateur n'accède jamais directement aux tables privées.

Ces trois migrations et la fonction Edge `market-data` sont DEV uniquement. Production conserve ses trois migrations initiales et n'a ni ces tables, ni ces RPC, ni cette fonction Edge tant qu'une livraison distincte n'a pas été revue et approuvée.

Les vérifications de privilèges confirment que anon ne peut pas exécuter ces RPC et que les rôles navigateur n'ont pas de droit SQL SELECT direct sur user_portfolios. Le rôle authenticated peut appeler les RPC, ce qui explique l'avertissement Security Advisor associé aux fonctions SECURITY DEFINER.

La migration 9 conserve une ligne minimale après suppression : elle ne contient plus l'ancien payload, mais son numéro de version et son horodatage empêchent un autre appareil de considérer le compte comme vierge. Le client reconnaît cet état, efface sa copie locale si possible et n'importe jamais une copie locale en présence du tombstone. Si le nettoyage local échoue, l'avertissement de la synchronisation cloud est également affiché dans l'interface sans bloquer l'accès au portefeuille en ligne. Une nouvelle création explicite met à jour la ligne avec la version attendue et réinitialise `deleted_at`.

### Historique des migrations — séparation DEV / Production

Les trois premières migrations restent communes aux deux projets. Les migrations 4 à 11 sont volontairement appliquées uniquement sur DEV à ce stade :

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
| 20261130220000 | persist_portfolio_deletion_tombstones | **appliquée et testée** | **non appliquée** |
| 20261130221312 | extend_market_data_upstream_lease | **appliquée et testée** | **non appliquée** |
| 20261130221524 | reject_future_portfolio_timestamps | **appliquée et testée** | **non appliquée** |

Le contrôle Supabase `list_migrations` effectué le 30 novembre confirme onze versions dans DEV et trois dans Production. Cet écart est intentionnel : il permet de valider l'intégrité comptable, l'infrastructure de marché, la suppression cloud fiable et les nouvelles bornes temporelles sans modifier la base Production.

La migration `20261130163811` a été exécutée sur DEV via l'outil de migration Supabase, puis `20261130165535` a corrigé sa volatilité déclarée en `STABLE`. Le script SQL `supabase/tests/portfolio_validation.sql` a ensuite été exécuté sans erreur :
- cas valides : portefeuille vide, achat, portefeuille historique sans `feeBps` sur les transactions et vente partielle ;
- cas invalides rejetés : cash, notionnel, frais, taux de frais, identifiants dupliqués, ordre ou dates incohérents, actif non autorisé, vente excessive, quantité et coût de position incohérents, actif supplémentaire, P&L, frais cumulés et version de schéma inconnue ;
- test d'intégration de la RPC réelle : refus d'une sauvegarde incohérente, création en version 1, rejet d'une version obsolète, mise à jour en version 2, suppression tombstone en version 3, lecture du marqueur sans payload, vérification que le payload comptable a été nettoyé, puis réactivation explicite en version 4 ;
- répétition d'une suppression avec l'ancienne version après une réponse potentiellement perdue : le serveur confirme le tombstone existant sans l'incrémenter à nouveau ;
- suppression d'un compte sans ligne cloud préalable : création d'un tombstone partagé en version 1, puis réactivation explicite en version 2 ;
- refus d'un `createdAt` ou d'un horodatage de transaction situé en 2099, tout en conservant une tolérance de cinq minutes pour un léger décalage d'horloge ;
- vérification des données existantes DEV : 2 portefeuilles valides sur 2, 0 invalide, 9 transactions au total.

Le test d'intégration utilise deux clés temporaires dédiées (`validation-rpc-test-20261130` et `empty-delete-test-20261130`) dans une transaction `BEGIN/ROLLBACK`. Le contrôle SQL après exécution confirme qu'aucune ligne de test ni tombstone de test ne subsiste, que les 2 portefeuilles existants et leurs 9 transactions sont inchangés et qu'aucun payload actif existant n'est invalide. Les marqueurs de suppression sont exclus du comptage des journaux actifs. Le script contrôle aussi les privilèges, la volatilité `STABLE`, les horodatages futurs, l'inaccessibilité du schéma `private` aux rôles navigateur et la persistance du tombstone.

Ne pas rejouer les anciennes migrations ni lancer `migration repair` pour aligner artificiellement les historiques. Ne pas appliquer les migrations 4 à 11 en Production dans le cadre de cette branche. Toute livraison Production fera l'objet d'une décision distincte, après revue du diff, validation fonctionnelle sur Preview DEV et contrôle des prérequis.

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
- Supabase DEV : Edge Function `market-data`, **version 15 ACTIVE**, `verify_jwt=true`. Le code actif a été comparé au fichier `supabase/functions/market-data/index.ts` de la branche et correspond exactement, octet pour octet (34 098 caractères ; SHA-256 `98bda994610c004bb9ff97bc7099f3a068dc099fe5d293fe53028e5819ffc572`). Le délai d'expiration couvre la lecture complète du corps HTTP et les en-têtes de transport périmés sont supprimés lors de la reconstruction de la réponse ; les horodatages futurs des éléments ticker du cache sont ramenés à l'horodatage serveur vérifié ; les caches d'historique n'acceptent que des clôtures UTC complètes horodatées exactement à 23:59:59.999 ; les rafraîchissements historiques utilisent un bail partagé de 45 secondes. La même règle de clôture UTC est appliquée dans le cache local et dans le moteur de performance. La fonction conserve le double contrôle du cache après acquisition, la validation stricte des prix, la réparation des trous de clôtures UTC, l'expiration adaptative des caches incomplets et les réponses HTTP 503 contrôlées pour les vraies pannes RPC. Aucune Edge Function de marché n'est déployée en Production.
- PR #18 : ouverte en brouillon contre `main`, sans fusion. Elle contient le proxy/cache de marché, les benchmarks facultatifs, le point Spot exact, le graphique interactif, la répartition des actifs multicolore et sélectionnable, ainsi que l'isolation des opérations cloud entre sessions de comptes.
- CI GitHub Actions #324 (PR) et #325 (push) sur le HEAD `2b3613aa9675abc6d884496df9ff8a8e2e316578` : succès ; **115 tests Node.js, 0 échec**, `deno check` Edge, **4 tests Deno Edge, 0 échec**, syntaxe JavaScript et `git diff --check` validés.
- Test unitaire ajouté : le point Spot du graphique doit reprendre exactement `totalValueMicro` de `valuePortfolio` ; les valorisations incomplètes, nulles ou horodatées de façon invalide ne produisent aucun point.
- Le calcul des benchmarks BTC/ETH est indépendant : une clôture manquante sur ETH n'efface plus un point BTC valide, et inversement. Lorsque plusieurs comparaisons sont activées, les statistiques Atlas restent calculées sur les dates UTC communes avec les séries sélectionnées.
- Les demandes d'actualisation forcée des cours et de l'historique ne sont plus perdues lorsqu'une actualisation est déjà en cours : une demande forcée est mise en file et exécutée après l'opération courante.
- Le navigateur refuse maintenant des cours Spot sans horodatage serveur vérifiable ; il ne fabrique plus un timestamp local qui ferait passer des données anciennes pour fraîches. Les cours périmés en cache ne rendent plus les achats/ventes simulés exécutables, même si leur timestamp reste inférieur à deux minutes.
- L'Edge Function identifie les erreurs RPC/cache par un type dédié, valide le format et les dates des entrées en cache ticker/historique, et renvoie un HTTP 503 contrôlé pour les pannes de cache au lieu de les convertir en erreurs d'historique invalides.
- Le track record distingue désormais les clôtures UTC des instantanés Spot. Le tooltip courant reprend exactement la valeur du tableau de bord et son évolution depuis le capital initial ; si les cours sont en cache, cela est signalé. Le cache d'historique détecte les clôtures initiales et intermédiaires manquantes, retente leur récupération après un délai contrôlé et réduit son TTL autour de la prochaine clôture UTC pour éviter de conserver trop longtemps une série incomplète.
- Le CSV du track record inclut une ligne d'instantané Spot typée et les valeurs des benchmarks Spot, sans inventer de clôtures intermédiaires.
- Les contrôles structurels HTML/CSS/JS de la répartition confirment une palette dédiée et des commandes accessibles au survol, au toucher, au clic et au clavier ; la recette visuelle réelle reste à valider sur Preview.
- Migrations DEV/Production : DEV possède onze migrations ; Production conserve trois migrations. Les migrations 4 à 11, dont le cache de marché, le tombstone de suppression, le bail de 45 secondes et la validation des dates futures, sont appliquées uniquement sur DEV.
- Diagnostic des captures utilisateur : les huit tickers Spot s'affichent correctement ; l'historique répond avec le message de contention. Les logs Edge montrent des appels authentifiés qui prennent environ 1,2 à 2,1 secondes. Le premier mécanisme d'attente ne sondait que pendant environ 800 ms, ce qui était trop court lorsque les appels ticker/history se chevauchaient. Le dernier état SQL contrôlé ne présentait ni bail actif, ni cooldown, et le dernier statut amont était HTTP 200 : aucun indice d'un blocage 418/429 pendant cette observation.
- Correctif : la RPC `market_data_acquire_upstream_slot` expose maintenant la raison de contention. La fonction Edge attend jusqu'à 5 secondes pour un bail ou un intervalle normal, mais retourne immédiatement en cas de cooldown 418/429.
- Tests SQL `supabase/tests/market_data_cache.sql` : succès dans une transaction annulée ; les cas couvrent `lease_busy`, `spacing` et `cooldown`. Les droits restent réservés à `service_role`, les rôles navigateur n'ont pas accès au schéma privé et aucune donnée de cache de test n'est conservée.
- Les trois scripts SQL `portfolio_security.sql`, `portfolio_validation.sql` et `market_data_cache.sql` ont été exécutés sur DEV : succès dans des transactions annulées. La validation comptable couvre les tombstones et les horodatages futurs ; le test du verrou confirme la limite de 45 secondes. Après les tests, les deux portefeuilles cloud existants restent présents et valides (0 payload actif invalide), trois entrées réelles de cache et une ligne de verrou subsistent, le verrou est libéré et aucun résidu de test n'a été conservé.
- Test SQL `supabase/tests/portfolio_security.sql` exécuté sur DEV dans une transaction annulée : RLS activé sur `user_portfolios`, aucun droit direct SELECT/INSERT/UPDATE/DELETE accordé à `anon`, `authenticated` ou `service_role`, schéma `private` non accessible aux rôles navigateur, et trois RPC de portefeuille vérifiées comme `SECURITY DEFINER` avec `search_path=""`, `auth.uid()`, filtre par `user_id` et exécution réservée aux utilisateurs authentifiés.
- L'avertissement Supabase `auth_leaked_password_protection` reste ouvert sur DEV et Production. La protection des mots de passe compromis est un réglage Auth du projet, pas une migration SQL ; elle n'a pas été modifiée automatiquement. Il faudra l'activer et la tester sur DEV avant d'envisager la même politique en Production.
- Le contrôle SQL en lecture seule sur Production confirme également RLS activé sur `user_portfolios`, aucun droit direct SELECT/INSERT/UPDATE/DELETE accordé à `anon` ou `authenticated`, et les trois RPC account-scoped en `SECURITY DEFINER` avec `search_path=""`, `auth.uid()` et référence à `user_id`. Aucun SQL de modification n'a été exécuté sur Production.
- Le test `api-config.test.js` vérifie la route `/api/atelier-config` : seules l'URL de projet et la clé Publishable peuvent sortir ; les clés service/secret ne sont jamais renvoyées ; le marqueur d'environnement doit correspondre au déploiement ; les réponses sont `no-store`.
- Le stockage cloud est lié à un état de session immuable : client Supabase, identifiant, version et file de sauvegarde sont capturés par compte. Une réponse tardive de l'ancien compte ne peut pas appliquer sa copie locale après un changement de session ; une sauvegarde déjà envoyée reste adressée à son client initial et ne peut pas écraser la copie locale du compte suivant. Deux tests de concurrence reproduisent l'initialisation croisée et la sauvegarde en vol pendant un changement de compte.
- Avertissement Supabase `authenticated_security_definer_function_executable` : les trois RPC de portefeuille sont volontairement exécutables par `authenticated` pour permettre la sauvegarde cloud. Leur identité appelante, leur filtrage par utilisateur, leur `search_path` vide et l'absence de droits directs sur la table ont été vérifiés par le test SQL ; ne pas révoquer ces droits sans remplacer ce mécanisme.
- GitHub Actions, exécution #123 sur le commit `2e71f8e04182db1172d344f257249d608a5d61c1` : succès ; 84 tests JavaScript, 0 échec ; syntaxe JavaScript, `deno check supabase/functions/market-data/index.ts` et `git diff --check` validés.
- Les variables Vercel Preview `ATLAS_SUPABASE_URL`, `ATLAS_SUPABASE_PUBLISHABLE_KEY` et `ATLAS_SUPABASE_ENV=development` sont ciblées explicitement sur la branche `feat/market-data-edge-cache`. Aucune variable Production n'a été modifiée.
- La capture utilisateur du 30 novembre montre maintenant le track record chargé avec deux clôtures complètes et les séries Atlas, BTC et ETH. Le premier blocage de contention n'est donc plus visible sur ce parcours. La recette du nouveau mode graphique (courbe Atlas seule, comparateurs optionnels et tooltip) reste à confirmer sur la Preview la plus récente.

La migration de validation comptable est versionnée dans la PR #16 et appliquée uniquement sur DEV. Production conserve ses trois migrations initiales. Aucun schéma, aucune fonction RPC, aucune donnée utilisateur et aucune variable Supabase/Vercel Production n'ont été modifiés par ces migrations.

La CI valide les tests automatisés ; elle ne remplace pas une recette manuelle exhaustive de tous les scénarios du portefeuille Spot.

## 6. Étapes restantes avant ouverture publique

Les PR #7, #8, #9, #10, #13, #14 et #12 sont fusionnées. Les priorités restantes portent désormais sur l'intégrité des données, la robustesse du portefeuille, l'architecture de marché et la préparation à l'ouverture publique.

Priorités de consolidation :

1. **Validation comptable côté serveur sur DEV — terminée** : les migrations `20261130163811` et `20261130165535` sont appliquées ; la fonction interne est `STABLE`, son accès est interdit aux rôles navigateur, et les tests SQL positifs/négatifs ainsi que l'intégration de la RPC réussissent. Les portefeuilles existants sont valides et le parcours utilisateur sur Preview est confirmé. La migration Production reste une décision et une opération distinctes.
2. **Effectuer le contrôle final de lecture du portefeuille Production après la livraison du 30 novembre** : connexion au compte existant, chargement des positions et de l'historique, sans achat, vente, suppression ni import destructif.
3. **Poursuivre l'audit ciblé du portefeuille Spot** : données absentes ou périmées, cas limites de frais et quantités, expiration de session, erreurs réseau/Supabase, accessibilité clavier, responsive et messages d'erreur. Ne pas répéter les recettes déjà documentées sans motif technique.
4. **Terminer la recette visuelle et la validation pré-production** : le point Spot reprend exactement la valorisation du tableau de bord ; les cours sans timestamp vérifiable sont rejetés ; BTC et ETH sont indépendants ; les demandes forcées d'actualisation sont mises en file sans perte ; les erreurs RPC/cache sont typées ; les caches corrompus sont reconstruits comme des cache misses ; les requêtes simultanées réutilisent le résultat du cache après acquisition du verrou. Le donut multicolore est interactif. Les **125 tests Node.js**, les **6 tests Deno Edge**, les vérifications de types et les tests SQL cache/sécurité/portefeuille réussissent. L'Edge Function version 15 est déployée sur DEV. Le stockage local distingue données corrompues et stockage inaccessible : un navigateur qui bloque `localStorage` peut toujours créer/utiliser le portefeuille cloud, avec avertissement. La suppression cloud utilise désormais un tombstone versionné côté Supabase, commun à tous les appareils du compte, complété par un marqueur local par compte ; une ancienne copie locale ne peut plus ressusciter le portefeuille supprimé. Il reste à publier une Preview quand le quota Vercel le permettra, puis vérifier les interactions souris/tactiles/clavier, la persistance, le cache chaud, la concurrence et les scénarios réels multi-utilisateurs. Le seul avertissement Auth restant identifié est la protection contre les mots de passe compromis, désactivée sur DEV et Production. La documentation Supabase indique que cette option est disponible sur Pro et supérieur ; elle se configure dans Dashboard → Authentication → Settings → Password Security. Confirmer l'éligibilité du projet avant de la planifier. Le code Production reste inchangé tant que cette recette n'est pas terminée.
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
- `supabase/migrations/20261130220000_persist_portfolio_deletion_tombstones.sql` (DEV uniquement à ce stade)
- `supabase/migrations/20261130221312_extend_market_data_upstream_lease.sql` (DEV uniquement à ce stade)
- `supabase/migrations/20261130221524_reject_future_portfolio_timestamps.sql` (DEV uniquement à ce stade)
- `supabase/functions/market-data/index.ts` (Edge Function DEV uniquement)
- `supabase/tests/portfolio_validation.sql` (validation comptable, tombstone, suppression idempotente et réactivation)
- `supabase/tests/market_data_cache.sql`
- `atelier/CLOUD-PORTFOLIO-MIGRATION.md`
- [Supabase — Event Triggers](https://supabase.com/docs/guides/database/postgres/event-triggers)
- [Supabase — Password security](https://supabase.com/docs/guides/auth/password-security)
- Pull Request de travail : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/18
