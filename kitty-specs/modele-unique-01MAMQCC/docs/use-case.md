# Cas d'usage : mission modele-unique-01MAMQCC

> État : **planifiée**, rien n'est codé (24/12/2026). Mission MU : un seul modèle d'argent, la plateforme détient les fonds (ADR-407, ADR-400, ADR-428, ADR-429). Un seul cas d'usage est nouveau : le virement d'un PSP vers la banque.

## Cas d'usage propres à cette mission (prévus)

| Cas d'usage | Acteur | Règle | Opération prévue |
|---|---|---|---|
| Demander l'enregistrement d'un virement PSP | Administrateur de la plateforme | PSP, montant net, référence bancaire ; rien n'est écrit au grand livre avant l'approbation (FR-008) | `requestPspSettlement` |
| Approuver le virement | Second administrateur de la plateforme | Distinct de l'auteur ; refus au-delà du solde du PSP, hors `LIVE` et `RECONCILING`, ou pour une référence déjà enregistrée (FR-009, FR-010) | approbation `PSP_SETTLEMENT` |
| Suivre les virements | Administrateur de la plateforme | Auteur, valideur, montant et référence visibles et audités (FR-011, FR-012) | `listPspSettlements` |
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
- Un résultat de versement attend toujours deux personnes.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Argent réel : PSP, caisses, rapprochements, versements ».

## Nécessaire pour cette mission ? Oui : un cas d'usage nouveau et des droits retirés.
## Complet ? Oui pour le plan (proposition de l'Agent le 24/12/2026, en attente de confirmation du porteur).
## Validé par : en attente du porteur
