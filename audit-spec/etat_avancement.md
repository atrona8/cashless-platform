# État d'avancement

Dernière mise à jour : 18/12/2026. Code non lu. Rigueur standard.

| Domaine | Niveau | Statut |
|---|---|---|
| D00 État des lieux | Allégé | **Répondu** : 8 décisions, aucune question ouverte |
| D01 Rôles et droits | Allégé | **Répondu** : 9 constats, 4 décisions |
| D02 Glossaire et modèle de domaine | Appliquer | **Répondu** : 10 constats, 3 décisions |
| D03 Règles métier | Appliquer | **Répondu** : 10 constats, 6 décisions |
| D04 Cas limites | Appliquer | **Répondu** : 9 constats, 4 décisions |
| D05 Données | Appliquer | **Répondu** : 9 constats, 3 décisions |
| D06 Interfaces | Appliquer | **Répondu** : 6 constats, 2 décisions |
| D07 UX, i18n | Allégé | **Répondu** : 4 constats, 2 décisions |
| D08 Non fonctionnel | Appliquer | **Répondu** : 6 constats, 2 décisions |
| D09 Sécurité | Appliquer | **Répondu** : 8 constats, 3 décisions, 1 question à investiguer |
| D10 Vie privée, légal | Appliquer | **Répondu** : 5 constats, 2 décisions ; avis du juriste attendu |
| D11 Architecture | Allégé | **Répondu** : 3 constats, 1 décision |
| D12 Exploitation | Allégé | **Répondu** : 3 constats, 2 décisions |
| D13 Tests | Appliquer | **Répondu** : 4 constats |
| D14 Migration | Appliquer | **Répondu** : 3 constats, 2 décisions |
| D15 Risques | Allégé | **Fait** : 4 constats, aucune question |
| D16 Préparation pour une IA | Appliquer | **Fait** : 4 constats, aucune question |
| D17 Synthèse | Appliquer | **Répondu** : 2 décisions ; voir `18_D17_synthese/` |

Constats, D00 à D17 : 7 BLOQUANT (C-D00-001 corrigé par D-001, ADR-394 ; C-D02-001 tranché par D-013, à appliquer ; C-D04-001 tranché par D-022, à appliquer et à faire relire par le juriste ; C-D07-001 tranché par D-031, à appliquer ; C-D09-001 tranché par D-035, mission à écrire ; C-D10-001, juriste à choisir ; C-D13-001 tranché par D-043, à coder), 78 MAJEUR, 21 MINEUR, 3 INFO.
Questions à investiguer : Q-D09-03 (auditeur externe). Décisions : D-001 à D-046 (D-023 et D-027 annulées, D-013 et D-016 révisées le 18/12/2026 : les choix de la PR #73 sont gardés) (D-009 remplace en partie ADR-214). Points consignés à reprendre : OP-N356, N358, N360 et N361. Tranchés : N354, N355, N357, N359, N362, N363, N364, N366 (D-014 à D-025) ; N365 l'était déjà (ADR-123).
Audit terminé (phases 1 et 2).

## Phase 3 (21/12/2026)

Décisions reportées dans les documents sources, branche `docs/audit-phase-3`, un commit par domaine (D00 à D14, puis missions et tri).
ADR-397 à ADR-408, OP-N371 à OP-N376. Reste à faire :

- Registre des exigences (D-007) : non créé.
- `docs/04` et `docs/09` : compléments datés encore empilés en tête (C-D11-003, C-D02-010).
- États de l'appel de stand et de la demande d'annulation non décrits dans la SPEC (C-D02-007) ; le contrat et la redevance le sont.
- Correspondance SYSCOHADA à refaire avec l'expert-comptable.

## Décisions appliquées avant la phase 3

Exception au gel des documents sources, accordée par le porteur le 18/12/2026, pour ces deux décisions seulement :

- **D-001** : règle de priorité (SPEC §0.3, `CLAUDE.md`, `README.md`, ADR-394).
- **D-002** : ADR-383 à 391 et 393 « Acceptée » ; ADR-392 reste « Proposée ». Le statut manquant d'ADR-154 et d'ADR-182 à 188 reste à demander.

D-003, D-004 et D-005 s'appliquent en phase 3.
