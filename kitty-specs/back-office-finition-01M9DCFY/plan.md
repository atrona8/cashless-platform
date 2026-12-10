# Implementation Plan: Back-office, finition (14k)

**Branch**: `feat/back-office-finition` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/back-office-finition-01M9DCFY/spec.md`

## Summary

Finir le back-office : pages des écrans v2.1 dont les opérations existent, choix et lisibilité des configurations de
paiement, cinq langues complètes, journal d'audit lisible et filtrable par listes, formulaire des configurations guidé
par le catalogue des réglages, et listes de choix partout où la valeur est connue. **Écart au « front seul » de la
spec, décidé par le porteur au plan** (DM `01M9DD8DCXEVPTDNM68BQWG8GN`) : quatre opérations ajoutées au contrat pour
les écrans sans lecture (administrateurs de la plateforme et leur retrait, identifications des clients, dépôts
d'espèces). Droits proposés et confirmés par le porteur le 09/12/2026 (cadrage du plan, ci-dessous).

## Décisions du plan

| Décision | Choix | Référence |
|---|---|---|
| Écrans sans lecture au contrat (PLT-10, OPE-15/ORG-21, ORG-23) | Quatre opérations ajoutées au contrat, droits ci-dessous | DM `01M9DD8DCXEVPTDNM68BQWG8GN` |
| Contrôle d'accessibilité (NFR-003) | `@axe-core/playwright` en dépendance de développement | DM `01M9DDQSB634H728VW9ED8KWXX` |
| Composants partagés (liste cherchable, panneau, date) | Écrits dans le projet, sans paquet (shadcn copié sans Radix, `docs/08-pile-logicielle.md`) | R-02 |
| Pages déjà servies ailleurs (finance, recherche, KYC) | Pages dédiées qui réutilisent les composants existants | R-03 |
| Listes d'audit | Générées par script depuis `AuditAction` (API), les `objectType` de l'API et les `INSERT INTO audit_log` du SQL ; test d'écart | R-04, DM `01M9DCGTYE9Q9TDCJ2BMRZ2HCW` |
| Catalogue des réglages | Copie dans le back-office ; le test lit `apps/api/src/configuration/settings-catalog.ts` par son chemin | R-05, DM `01M9DCKQPCKVD6DZSPY6C6MPPN` |
| Traductions | Agents + relecture d'un agent distinct + glossaire ; relecture native en point ouvert | DM `01M9DCNYTCPK34ACM6ZEES8X3W` |
| Configurations de paiement | Champs existants seulement | DM `01M9DCS0AWNFKHK8QQWYP9VEQV` |

### Droits des opérations ajoutées (confirmés par le porteur le 09/12/2026)

| Opération | Rôles | Rend / fait | Garde-fous |
|---|---|---|---|
| `listPlatformAdmins` | `PLATFORM_ADMIN` | Personnes au rôle `PLATFORM_ADMIN` actif : identifiant, nom, adresse, date d'attribution, auteur, identifiant d'attribution | Lecture seule, paginée par curseur |
| `revokePlatformAdmin` | `PLATFORM_ADMIN` | Retire une attribution `PLATFORM_ADMIN` | **Réauthentification** (renforcement par rapport à `revokeRole`) ; 403 sur soi-même et sur le dernier administrateur ; audit ; idempotence |
| `listKycVerifications` | `OPERATOR_ADMIN` (son prestataire) ; `ORGANIZER_ADMIN` (portefeuilles de ses événements, `event_id` obligatoire) | Champs du schéma `KycVerification` existant (pièce : type, pays, **4 derniers caractères**, expiration ; statut, date, agent) | Paginée (50) ; aucun champ de plus que `KycVerification` ; superviseur, caissier et plateforme exclus ; balayage d'isolement |
| `listCashDeposits` | `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` (grand livre de leur portée) | Montant, référence bancaire, statut de la demande, demandeur, approbateur, dates | Lecture seule ; 404 hors portée |

Aucun de ces ajouts n'affaiblit un contrôle existant : ce sont des lectures nouvelles bornées par la RLS et la portée
du rôle, et un retrait mieux gardé que l'existant. Ils élargissent ce que deux rôles peuvent **lire** (identifications,
dépôts) : écart soumis et accepté au plan (règle 1), consigné en OP et ADR (règle 3) par le lot du contrat.

## Technical Context

**Language/Version**: TypeScript 5 (Node 22) ; SQL PostgreSQL 17 (migrations `packages/ledger-sql`)
**Primary Dependencies**: back-office Next.js 15 / React 19 / TanStack Query / Tailwind (shadcn copié) ; API NestJS ;
`@axe-core/playwright` ajouté en dépendance de développement du back-office (seul paquet nouveau)
**Storage**: PostgreSQL (lectures nouvelles sur `role_assignment`/`app_user`, `kyc_verification`, demandes de dépôt
d'espèces ; droits dans `post-roles.sql`, jamais de nom de rôle dans une migration)
**Testing**: Jest (API : intégration sur base de lot ; back-office : projets `server` et `ui`), pgTAP pour les droits de
base, Playwright (e2e de démonstration et contrôle d'accessibilité), `node --test` pour les scripts de génération ;
`tools/contract-stability` (stabilité, décision de base, `x-roles`) ; ratchet `i18n-dette.json`
**Target Platform**: navigateur de bureau (back-office), API Node sur Linux
**Project Type**: web (monorepo : `apps/back-office`, `apps/api`, `packages/contracts`, `packages/ledger-sql`)
**Performance Goals**: NFR-002, liste de choix < 1 s au p95 sur la démo compilée
**Constraints**: aucune autre opération ni élargissement de `x-roles` que les quatre ci-dessus ; écritures existantes
inchangées (réauthentification et deux personnes selon le contrat) ; aucune traduction avec HTML ; aucun faux en
production
**Scale/Scope**: ~10 pages nouvelles, 4 opérations, ~1 900 clés × 3 langues, ~100 champs de saisie à inventorier,
~146 actions et ~118 types d'objet d'audit

## Charter Check

Aucune charte (`.kittify/charter/charter.yaml` absente) : vérification sautée. Règles du projet appliquées à la place
(`CLAUDE.md`) : écart de sécurité soumis avant code (fait au plan), aucun faux en production, dette nommée (OP + ADR +
test de borne + report), revue post-fusion listant les écarts, relecture humaine des fichiers de droits.

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-finition-01M9DCFY/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/contract-additions.md     # les 4 opérations, schémas, erreurs, x-roles
├── checklists/requirements.md
└── decisions/                          # Decision Moments du specify et du plan
```

