# D04 — Corrections proposées

Rien n'est appliqué avant la phase 3.

| Source | Fichier | Section | Correction |
|---|---|---|---|
| D-022 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; PRD.md ; PROMPTS-A-ENVOYER.md | §6.5 règle 3, §8.5, §12.1 ; nouvel ADR qui modifie ADR-302 | Un événement peut être annulé. Les soldes payés sont alors remboursés hors du système, à partir d'une liste produite par celui-ci. Seule exception à la règle sans remboursement (ADR-302). |
| D-023 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; PRD.md ; PROMPTS-A-ENVOYER.md | §4.3, §12.1 ; modifie ADR-387 | Les dates d'un événement accepté peuvent changer (report ou prolongation) : l'organisateur propose, le prestataire accepte, le contrat est gardé. |
| D-024 | docs/SPECIFICATION.md | §4.2, §12.1 | « Dernier événement fréquenté » (D-021) : celui de la dernière vente ; à défaut, celui de la dernière recharge. |
| D-025 | docs/DECISIONS_ADR.md ; docs/POINTS_OUVERTS.md | ADR-393 ; OP-N362 | Les plafonds hors ligne en vigueur sont recopiés dans chaque événement non clos, au passage au réglage par événement. Tranche OP-N362. |
| C-D04-005 | docs/SPECIFICATION.md | §4.3, §12.1 | Conditions du retrait, grand livre verrouillé puis recréé |
| C-D04-006 | docs/sync_protocol.md | §7.2, §11 | Suite d'une annulation hors ligne rejetée |
| C-D04-007 | docs/SPECIFICATION.md ; docs/comportement-utilisateurs.md | §7.9 | Reporter l'ADR-302, point 6 (D17) |
| C-D04-008 | docs/SPECIFICATION.md | §4.1, §4.3 | Profil nouveau contre contrat accepté (avec D10) |
| C-D04-009 | docs/sync_protocol.md ; docs/SPECIFICATION.md | §11 ; §7.7 | Retirer les restes ; séparer V1 et V2 |
