# Implementation Plan: Back-office web, second lot : écritures à deux personnes

**Branch**: `feat/back-office-ecritures` | **Date**: 2026-12-04 | **Spec**: `kitty-specs/back-office-ecritures-01M90MS5/spec.md`
**Input**: Mission specification from `kitty-specs/back-office-ecritures-01M90MS5/spec.md`

## Summary

Le back-office (`apps/back-office`, mission 14) gagne les écritures du personnel sur les routes déjà servies par
l'API : décision des demandes à deux personnes, terminaux et bracelets, identification d'un festivalier, versions de
configuration et configurations PSP, import de relevé et rapprochement. Avant d'ouvrir ces écritures, le socle de
sécurité est resserré : sessions en base PostgreSQL dédiée (jetons chiffrés au repos), durée absolue de 12 h,
authentification récente (moins de 5 min) exigée par le relais pour toute écriture, plafond de 20 connexions en cours
par adresse, CSP stricte à nonce.

L'architecture du premier lot est gardée : le navigateur ne parle qu'au back-office ; le relais côté serveur (BFF)
ajoute le jeton et relaie une **liste fermée** d'opérations du contrat ; l'API reste seule juge des droits.

Décisions du porteur :
- Specify (04/12/2026) : ordre du lot (`01M90MSTYX2CGBGG298G9KVPPZ`), reconnexion récente avant toute écriture
  (`01M90MWYEHYSG9KRMH9JJEY2AE`), session de 12 h et 20 connexions par adresse (`01M90PSFKBSPRA8BS3D7ZCYXT5`), table
  de configuration préremplie avec aperçu des différences (`01M90Q4FF3ENKWZZ2F6RVTRH48`).
- Plan (04/12/2026) : sessions en PostgreSQL, base dédiée au back-office, rôle dédié, jetons chiffrés au repos ;
  dépendance `pg` 8.23.1 accordée (`01M90QNNDJ1AVH3Q8KJVSPC990`). Synthèse technique confirmée par le porteur.

## Technical Context

**Language/Version**: TypeScript 5.9.3, Node.js 22 (moteur du dépôt `>=22 <23`)
**Primary Dependencies**: pile de la mission 14 (Next.js 15.5.29, React 19, Tailwind 4, @tanstack/react-query 5,
axios 1, openid-client 6.9.1) ; **ajout** : `pg` 8.23.1 et `@types/pg` 8.23.1 dans `apps/back-office` (versions déjà
résolues dans `package-lock.json` par `apps/api` ; décision `01M90QNNDJ1AVH3Q8KJVSPC990`) ; chiffrement par
`node:crypto` (AES-256-GCM), sans dépendance.
**Storage**: base PostgreSQL `cashless_bo` sur le serveur existant (17+), rôle `cashless_bo_app` (SELECT, INSERT,
UPDATE, DELETE sur deux tables, aucun droit sur les bases du grand livre) ; tables `staff_session` et `pending_login`
(`data-model.md`).
**Testing**: Jest 30 + Testing Library (écrans, relais, sessions avec un double en mémoire du magasin) ; tests
d'intégration du magasin PostgreSQL sur une base jetable (`cashless_bo_test`) ; Playwright pour le parcours de
démonstration contre Keycloak et l'API réels.
**Target Platform**: navigateurs de bureau récents ; serveur Node.js 22, une ou plusieurs instances.
**Project Type**: web (application Next.js dans le monorepo).
**Performance Goals**: 95 % des écritures affichent leur résultat en moins de 2 s hors reconnexion (NFR-005) ;
lecture de session : une requête indexée par appel du relais.
**Constraints**: aucun jeton dans le navigateur (NFR-001) ; l'API seule juge des droits (NFR-002) ; écriture refusée
par le relais si l'authentification a plus de 5 min (NFR-003) ; contrat inchangé (C-001) ; aucun faux en production
(C-003) ; textes en français et anglais (NFR-004).
**Scale/Scope**: une dizaine à quelques centaines de personnes du personnel ; 27 opérations relayées en plus
(liste fermée portée de 24 à 51) ; 6 écrans ou panneaux d'action nouveaux.

## Charter Check

Aucune charte Spec Kitty (`.kittify/charter/charter.yaml` absent) : section sautée. Règles normatives du projet :

