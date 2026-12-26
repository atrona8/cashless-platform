# Cas d'usage : mission modele-unique-01MAMQCC

> État : **codée, relue** (16 lots approuvés le 26/12/2026 ; acceptée et consolidée le même jour, squash `32a1fdfd7` ; fusionnée dans `main` par la PR #87, `5dd92410b`). Mission MU : un seul modèle d'argent, la plateforme détient les fonds (ADR-407, ADR-400, ADR-428, ADR-429). Un seul cas d'usage est nouveau : le virement d'un PSP vers la banque.

## Cas d'usage propres à cette mission

| Cas d'usage | Acteur | Règle | Opération |
|---|---|---|---|
| Demander l'enregistrement d'un virement PSP | Administrateur de la plateforme | PSP, montant net, référence bancaire ; rien n'est écrit au grand livre avant l'approbation (FR-008) | `requestPspSettlement` |
| Approuver le virement | Second administrateur de la plateforme | Distinct de l'auteur ; refus au-delà du solde du PSP, hors `LIVE` et `RECONCILING`, ou pour une référence déjà enregistrée ; connexion de moins de 300 s (FR-009, FR-010) | approbation `PSP_SETTLEMENT` |
| Suivre les virements | Administrateur de la plateforme | Auteur, valideur, montant et référence visibles et audités (FR-011, FR-012) | `listPspSettlements` |
| Lire le détail par partie d'un versement refait après un échec | Administrateur de la plateforme ou du prestataire | Ajout du porteur, 24/12/2026 (ADR-431) ; lecture seule, total inchangé | `getOperatorPayoutJustification` |
| Lire l'état réel de la base | Relecteur | Un fichier produit depuis les migrations ; la CI refuse un fichier périmé (FR-016, FR-017) | `check:schema` |

```mermaid
flowchart LR
    A([Administrateur 1])
    B([Administrateur 2])
    UC1((Demander un virement PSP))
    UC2((Approuver le virement))
    UC3((Suivre les virements))
    A --> UC1
    A --> UC3
    B --> UC2
    B --> UC3
```

## Cas retirés

- L'organisateur ne demande, n'exporte et ne confirme plus aucun versement ; le prestataire n'en confirme plus. Ces droits n'existaient que pour l'ancien modèle.
- L'organisateur ne lit plus une demande d'approbation de versement (OP-N391, constaté en cours de mission).
- Un résultat de versement attend toujours deux personnes.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Argent réel : PSP, caisses, rapprochements, versements ».

## Nécessaire pour cette mission ? Oui : un cas d'usage nouveau et des droits retirés.
## Complet ? Oui, recalé à la revue du 26/12/2026 (proposition de l'Agent, en attente de confirmation du porteur ; le plan avait été confirmé le 24/12/2026).
## Validé par : le porteur le 24/12/2026
