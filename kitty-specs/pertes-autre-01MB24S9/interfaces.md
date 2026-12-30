# Interfaces communes — mission PE

Fait foi sur les noms, codes et fichiers partagés entre lots. Un écart se signale à l'orchestrateur ; il ne se décide pas dans un lot.

## 1. Numéros réservés

| Objet | Numéro | Lot |
|---|---|---|
| Migration | `0168_other_loss_group_and_cancel.sql` | WP02 |
| `post-roles.sql` | section 44 | WP02 |
| ADR | ADR-477 (exécute ADR-427, complète ADR-420 et ADR-426, modifie ADR-447) | WP01 |
| Points ouverts | à partir d'OP-N468 | WP01, WP06 |
| SPEC | version 1.11 | WP01 |

Codes existants seulement : `CL082` (perte refusée : achat soldé, autres achats restants, plafond, liste changée), `CL001` (forme, écriture qui ne
correspond pas), `CL023` (demande d'approbation qui ne correspond pas), `CL035` (perte déjà annulée). Objet inconnu ou d'un autre partenaire :
`no_data_found`.

## 2. Base (WP02)

```sql
-- Verrou exclusif de la session ; première instruction de toute perte ou annulation. Rejouable dans la transaction.
other_payment_session_lock(p_session uuid) RETURNS void
-- État d'une session et d'un moyen. room NULL si la session n'est pas fermée.
other_payment_loss_state(p_session uuid, p_method text)
  RETURNS TABLE (shortfall bigint, room bigint, remaining_ids uuid[])
record_other_payment_loss(p_other_payment uuid, p_tx uuid) RETURNS void            -- existante, règle ajoutée
record_other_payment_group_loss(p_approval uuid, p_tx uuid) RETURNS void
begin_other_payment_loss_cancellation(p_approval uuid) RETURNS uuid
finish_other_payment_loss_cancellation(p_cancellation uuid, p_reversal_tx uuid) RETURNS void
```

- `shortfall` : attendu moins déclaré, jamais négatif. `remaining_ids` : achats restants, triés.
- Montant groupé : plus petit de `room` et de la somme des achats restants (une perte partielle d'avant PE peut laisser un reste plus grand).
- `other_payment_loss_room` garde sa signature et compte par écriture.
- Rapprochement (`other_payment_match_guard`) : verrou **partagé** de la même clé `other-payment-loss-session:<session>`, avant l'achat.
- La base relit la demande : `APPROVED`, action, cible, charge, deux personnes distinctes et actives, chacune `ORGANIZER_ADMIN` de
  l'organisateur de l'événement ou `OPERATOR_ADMIN` du partenaire.

## 3. Demandes d'approbation (WP04)

| Action | Cible | Charge |
|---|---|---|
| `OTHER_PAYMENT_GROUP_LOSS` | `cash_session_id` | `cash_session_id`, `other_method`, `amount`, `other_payment_ids` (triés), `reason`, `scope_type`, `scope_id` |
| `OTHER_PAYMENT_LOSS_CANCELLATION` | `loss_transaction_id` | `loss_transaction_id`, `amount`, `reason`, `scope_type`, `scope_id` |

Exécution d'une perte groupée : verrou de la session → état relu et comparé → `ADJUSTMENT` (clé `other-payment-group-loss:<demande>`) →
`record_other_payment_group_loss`.
Annulation : verrou de la session → `begin` → `REVERSAL`, source `BACKOFFICE` (clé `other-payment-loss-cancellation:<id>`) → `finish`.
`begin` relit le statut de l'événement sous verrou partagé : `LIVE` ou `RECONCILING`, sinon `CL004`.
La perte simple prend aussi le verrou de la session avant d'écrire.

## 4. Contrat, API, écran

- `contracts/contract-delta.md` fait foi. WP03 seul modifie `openapi.yaml`.
- `apps/api/test/support/mission-pe-operations.ts` (WP03) liste les opérations pas encore servies ; WP04 la vide.
- `loss_mode` : `SINGLE` si une perte simple passerait ; `GROUP` si la session a un manque, au moins deux achats restants et un reste positif ;
  `NONE` sinon. `loss_max_amount` : plus petit du reste et de l'achat (`SINGLE`), montant groupé (`GROUP`), 0 (`NONE`).
- Fichiers de l'API : `apps/api/src/other-payments/`. Écran : `apps/back-office/src/features/finance/`.
