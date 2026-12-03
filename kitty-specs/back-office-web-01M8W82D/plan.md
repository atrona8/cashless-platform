# Implementation Plan: Back-office web, premier lot

**Branch**: `feat/back-office-web` | **Date**: 2026-12-02 | **Spec**: `kitty-specs/back-office-web-01M8W82D/spec.md`
**Input**: Mission specification from `kitty-specs/back-office-web-01M8W82D/spec.md`

## Summary

Application web du personnel, construite dans `apps/back-office`, en lecture d'abord, pour la démonstration du vendredi
04/12/2026 sur l'API partagée : connexion Keycloak, menus selon `getStaffProfile` et les `x-roles` du contrat, écrans
événements, ventes, anomalies (avec le classement, seule écriture), recherche, terminaux et modèles de téléphone,
demandes à deux personnes, et **comptabilité et finances de l'événement en lecture** (US8, FR-014, besoin du directeur).

Approche : Next.js 15 en **relais côté serveur** (BFF). Le navigateur ne parle qu'au back-office ; le back-office garde
la session (jetons Keycloak) côté serveur, pose un cookie de session opaque `HttpOnly`, et relaie vers l'API `/v1` une
**liste fermée** d'opérations du contrat en ajoutant le jeton. Toutes les routes utilisées sont déjà servies : aucun
changement de contrat (C-001).

Décisions du plan (Decision Moments) :
- `01M8W8BV58D68BYM1B1D5T8HGT` : relais côté serveur Next.js, session en cookie `HttpOnly`, connexion par
  `openid-client` (dépendance nouvelle acceptée).
- `01M8W8C2SEYH7A03GQFFYFYDZF` : Jest et Testing Library pour les écrans, Playwright pour le parcours de démonstration
  (dépendances de développement acceptées).
- `01M8W8VJHBDM710GEQCHR6H8DS` : finances en lecture dès vendredi (relevé par partie, soldes restants, sessions de
  caisse, droits à versement, versements, export comptable) ; aucune écriture.

## Technical Context

**Language/Version**: TypeScript 5.9.3, Node.js 22 (moteur du dépôt `>=22 <23`)
**Primary Dependencies**: Next.js 15 (App Router), React 19, Tailwind CSS 4, composants shadcn/ui copiés sans Radix,
@tanstack/react-query 5, axios 1 (pile ADR-78, `docs/08-pile-logicielle.md` §2) ; `openid-client` 6 (accepté au plan) ;
types de l'API depuis `@cashless/contracts` (`packages/contracts/generated/openapi.ts`)
**Storage**: aucun stockage propre ; sessions du personnel en mémoire du processus serveur du back-office (une instance
pour la démonstration, voir R-04)
**Testing**: Jest 30 + @swc/jest + Testing Library (jsdom) pour les écrans et le relais ; Playwright pour le parcours de
démonstration contre Keycloak et l'API réels
**Target Platform**: navigateurs de bureau récents (Chrome, Firefox, Safari) ; serveur Node.js 22
**Project Type**: web (application Next.js dans le monorepo, à côté de `apps/api`)
**Performance Goals**: 95 % des écrans de liste en moins de 2 s sur l'API partagée (NFR-003)
**Constraints**: aucun jeton dans le navigateur (NFR-001) ; le serveur seul juge des droits (NFR-002) ; contrat
inchangé (C-001) ; aucun faux en production (C-003) ; textes en français et anglais (NFR-004)
**Scale/Scope**: une dizaine de personnes du personnel en démonstration ; 17 écrans environ ; 2 langues

## Charter Check

Aucune charte Spec Kitty (`.kittify/charter/charter.yaml` absent) : section sautée. Les règles normatives du projet
s'appliquent à la place et sont tenues :

