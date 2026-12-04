# Quickstart: Back-office web, second lot

## Préparer la base des sessions (local)

1. Serveur PostgreSQL du dépôt (`127.0.0.1:5433`, conteneur `cashless-platform-pg17`).
2. Créer la base et le rôle (une fois) : `npm run db:create -w @cashless/back-office` (base `cashless_bo`, rôle
   `cashless_bo_app`, mot de passe local `cashless_bo_app_local`).
3. Appliquer les migrations : `npm run db:migrate -w @cashless/back-office` (URL propriétaire
   `BO_SESSION_DATABASE_OWNER_URL`).
4. Variables du back-office : `BO_SESSION_DATABASE_URL=postgres://cashless_bo_app:…@127.0.0.1:5433/cashless_bo`,
   `BO_SESSION_KEYS=k1:<32 octets base64>` (`openssl rand -base64 32`).

## Jouer chaque famille

| Famille | Personne | Parcours |
|---|---|---|
| Décision | A crée une demande (réintégration d'un bracelet), B la décide | Demandes → détail → approuver / refuser avec note ; A ne voit pas les boutons |
| Terminaux | `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` | Terminaux → fiche → suspendre, réactiver, révoquer (motif) |
| Bracelets | `SUPERVISOR` | Bracelets → fiche → liste noire, perte, récupération, réintégration |
| Identification | `ORGANIZER_ADMIN` | Recherche → portefeuille → identifier ; révoquer avec motif |
| Configuration | `ORGANIZER_ADMIN` | Configuration → modifier un réglage → aperçu → publier |
| PSP | `OPERATOR_ADMIN` | Organisateur → PSP → nouveau brouillon → demander l'activation |
| Relevé | `ORGANIZER_ADMIN` | Finances → relevé → importer un CSV → rattacher une ligne |

Authentification récente : attendre plus de 5 min après la connexion, lancer une écriture : une fenêtre redemande le
mot de passe, puis l'action aboutit sans ressaisie.

## Tests

- `npm test -w @cashless/back-office` (Jest ; magasin en mémoire).
- `BO_SESSION_TEST_DATABASE_URL=… npm test -w @cashless/back-office -- session/pg` (intégration du magasin).
- `npm run e2e -w @cashless/back-office` (Playwright, Keycloak et API réels).
