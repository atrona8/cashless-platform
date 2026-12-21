# État d'avancement

Dernière mise à jour : 19/12/2026. Code non lu. Rigueur standard.

| Domaine | Niveau | Statut |
|---|---|---|
| D00 État des lieux | Allégé | **Répondu** : 8 décisions, aucune question ouverte |
| D01 Rôles et droits | Allégé | **Répondu** : 9 constats, 4 décisions |
| D02 Glossaire et modèle de domaine | Appliquer | **Répondu** : 10 constats, 3 décisions |
| D03 Règles métier | Appliquer | **Répondu** : 10 constats, 6 décisions |
| D04 Cas limites | Appliquer | **Répondu** : 9 constats, 4 décisions |
| D05 Données | Appliquer | **Répondu** : 9 constats, 3 décisions |
| D06 Interfaces | Appliquer | **Répondu** : 6 constats, 2 décisions |
| D07 UX, i18n | Allégé | **Questions envoyées** : 8 constats (7 MAJEUR, 1 MINEUR groupé), 8 questions (Q-D07-01 à 08), en attente de réponse |
| D08 Non fonctionnel | Appliquer | **Questions envoyées** : 7 constats (6 MAJEUR, 1 MINEUR groupé), 7 questions (Q-D08-01 à 07), en attente de réponse |
| D09 Sécurité | Appliquer | **Questions envoyées** : 8 constats (7 MAJEUR, 1 MINEUR groupé), 8 questions (Q-D09-01 à 08), en attente de réponse |
| D10 Vie privée, légal | Appliquer | **Questions envoyées** : 8 constats (7 MAJEUR, 1 MINEUR groupé), 8 questions (Q-D10-01 à 08), en attente de réponse |
| D11 Architecture | Allégé | **Questions envoyées** : 4 constats (3 MAJEUR, 1 MINEUR groupé), 3 questions (Q-D11-01 à 03), en attente de réponse |
| D12 Exploitation | Allégé | **Questions envoyées** : 5 constats (4 MAJEUR, 1 MINEUR groupé), 5 questions (Q-D12-01 à 05), en attente de réponse |
| D13 Tests | Appliquer | **Questions envoyées** : 5 constats (4 MAJEUR, 1 MINEUR groupé), 5 questions (Q-D13-01 à 05), en attente de réponse |
| D14 Migration | Appliquer | **Questions envoyées** : 4 constats (3 MAJEUR, 1 MINEUR groupé), 3 questions (Q-D14-01 à 03), en attente de réponse |
| D15 Risques | Allégé | **Questions envoyées** : 4 constats (3 MAJEUR, 1 MINEUR groupé), 3 questions (Q-D15-01 à 03), en attente de réponse |
| D16 Préparation pour une IA | Appliquer | **Questions envoyées** : 4 constats (3 MAJEUR, 1 MINEUR groupé), 3 questions (Q-D16-01 à 03), en attente de réponse |
| D17 Synthèse | Appliquer | **Faite** : `18_D17_synthese/99_synthese.md`, `matrice_tracabilite.csv` (à rejouer après les réponses) |

Constats, D00 à D16 : 122 au total : 3 BLOQUANT (C-D00-001 corrigé par D-001, ADR-394 ; C-D02-001 tranché par D-013, à appliquer ; C-D04-001 tranché par D-022, à appliquer et à faire relire par le juriste), 94 MAJEUR, 23 MINEUR, 2 INFO. Questions : 83, dont 30 répondues et 53 en attente.
Questions à investiguer : aucune. Décisions : D-001 à D-030 (D-009 remplace en partie ADR-214). Points consignés à reprendre : OP-N356, N358, N360 et N361. Tranchés : N354, N355, N357, N359, N362, N363, N364, N366 (D-014 à D-025) ; N365 l'était déjà (ADR-123).
Prochaine action : réponses du porteur attendues pour D07 à D16 (53 questions, ordre conseillé dans `99_synthese.md` §8). Ensuite : décisions D-031 et suivantes, `corrections_proposees.md`, puis le prompt de mise à jour sur accord explicite.

## Décisions appliquées avant la phase 3

Exception au gel des documents sources, accordée par le porteur le 18/12/2026, pour ces deux décisions seulement :

- **D-001** : règle de priorité (SPEC §0.3, `CLAUDE.md`, `README.md`, ADR-394).
- **D-002** : ADR-383 à 391 et 393 « Acceptée » ; ADR-392 reste « Proposée ». Le statut manquant d'ADR-154 et d'ADR-182 à 188 reste à demander.

D-003, D-004 et D-005 attendent la fin de l'audit.
