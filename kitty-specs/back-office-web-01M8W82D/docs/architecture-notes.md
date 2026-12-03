# Notes d'architecture : mission back-office-web-01M8W82D

> État : **acceptée (`61e7a99b`) et fusionnée sur `feat/back-office-web` (`6ad347c7`) le 03/12/2026, dans `main` par la PR #36 (`4eb9f247`) le 03/12/2026 ; revue post-fusion : conforme avec réserves** (9 lots approuvés le 03/12/2026). Sources : `plan.md`, `research.md` R-01 à R-11, code de la lane `i` (`apps/back-office/`), `docs/passation-bo/note-equipes.md`.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, nouveau) : Next.js 15, React 19, Tailwind 4, shadcn copiés sans Radix,
  @tanstack/react-query 5, axios 1 ; `openid-client` 6 ; relais côté serveur (BFF), sessions en mémoire.
- **Keycloak** (`tools/keycloak`, nouveau) : Keycloak 26 auto-hébergé, royaume `cashless`, client confidentiel
  `cashless-back-office`, audience `cashless-api` ; mode développement pour la démonstration.
- **Données de démo** (`tools/demo-data/seed-staff.ts`, nouveau) : `app_user` + `role_assignment` liés aux sujets
  Keycloak fixes ; `seed-backoffice-demo.ts` ajouté (non prévu au plan) pour compléter les données de l'API partagée.
- **Réalisé** : relais en liste fermée de 24 opérations (`/api/bff/[operation]`), cookie opaque `__Host-bo_sid`, garde de production (configuration `http` ou faux refusés au démarrage, testée), 16 pages dont les finances de l'événement.
- **API centrale** : inchangée ; redéployée avec `OIDC_ISSUER`/`OIDC_JWKS_URI` de Keycloak. Contrat inchangé.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Relais côté serveur, jetons jamais dans le navigateur (DM `01M8W8BV58D68BYM1B1D5T8HGT`) | NFR-001 | jetons en mémoire du navigateur ; cookie chiffré portant les jetons (> 4 Ko, non révocable) |
| Liste fermée d'opérations relayées (renforcement consigné, R-05) | surface réduite ; pas de CORS sur l'API | relais générique `/v1/*` |
| Sessions en mémoire, une instance | démonstration ; aucune dépendance (Redis écarté par ADR-78) | Redis ; magasin partagé à choisir avant la production (dette à consigner) |
| Carte des rôles générée depuis `x-roles` | C-004 ; le serveur reste seul juge | rôles recopiés à la main |
| shadcn sans Radix, i18n maison | C-002, aucune dépendance de plus | Radix, `next-intl` |
| Jest + Testing Library, Playwright (DM `01M8W8C2SEYH7A03GQFFYFYDZF`) | écrans et parcours de démonstration réels | Jest seul |
| Finances en lecture au premier lot (DM `01M8W8VJHBDM710GEQCHR6H8DS`) | besoin du directeur | après les missions F et G |

Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`) : `apps/back-office/src/server/auth/**`,
`src/server/session/**`, `src/app/api/bff/**`, `tools/keycloak/realm-cashless.json`.

## Écarts plan/implémentation (review du 03/12/2026)

| Écart | Effet | Suite |
|---|---|---|
| Solde de clôture non servi par l'API | relevé sans solde de clôture | OP-N234, laissé tel quel (porteur, 03/12) |
| `isLocale` exporté d'un module client (WP05) : 500 sur `/fr` en `next start` | corrigé après approbation, `cf869343` | constaté par le parcours de WP09 |
| Chrome au lieu du Chromium de Playwright (macOS 13) | `BO_E2E_CHANNEL=chrome` | note aux équipes |
| 403 au classement : profil relu ; fichier vide parasite retiré | `72cff828`, `d1c067ee` (orchestrateur) | clos |
| Sessions en mémoire, Keycloak de démonstration, limites de connexion | limites d'exploitation, aucun affaiblissement de règle | OP-N230, N231, N232 (N230 et N231 bloquent la production) |
| Trous des données de démo ; champ du numéro non vidé si format invalide | démonstration | OP-N233, OP-N235 |

Aucun écart de sécurité ouvert. Fichiers à faire relire par une personne : `src/server/auth/**`, `src/server/session/**`, `src/app/api/bff/**`, `src/server/bff/**`, `src/server/api-client.ts`, `tools/keycloak/realm-cashless.json`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (Next.js, déjà dessiné) et nouveau conteneur
externe « Serveur d'identité (Keycloak) » ; table « Décisions notables ».

## Nécessaire pour cette mission ? Oui, recalé à la review (03/12/2026) : nouveau conteneur applicatif et serveur d'identité réel ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui, recalé à la review (03/12/2026) : écarts listés ; versions des dépendances dans `docs/08-pile-logicielle.md` (modifié dans la lane `i`) ; proposition de l'Agent, à confirmer par le porteur.
## Validé par : le porteur, le 02/12/2026 pour le plan ; review du 03/12/2026 en attente de confirmation du porteur.
