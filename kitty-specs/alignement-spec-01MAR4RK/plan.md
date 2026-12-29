# Implementation Plan: Alignement du code sur la SPEC (mission AL)

**Branch**: `feat/alignement-spec` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/alignement-spec-01MAR4RK/spec.md`

## Summary

Corriger les lignes « à faire » de [revalidation.md](revalidation.md) : textes de la SPEC d'abord, puis contrôles en base, règles d'argent,
habilitation des vendeurs, réglages, et enfin les alignements qui affaiblissent la sécurité, chacun après son ADR. Le découpage part
d'`alignment-plan.md` (mission RS), corrigé par les décisions du 26/12/2026.

## Technical Context

**Language/Version**: TypeScript 5 sur Node 22 (API NestJS, back-office Next.js) ; SQL et PL/pgSQL PostgreSQL 17 ; Python 3 (générateurs)
**Primary Dependencies**: aucune nouvelle ; existantes : NestJS, `pg`, pgTAP, SDK AWS KMS, `openapi-typescript`, générateur Dart du dépôt
**Storage**: PostgreSQL 17 ; migrations à partir de `0150` ; tables nouvelles : habilitation des vendeurs, résolution d'anomalie, notifications refusées, réglage SMS de la plateforme
**Testing**: pgTAP, Jest (API unité, intégration, scénario ; back-office), contrôle de stabilité du contrat, `check:schema`, CI `ledger-tests.yml`
**Target Platform**: serveur Linux (production fermée, OP-B3) ; poste macOS avec Docker pour le développement
**Project Type**: web (API, back-office) avec base de données et contrat partagés
**Performance Goals**: paiement en ligne p95 ≤ 200 ms côté serveur, au plus +10 % par rapport à la mesure de référence (NFR-002)
**Constraints**: contrat limité à la liste acceptée ; `.sql` générés et migrations fusionnées jamais modifiés ; un seul lot à la fois sur `post-roles.sql` et sur le contrat
**Scale/Scope**: 39 lignes à faire ou à écrire, 4 opérations nouvelles hors SMS, 2 opérations SMS, 3 écrans touchés

## Charter Check

Pas de charte dans le dépôt : section sans objet. Règles appliquées : `CLAUDE.md` et SPEC §0.3.

| Règle de `CLAUDE.md` | Respect |
|---|---|
| Écart de sécurité soumis avant le code | Bornes données par le porteur le 26/12/2026 ; ADR et points ouverts écrits par IC-01, avant tout code concerné |
| Aucun faux en production | Fournisseurs SMS `FAKE_*` et faux KMS toujours refusés au démarrage ; test gardé |
| Dette nommée | OP-N185 levé en partie (3 types sur 13), OP-N227, OP-N307 et OP-N405 levés ; ADR-336 modifié |
| Contrat | [contract-delta.md](contracts/contract-delta.md), soumis au porteur |

## Décisions de conception

| # | Décision | Raison |
|---|---|---|
| P1 | Une seule opération résout les trois types d'anomalie ; le serveur choisit `ANOMALY_RESOLUTION` ou `ADJUSTMENT` d'après le type | L'auteur ne choisit ni l'écriture, ni le montant, ni la partie débitée |
| P2 | L'écriture passe par une fonction de base qui relit la demande approuvée, l'anomalie et l'écriture, comme `record_psp_settlement` (`0148`) ; unicité par anomalie | Les bornes tiennent sans l'API (FR-005) ; mécanique déjà relue |
| P3 | La base refuse tout `ADJUSTMENT` qui crédite un portefeuille ou en débite un hors d'une vente tardive, et n'admet que trois formes : vente tardive, indemnisation, perte « Autre » (existante) | AL-057 ; la perte « Autre » de RS ne change pas |
| P4 | Le refus d'une vente hors ligne enregistre dans l'anomalie le commerçant, le point de vente et le portefeuille, lus en base ; sans eux, la demande est refusée | Constat du 26/12/2026 : l'anomalie ne dit pas à qui revient l'argent. Aucun événement réel, donc aucune reprise |
| P5 | Vente tardive : débit du portefeuille selon `spend_order`, dans la limite du solde relu sous verrou, reste à `offline_loss_bearer`, commission d'une vente. Indemnisation : deux lignes, sans commission | SPEC §12.1, §9.6, ADR-49 ; décision du porteur du 26/12/2026 (« on suit la SPEC sur tout ») |
| P6 | Habilitation : `ALL` ou `SELECTED` explicite, jamais une liste vide | Une liste vide qui voudrait dire « tous » rouvrirait tout au retrait du dernier point de vente |
| P7 | Contrôle d'habilitation dans `assert_vendor_session` et `assert_vendor_session_at` ; hors ligne, jugé à l'heure de la session | Toutes les routes passent déjà par ces deux fonctions ; ADR-277, point 7 |
| P8 | `vendor_public` en `security_invoker` avec droits par colonne, sans `pin_hash` ; `edge_device_seq_acked` de même | Si c'est impossible, arrêt et question au porteur (affaiblissement) |
| P9 | Destruction d'une clé : `ScheduleKeyDeletion` à 30 jours après `DisableKey`, seulement si aucun bracelet en service n'en dépend ; travail repris à chaque passage | La désactivation reste immédiate ; la destruction attend l'inventaire à zéro |
| P10 | Notifications refusées : table à part, écrite par une fonction étroite, sans droit de lecture pour `cashless_app` ; 64 Ko, 30 jours, 1 000 lignes par jour et par compte ; purge par `maintenance` | Bornes du porteur ; le contenu d'un inconnu ne revient jamais dans l'API |
| P11 | Coupure : fonction `SECURITY DEFINER` à liste fixe de rôles, qui revérifie durée, base et rôle avant `pg_terminate_backend` | Seuls les rôles qui ont déjà `transaction_timeout = 60s` ; un test compare la liste à `post-roles.sql` |
| P12 | Activation à la première recharge : dans la même transaction que la recharge, au guichet seulement, si l'événement l'admet et si la caution n'est pas à payer à part | La caution à part exige un paiement que la recharge ne porte pas |
| P13 | Frais non appliqués : refus partagé par les deux services (prestataire, organisateur), avec un test qui parcourt toutes les combinaisons | Deux chemins d'enregistrement existent (constat du 26/12/2026) |
| P14 | Essai de coupure avec une horloge simulée, 10 terminaux, sans attendre 30 minutes réelles | L'essai doit tourner en CI ; la durée réelle ne prouve rien de plus au serveur |

## Déroulement d'une résolution

```mermaid
sequenceDiagram
    actor A as Administrateur prestataire 1
    actor B as Administrateur prestataire 2
    participant API
    participant Base
    A->>API: Demander la résolution (anomalie, motif)
    API->>Base: Montant et partie débitée calculés, demande PENDING
    API-->>A: 202, rien n'est écrit
    B->>API: Approuver
    API->>Base: Auteur différent, anomalie encore ouverte
    alt tout concorde
        Base->>Base: Écriture équilibrée, anomalie RESOLVED
        API-->>B: Exécutée
    else refus
        API-->>B: Demande FAILED, rien n'est écrit
    end
