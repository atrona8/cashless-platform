# Notes d'architecture : mission back-office-web-01M8W82D

> État : **plan finalisé le 02/12/2026**, non implémenté. Source : `plan.md`, `research.md` R-01 à R-11.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, nouveau) : Next.js 15, React 19, Tailwind 4, shadcn copiés sans Radix,
  @tanstack/react-query 5, axios 1 ; `openid-client` 6 ; relais côté serveur (BFF), sessions en mémoire.
- **Keycloak** (`tools/keycloak`, nouveau) : Keycloak 26 auto-hébergé, royaume `cashless`, client confidentiel
  `cashless-back-office`, audience `cashless-api` ; mode développement pour la démonstration.
- **Données de démo** (`tools/demo-data/seed-staff.ts`, nouveau) : `app_user` + `role_assignment` liés aux sujets
  Keycloak fixes.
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

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (Next.js, déjà dessiné) et nouveau conteneur
externe « Serveur d'identité (Keycloak) » ; table « Décisions notables ».

## Nécessaire pour cette mission ? Oui : nouveau conteneur applicatif et serveur d'identité réel (confirmé par le porteur le 02/12/2026).
## Complet ? Oui pour le plan ; versions exactes et résultats d'audit des dépendances à ajouter au lot du socle (confirmé par le porteur le 02/12/2026).
## Validé par : le porteur, le 02/12/2026 (nécessaires et complets pour le plan).