### Source Code (repository root)

```
packages/contracts/openapi.yaml                       # 4 opérations ajoutées
tools/contract-stability/contract-baseline.json       # ajouts inscrits (décision du porteur)
tools/contract-stability/x-roles/roles.json           # matrice
packages/ledger-sql/migrations/0115_*.sql             # fonctions de lecture/retrait si nécessaires
packages/ledger-sql/post-roles.sql                    # droits
packages/ledger-sql/tests/tests_14k_rights.sql        # pgTAP des droits
apps/api/src/identity/platform-admins/                # listPlatformAdmins, revokePlatformAdmin
apps/api/src/kyc/                                     # listKycVerifications
apps/api/src/cash-deposits/ (ou finance)              # listCashDeposits
apps/api/test/integration/...                         # droits, isolement, réauthentification
apps/back-office/src/components/ui/combobox.tsx       # liste cherchable ARIA
apps/back-office/src/components/ui/side-panel.tsx     # panneau latéral
apps/back-office/src/components/ui/date-field.tsx     # sélecteur de date
apps/back-office/src/features/{platform-admins,desk-debt,personalizers,kyc-list,reconciliation,fee-rules,
                              cash-deposits,customer-wallet,psp-selection}/   # écrans nouveaux
apps/back-office/src/features/{audit,config,psp,devices}/   # évolutions
apps/back-office/src/generated/audit-codes.ts         # généré
apps/back-office/scripts/gen-audit-codes.mjs          # générateur (+ --check)
apps/back-office/src/features/config/settings-catalog.ts   # copie du catalogue
apps/back-office/src/lib/nav/screen-map.json          # entrées, libellés 5 langues
apps/back-office/src/**/messages.{es,it,pt}.json, src/i18n/*.json, scripts/i18n-dette.json (vidé)
apps/back-office/e2e/a11y/*.spec.ts                   # axe
docs/i18n/glossaire.md                                # glossaire commun
```

