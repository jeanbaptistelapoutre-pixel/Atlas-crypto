# Configuration Supabase — Atelier Atlas

Ce dossier configure l'authentification du projet Supabase de développement.

## Paramètres déjà intégrés

- Project URL: `https://clddyqyewsimspmizlnc.supabase.co`
- Client key: clé `sb_publishable_...` uniquement.
- Aucun mot de passe de base de données ou secret Supabase n'est stocké dans le dépôt.

La clé Publishable est destinée à être exposée dans une application web. Elle ne remplace jamais les règles de sécurité RLS.

## Configuration à effectuer dans le tableau de bord

1. Dans Supabase, ouvrir **Authentication → URL Configuration**.
2. Ajouter cette Preview Vercel dans **Redirect URLs** : `https://atlas-crypto-git-feature-atelier-auth-jeanbaptistelapoutre-6483.vercel.app/atelier/`.
3. Ajouter aussi `http://localhost:3000/atelier/` aux Redirect URLs pour les tests locaux si nécessaire.
4. Laisser la confirmation d'adresse e-mail activée avant l'ouverture publique.
5. Dans **Authentication → Providers → Email**, vérifier que le fournisseur Email est actif.

La valeur `emailRedirectTo` est construite à partir de l'URL actuelle de l'application. Supabase doit autoriser cette URL dans sa liste de redirections.

## Synchronisation du portefeuille — migration complémentaire

Exécuter ensuite le contenu de `supabase/migrations/20261128232000_portfolio_cloud.sql` dans **SQL Editor → New query**. Cette seconde migration crée la table privée `user_portfolios` et les fonctions `get_my_portfolio`, `save_my_portfolio` et `delete_my_portfolio`. Les opérations sont limitées à l'utilisateur connecté et les écritures utilisent un numéro de version pour détecter les modifications concurrentes. La table n'accorde pas d'accès direct aux rôles navigateur : les lectures et écritures passent par les fonctions vérifiant `auth.uid()`.

## Migration SQL

Ouvrir **SQL Editor → New query**, copier le contenu de :

`supabase/migrations/20261128230000_profiles.sql`

Puis exécuter la requête. Elle crée une table de profil minimale, active RLS, n'autorise que la lecture et la modification du profil propre à l'utilisateur, et crée automatiquement un profil à l'inscription.

Ne pas activer l'accès automatique de toutes les nouvelles tables à la Data API. Chaque future table doit recevoir des droits minimaux et des politiques RLS spécifiques.

## Portée de cette première étape

Cette intégration ajoute la création de compte, la connexion, la confirmation e-mail, la récupération du mot de passe et la déconnexion. Le portefeuille reste encore stocké localement dans le navigateur à ce stade : la migration de ses transactions et de ses soldes vers PostgreSQL sera une étape distincte, après validation des comptes.

## Sécurité

- Ne jamais ajouter une clé `sb_secret_...` ou `service_role` au dépôt, au navigateur ou à une variable `VITE_`.
- Ne jamais désactiver RLS sur les futures tables utilisateur.
- La clé Publishable est publique, mais les données doivent rester protégées par les politiques RLS.


## Sauvegarde du portefeuille dans le compte

- À la première connexion après cette migration, si le compte n'a pas encore de portefeuille cloud, le portefeuille local existant est transféré automatiquement vers le compte connecté.
- Si une sauvegarde cloud existe déjà, elle devient la référence et remplace la copie locale de secours de cet utilisateur.
- Les copies locales sont isolées par identifiant d'utilisateur pour éviter de réutiliser le portefeuille d'un autre compte sur le même navigateur.
- Chaque enregistrement cloud augmente un numéro de version. Si deux appareils modifient le même portefeuille, la seconde écriture est refusée au lieu d'écraser silencieusement la première ; il faut recharger pour récupérer la version distante.
- Exporter régulièrement une sauvegarde JSON reste recommandé.


## Migration cloud du portefeuille

Après validation de l'inscription et de la connexion, exécuter aussi `supabase/migrations/20261128232000_portfolio_cloud.sql` dans le SQL Editor. La sauvegarde JSON faite avant migration doit être conservée jusqu'à validation du chargement et de la sauvegarde depuis un second navigateur.