```

## Project Structure

```
packages/ledger-sql/
├── migrations/0150…           # une par lot, numéro donné par interfaces.md
├── post-roles.sql, schema_consolide.sql (régénéré), tests/
packages/contracts/            # openapi.yaml, types générés
tools/contract-stability/
apps/api/src/
├── anomalies/                 # resolution-action.ts, résolution
├── vendors/, sales/, payment-requests/, offline/
├── organization/, configuration/, ledger/, closing/
├── kyc/, media/, topups/, kms/, webhooks/, processes/
├── operator-settings/sms/, statements/, config/
apps/back-office/src/features/ # anomalies, vendeurs, SMS, relevé
docs/SPECIFICATION.md, DECISIONS_ADR.md, POINTS_OUVERTS.md, passation-AL/
```

**Structure Decision**: structure existante du monorepo, aucun nouveau paquet.

## Complexity Tracking

Sans objet (aucune charte, aucune dérogation).

## Implementation Concern Map

### IC-01 — Textes et consignation

- **Purpose**: Corriger la SPEC et écrire points ouverts et ADR avant tout code qui affaiblit la sécurité.
- **Relevant requirements**: FR-001, FR-002
- **Affected surfaces**: `docs/SPECIFICATION.md`, `docs/POINTS_OUVERTS.md`, `docs/DECISIONS_ADR.md`, `docs/sync_protocol.md`
- **Sequencing/depends-on**: none
- **Risks**: Numéros d'ADR et d'OP déjà pris par la PR #86 (ADR-428 à 447, OP-N387 à N401) : suivre ceux de `main`, la PR sera renumérotée.

### IC-02 — Contrat

- **Purpose**: Appliquer la liste acceptée en une fois.
- **Relevant requirements**: FR-022, FR-023, FR-031
- **Affected surfaces**: `packages/contracts/`, `tools/contract-stability/`, `apps/api/src/payment-requests/`, `docs/notes/`
- **Sequencing/depends-on**: accord du porteur
- **Risks**: Listes d'exclusion des balayages d'isolement à compléter à la main.

### IC-03 — Contrôles en base

- **Purpose**: Identification, vues, émetteur du grand livre, hiérarchie des parties, liste des actions.
- **Relevant requirements**: FR-016, FR-017, FR-018, FR-021
- **Affected surfaces**: `migrations/`, `post-roles.sql`, `apps/api/src/kyc/`
- **Sequencing/depends-on**: none
- **Risks**: Droits de la base. `vendor_public` cache une empreinte de code secret. Relecture humaine.

### IC-04 — Règles d'argent

- **Purpose**: Frais, versions, profil, comptes PSP, casse.
- **Relevant requirements**: FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, NFR-001
- **Affected surfaces**: `migrations/`, `organization/`, `configuration/`, `ledger/`, `closing/`, `scenario_reference.json`
- **Sequencing/depends-on**: none
- **Risks**: Rendre la version obligatoire peut casser des tests qui écrivent à la main. Relecture humaine.

### IC-05 — Écritures manuelles

- **Purpose**: Résoudre les trois types d'anomalie à deux personnes.
- **Relevant requirements**: FR-003, FR-004, FR-005, FR-006, NFR-003
- **Affected surfaces**: `migrations/`, `post-roles.sql`, `anomalies/`, `ledger/builders/closing/`, `offline/`, back-office
- **Sequencing/depends-on**: IC-01, IC-02, IC-04
- **Risks**: Ne pas casser la perte « Autre ». Versement du commerçant déjà payé : complément à prouver. Relecture humaine.

### IC-06 — Vendeurs habilités

- **Purpose**: Habilitation, contrôles et écran.
- **Relevant requirements**: FR-013, FR-014, FR-015
- **Affected surfaces**: `migrations/`, `post-roles.sql`, `vendors/`, `offline/`, back-office
- **Sequencing/depends-on**: IC-02, IC-03 (`vendor_public`)
- **Risks**: Un contrôle ajouté sur le chemin de vente : mesurer (NFR-002).

### IC-07 — Clés et réglages

- **Purpose**: Destruction programmée ; région et limite de codes en production.
- **Relevant requirements**: FR-019, FR-020
- **Affected surfaces**: `kms/`, `media/keys/`, `config/`, `psp/`, `sealing/`
- **Sequencing/depends-on**: none
- **Risks**: Destruction irréversible après 30 jours. Les environnements sans `AWS_REGION` ne démarrent plus : prévenir le DevOps. Relecture humaine.

### IC-08 — Alignements qui affaiblissent la sécurité

- **Purpose**: SMS du prestataire, notifications refusées, transactions longues.
- **Relevant requirements**: FR-024, FR-025, FR-026, NFR-004
- **Affected surfaces**: `migrations/`, `post-roles.sql`, `operator-settings/sms/`, `webhooks/`, `processes/`, back-office
- **Sequencing/depends-on**: IC-01, IC-02, IC-03
- **Risks**: Chaque limite a son test, qui échoue si elle s'élargit. Relecture humaine.

### IC-09 — Compléments et preuves

- **Purpose**: Relevé par article, activation à la première recharge, essai de coupure, registre règle et test.
- **Relevant requirements**: FR-027, FR-028, FR-029, FR-030, NFR-005
- **Affected surfaces**: `statements/`, `topups/`, `media/lifecycle/`, `test/integration/offline/`, `docs/`
- **Sequencing/depends-on**: IC-02
- **Risks**: Activation et recharge dans une seule transaction : un échec de l'une annule l'autre.
