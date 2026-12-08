# Implementation Plan: Back-office, restes servables sur l'existant (14g)

**Branch**: `feat/back-office-restes` | **Date**: 07/12/2026 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-restes-servables-01M993VC/spec.md`

## Summary

Compléter six écrans partiels du back-office (MCH-02, MCH-03, ORG-01, ORG-03, ORG-15, COM-05) avec des lectures déjà
au contrat, déjà permises au rôle et déjà connues du relais. Aucun changement d'API, de contrat, de base ni de relais :
le lot est entièrement dans `apps/back-office` (écrans, une aide de comptage bornée, un graphique SVG maison, un export
CSV côté navigateur). Mode accéléré (autonomie du porteur, 07/12/2026) : aucune question posée ; aucun écart de sécurité
n'est apparu (voir Charter Check).

## Technical Context

**Language/Version**: TypeScript 5 (strict) ; back-office React 19.1, Next.js 15.5 App Router
**Primary Dependencies**: existantes seulement (Next.js, Tailwind 4.3, TanStack Query 5, Testing Library) ; **aucune
dépendance ajoutée** (graphique en SVG maison, CSV par `Blob`) — DIRECTIVE_051 sans objet
**Storage**: N/A (aucune table, aucun stockage du navigateur ; le CSV est produit en mémoire puis téléchargé)
**Testing**: Jest + Testing Library (`apps/back-office/test/ui/**`, relais simulé), tests des aides pures (comptage,
CSV, regroupement horaire), test des clés de traduction, `gen:screen-map` régénéré ; relais : test de liste fermée
existant inchangé (119 opérations) comme borne de C-003
**Target Platform**: navigateur d'ordinateur 1440 × 900
**Project Type**: web (`apps/back-office` seulement)
**Performance Goals**: contenu principal < 2 s p95 en local (NFR-002) ; au plus 10 pages de 50 par comptage, graphique
ou export (NFR-001), lectures en parallèle par carte
**Constraints**: contrat, `x-roles` et relais inchangés (C-001 à C-003) ; composants 14c-14f et maquettes v2.1 ;
aucun attribut `style` (CSP) ; export sans donnée de festivalier ni de paiement (NFR-003)
**Scale/Scope**: 6 écrans de la carte ; ~6 fichiers d'écran modifiés, 3 aides nouvelles, textes en 5 langues

## Charter Check

Pas de charte de projet (`.kittify/charter/charter.md` absent) : section sans objet. Règles de `CLAUDE.md` appliquées :
règle 1 (écart qui affaiblit la sécurité soumis avant le code) — **aucun** : aucune opération, aucun droit, aucune
écriture ajoutés ; règle 2 (aucun faux en production) — sans objet (aucun adaptateur) ; règle 3 — aucune dette de
sécurité créée ; règle 4 — relecture humaine : aucun fichier de clés, de droits de la base ni de cryptographie touché.

## Contradictions signalées

Aucune. Le contrat (`openapi.yaml`) porte tous les filtres nécessaires (`listEventSales` : `pos_id`, `vendor_id`,
`from`, `to`, `status` ; `listAnomalies` : `status`, `event_id` ; `listEvents` : `status`).

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-restes-servables-01M993VC/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/README.md      # aucun contrat nouveau : renvoie aux opérations existantes
└── checklists/requirements.md
```

### Source Code (repository root)

```
apps/back-office/
├── src/lib/api/bounded-count.ts        # nouveau : comptage par pages de 50, plafond 500 → {count, capped}
├── src/lib/csv.ts                      # nouveau : sérialisation CSV (RFC 4180, BOM UTF-8, anti-injection de formules)
├── src/components/hourly-bars.tsx      # nouveau : barres SVG accessibles + tableau de repli
├── src/features/sales/                 # MCH-02 filtres point de vente et vendeur, export ; MCH-03 nom du vendeur
├── src/features/events/                # ORG-01 chiffres clés et étape suivante ; ORG-03 graphique et « À traiter »
├── src/features/anomalies/             # ORG-15 chiffres clés
├── src/features/approvals/             # COM-05 contexte de la demande
├── src/lib/nav/screen-map.json         # classement des 6 écrans
└── test/ui/**, test/lib/**             # tests
docs/maquettes-backoffice-v2/carte-ecrans.md   # régénérée
```

**Structure Decision**: back-office seul ; aides pures dans `src/lib`, réutilisées par plusieurs écrans.

## Implementation Concern Map

### IC-01 — Aides communes : comptage borné, CSV, barres horaires

- **Purpose**: fournir les trois briques réutilisées par les écrans, testées seules.
- **Relevant requirements**: FR-003, FR-004, FR-006, FR-007, NFR-001, NFR-003, NFR-005
- **Affected surfaces**: `src/lib/api/bounded-count.ts`, `src/lib/csv.ts`, `src/components/hourly-bars.tsx`
- **Sequencing/depends-on**: none
- **Risks**: injection de formules dans un tableur (préfixer `=`, `+`, `-`, `@`, tabulation) ; fuseau de l'événement.

### IC-02 — Ventes : filtres et export, détail

- **Purpose**: MCH-02 filtres point de vente et vendeur et export ; MCH-03 vendeur nommé.
- **Relevant requirements**: FR-001, FR-002, FR-003, FR-009, NFR-003
- **Affected surfaces**: `src/features/sales/sales-list.tsx`, `sale-detail.tsx`, messages
- **Sequencing/depends-on**: IC-01
- **Risks**: points de vente lus par `listParticipations` puis `listPointsOfSale` (plafonnés) ; vendeur nommé par
  `listVendors` du commerçant de la vente, seulement si le rôle l'a (`can('listVendors')`) ; export limité aux colonnes
  affichées (pas de `device_id` brut si non affiché, jamais de portefeuille ni de festivalier — absents de `SaleSummary`).

### IC-03 — Événement : vue d'ensemble et liste

- **Purpose**: ORG-03 graphique par heure et carte « À traiter » ; ORG-01 chiffres par statut et étape suivante.
- **Relevant requirements**: FR-004, FR-005, FR-007, FR-008
- **Affected surfaces**: `src/features/events/event-overview.tsx`, `events-list.tsx`, messages
- **Sequencing/depends-on**: IC-01
- **Risks**: étape suivante = statut suivant du cycle (`status.ts`) ; une lecture `getEventStatusConditions` par ligne
  affichée seulement (page de 50 au plus) ; chaque carte garde son erreur propre.

### IC-04 — Anomalies et demandes à deux

- **Purpose**: ORG-15 chiffres clés ; COM-05 blocs de contexte avant la décision.
- **Relevant requirements**: FR-006, FR-010
- **Affected surfaces**: `src/features/anomalies/anomalies-list.tsx`, `src/features/approvals/approval-detail.tsx`,
  messages (textes d'effet par `ApprovalAction`, repli générique)
- **Sequencing/depends-on**: IC-01
- **Risks**: la charge (`payload`) est affichée en clair par l'existant `KeyValues` ; aucun secret n'y figure (codes et PIN
  ne passent jamais par une demande) — vérifié au plan, rappelé en test.

### IC-05 — Carte des écrans et clôture

- **Purpose**: classer les 6 écrans, régénérer la carte publiée, tenir la matrice d'acceptation.
- **Relevant requirements**: FR-011, SC-001, SC-004
- **Affected surfaces**: `src/lib/nav/screen-map.json`, `docs/maquettes-backoffice-v2/carte-ecrans.md`
- **Sequencing/depends-on**: IC-02, IC-03, IC-04
- **Risks**: la carte est aussi modifiée par d'autres branches (conflits déjà vus avec la #45).
