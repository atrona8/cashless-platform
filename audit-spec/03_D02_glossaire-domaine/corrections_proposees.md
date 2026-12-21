# D02 — Corrections proposées

Rien n'est appliqué avant la phase 3.

| Source | Fichier | Section | Correction |
|---|---|---|---|
| D-013 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; PRD.md | §3.1, §4.2 à §4.4, §6.5, annexe A ; précise ADR-385 sans le changer ; `issuer` du PRD | Le détenteur des fonds reste un élément du contrat négocié (ADR-385, choix de la revue v3 gardé). En modèle `PLATFORM`, il tient les espèces du guichet ; l'argent reçu en ligne et les UV restent à la plateforme (ADR-313, en service). |
| D-013, C-D02-002 | docs/SPECIFICATION.md ; PRD.md | §3.1, §6.5 ; paramètres | Émetteur = plateforme ; réseau borné à l'organisateur de l'événement ; `issuer` retiré |
| C-D02-003 | docs/SPECIFICATION.md | §3.4, §4.3, §4.4 | Versements : préciser `LEGACY`, `PLATFORM` ou hors système |
| C-D02-004, C-D02-006 | docs/SPECIFICATION.md | annexe A | Définir UV, crédits payés et offerts, et les termes manquants |
| C-D02-005 | PRD.md ; docs/01 ; docs/comportement-utilisateurs.md | glossaires | Remplacer par un lien vers l'annexe A ; retirer la règle de remboursement |
| C-D02-007 | docs/SPECIFICATION.md | §4.3, §11, §12 | Tableaux d'états (contrat et redevance d'abord, D03) |
| C-D02-008 | packages/ledger-sql | schéma | Schéma consolidé produit depuis les migrations (D05) |
| D-014 | docs/SPECIFICATION.md ; docs/POINTS_OUVERTS.md ; contrat | §4.4, §5, §12.1 ; OP-N354 | Grand livre créé à l'acceptation |
| D-015 | docs/SPECIFICATION.md ; docs/POINTS_OUVERTS.md | §4.2, §12.1 ; OP-N355 | Conditions du grand livre commun |
| C-D02-010 | docs/SPECIFICATION.md ; docs/09 ; docs/i18n/glossaire.md | §3.1, §11.2 | Un terme par notion |
