# Implementation Plan: Back-office, refonte visuelle selon les maquettes PC v2

**Branch**: `feat/back-office-maquettes-v2` (base et cible) | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-maquettes-v2-01M95XY3/spec.md`

## Summary

Appliquer l'apparence des maquettes PC v2 au back-office Next.js existant, sans route ni opération nouvelle : jetons
de `tokens.json` dans le thème Tailwind v4, polices et icônes servies par l'application (CSP inchangée), composants de
`src/components/ui/` restylés et complétés (coque par profil, barre du haut, chiffres clés, onglets, état en mot coloré,
talon à deux signatures, piste des six étapes), formats alignés. La barre latérale découle d'une carte des 62 écrans
(fichier JSON versionné, aussi livré en Markdown pour le porteur). Un thème Keycloak (gabarits et CSS seulement) habille
les pages de connexion. Les captures Playwright de chaque écran servi sont posées à côté des PNG pour relecture humaine.

**Décisions de l'alignement (06/12/2026)** : DM-01M95YFCQF4GT7HV4JNT206NDE (CASHIER et PERSONALIZER : coque « Personnel »
minimale), DM-01M95YFKZ3Z4N4DEV480M5R7GM (thème livré dans `tools/keycloak`, appliqué au Keycloak partagé par le
porteur), DM-01M95YZD7V7GH6DYHFM21AKBNS (suffixe `FCFA`, ADR-275, plutôt que « F » des maquettes).

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19.1, Next.js 15.5 App Router (back-office existant) ; FreeMarker et
CSS pour le thème Keycloak 26.8.2
**Primary Dependencies**: aucune ajoutée (C-002). Existantes : Next.js, Tailwind CSS 4.3 (`@tailwindcss/postcss`),
TanStack Query, Testing Library, Playwright 1.65. Polices woff2 Public Sans et Outfit (OFL) et SVG Lucide (ISC) copiés
dans le dépôt depuis `docs/maquettes-backoffice-v2/`.
**Storage**: N/A (choix d'espace gardé dans `sessionStorage` du navigateur, affichage seulement)
**Testing**: Jest + Testing Library (`apps/back-office/test/ui/`, jsdom) ; test de la CSP existant inchangé ; test des
clés de traduction existant ; nouveau test de cohérence barre et carte ; Playwright `e2e/demo/captures.spec.ts` (API
partagée et Keycloak requis, lancé par l'orchestrateur ou le porteur) ; Keycloak local jetable pour le thème
**Target Platform**: navigateur d'ordinateur (Chrome, Firefox, Safari récents), 1440 × 900
**Project Type**: web (application `apps/back-office`, plus `tools/keycloak`)
**Performance Goals**: pas de régression perceptible ; polices par `next/font/local` (servies sous `/_next/static/media`,
hors redirections du middleware ; ni dossier `public/` ni changement du middleware), `display: swap`, 7 fichiers woff2
(112 ko au total), icônes en SVG inline (aucune requête)
**Constraints**: CSP inchangée (`style-src 'self' 'nonce-…'` : **aucun attribut `style` en ligne**, styles par classes ou
CSS) ; aucune route, aucune opération hors `openapi.yaml` ; relais, sessions, gardes non touchés ; tests existants
verts ; identifiants `#username`, `#password`, `#kc-login` gardés dans le thème (parcours e2e)
**Scale/Scope**: 22 pages servies, 62 écrans cartographiés, 6 coques (PLT, OPE, ORG, SUP, MCH, Personnel), 2 langues

## Charter Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Charte Spec Kitty absente (`.kittify/charter/charter.yaml` manquant) : contrôle remplacé par les règles du projet.

| Règle du projet | État |
|---|---|
| Sécurité, règle du 13/10/2026 (aucun écart qui affaiblit en silence) | Respectée : CSP, relais, sessions, gardes hors périmètre (C-004) ; thème limité aux gabarits (C-007) |
| Aucun faux en production | Sans objet : aucun faux introduit |
| Contrat stable (consigne du 05/11/2026) | Respectée : aucune opération ajoutée (C-001) |
| Pile (`docs/08-pile-logicielle.md`, ADR-78) | Respectée : aucune dépendance ajoutée |
| Priorité des sources (SPEC §0.3) | Une contradiction signalée et tranchée par le porteur (suffixe FCFA) |
| Relecture humaine des fichiers sensibles | Gabarits du thème Keycloak signalés au porteur |

