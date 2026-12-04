# Changements du contrat (`packages/contracts/openapi.yaml`)

| Opération | Changement | Rétrocompatible |
|---|---|---|
| création d'un événement | `funds_holder` décrit le détenteur du guichet ; `issuer` **retiré** (ADR-307) | non : retrait cité dans `contract-baseline.json` |
| lecture d'un grand livre / relevés | lignes de conversion visibles (`C-CONVERSION`) ; champ `funds_model` | oui (ajout) |
| `GET` position de la plateforme par devise | **nouveau**, rôle plateforme | oui |
| `GET` dette des guichets d'un événement | **nouveau** | oui |
| `GET` justificatif du versement au prestataire | **nouveau** | oui |
| demande de passage en créance (`DESK_DEBT_WRITEOFF`) | **nouvelle action** des demandes d'approbation | oui |
| versements | en `PLATFORM`, un seul bénéficiaire prestataire par événement (+ redevance plateforme) | sens changé, signalé aux équipes |

Les noms exacts des chemins suivent les conventions du contrat et sont fixés au lot qui les écrit.
