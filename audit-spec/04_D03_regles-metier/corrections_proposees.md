# D03 — Corrections proposées

Rien n'est appliqué avant la phase 3.

| Source | Fichier | Section | Correction |
|---|---|---|---|
| D-016 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; docs/POINTS_OUVERTS.md | §4.2 (`uv_deadline`), §6.5 règle 5, §12.1 ; ADR-389 | Les UV non dépensées passent en casse au règlement de l'événement, comme dans le code actuel. Une date de remise à zéro, réglable par la plateforme (`uv_deadline`, 31 janvier par défaut), balaie ensuite ce qui reste des événements passés, dont les portefeuilles communs. Tranche OP-N359. |
| D-017 | docs/sync_protocol.md ; docs/SPECIFICATION.md ; docs/POINTS_OUVERTS.md | §5.4, §7.2 ; §9 | À la synchronisation, une annulation hors ligne est rejetée si elle sort de la fenêtre (heure corrigée), vient d'un autre terminal ou d'un autre vendeur. Tranche OP-N363. |
| D-018 | docs/sync_protocol.md ; docs/SPECIFICATION.md ; docs/POINTS_OUVERTS.md | §7.2 ; §5.7, §9.6, §12.2 (types d'anomalie) | Une vente hors ligne aux lignes de catalogue invalides est acceptée avec ses lignes et ouvre une anomalie. Tranche OP-N364. |
| D-019 | docs/SPECIFICATION.md ; packages/contracts/openapi.yaml ; docs/POINTS_OUVERTS.md | §3.4, §12.1 ; `createSaleReversalRequest`, `reversePayment` | Une vente s'annule en ligne en `LIVE` et `CLOSING`, quelle que soit la voie. En `RECONCILING`, seules passent les annulations venues d'une synchronisation. Tranche OP-N366. |
| D-020 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md ; docs/POINTS_OUVERTS.md | §4.3, §12.1 ; ADR-387, ADR-390 | Un événement accepté peut être retiré ou refusé avant `LIVE` si toutes ses écritures ont été annulées. Tranche OP-N357. |
| D-021 | docs/SPECIFICATION.md ; docs/POINTS_OUVERTS.md | §4.2, §4.3, §5.5, §12.1 ; OP-N355 ; complète D-015 | Grand livre commun : chaque contrat garde sa part de casse ; celle du dernier événement fréquenté par le festivalier s'applique. |
| C-D03-007 | packages/contracts/openapi.yaml ; PROMPTS-A-ENVOYER.md | `createFeeRule`, `replaceFeeRule` ; mission v3 | Refuser la portée `OPERATOR_CONTRACT` dès `LIVE` |
| C-D03-008 | docs/SPECIFICATION.md | §6.4 | À trancher en D17 avec les ADR-243 à 306 |
| C-D03-009 | docs/SPECIFICATION.md ; docs/DECISIONS_ADR.md | §0.2, §4.2, §4.3, §5.8, §6.1, §6.3, §12.1 ; ADR-389 | Retirer les restes listés |
| C-D03-010 | packages/contracts/openapi.yaml ; docs/POINTS_OUVERTS.md | deux demandes d'annulation ; OP-N365 | 422 partout (ADR-123) ; fermer OP-N365 |
