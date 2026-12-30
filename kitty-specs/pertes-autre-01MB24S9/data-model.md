# Modèle de données (migration `0168`)

## `other_payment_group_loss`

| Colonne | Règle |
|---|---|
| `loss_tx_id` | clé primaire, `ADJUSTMENT` du même grand livre |
| `operator_id`, `ledger_id`, `cash_session_id`, `other_method` | session fermée avec un manque sur ce moyen |
| `amount` | plus petit du reste imputable et de la somme des achats couverts, au moment de l'écriture ; positif |
| `other_payment_ids` | tous les achats restants, triés, au moins deux |
| `approval_request_id` | unique |
| `requested_by`, `approved_by` | distincts |
| `reason`, `created_at` | motif de 3 à 500 caractères |

## `other_payment_loss_cancellation`

| Colonne | Règle |
|---|---|
| `id` | clé primaire |
| `operator_id`, `ledger_id`, `cash_session_id` | ceux de la perte |
| `loss_tx_id` | unique : une seule annulation |
| `reversal_tx_id` | unique ; nul pendant l'annulation, jamais au `COMMIT` |
| `other_payment_ids` | achats libérés |
| `approval_request_id` | unique |
| `requested_by`, `approved_by` | distincts |
| `reason`, `created_at` | motif de 3 à 500 caractères |

Les deux tables : RLS forcée par partenaire, ajout seul pour tout rôle ; `cashless_app` lit et n'écrit pas.

## États d'un achat « Autre »

```mermaid
stateDiagram-v2
    [*] --> Restant
    Restant --> Rapproché : ligne du relevé
    Restant --> Annulé : caisse ouverte
    Restant --> EnPerte : perte simple ou groupée
    EnPerte --> Restant : annulation à deux
```

## Invariants

1. Pertes en vigueur d'une session et d'un moyen, comptées par écriture ≤ plus petit du déclaré et de l'attendu, moins les achats rapprochés.
2. Une écriture de perte est liée à un seul achat, ou à tous ceux de sa ligne `other_payment_group_loss`.
3. Un achat n'est jamais à la fois rapproché, annulé ou en perte.
4. Une perte annulée n'est plus liée à aucun achat et a exactement une écriture inverse.