| Règle | Où elle est tenue |
|---|---|
| `CLAUDE.md` règle 1 (aucun écart de sécurité en silence) | Aucun écart affaiblissant prévu. Écarts qui **renforcent** : liste fermée d'opérations relayées, pas de CORS côté API (R-05) |
| `CLAUDE.md` règle 2 (aucun faux en production) | Garde de démarrage du back-office + test (IC-08, R-08) |
| `CLAUDE.md` règle 4 (relecture humaine) | Fichiers à faire relire par une personne : `apps/back-office/src/server/auth/**`, `apps/back-office/src/server/session/**`, `apps/back-office/src/app/api/bff/**`, `tools/keycloak/realm-cashless.json` |
| C-001 contrat inchangé | Seulement des opérations servies (liste dans `contracts/bff-operations.md`) |
| C-002 pile fixée | Dépendances de §2 de la pile + `openid-client` et outils de test acceptés ; shadcn sans Radix, `cn()` local (R-06) |
| C-004 types générés | Types importés de `@cashless/contracts` ; carte des rôles générée depuis `x-roles` (R-07) |

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-web-01M8W82D/
├── plan.md              # ce fichier
├── research.md          # phase 0
├── data-model.md        # phase 1 : modèle côté back-office (session, profil, vues)
├── quickstart.md        # phase 1 : lancer Keycloak, le back-office, le parcours de démo
├── contracts/
│   ├── bff-operations.md   # opérations relayées, rôles, écrans
│   └── session.md          # cookie, connexion, déconnexion, expiration
└── tasks.md             # phase 2 (/spec-kitty.tasks)
```

### Source Code (repository root)

```
apps/back-office/
├── package.json              # @cashless/back-office (ajouté aux workspaces)
├── next.config.ts
├── jest.config.cjs           # preset du dépôt (jest.preset.cjs) + jsdom
├── playwright.config.ts
├── scripts/gen-operation-roles.mjs   # x-roles → src/generated/operation-roles.ts
├── src/
│   ├── app/
│   │   ├── [locale]/(staff)/…        # écrans (événements, ventes, anomalies, recherche,
│   │   │                             #  terminaux, modèles, demandes, finances)
│   │   ├── [locale]/login, no-access, logout
│   │   ├── auth/callback/route.ts    # retour OIDC
│   │   └── api/bff/[operation]/route.ts   # relais, liste fermée
│   ├── server/
│   │   ├── auth/            # openid-client : découverte, PKCE, state, nonce, rafraîchissement, fin de session
│   │   ├── session/         # magasin de sessions, cookie
│   │   ├── api-client.ts    # appel /v1 avec le jeton, problem+json
│   │   └── config.ts        # variables d'environnement + garde de production
│   ├── lib/                 # rôles → menus, formats (UV, FCFA, fuseau), erreurs → messages
│   ├── i18n/fr.json, en.json
│   ├── components/ui/       # shadcn copiés, sans Radix
│   └── generated/operation-roles.ts
└── test/ (unit, screens) et e2e/ (Playwright)

tools/keycloak/
├── docker-compose.yml       # Keycloak 26, mode dev, port 8180
└── realm-cashless.json      # royaume, client confidentiel, audience cashless-api, personnes de démo

