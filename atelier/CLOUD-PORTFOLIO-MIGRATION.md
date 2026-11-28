# Sauvegarde cloud du portefeuille — Atelier Atlas

Cette migration complète l'authentification et la table `profiles`.

## Avant de l'exécuter

- Vérifier que `20261128230000_profiles.sql` a déjà été exécutée.
- Conserver une sauvegarde JSON du portefeuille actuel.
- Exécuter le contenu de `supabase/migrations/20261128232000_portfolio_cloud.sql` dans **Supabase → SQL Editor → New query**.

## Ce qu'elle installe

- Une table privée `user_portfolios`, liée à `auth.users`.
- Trois fonctions RPC : `get_my_portfolio`, `save_my_portfolio` et `delete_my_portfolio`.
- Des contrôles côté base sur le format général du document, le nombre maximum de transactions et la taille du document.
- Des accès réservés au rôle `authenticated`.
- Des fonctions exécutées avec `auth.uid()` pour identifier le propriétaire, sans accepter un identifiant utilisateur fourni par le navigateur.
- Un contrôle de version optimiste : une écriture basée sur une ancienne version est refusée.

Le navigateur ne reçoit aucun droit SQL direct sur la table. Les fonctions filtrent explicitement sur l'identifiant du compte connecté.

## Migration des données existantes

À la première connexion après exécution de cette migration :
- si aucun portefeuille cloud n'existe pour le compte et qu'une ancienne sauvegarde locale est présente, Atelier la transfère automatiquement ;
- si un portefeuille cloud existe déjà, il remplace la copie locale de secours de ce compte ;
- si aucun des deux n'existe, l'onboarding propose de créer un portefeuille.

Les clés locales sont désormais isolées par identifiant de compte. La première connexion transfère l'ancienne clé locale non associée à un compte vers le premier compte connecté sur ce navigateur.

## Test à effectuer

1. Exécuter la migration SQL.
2. Ouvrir Atelier dans le même navigateur et se connecter.
3. Vérifier que le portefeuille sauvegardé apparaît, avec son historique.
4. Créer un petit achat simulé puis actualiser la page : le nouvel état doit rester présent.
5. Ouvrir Atelier dans un autre navigateur ou une fenêtre privée, se connecter au même compte et vérifier que le même portefeuille est chargé.
6. Ne supprimer aucune sauvegarde JSON tant que ces tests ne sont pas terminés.

La Preview reste indépendante de la production. Le portefeuille est fictif ; aucune transaction n'est envoyée à un exchange.
