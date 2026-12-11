---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: guichet-deux-detenteurs-01M9K9KD
mission_id: 01M9K9KDJJX4J6N7XDVXYATZZC
generated_at: '2026-12-11T21:16:32.865180+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/guichet-deux-detenteurs-01M9K9KD/spec.md
    sha256: 22716fe4d6e7decf425832cee6f83af22f0dcea5da027450084145adf4fedbfd
  plan.md:
    path: kitty-specs/guichet-deux-detenteurs-01M9K9KD/plan.md
    sha256: 633411aec75190ec2e8eac6e86fc8c67d7df996d91ef0e20ab29703070a46e5b
  tasks.md:
    path: kitty-specs/guichet-deux-detenteurs-01M9K9KD/tasks.md
    sha256: bbffa124c71c53bf07086912120b14071d3001aee908ef515db7e4b9d84f4751
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  low: 3
  high: 0
  critical: 0
  medium: 6
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: plan.md et data-model.md annoncent une migration 0123 unique ; interfaces.md E1 en fait trois (0123, 0124, 0125).
- id: I2
  severity: medium
  category: inconsistency
  summary: "data-model.md : cash_session_other_count référence un count_id qui n'existe pas (clé réelle cash_session_id, count_no ; E4.3) ; receipt_photo sans operator_id (E4.6)."
- id: I3
  severity: medium
  category: inconsistency
  summary: 'SPEC 2.0 cible : TOPUP_OTHER hors ligne refusé par CL066 OFFLINE_NOT_ALLOWED (403) ; la mission retient CL078 OTHER_PAYMENT_NOT_ALLOWED (409).'
- id: U1
  severity: medium
  category: underspecification
  summary: contract-delta.md omet des ProblemCode, valeurs d'énumération et la réponse 413 que WP04 doit compléter (rédacteur WP04).
- id: R1
  severity: medium
  category: security
  summary: "read_receipt_photo (DEFINER) ne vérifie pas le rôle de l'appelant : la réservation aux deux rôles repose sur l'API seule ; à prouver par un test de borne côté API (WP06)."
- id: R2
  severity: medium
  category: security
  summary: purge_receipt_photos doit traverser la RLS forcée de receipt_photo sous cashless_maint sans contournement ; non prouvé, WP03 s'arrête si impossible.
- id: L1
  severity: low
  category: ambiguity
  summary: spec C-004 parle d'« élargissement du dépôt » alors que le plan établit qu'aucun droit du dépôt ne change (ADR-351).
- id: L2
  severity: low
  category: ambiguity
  summary: "NFR-004 (au plus 24 h après l'échéance) et intervalle d'effacement de 86 400 s : marge nulle ; un intervalle plus court lève le doute."
- id: L3
  severity: low
  category: coverage
  summary: "FR-005 (refus au rejeu de la passerelle) : passerelle V2 fermée (CL070), le refus n'est prouvable qu'en base (CL078 sur source EDGE_SYNC)."
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | plan.md (Technical Context, IC-01), data-model.md (en-tête) ; interfaces.md §0 E1 | Une migration annoncée, trois prévues | WP11 aligne plan et data-model sur interfaces.md (fait foi) |
| I2 | Inconsistency | MEDIUM | data-model.md (`cash_session_other_count`, `receipt_photo`) ; interfaces.md E4.3, E4.6 | Clé et colonne fausses dans le modèle | WP02 et WP03 suivent E4 ; WP11 corrige data-model.md |
| I3 | Inconsistency | MEDIUM | docs/SPECIFICATION-2.0-CIBLE.md §5.3, §8.5 ; interfaces.md §1.5 | Code d'erreur divergent avec la cible | WP11 corrige la cible ; signalé au porteur (règle de priorité §0.3 : la mission suit ses tests) |
| U1 | Underspecification | MEDIUM | contracts/contract-delta.md | ProblemCode, énumérations, 413 manquants | WP04 « compléments obligatoires » |
| R1 | Security | MEDIUM | interfaces.md §1.3 (`read_receipt_photo`) | Rôle vérifié par l'API seule | WP06 : test de borne (CASHIER, SUPERVISOR, autre prestataire refusés) ; relecture humaine |
| R2 | Security | MEDIUM | interfaces.md §1.3, E4.6 | Purge sous RLS forcée non prouvée | WP03 : test pgTAP sous `cashless_maint`, arrêt et signalement sinon |
| L1 | Ambiguity | LOW | spec.md C-004 | Formulation datée | WP11 : préciser « aucun droit élargi » |
| L2 | Ambiguity | LOW | spec.md NFR-004 ; interfaces.md §3.1 | Marge nulle | WP06 : intervalle 3 600 s par défaut |
| L3 | Coverage | LOW | spec.md FR-005 | Passerelle fermée | Preuve en base (WP01) et garde de la passerelle (WP09) |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 opération unique | Oui | WP04, WP05 | |
| FR-002 achat « Autre » | Oui | WP01, WP05 | |
| FR-003 comptes « Autre » | Oui | WP01 | |
| FR-004 conversion | Oui | WP01, WP05 | |
| FR-005 en ligne seulement | Oui | WP01, WP05, WP09 | L3 |
| FR-006 plafonds | Oui | WP01, WP05 | `check_wallet_limits` (E4.1) |
| FR-007 preuve | Oui | WP01, WP04, WP05 | |
| FR-008 superviseur | Oui | WP01, WP04, WP05 | |
| FR-009 photo | Oui | WP03, WP05, WP06, WP10 | R1, R2 |
| FR-010 déclaration par moyen | Oui | WP02, WP04, WP07 | au comptage (plan) |
| FR-011 arrêt de chaque moyen | Oui | WP02, WP07 | |
| FR-012 dépôt | Oui | WP02, WP07 | |
| FR-013 relevé | Oui | WP03, WP04, WP08, WP10 | |
| FR-014 rapprochement | Oui | WP03, WP08, WP10 | |
| FR-015 perte à deux | Oui | WP03, WP04, WP08, WP10 | |
| FR-016 retrait de l'ancienne opération | Oui | WP04, WP09, WP11 | E4.8 |
| FR-017 espèces inchangées | Oui | WP05, WP09 | |
| FR-018 SPEC alignée | Oui | WP11 | I3 |
| NFR-001 à NFR-005 | Oui | voir frontmatters | |
| C-001 à C-008 | Oui | voir frontmatters | |

**Charter Alignment Issues:** aucune charte (`.kittify/charter/charter.md` absent). Règles du projet (`CLAUDE.md`) : écart de sécurité accepté et nommé (OP-N324, ADR-352) ; aucun autre écart affaiblissant ; aucun faux en production (C-005).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 31 (18 FR, 5 NFR, 8 C) et 6 SC
- Total Tasks : 50 sous-tâches, 11 lots
- Coverage : 100 %
- Ambiguity Count : 2
- Duplication Count : 0
- Critical Issues Count : 0

## Next Actions

Aucun point bloquant : l'implémentation peut commencer. Les corrections I1, I2, L1 vont à WP11 ; I3 est signalé au porteur ; R1, R2, L2 sont des consignes pour WP03 et WP06 (fiche commune, « Consignes issues de l'analyse »).
