# D08 — Corrections proposées

Rien n'est appliqué avant la phase 3.

| Source | Fichier | Section | Correction |
|---|---|---|---|
| D-033 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; PROMPTS-A-ENVOYER.md | §15 (Sauvegardes, Disponibilité) | Pendant un événement `LIVE`, une panne grave fait perdre au plus 5 minutes de données et le service repart en 1 heure. |
| D-034 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; PROMPTS-A-ENVOYER.md | §15 (Charge), §16 critère 5 ; complète ADR-45 | La V1 tient 3 événements simultanés à la cible de charge, tous prestataires confondus. |
| C-D08-003 | docs/SPECIFICATION.md | §10, §15 | Valeurs de la limite de débit générale |
| C-D08-004 | docs/SPECIFICATION.md | §12.2, §15 | Tableau des alertes (avec D12) |
| C-D08-005 | PROMPTS-A-ENVOYER.md ; docs/POINTS_OUVERTS.md | mission 13 | Liste unique des mesures ; latence depuis Dakar à faire dès maintenant |
| C-D08-006 | docs/SPECIFICATION.md | §15 | Séparer exigence et réalisation ; seuil de partitionnement |
