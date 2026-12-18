# D01 — Corrections proposées

Rien n'est appliqué avant la phase 3.

| Source | Fichier | Section | Correction |
|---|---|---|---|
| C-D01-001 | docs/SPECIFICATION.md | §3.4 | Tableau complet des 29 actions, avec opération et rôles |
| D-009 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; packages/contracts/openapi.yaml | §11.4 ; nouvel ADR qui modifie ADR-214 ; `confirmPayout` | Deux personnes pour un versement payé comme en échec |
| D-010 | packages/contracts/openapi.yaml | `createDeviceEnrollmentCode` | `ORGANIZER_ADMIN` seul |
| C-D01-004 | packages/contracts/openapi.yaml | `closeCashSession`, `createApprovalToken` | Jeton d'approbation sur le terminal ; opération ajoutée à la liste fermée |
| D-011 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; docs/POINTS_OUVERTS.md | §3.2, §4.3 ; ADR-384 | Une personne réauthentifiée ; limite consignée |
| D-012 | docs/SPECIFICATION.md ; PRD.md | §3.4 | Règle de l'administrateur unique et avertissement |
| C-D01-007 | PROMPTS-A-ENVOYER.md | missions de la revue v3 (D-006) | Droits à retirer du contrat, avec tests de refus |
| C-D01-008 | docs/SPECIFICATION.md ; PRD.md | §3.1, §3.2, §3.4, §4.2, §7.9, §17 ; §4 | Noms et rattachements à jour |
| C-D01-009 | docs/SPECIFICATION.md | §3.2 | Tableau des acteurs non humains |

Les changements du contrat (D-009, D-010, C-D01-004) demandent une mission : code, tests et `contract-baseline.json`.
