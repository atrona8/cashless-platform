# D09 — Corrections proposées

Seule D-037 est appliquée avant la phase 3 (alertes et étape de CI).

| Source | Fichier | Section | Correction |
|---|---|---|---|
| D-035 | PROMPTS-A-ENVOYER.md ; PRD.md ; docs/POINTS_OUVERTS.md | nouvelle mission ; OP-N271, N278, N322 à N324, N326 | La mission d'hébergement est écrite, avec la liste des dettes de sécurité qu'elle lève et leur test. Elle est obligatoire avant tout argent réel. |
| D-036 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; PROMPTS-A-ENVOYER.md ; PRD.md | §3.3, §13 | Double authentification obligatoire pour `PLATFORM_ADMIN`, `OPERATOR_ADMIN` et `ORGANIZER_ADMIN`. La démo n'est pas concernée. |
| D-037 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; docs/POINTS_OUVERTS.md ; .github/workflows/ledger-tests.yml | §13.6 ; modifie ADR-44 ; OP-N37 | Les alertes GitHub de dépendances sont actives, et la CI échoue sur une faille élevée ou critique des dépendances de production. |
| C-D09-005 | docs/SPECIFICATION.md ; document d'exploitation | §13 | Fiches d'incident (D12) |
| C-D09-006 | docs/POINTS_OUVERTS.md | — | Liste unique « avant le premier événement réel » (D17) |
| C-D09-007 | — | — | Visibilité du dépôt à revoir avant la production |