**Structure Decision**: monorepo existant ; aucune nouvelle application ni paquet interne.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Ajout au contrat dans une mission prévue « front seul » | Les écrans PLT-10, OPE-15/ORG-21, ORG-23 n'ont pas de lecture | Version réduite proposée et écartée par le porteur au plan |
| Dépendance de développement nouvelle | Contrôle automatique d'accessibilité (NFR-003) | Tests clavier seuls : couverture moindre, écartée par le porteur |

## Implementation Concern Map

### IC-01 — Composants de saisie partagés

- **Purpose**: liste cherchable accessible (clavier, ARIA combobox, états vide et erreur, recherche), panneau latéral
  (focus piégé, Échap), sélecteur de date, utilisés par tous les écrans de la mission.
- **Relevant requirements**: FR-016, FR-017, FR-021, FR-022, NFR-002, NFR-003
- **Affected surfaces**: `apps/back-office/src/components/ui/`, tests `test/ui/components/`
- **Sequencing/depends-on**: none
- **Risks**: accessibilité (rôles, `aria-activedescendant`) ; ne jamais retomber sur une saisie libre.

### IC-02 — Ajouts au contrat et API (quatre opérations)

- **Purpose**: `listPlatformAdmins`, `revokePlatformAdmin`, `listKycVerifications`, `listCashDeposits` avec les droits
  confirmés ; base (fonctions, droits), API, contrat, base de stabilité, `x-roles`, isolement, OP + ADR.
- **Relevant requirements**: FR-001, FR-004, FR-007, C-001 (amendé), C-002, NFR-004
- **Affected surfaces**: `packages/contracts/openapi.yaml`, `tools/contract-stability/*`, `packages/ledger-sql/{migrations,post-roles.sql,tests}`,
  `apps/api/src/{identity,kyc,…}`, `apps/api/test/integration/**`, balayages d'isolement, `docs/{POINTS_OUVERTS,DECISIONS_ADR}.md`
- **Sequencing/depends-on**: none
- **Risks**: données personnelles (identifications) ; dernier administrateur ; types générés et jest du back-office à
  relancer après l'ajout au contrat ; aucun rôle `cashless_*` nommé dans une migration ; mot de passe des rôles en CI.

### IC-03 — Écrans des opérations servies

- **Purpose**: pages PLT-10, PLT-11, OPE-13, OPE-15/ORG-21, OPE-16/ORG-22, OPE-17, ORG-23, SUP-10 ; actions SUP-04 ;
  menu et carte des écrans.
- **Relevant requirements**: FR-001 à FR-009, FR-023
- **Affected surfaces**: `apps/back-office/src/features/*`, `src/app/[locale]/(staff)/**`, `src/server/bff/operations.ts`,
  `src/lib/nav/screen-map.json`, carte `docs/maquettes-backoffice-v2/carte-ecrans.md`
- **Sequencing/depends-on**: IC-01 ; IC-02 pour PLT-10, OPE-15/ORG-21 et ORG-23
- **Risks**: deux personnes (`DESK_DEBT_WRITEOFF`, `KYC_REVOCATION`, `CASH_DEPOSIT`, `WAIVE_SEQ_GAP`,
  `DEVICE_JOURNAL_IMPORT`, `FEE_RULE_CHANGE` si LIVE) : afficher le 202 et la demande ; `importDeviceJournal` porte des
  lots signés (fichier fourni par la personne, jamais modifié) ; règles de frais jamais modifiées en place.

### IC-04 — Configurations de paiement : choix par événement et lisibilité

- **Purpose**: écran de choix par moyen (`getEventPspSelections`, `setEventPspSelection`), liste filtrée des
  configurations admissibles ; colonnes et détail qui distinguent deux configurations ; parcours de remplacement expliqué.
