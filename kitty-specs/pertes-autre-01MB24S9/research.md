# Constats sur le code (30/12/2026)

| Sujet | Constat | Conséquence |
|---|---|---|
| Écriture directe | `cashless_app` n'a que `SELECT` sur `other_payment` ; la perte passe par `record_other_payment_loss` | La règle va dans cette fonction |
| Ordre des verrous | La perte écrit ses lignes, verrouille l'achat, puis la session ; le rapprochement ne verrouille que l'achat | Session d'abord partout |
| Unicité | `other_payment_loss_tx_once` : une écriture par achat | À remplacer sans perdre la garde |
| Plafond | `other_payment_loss_room` additionne les lignes de perte par achat | À compter par écriture |
| Ligne immuable | `other_payment_immutable` n'admet que `loss_tx_id` nul → rempli | À ouvrir au retour à nul, sous preuve |
| Annulation | `manual_transaction_reversal_guard` refuse tout `ADJUSTMENT` ; `manual_transaction_reversal_commit` tient la liste fermée | Deux portes à ouvrir, à la seule perte prouvée |
| Écriture manuelle | `manual_transaction_guard` accepte un `ADJUSTMENT` désigné par `loss_tx_id` | Marche pour une perte groupée |
| Statuts | `REVERSAL` en `RECONCILING` : synchronisations seulement ; en `SETTLING` : jamais | Règle propre à l'annulation d'une perte, en `RECONCILING` |
| Règlement | `SETTLING` exige `A-TRANSIT` à 0 (`DESK_DEBT_OPEN`) et n'admet pas `CASH_DEPOSIT` | Ni perte (rien en transit) ni annulation en `SETTLING` |
| Photo | `purge_after` posé par la perte ; effacement réservé par `receipt_upload.claimed_at` | L'annulation retire l'échéance si l'effacement n'est pas réservé |
| Caisse | Après la fermeture, un achat « Autre » ne s'annule plus (`CL029`) | L'attendu est stable |

**Écarté** : une ligne de perte par achat dans une perte groupée (répartition arbitraire du montant) ; l'annulation d'une part d'une perte groupée (le montant n'appartient à aucun achat).