| Règle | Où elle est tenue |
|---|---|
| `CLAUDE.md` règle 1 (aucun écart de sécurité en silence) | Aucun écart affaiblissant prévu. Renforcements : authentification récente, sessions chiffrées, plafond par adresse, CSP à nonce |
| `CLAUDE.md` règle 2 (aucun faux en production) | Démarrage refusé en production sans clé de chiffrement des sessions ni URL de base de sessions ; magasin en mémoire refusé en production ; tests (IC-01) |
| `CLAUDE.md` règle 3 (dette nommée) | ADR-310 levé (sessions partagées) ; ADR-312 points 1 et 2 levés ; point 3 (`id_token_hint`) reste nommé tant que le serveur d'identité de production n'est pas choisi (ADR-311) ; ADR à écrire au WP de clôture : ADR-317 (sessions en base, authentification récente) |
| `CLAUDE.md` règle 4 (relecture humaine) | Fichiers à faire relire : `apps/back-office/src/server/session/**`, `apps/back-office/src/server/auth/**`, `apps/back-office/src/middleware.ts`, `apps/back-office/src/app/api/bff/**`, `apps/back-office/db/**` |
| C-001 contrat inchangé | Seulement des opérations servies (`contracts/bff-operations.md`) |
| C-002 pile fixée | Seule dépendance ajoutée : `pg` 8.23.1 (accordée) |
| C-006 types générés | Types de `@cashless/contracts` ; carte des rôles par `npm run gen:roles` |

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-ecritures-01M90MS5/
├── spec.md
├── plan.md              # ce fichier
├── research.md          # décisions techniques (R-01 à R-09)
├── data-model.md        # tables de sessions, états des objets écrits
├── quickstart.md        # démarrer, jouer chaque famille d'écritures
├── contracts/
│   ├── bff-operations.md   # opérations ajoutées à la liste fermée
│   └── session.md          # session, authentification récente, CSP
└── tasks/               # créé par /spec-kitty.tasks
```

### Source Code (repository root)

```
apps/back-office/
├── db/
│   ├── migrations/001_sessions.sql     # tables staff_session, pending_login (propriétaire)
│   └── grants.sql                      # droits de cashless_bo_app (rejoué après les migrations)
├── scripts/db-migrate.mjs              # applique db/ avec l'URL propriétaire (npm run db:migrate)
├── scripts/db-create.mjs               # crée la base cashless_bo et le rôle en local (npm run db:create)
├── src/
│   ├── middleware.ts                   # nonce CSP par requête
│   ├── server/
│   │   ├── session/{store.ts,pg-store.ts,memory-store.ts,crypto.ts,cookie.ts}
│   │   ├── auth/{reauth.ts,pending-login.ts,client-ip.ts,…}
│   │   └── bff/{operations.ts,validate.ts,write-guard.ts}
│   ├── app/auth/{reauth,callback,logout}/route.ts
│   ├── app/api/bff/[operation]/route.ts
│   └── features/{approvals,devices,media,kyc,config,psp,statements}/…
└── test/…
```

**Structure Decision**: tout reste dans `apps/back-office` ; la base `cashless_bo` est séparée des bases du grand
livre (aucun droit croisé). Aucune modification de `apps/api` ni de `packages/contracts`.

## Complexity Tracking

Aucune violation à justifier.

## Implementation Concern Map

### IC-01 — Sessions en base PostgreSQL, chiffrées, à durée absolue

- **Purpose**: lever ADR-310 et ADR-312 point 1 : sessions et connexions en cours partagées entre instances, durables
  au redémarrage, jetons chiffrés au repos, durée absolue de 12 h.
- **Relevant requirements**: FR-012, FR-014, NFR-001, NFR-006, C-003
- **Affected surfaces**: `apps/back-office/src/server/session/**`, `apps/back-office/db/**`,
  `apps/back-office/scripts/db-migrate.mjs`, `apps/back-office/src/server/config.ts`, appels de `getSessionStore()`
  (devenus asynchrones : `auth/access-token.ts`, `auth/require-session.ts`, routes `auth/*`, relais), `package.json`
- **Sequencing/depends-on**: none
- **Risks**: passage synchrone → asynchrone de tous les appelants ; clé de chiffrement absente en production (refus de
  démarrage, testé) ; Jest sans base : double en mémoire du même contrat de magasin, tests d'intégration séparés.

### IC-02 — Plafond des connexions en cours par adresse

- **Purpose**: lever ADR-312 point 2 : 20 connexions en cours au plus par adresse, sans éviction des autres adresses.
- **Relevant requirements**: FR-013
- **Affected surfaces**: `src/server/auth/pending-login.ts`, `src/server/auth/client-ip.ts`, `src/app/[locale]/login/route.ts`,
  configuration `BO_TRUSTED_PROXY_HOPS`
- **Sequencing/depends-on**: IC-01 (table `pending_login`)
- **Risks**: adresse falsifiable par `X-Forwarded-For` si le proxy est mal déclaré : défaut « aucun proxy cru ».

### IC-03 — Authentification récente avant toute écriture

- **Purpose**: exiger une authentification de moins de 5 min pour toute écriture relayée, avec réauthentification
  dans une fenêtre et reprise de l'action sans ressaisie.
- **Relevant requirements**: FR-011, FR-017, NFR-001, NFR-003
- **Affected surfaces**: `src/server/bff/write-guard.ts`, relais `app/api/bff/[operation]/route.ts`,
  `app/auth/reauth/route.ts`, `app/auth/callback/route.ts` (vérification de `auth_time` et du même `sub`),
  composant client `useWrite` (fenêtre de réauthentification, nouvel envoi avec la même clé d'idempotence)
- **Sequencing/depends-on**: IC-01
- **Risks**: fenêtre bloquée par le navigateur (ouverte sur le geste de la personne ; repli : bouton « se
  réauthentifier ») ; `auth_time` absent du jeton (refus, jamais d'acceptation par défaut).

### IC-04 — CSP stricte à nonce

- **Purpose**: aucune page n'exécute de script qui ne vient pas du back-office (défense en profondeur contre le XSS).
- **Relevant requirements**: FR-015
- **Affected surfaces**: `src/middleware.ts`, `next.config.ts`, `app/layout.tsx`
- **Sequencing/depends-on**: none
- **Risks**: Next.js en développement a besoin de `unsafe-eval` (seulement hors production, testé) ; toutes les pages
  deviennent dynamiques (acceptable : contenu par personne).

### IC-05 — Relais : écritures et liste fermée étendue

- **Purpose**: ajouter à la liste fermée les opérations des cinq familles, avec clé d'idempotence obligatoire sur
  chaque écriture et corps CSV borné pour l'import du relevé.
- **Relevant requirements**: FR-016, FR-017, C-001, NFR-002
- **Affected surfaces**: `src/server/bff/operations.ts`, `src/server/bff/validate.ts`, relais, carte des rôles générée
- **Sequencing/depends-on**: IC-03
- **Risks**: élargir la liste fermée au-delà du besoin (liste exacte dans `contracts/bff-operations.md`, testée).

### IC-06 — Décision des demandes à deux personnes

- **Purpose**: approuver ou refuser une demande (note obligatoire au refus), sans proposer la décision à son auteur.
- **Relevant requirements**: FR-001, FR-002, FR-003
- **Affected surfaces**: `src/features/approvals/**`, messages FR et EN
- **Sequencing/depends-on**: IC-03, IC-05
- **Risks**: demande décidée ailleurs ou expirée : état rechargé et affiché.

### IC-07 — Terminaux et bracelets

- **Purpose**: suspendre, réactiver, révoquer un terminal ; liste noire, perte, récupération, demande de
  réintégration d'un bracelet.
- **Relevant requirements**: FR-004, FR-005
- **Affected surfaces**: `src/features/devices/**`, `src/features/media/**` (liste et fiche des bracelets)
- **Sequencing/depends-on**: IC-05
- **Risks**: révocation définitive : confirmation explicite et motif.

### IC-08 — Identification d'un festivalier

- **Purpose**: enregistrer et révoquer une identification.
- **Relevant requirements**: FR-006
- **Affected surfaces**: `src/features/kyc/**`, fiche portefeuille ou client (recherche du premier lot)
- **Sequencing/depends-on**: IC-05
- **Risks**: données personnelles : jamais stockées par le back-office, jamais journalisées.

### IC-09 — Configuration et configurations PSP

- **Purpose**: publier une version de configuration (plateforme, prestataire, organisateur) depuis une table
  préremplie avec aperçu des différences ; créer une configuration PSP et demander son changement de statut.
- **Relevant requirements**: FR-007, FR-008, FR-009
- **Affected surfaces**: `src/features/config/**`, `src/features/psp/**`
- **Sequencing/depends-on**: IC-05
- **Risks**: contenu complet du niveau (pas un différentiel) : une clé oubliée est retirée, l'aperçu le montre ;
  `409` d'écriture concurrente : rechargement sans écraser.

### IC-10 — Relevé et rapprochement

- **Purpose**: importer un relevé CSV, voir ses lignes, rattacher une ligne à une transaction ou à une anomalie.
- **Relevant requirements**: FR-010
- **Affected surfaces**: `src/features/statements/**`, relais (corps `text/csv`, 1 Mio au plus)
- **Sequencing/depends-on**: IC-05
- **Risks**: fichier volumineux ou mal formé : refus du relais au-delà de 1 Mio, refus de l'API ligne par ligne affiché.

### IC-11 — Textes, démonstration, consignation

- **Purpose**: textes FR et EN complets, parcours Playwright des cinq familles, données de démonstration, ADR-317 et
  levée de ADR-310 et ADR-312 dans `docs/`, mise à jour de `docs/08-pile-logicielle.md` (`pg` au back-office).
- **Relevant requirements**: FR-018, NFR-004, NFR-005, SC-001 à SC-005
- **Affected surfaces**: `src/**/messages.*.json`, `apps/back-office/e2e/**`, `docs/DECISIONS_ADR.md`,
  `docs/POINTS_OUVERTS.md`, `docs/08-pile-logicielle.md`
- **Sequencing/depends-on**: IC-06 à IC-10
- **Risks**: données de démo insuffisantes pour une famille (bracelets, relevé) : semer par l'API, jamais en base à la
  main.
