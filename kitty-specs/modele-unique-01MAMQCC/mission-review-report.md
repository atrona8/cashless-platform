# Rapport de revue : `modele-unique-01MAMQCC`

**Mission** : MU, modèle d'argent unique (n° 30), 16 lots approuvés
**Date** : 2026-12-26
**Base** : `ab731e4b0` ; **squash** `32a1fdfd7` ; **dans `main`** : PR #87, `5dd92410b`
**Relecteur** : agent distinct des implémenteurs. Ce n'est pas la relecture par une personne (`docs/passation-MU/relecture-humaine.md`).
**Verdict** : **PASS WITH NOTES**. Aucun constat critique ou élevé ; deux constats moyens, consignés en OP-N405 et OP-N406.

## Portes

| Porte | Résultat |
|---|---|
| Contrat (`check.mjs`, `check-baseline-decision.mjs`) | Code 0 ; écarts limités à la liste acceptée (`contract-delta.md`) |
| Lint, types, tests | CI de la PR #87 verte : `jest-api` 1 à 4, `ledger` |
| Lots hors ligne | 95 % des lots en 24,2 s au plus en CI, seuil de 60 s |
| Base neuve contre base existante sans données | Schémas identiques |
| Issue matrix, commandes propres au dépôt spec-kitty | Sans objet ici |

## Couverture des exigences

« Lu » : test lu par le relecteur et jugé probant. « Non lu » : test localisé, contenu non vérifié par lui.

| Exigence | Jugement |
|---|---|
| FR-001, FR-002 | Partiel : titulaire, banque et PSP gardés ; émetteur non gardé (DRIFT-1) |
| FR-003 | Test faible : recherche de deux mots dans les définitions |
| FR-004, FR-006, FR-012 | Code conforme ou test localisé ; tests non lus |
| FR-005 | Ancien schéma reconstitué à la main dans le test |
| FR-007, FR-014, FR-018, FR-019 | Contrôle manuel, sans test automatisé |
| FR-008 à FR-010, NFR-004 | Lu, probant |
| FR-011 | Audit lu et probant ; test du rapprochement non lu |
| FR-013 | Conforme, comparaison refaite par le relecteur |
| FR-015 | Notes aux équipes non lues |
| FR-016, FR-017 | Étape de CI `check:schema` ; mutations manuelles seulement |
| NFR-001, NFR-002, NFR-003, NFR-005 | Non rejoués ; le « +10 % » et la durée ne sont pas automatisés |

## Constats

- **DRIFT-1, moyen, né de MU (OP-N405)** : la garde de `0146` vérifie `funds_holder_id`, la banque et les PSP, jamais `ledger.issuer_id`.
  Sous `cashless_app`, un grand livre d'événement émis par l'organisateur est accepté en écriture directe (essai annulé). Aucun chemin de
  l'API n'y mène. `event.issuer` existe encore, défaut `ORGANIZER`, alors que la SPEC §4.4 le dit retiré.
- **DRIFT-2, moyen, né de MU (OP-N406)** : `0146` porte « à faire relire par une personne », mais n'a jamais été inscrite dans la liste de
  relecture. Elle a été fusionnée sans relecture déclarée.
- **DRIFT-3, faible** : restes de l'ancien modèle (SPEC §« recharge », « si le prestataire est émetteur » ; branches mortes de
  `create_payout_batch_core`).
- **RISK-1, faible** : la borne du solde PSP n'est sérialisée qu'entre virements ; un autre débit simultané du compte pourrait le rendre
  négatif. Lu dans le code, non reproduit.
- **RISK-2, faible** : une même référence bancaire passe sur deux grands livres (voulu pour un virement groupé).
- **RISK-3, faible** : une demande de virement est acceptée quel que soit le statut de l'événement ; le refus vient à l'approbation.
- **RISK-4, faible** : le second administrateur n'a pas de liste des demandes en attente ; elles expirent en 24 h.
- **RISK-5, faible** : `approval-target.ts` essaie les prestataires un par un ; le coût croît avec leur nombre.
- **RISK-6, faible, antérieur** : `check-baseline-decision.mjs` se satisfait d'une ancienne ligne « Décision du porteur ».

## Écarts de sécurité ouverts

| Point | Sujet |
|---|---|
| OP-N393 | La base croit les identités de l'API ; antérieur, étendu au virement PSP. **Sans ADR, sans mission, sans test de limite** |
| OP-N405 | Émetteur du grand livre non gardé en base |
| OP-N406 | `0146` sans relecture par une personne |
| OP-N392 (ADR-432), OP-N237 | Configuration PSP de la plateforme : ni création ni suspension par l'API (mission HE) |
| OP-N236 | Concentration des fonds chez la plateforme |
| OP-N378 | Versement préparé par le système, validé par une seule personne |
| OP-N395, OP-N397 | Virement PSP mal saisi ou tardif sans correction dédiée |
| OP-N401 | Reprise après reconnexion dans d'autres formulaires |
| OP-N404 | `check-schema.sh` peut viser un serveur partagé |

OP-N388 est levé (relecture par une personne déclarée le 26/12/2026) ; son test de limite reste obligatoire.
OP-N402 et OP-N403 concernent la démonstration.

## Non vérifié par le relecteur

Aucune suite rejouée ; écrans non ouverts ; démonstration non régénérée ; arrêt de la mise à jour sur une vraie base contenant l'ancien
modèle ; `table-protection.md` ligne à ligne ; comptes rendus des lots parcourus par recherche de mots seulement.

## Rétrospective

`retrospective.yaml` a été écrite à la consolidation (`f601b677d`). Lecture : `spec-kitty retrospect summary` ; propositions :
`spec-kitty agent retrospect synthesize --mission modele-unique-01MAMQCC` (à blanc par défaut).
