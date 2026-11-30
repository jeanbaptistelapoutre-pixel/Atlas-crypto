# Configuration Supabase — Atelier Atlas

Dernière mise à jour : 30 novembre 2026. Les contrôles Supabase en lecture seule ci-dessous datent du 29 novembre 2026, sauf mention contraire.

## État confirmé

La PR #15 de synchronisation documentaire a été fusionnée le 30 novembre 2026. Après deux commits de nettoyage (ajout puis retrait d'un fichier de migration DEV qui n'aurait pas dû viser `main`), le HEAD actuel est `c2c5004a03464d451d2d1cf67fc8e08aa600709f`. La comparaison du contenu de `main` avant/après nettoyage ne signale aucun fichier modifié ; le fichier temporaire n'existe plus sur `main`. Le déploiement Vercel Production `dpl_v888KpBiy5ytDAj98VS8g85NAUGi` est `READY`. Les routes `/`, `/atelier/` et `/api/atelier-config` ont répondu HTTP 200 ; l'API renvoie le projet Supabase Production et sa clé Publishable officielle.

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

Cinq migrations sont désormais versionnées dans la branche de validation ; les deux dernières concernent le renforcement comptable et la quatrième ainsi que la cinquième ont été appliquées uniquement sur DEV :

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

Le script de tests SQL associé est `supabase/tests/portfolio_validation.sql`. Il vérifie des portefeuilles valides, des altérations comptables, la volatilité `STABLE`, l'inaccessibilité du schéma `private` aux rôles navigateur et la persistance RPC, puis contrôle que les portefeuilles DEV déjà présents passent le nouveau validateur.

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

La nouvelle migration n'est pas encore appliquée en Production. La fonction `save_my_portfolio` de Production conserve donc sa version précédente jusqu'à une livraison SQL Production distincte et validée.

Les vérifications de privilèges confirment que anon ne peut pas exécuter ces RPC et que les rôles navigateur n'ont pas de droit SQL SELECT direct sur user_portfolios. Le rôle authenticated peut appeler les RPC, ce qui explique l'avertissement Security Advisor associé aux fonctions SECURITY DEFINER.

### Historique des migrations — séparation DEV / Production

Les trois premières migrations restent communes aux deux projets. Les quatrième et cinquième sont volontairement appliquées uniquement sur DEV à ce stade :

| Version | Nom | atelier-atlas-dev | atelier-atlas-prod |
|---|---|---|---|
| 20261128230000 | profiles | appliquée | appliquée |
| 20261128232000 | portfolio_cloud | appliquée | appliquée |
| 20261129001000 | harden_rls_event_trigger_acl | appliquée | appliquée |
| 20261130163811 | harden_portfolio_accounting_validation | **appliquée et testée** | **non appliquée** |
| 20261130165535 | correct_portfolio_validator_volatility | **appliquée et testée** | **non appliquée** |

Le contrôle Supabase `list_migrations` effectué le 30 novembre confirme cinq versions dans DEV et trois dans Production. Cet écart est intentionnel : il permet de valider la nouvelle intégrité comptable sans modifier la base Production.

La migration `20261130163811` a été exécutée sur DEV via l'outil de migration Supabase, puis `20261130165535` a corrigé sa volatilité déclarée en `STABLE`. Le script SQL `supabase/tests/portfolio_validation.sql` a ensuite été exécuté sans erreur :
- cas valides : portefeuille vide, achat, portefeuille historique sans `feeBps` sur les transactions et vente partielle ;
- cas invalides rejetés : cash, notionnel, frais, taux de frais, identifiants dupliqués, ordre ou dates incohérents, actif non autorisé, vente excessive, quantité et coût de position incohérents, actif supplémentaire, P&L, frais cumulés et version de schéma inconnue ;
- test d'intégration de la RPC réelle : refus d'une sauvegarde incohérente, création valide en version 1, rejet d'une version obsolète, mise à jour valide en version 2, puis suppression du portefeuille temporaire ;
- vérification des données existantes DEV : 2 portefeuilles valides sur 2, 0 invalide, 9 transactions au total.

Le test d'intégration utilise une clé dédiée `validation-rpc-test-20261130`, crée puis supprime son propre portefeuille au sein du bloc de test. Le contrôle SQL réalisé après exécution confirme qu'aucune ligne de test ne subsiste et que les 2 portefeuilles existants et leurs 9 transactions sont inchangés. Le script contrôle désormais aussi que la fonction est `STABLE` et que les rôles `anon` et `authenticated` n'ont ni `USAGE` sur `private` ni `EXECUTE` sur le validateur.

Ne pas rejouer les trois anciennes migrations ni lancer `migration repair` pour aligner artificiellement les historiques. Ne pas appliquer les quatrième et cinquième migrations en Production dans le cadre de cette PR. Toute livraison Production fera l'objet d'une décision distincte, après revue du diff, validation fonctionnelle sur Preview DEV et contrôle des prérequis.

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

### Passerelle de données de marché — nouveau chantier

Branche de travail : `feat/atelier-market-data-gateway` (non fusionnée à cette mise à jour).

Deux routes publiques same-origin sont ajoutées :
- `GET /api/market/ticker` : récupère un batch fixe des huit paires USDC, nettoie les prix et les variations 24 h, puis applique `Vercel-CDN-Cache-Control: public, s-maxage=20, stale-while-revalidate=40`.
- `GET /api/market/klines?symbol=BTC` : accepte exclusivement un symbole de la liste autorisée, fixe côté serveur `interval=1d` et `limit=1000`, ne laisse pas le navigateur choisir une plage arbitraire et applique un cache CDN de 30 minutes avec une heure de stale-while-revalidate.

