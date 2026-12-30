# Recherche — mission RE (relevé sur `main` `aa710b749`)

| # | Constat | Conséquence |
|---|---|---|
| R1 | `manual_transaction_reversal_commit` (`0163`) refuse l'annulation d'un `TOPUP_CASH` | Ouvrir ce type sous preuve (P1, P4) |
| R2 | `post_transaction` refuse un solde interdit à chaque écriture (`CL007`) | La bonne recharge passe avant l'annulation (P3) |
| R3 | `check_wallet_limits` (`0136`) et `wallet_topup_headroom` (`0150`) comptent toute recharge du mois, annulée ou non | À redéfinir (P5) |
| R4 | `posting_cash_desk_guard` (`0036`) admet tout mouvement sur une session ouverte du même terminal | Rien à changer |
| R5 | Le comptage périmé suit `cash_session_tx` | Rattacher les deux écritures (P7) |
| R6 | `activation_settled_at` marque le premier crédit payé passé (`0160`) | Une correction ne reprend pas les frais (P6) |
| R7 | `operator-fee.ts` et `operator-console.sql.ts` comptent les recharges annulées ; `event-charts.sql.ts` les exclut | Corriger les deux premiers (P8) |
| R8 | La validation sur place existe (`RequiresOnsiteApproval`), liée à l'empreinte de la requête exacte | Ajouter une opération à la liste fermée, au contrat et en base |
| R9 | `staff_notification` et `ops_claim_deliveries` ne visent que `app_user` | File séparée pour le festivalier (P10) |
| R10 | Aucune colonne ne porte la langue d'un festivalier | Français (P11) |
| R11 | Les vues de couverture (`0147`) regroupent une annulation avec son origine | À confirmer par un test, sans changement prévu |

## Options écartées

- **Annuler d'abord, recharger ensuite** : refusé dès que des frais ou un achat ont été pris (R2).
- **Variable de session pour lever le plafond** : l'application pourrait la poser elle-même.
- **Écriture de l'ajustement par différence** : `ADJUSTMENT` est borné à des cas fermés (ADR-433) et l'historique serait moins lisible.
- **Demande au back-office avec seconde approbation** : le festivalier attend ; la validation sur place existe déjà.

Dépendances : aucune ajoutée, contrôle de chaîne d'approvisionnement sans objet.