- **Relevant requirements**: FR-010, FR-011, C-003
- **Affected surfaces**: `apps/back-office/src/features/psp/*`, nouvelle page du choix, `operations.ts`, menu
- **Sequencing/depends-on**: IC-01
- **Risks**: `secret_ref` visible pour le seul `OPERATOR_ADMIN` ; 202 pendant LIVE.

### IC-05 — Journal d'audit

- **Purpose**: panneau de détail (avant/après champ par champ, modifiés en évidence) ; filtres en listes (acteur,
  action, type, objet, dates) ; générateur des codes d'audit et son test d'écart.
- **Relevant requirements**: FR-016, FR-017, C-004
- **Affected surfaces**: `apps/back-office/src/features/audit/*`, `scripts/gen-audit-codes.mjs`, `src/generated/audit-codes.ts`
- **Sequencing/depends-on**: IC-01
- **Risks**: casse mixte des `objectType` (afficher le code tel quel, libellé traduit si connu) ; codes du SQL à extraire.

### IC-06 — Formulaire des configurations guidé

- **Purpose**: copie du catalogue, liste des réglages par niveau, saisie selon la nature, défaut / hérité / plafond,
  valeur interdite en production signalée ; test de comparaison avec le catalogue de l'API.
- **Relevant requirements**: FR-018, FR-019
- **Affected surfaces**: `apps/back-office/src/features/config/*`, test `test/server/config/settings-catalog.test.ts`
- **Sequencing/depends-on**: IC-01
- **Risks**: valeur héritée à lire (`getResolvedEventConfig` ou versions des niveaux supérieurs) ; montant en unités
  mineures selon la devise.

### IC-07 — Inventaire des champs et listes partout

- **Purpose**: inventaire de chaque champ de saisie (écran, champ, nature, liste ou justification) ; conversion des
  champs à valeur connue ; test qui refuse un champ libre sur un paramètre `enum` du contrat.
- **Relevant requirements**: FR-020, FR-021, FR-022
- **Affected surfaces**: `apps/back-office/src/features/**`, `kitty-specs/back-office-finition-01M9DCFY/inventaire-champs.md`, test d'inventaire
- **Sequencing/depends-on**: IC-01 ; après IC-03 à IC-06 pour inventorier les écrans nouveaux
- **Risks**: champs nombreux répartis dans 32 dossiers : découpage par dossiers sans recouvrement.

### IC-08 — Cinq langues complètes

- **Purpose**: glossaire ; traductions es, it, pt de tous les lots ; libellés du menu ; énumérations ; pages serveur et
  titres du relais ; un message par code d'erreur ; dette vidée ; es, it, pt dans `REQUIRED`.
- **Relevant requirements**: FR-012 à FR-015, NFR-001, C-004, C-007
- **Affected surfaces**: `apps/back-office/src/**/messages.{es,it,pt}.json`, `src/i18n/*`, `screen-map.json`,
  `src/app/**` (chaînes serveur), `scripts/i18n-lib.cjs`, `scripts/i18n-dette.json`, `docs/i18n/glossaire.md`
- **Sequencing/depends-on**: en dernier (après IC-03 à IC-07, qui ajoutent des textes)
- **Risks**: volume ; cohérence des termes ; relecture par un agent distinct par langue.

### IC-09 — Accessibilité et clôture

- **Purpose**: `@axe-core/playwright` (contrôles de chaîne d'approvisionnement, `docs/08-pile-logicielle.md`), e2e
  d'accessibilité des écrans nouveaux, mesure NFR-002, matrice d'acceptation, consignation (OP, ADR, PRD, PROMPTS).
- **Relevant requirements**: NFR-002, NFR-003, SC-001 à SC-006, C-005, C-007
- **Affected surfaces**: `apps/back-office/package.json`, `package-lock.json`, `e2e/a11y/`, `docs/08-pile-logicielle.md`, `docs/*`
- **Sequencing/depends-on**: IC-03 à IC-08
- **Risks**: dépendance (version exacte, `npm audit`, licence) ; serveur de démonstration pour l'e2e.