Le navigateur utilise ces deux routes same-origin ; il ne contacte plus directement `data-api.binance.vision`. Les réponses d'erreur sont `no-store`, les erreurs 418/429 et `Retry-After` sont propagées, les délais de requête sont bornés et les payloads sont filtrés avant d'être renvoyés au client. Les réponses réussies contiennent un horodatage `updatedAt` généré au moment de la récupération upstream et mis en cache avec les données ; les clients conservent cet instant d'origine au lieu d'afficher l'heure de lecture d'une réponse CDN HIT.

**Limite connue à ne pas masquer :** le cache CDN Vercel réduit les appels redondants mais son cache est régional. Il ne s'agit pas d'un compteur global distribué ou d'un token bucket commun à tous les points de présence. Aucun Redis/Vercel KV n'est installé pour ce chantier. Les réponses 418/429 seront surveillées ; une limitation globale dédiée ne sera ajoutée que si les mesures l'exigent.

Périmètre : aucun accès Supabase n'est requis par ces routes publiques ; aucune donnée de portefeuille ou donnée personnelle ne passe par le cache marché. Les migrations Supabase et les variables Production ne sont pas concernées.

### Vercel et qualité

- Production après nettoyage de `main` : commit `c2c5004a03464d451d2d1cf67fc8e08aa600709f`, déploiement `dpl_v888KpBiy5ytDAj98VS8g85NAUGi`, état `READY`. Le delta net de fichiers par rapport au HEAD précédent `ca7b49b...` est vide ; le fichier de migration DEV temporairement commité a été supprimé avant le déploiement final.
- Vérification post-nettoyage : `/`, `/atelier/` et `/api/atelier-config` répondent HTTP 200. La configuration Production correspond exactement au projet Supabase `atelier-atlas-prod` et à sa clé Publishable officielle.
- PR #9 : correctif de limitation des requêtes historiques Binance après HTTP 418/429, fusionné et déployé.
- PR #10 : récupération de l'interface après erreurs Supabase/réseau pendant la déconnexion, fusionnée et déployée.
- PR #13 : synchronisation documentaire après les correctifs Binance et Auth, fusionnée.
- PR #14 : initialisation cloud maintenue lorsque `localStorage` est bloqué, fusionnée et déployée.
- PR #12 : graphique de performance et maturité des données, fusionnée le 30 novembre 2026 par squash dans le commit `51307d0d1005e5fb7bfe2d25949d06bb1140268c`.
- PR #16 : validation comptable serveur, toujours ouverte et non fusionnée à cette mise à jour ; les deux migrations de cette PR sont appliquées uniquement sur DEV.
- CI PR #16, exécution #70 sur le HEAD `e9f1493338d8b71596ad3344628a4b892ac54d6c` : succès, 90 tests, 0 échec ; syntaxe JavaScript et `git diff --check` validés.
- Preview courante PR #16 : READY, `https://atlas-crypto-pqab2yaho-jeanbaptistelapoutre-6483.vercel.app/atelier/`. `/api/atelier-config` répond 200 et pointe vers le projet Supabase DEV.
- La Preview a également été testée par l'utilisateur : connexion, opération virtuelle, sauvegarde cloud et persistance après actualisation confirmées.

La migration de validation comptable est versionnée dans la PR #16 et appliquée uniquement sur DEV. Production conserve ses trois migrations initiales. Aucun schéma, aucune fonction RPC, aucune donnée utilisateur et aucune variable Supabase/Vercel Production n'ont été modifiés par ces migrations.

La CI valide les tests automatisés ; elle ne remplace pas une recette manuelle exhaustive de tous les scénarios du portefeuille Spot.

## 6. Étapes restantes avant ouverture publique

Les PR #7, #8, #9, #10, #13, #14 et #12 sont fusionnées. Les priorités restantes portent désormais sur l'intégrité des données, la robustesse du portefeuille, l'architecture de marché et la préparation à l'ouverture publique.

Priorités de consolidation :

1. **Validation comptable côté serveur sur DEV — terminée** : les migrations `20261130163811` et `20261130165535` sont appliquées ; la fonction interne est `STABLE`, son accès est interdit aux rôles navigateur, et les tests SQL positifs/négatifs ainsi que l'intégration de la RPC réussissent. Les portefeuilles existants sont valides et le parcours utilisateur sur Preview est confirmé. La migration Production reste une décision et une opération distinctes.
2. **Effectuer le contrôle final de lecture du portefeuille Production après la livraison du 30 novembre** : connexion au compte existant, chargement des positions et de l'historique, sans achat, vente, suppression ni import destructif.
3. **Poursuivre l'audit ciblé du portefeuille Spot** : données absentes ou périmées, cas limites de frais et quantités, expiration de session, erreurs réseau/Supabase, accessibilité clavier, responsive et messages d'erreur. Ne pas répéter les recettes déjà documentées sans motif technique.
4. **Terminer la passerelle marché côté serveur** sur `feat/atelier-market-data-gateway` : valider les routes ticker/klines, les règles de paramètres autorisés, les en-têtes de cache CDN, les réponses 418/429 et la recette fonctionnelle Preview avant fusion. Le cache régional réduit les appels redondants mais ne doit pas être présenté comme un limiteur global distribué ; mesurer les réponses d'upstream et décider ensuite si un token bucket partagé est nécessaire.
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
- `supabase/tests/portfolio_validation.sql`
- `atelier/CLOUD-PORTFOLIO-MIGRATION.md`
- [Supabase — Event Triggers](https://supabase.com/docs/guides/database/postgres/event-triggers)
- [Supabase — Password security](https://supabase.com/docs/guides/auth/password-security)
- Pull Request : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7
