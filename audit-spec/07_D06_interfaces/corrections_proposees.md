# D06 — Corrections proposées

Rien n'est appliqué avant la phase 3.

| Source | Fichier | Section | Correction |
|---|---|---|---|
| D-029 | docs/SPECIFICATION.md ; packages/contracts/openapi.yaml ; PRD.md ; PROMPTS-A-ENVOYER.md | §8, §10.1 ; `DeviceConfig`, ouverture de session | La plateforme fixe une version minimale de l'application des terminaux. En dessous, le terminal est averti, puis ne peut plus ouvrir de nouvelle session ; une session en cours n'est jamais coupée. |
| D-030 | packages/contracts/openapi.yaml ; PROMPTS-A-ENVOYER.md ; docs/DECISIONS_ADR.md | mission de la revue v3 (D-006) | Tous les changements du contrat d'API décidés pendant l'audit partent dans la mission de la revue v3, en une seule version annoncée aux équipes clientes. |
| C-D06-003 | docs/SPECIFICATION.md | §10.2 | Liste fermée des écritures sans clé, avec test |
| C-D06-004 | docs/SPECIFICATION.md ; packages/contracts/openapi.yaml | §10, §13 | Limite de débit générale (valeurs : D08) |
| C-D06-005 | docs/SPECIFICATION.md | §5.7, §10.1 | Tableau des codes d'erreur produit depuis le contrat |
| C-D06-006 | packages/contracts/openapi.yaml ; docs/SPECIFICATION.md | `info`, `servers`, `VendorPinChange` ; §10.1, §10.4 | Version du contrat, serveurs, restes |
