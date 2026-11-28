# Configuration Supabase — Atelier Atlas

Dernière vérification : 28 novembre 2026.

Ce document distingue l'environnement de développement actuellement utilisé par la Preview et les travaux nécessaires avant toute publication publique.

## 1. Environnement de développement déjà configuré

Projet Supabase : `atelier-atlas-dev`

- Région : West EU / Paris (`eu-west-3`).
- Project URL : `https://clddyqyewsimspmizlnc.supabase.co`.
- Le client utilise uniquement une clé Publishable `sb_publishable_...`, prévue pour être exposée dans le navigateur.
- Aucun mot de passe PostgreSQL, aucune clé `sb_secret_...` et aucune clé `service_role` ne doivent être stockés dans le dépôt ou le code client.

La configuration actuelle se trouve dans `atelier/js/supabase-config.js`. Elle pointe explicitement vers le projet **de développement** ci-dessus.

## 2. Configuration Preview déjà effectuée

Dans Supabase → Authentication → URL Configuration, cette URL de redirection Preview a été autorisée :

`https://atlas-crypto-git-feature-atelier-auth-jeanbaptistelapoutre-6483.vercel.app/atelier/`

La confirmation d'adresse e-mail a été testée. Un compte a été créé, son e-mail confirmé, puis une connexion a été effectuée avec succès.

L'application construit `emailRedirectTo` à partir de l'URL active. Chaque nouvel alias Preview devra donc être ajouté aux Redirect URLs si l'alias change.

## 3. Migrations déjà exécutées dans le projet de développement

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

Le second script a été corrigé avant exécution ; Supabase a confirmé `Success`.

## 4. Vérifications déjà réalisées sur la Preview

- Création de compte, confirmation e-mail, connexion et déconnexion.
- Création automatique du profil.
- Migration du portefeuille local existant vers Supabase.
- Présence de l'enregistrement dans `user_portfolios`.
- Achat Spot simulé, actualisation de la page et conservation de la transaction.
- Connexion depuis un second navigateur avec le même compte et récupération du même portefeuille.
- Sauvegarde JSON de secours exportée et conservée par le propriétaire du projet.

La copie cloud est la référence lorsqu'elle existe. La copie locale est isolée par identifiant utilisateur et sert de secours.

## 5. Point bloquant avant la production

**Ne pas fusionner la Pull Request #7 en l'état.**

Le fichier `atelier/js/supabase-config.js` contient actuellement l'URL et la clé Publishable du projet **atelier-atlas-dev**. Si cette branche était fusionnée telle quelle, la version de production utiliserait elle aussi le projet Supabase de développement.

Le projet Vercel ne possède actuellement aucune variable d'environnement de configuration Supabase. Il faut donc mettre en place une séparation explicite des configurations Preview et Production avant la fusion.

Approche recommandée :

1. Créer un projet Supabase distinct pour la production, par exemple `atelier-atlas-prod`, dans une région européenne.
2. Préparer une configuration Supabase propre à chaque cible de déploiement : Preview → projet dev ; Production → projet prod. Ne jamais exposer une clé secrète ; seule une clé Publishable est côté navigateur.
3. Appliquer les deux migrations SQL au projet de production, dans l'ordre, et vérifier les droits/RLS.
4. Configurer dans le projet Supabase de production l'URL de site `https://atlas-crypto-three.vercel.app` et les Redirect URLs nécessaires.
5. Tester l'inscription, confirmation e-mail, connexion, récupération de mot de passe, lecture/écriture et suppression avec un compte de test de production.
6. Confirmer le fonctionnement de la Preview de développement après séparation, puis seulement envisager la fusion.

Tant que cette séparation n'est pas réalisée, la Preview demeure reliée au projet de développement et la production doit rester inchangée.

## 6. Sécurité — règles à conserver

- Ne jamais placer une clé `sb_secret_...` ou `service_role` dans le JavaScript client, le dépôt ou une variable publique `VITE_...`.
- Ne jamais désactiver RLS sur une table contenant des données utilisateurs.
- Les fonctions RPC doivent continuer à dériver le propriétaire de `auth.uid()`, jamais d'un identifiant transmis par le navigateur.
- Les droits SQL directs des rôles `anon` et `authenticated` sur `user_portfolios` doivent rester révoqués.
- Toute nouvelle table utilisateur doit avoir une politique d'accès minimale et une migration versionnée.
- Garder une sauvegarde JSON tant que la synchronisation et l'accès multi-appareil n'ont pas été durablement validés.

## 7. Références

- `supabase/migrations/20261128230000_profiles.sql`
- `supabase/migrations/20261128232000_portfolio_cloud.sql`
- `atelier/CLOUD-PORTFOLIO-MIGRATION.md`
- `atelier/js/supabase-config.js`
- Pull Request : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7
