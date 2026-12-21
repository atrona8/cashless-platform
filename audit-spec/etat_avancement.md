# État d'avancement

Dernière mise à jour : 21/12/2026. Code non lu. Rigueur standard.

| Domaine | Niveau | Statut |
|---|---|---|
| D00 État des lieux | Allégé | **Répondu** : 8 décisions, aucune question ouverte |
| D01 Rôles et droits | Allégé | **Répondu** : 9 constats, 4 décisions |
| D02 Glossaire et modèle de domaine | Appliquer | **Répondu** : 10 constats, 3 décisions |
| D03 Règles métier | Appliquer | **Répondu** : 10 constats, 6 décisions |
| D04 Cas limites | Appliquer | **Répondu** : 9 constats, 4 décisions |
| D05 Données | Appliquer | **Répondu** : 9 constats, 3 décisions |
| D06 Interfaces | Appliquer | **Répondu** : 6 constats, 2 décisions |
| D07 UX et i18n | Appliquer | **Répondu le 21/12/2026** : 8 questions sur 8 (D-052 à D-058) |
| D08 Non fonctionnel | Appliquer | **Répondu le 21/12/2026** : 7 questions sur 7 (D-059 à D-064, D-080, D-081) ; versions mobiles minimales à fournir |
| D09 Sécurité | Appliquer | **Répondu le 21/12/2026** : 8 questions sur 8 (D-031 à D-037, D-079) ; D-079 : écart de sécurité, ADR à écrire |
| D10 Vie privée et légal | Appliquer | **Répondu le 21/12/2026** : 8 questions sur 8 (D-038 à D-045) |
| D11 Architecture | Allégé | **Répondu le 21/12/2026** : 3 questions sur 3 (D-049 à D-051) ; D-050 par défaut ADR-307 |
| D12 Exploitation | Allégé | **Répondu le 21/12/2026** : 5 questions sur 5 (D-065 à D-068) |
| D13 Tests | Appliquer | **Répondu le 21/12/2026** : 5 questions sur 5 (D-069 à D-072) |
| D14 Migration | Appliquer | **Répondu le 21/12/2026** : 3 questions sur 3 (D-073 à D-075) |
| D15 Risques | Allégé | **Répondu le 21/12/2026** : 3 questions sur 3 (D-076 à D-078) |
| D16 Préparation pour une IA | Appliquer | **Répondu le 21/12/2026** : 3 questions sur 3 (D-046 à D-048) |
| D17 Synthèse | Appliquer | **Faite** (`18_D17_synthese/99_synthese.md`, `matrice_tracabilite.csv` rejouée le 21/12/2026) |

Constats, D00 à D16 : 122 au total : 3 BLOQUANT (C-D00-001 corrigé par D-001, ADR-394 ; C-D02-001 tranché par D-013, à appliquer ; C-D04-001 tranché par D-022, à appliquer et à faire relire par le juriste), 94 MAJEUR, 23 MINEUR, 2 INFO. Questions : 83, toutes répondues. Décisions : 81 (D-001 à D-081).
Questions à investiguer : aucune. Décisions : D-001 à D-030 (D-009 remplace en partie ADR-214). Points consignés à reprendre : OP-N356, N358, N360 et N361. Tranchés : N354, N355, N357, N359, N362, N363, N364, N366 (D-014 à D-025) ; N365 l'était déjà (ADR-123).
Prochaine action : valider le socle documentaire (`socle_documentaire_cible.md`), puis décider de la phase 3 (prompt de mise à jour des documents). Points à fournir plus tard : versions minimales d'Android et d'iOS (D-081).

## Décisions appliquées avant la phase 3

Exception au gel des documents sources, accordée par le porteur le 18/12/2026, pour ces deux décisions seulement :

- **D-001** : règle de priorité (SPEC §0.3, `CLAUDE.md`, `README.md`, ADR-394).
- **D-002** : ADR-383 à 391 et 393 « Acceptée » ; ADR-392 reste « Proposée ». Le statut manquant d'ADR-154 et d'ADR-182 à 188 reste à demander.

D-003, D-004 et D-005 attendent la fin de l'audit.

Demande du 21/12/2026 : supprimer `docs/SPECIFICATION-2.0-CIBLE.md` après intégration de son contenu dans `docs/SPECIFICATION.md`. Analyse faite : `19_fusion_spec_2_0/contenu_non_integre.md` (et `.csv`). Choix de méthode de fusion non encore tranché.