tools/demo-data/seed-staff.ts   # app_user + role_assignment liés aux sujets Keycloak
```

**Structure Decision**: une application `apps/back-office` dans les workspaces npm du dépôt ; Keycloak et ses personnes
de démo sous `tools/keycloak` ; le lien personnes Keycloak ↔ `app_user` dans `tools/demo-data`.

## Complexity Tracking

Sans objet (aucune charte, aucune violation à justifier).

## Implementation Concern Map

> Les préoccupations ne sont pas des lots. `/spec-kitty.tasks` les traduit en lots.

### IC-01 — Socle de l'application

- **Purpose**: créer `apps/back-office` (Next.js 15, Tailwind 4, Jest, Playwright) dans les workspaces, avec la carte
  des rôles générée depuis `x-roles`.
- **Relevant requirements**: C-002, C-004
- **Affected surfaces**: `package.json` (racine, workspaces), `apps/back-office/**`, `package-lock.json`
- **Sequencing/depends-on**: none
- **Risks**: versions exactes figées et contrôle de la chaîne d'approvisionnement (R-09) ; Jest du dépôt lourd en RAM.

### IC-02 — Connexion et session côté serveur

- **Purpose**: flux code + PKCE avec `openid-client`, session opaque en cookie `HttpOnly`, rafraîchissement,
  expiration avec retour à l'écran visé, déconnexion locale et Keycloak.
- **Relevant requirements**: FR-001, FR-004, NFR-001, C-003
- **Affected surfaces**: `apps/back-office/src/server/auth/**`, `src/server/session/**`, `src/app/auth/**`,
  `src/server/config.ts`
- **Sequencing/depends-on**: IC-01
- **Risks**: sécurité (relecture humaine) ; cohérence de `iss` entre Keycloak, back-office et API.

### IC-03 — Keycloak et personnel de démonstration

- **Purpose**: Keycloak auto-hébergé (royaume `cashless`, client `cashless-back-office`, audience `cashless-api`),
  personnes de démo par profil, liées à `app_user` ; API partagée redéployée avec `OIDC_*` pointant sur Keycloak.
- **Relevant requirements**: FR-001, NFR-005, SC-004
- **Affected surfaces**: `tools/keycloak/**`, `tools/demo-data/seed-staff.ts`, `exports/cashless-api` (réglages de
  démarrage, sans arrêter l'API partagée par `pkill`)
- **Sequencing/depends-on**: none (parallèle à IC-01)
- **Risks**: l'API partagée sert aussi d'autres équipes ; redéploiement avec A et B à coordonner.

### IC-04 — Relais vers l'API

- **Purpose**: route `api/bff/[operation]` qui n'accepte que les opérations de `contracts/bff-operations.md`, ajoute
  le jeton, `Idempotency-Key` pour le classement, relaie `problem+json`, `Retry-After` et les CSV.
- **Relevant requirements**: NFR-001, NFR-002, FR-011, C-001
- **Affected surfaces**: `src/app/api/bff/**`, `src/server/api-client.ts`
- **Sequencing/depends-on**: IC-02
- **Risks**: une opération oubliée hors liste bloque un écran ; une opération en trop élargirait la surface.

### IC-05 — Coquille : profil, menus, langues, erreurs, formats

- **Purpose**: charger `getStaffProfile`, construire les menus depuis les rôles et la carte `x-roles`, écran « aucun
  accès », sélecteur FR/EN, messages par `code`, montants UV/FCFA, dates dans le fuseau de l'événement.
- **Relevant requirements**: FR-002, FR-003, FR-011, FR-012, FR-013, NFR-004
- **Affected surfaces**: `src/lib/**`, `src/i18n/**`, `src/app/[locale]/layout.tsx`, `src/components/**`
- **Sequencing/depends-on**: IC-01 (IC-04 pour les données réelles)
- **Risks**: une clé de texte manquante dans une langue (test NFR-004).

### IC-06 — Écrans d'exploitation

- **Purpose**: événements (liste, détail, configuration), ventes (pages successives, détail), anomalies (liste,
  classement), recherche (bracelet, portefeuille, numéro), terminaux et modèles, demandes à deux personnes.
- **Relevant requirements**: FR-005 à FR-010, US2 à US7
- **Affected surfaces**: `src/app/[locale]/(staff)/{events,sales,anomalies,search,devices,phone-models,approvals}/**`
- **Sequencing/depends-on**: IC-04, IC-05
- **Risks**: volume d'écrans pour vendredi ; découper par profil dans les lots.

### IC-07 — Comptabilité et finances de l'événement

- **Purpose**: relevé par partie, soldes restants, sessions de caisse, droits à versement, versements, rapprochement
  en lecture, téléchargements CSV (relevé, soldes, export comptable).
- **Relevant requirements**: FR-014, US8, FR-013
- **Affected surfaces**: `src/app/[locale]/(staff)/events/[eventId]/finance/**`
- **Sequencing/depends-on**: IC-04, IC-05
- **Risks**: `party_id` à choisir pour `MERCHANT` ; `ledger_id` lu sur l'événement ; un rôle sans droit doit voir
  « accès refusé ».

### IC-08 — Parcours de démonstration et garde de production

- **Purpose**: test Playwright du parcours (deux profils, FR et EN) sur Keycloak et l'API réels ; test que le
  back-office refuse de démarrer en production avec une configuration de test.
- **Relevant requirements**: NFR-005, SC-001 à SC-004, C-003, NFR-002
- **Affected surfaces**: `apps/back-office/e2e/**`, `src/server/config.ts`, test de garde
- **Sequencing/depends-on**: IC-03, IC-06, IC-07
- **Risks**: dépend de la disponibilité de l'API partagée le 04/12.