Réévaluée après la phase 1 : aucun écart nouveau.

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-maquettes-v2-01M95XY3/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── screen-map.schema.json      # forme de la carte des écrans
│   └── keycloak-theme.md           # ce que le thème peut et ne peut pas changer
└── checklists/requirements.md
```

### Source Code (repository root)

```
apps/back-office/
├── src/app/fonts/                     # 7 woff2 + OFL.txt (copiés des maquettes), chargés par next/font/local
├── src/app/globals.css                # @theme : jetons et classes utilitaires de la coque
├── src/app/[locale]/(staff)/shell/    # shell.tsx réécrit : side-nav, space-switcher, top-bar, breadcrumb, event-switcher
├── src/components/ui/                 # button, card, table, input, banner restylés ; badge → status-word
│   ├── icon.tsx + icons/              # SVG Lucide recopiés (ISC), un composant par icône utilisée
│   ├── page-header.tsx, key-figures.tsx, tabs.tsx, key-value.tsx, list-row.tsx
│   ├── two-signature-stub.tsx         # talon à deux signatures
│   └── event-track.tsx                # piste des six étapes
├── src/lib/nav/                       # screen-map.json (source unique), profile.ts, nav-model.ts
├── src/lib/format.ts                  # FCFA insécable, signe −, dates « 4 déc., 10:12 »
├── src/features/**                    # écrans servis adaptés aux composants
├── e2e/demo/captures.spec.ts          # captures 1440 × 900 vers docs/maquettes-backoffice-v2/captures-14c/
└── test/ui/shell/, test/ui/socle/     # tests nouveaux et ajustés
docs/maquettes-backoffice-v2/carte-ecrans.md   # carte lisible, générée depuis screen-map.json
tools/keycloak/
├── themes/cashless/login/             # theme.properties, template.ftl, resources/css, resources/fonts, messages fr/en
├── docker-compose.yml                 # montage du thème (lecture seule)
├── realm-cashless.json                # "loginTheme": "cashless"
└── README.md                          # procédure d'application au Keycloak partagé
```

**Structure Decision**: tout reste dans `apps/back-office` et `tools/keycloak` ; aucune nouvelle application ni paquet.

## Complexity Tracking

Aucune violation à justifier.

## Implementation Concern Map

> Les concerns ne sont pas des lots ; `/spec-kitty.tasks` les traduit en lots.

### IC-01 — Socle visuel (jetons, polices, icônes, formats)

- **Purpose**: poser les valeurs des maquettes une seule fois pour que tout le reste les consomme.
- **Relevant requirements**: FR-001, FR-009, FR-010, FR-013, NFR-002, NFR-004, C-002
- **Affected surfaces**: `apps/back-office/src/app/globals.css`, `src/app/fonts/`, `src/app/layout.tsx` (`next/font/local`), `src/components/ui/icon.tsx` et
  `icons/`, `src/lib/format.ts`, `test/ui/shell/format.test.ts`
- **Sequencing/depends-on**: none
- **Risks**: attributs `style` interdits par la CSP (le SVG de Lucide en contient : les retirer) ; tests de format à
  ajuster (attentes d'apparence seulement, chacune justifiée) ; contraste de `ink3` et des entrées grisées à vérifier.

### IC-02 — Carte des écrans (source unique)

- **Purpose**: classer les 62 écrans face au contrat et au back-office, et nourrir la barre latérale.
- **Relevant requirements**: FR-016, FR-017, NFR-007, C-001, C-003
- **Affected surfaces**: `apps/back-office/src/lib/nav/screen-map.json`, `docs/maquettes-backoffice-v2/carte-ecrans.md`,
  script de génération du Markdown, test « 62 lignes, toutes classées »
- **Sequencing/depends-on**: none (parallèle à IC-01)
- **Risks**: classer « servi » un écran qui ne l'est qu'en partie ; chaque classement cite l'opération et la route.

### IC-03 — Coque par profil

- **Purpose**: barre latérale par profil avec entrées grisées, sélecteur d'espace, barre du haut (fil d'Ariane,
  événement et étape, langue), coque « Personnel ».
- **Relevant requirements**: FR-002, FR-003, FR-004, FR-005, FR-006, FR-018, C-005, NFR-004, NFR-006
- **Affected surfaces**: `src/app/[locale]/(staff)/shell/`, `src/lib/nav/`, `src/lib/nav.ts` (remplacé),
  `src/i18n/common.*.json`, `test/ui/shell/`
- **Sequencing/depends-on**: IC-01, IC-02
- **Risks**: perdre un écran joignable aujourd'hui (test de non-régression FR-004) ; laisser croire que griser protège
  (aucune garde n'est retirée) ; sélecteur d'événement limité aux routes existantes.

### IC-04 — Composants et écrans servis

- **Purpose**: restyler les composants de `src/components/ui/` et ajouter en-tête de page, chiffres clés, onglets,
  liste clé-valeur, état en mot coloré, talon à deux signatures, piste des étapes ; les appliquer aux 22 pages.
- **Relevant requirements**: FR-007, FR-008, FR-010, FR-011, FR-012, FR-019, NFR-005
- **Affected surfaces**: `src/components/**`, `src/features/**`, pages de `src/app/[locale]/(staff)/`, tests de `test/ui/`
- **Sequencing/depends-on**: IC-01 (IC-03 pour l'apparence finale, pas pour les tests)
- **Risks**: le plus gros volume ; toucher la logique des écritures (FR-019 : seuls le rendu et les classes changent ;
  hooks, appels et gardes intacts) ; conflits entre lots sur les mêmes fichiers de `features/` (découper par famille).

### IC-05 — Thème Keycloak

- **Purpose**: pages de connexion et d'activation dans l'apparence de COM-01 et COM-02.
- **Relevant requirements**: FR-014, FR-015, NFR-003, C-007
- **Affected surfaces**: `tools/keycloak/themes/cashless/login/`, `tools/keycloak/docker-compose.yml`,
  `tools/keycloak/realm-cashless.json`, `tools/keycloak/README.md`
- **Sequencing/depends-on**: IC-01 (valeurs et polices seulement)
- **Risks**: gabarit qui retire un champ ou un message de sécurité (CSRF de session, erreurs, OTP) ; identifiants e2e ;
  ressource externe chargée. Relecture humaine demandée au porteur.

### IC-06 — Captures et dossier de relecture

- **Purpose**: une capture 1440 × 900 de chaque écran servi à côté du PNG de référence.
- **Relevant requirements**: NFR-001, SC-001, SC-005
- **Affected surfaces**: `apps/back-office/e2e/demo/captures.spec.ts`, `docs/maquettes-backoffice-v2/captures-14c/`
  (index Markdown capture et PNG côte à côte)
- **Sequencing/depends-on**: IC-03, IC-04, IC-05
- **Risks**: exige l'API partagée et Keycloak ; lancé à la fin par l'orchestrateur (tests en série, base partagée).
