# Interfaces communes — mission RE

Fait foi sur les noms, codes et fichiers partagés entre lots. Un écart se signale à l'orchestrateur ; il ne se décide pas dans un lot.

## 1. Numéros réservés

| Objet | Numéro | Lot |
|---|---|---|
| Migration de la correction | `0165_cash_topup_correction.sql` | WP02 |
| Migration des messages | `0166_customer_message.sql` | WP06 |
| `post-roles.sql` | section 41 (WP02), section 42 (WP06) | — |
| ADR de la mission | ADR-475 (modifie ADR-447, exécute ADR-471) | WP01 |
| Points ouverts | OP-N454 achat « Autre » sans correction ; OP-N455 langue du festivalier et modèle Meta ; OP-N456 limite de la preuve du superviseur | WP01 |
| SPEC | version 1.10 | WP01 |

Aucun code `CLxxx` nouveau : `CL001` (montant, forme), `CL007` (solde), `CL029` (session), `CL035` (déjà annulée), `CL036` (non annulable),
`CL091` (validation). Objet d'un autre partenaire ou inconnu : `no_data_found`.

## 2. Base (WP02)

```sql
begin_cash_topup_correction(p_wrong_tx uuid, p_corrected_amount bigint, p_reason text, p_session uuid,
  p_device uuid, p_media uuid, p_cashier uuid, p_jti text, p_act_hash text) RETURNS uuid
finish_cash_topup_correction(p_correction uuid, p_reversal_tx uuid, p_corrected_tx uuid) RETURNS void
```

- `p_corrected_amount` nul = annulation totale. Table et invariants : `data-model.md`.
- `begin` relit tout en base (rien n'est cru sur parole) : recharge `TOPUP_CASH`, pas encore annulée, rattachée à `p_session` ; session
  `OPEN`, de ce caissier et de ce terminal ; bracelet actif du portefeuille ; `approval_token_grant_check(p_jti, 'correctDeskTopup',
  p_act_hash, p_device)` rend le superviseur, distinct du caissier. Jeton consommé dans la même transaction.
- Statut de l'événement, relu par `begin` : correction en `LIVE` seulement ; annulation totale en `LIVE` ou `CLOSING` ; refus à partir de
  `RECONCILING` (SPEC §12.1). L'API rend `EVENT_CLOSING`. Tests dans WP02 et WP04.
- Une correction est « en cours » tant que `reversal_tx_id` est nul. Elle ne survit pas au `COMMIT` dans cet état.
- Les fonctions de plafond ignorent une recharge annulée, et celle que vise une correction en cours **de la transaction courante**.

## 3. Ordre imposé dans une transaction (WP04)

terminal → session → bracelet → jeton consommé → `begin` → bonne recharge → annulation → `attach_cash_tx` des deux → `finish` → message
(WP06) → audit → `COMMIT`.

- Clés : `cash-topup-correction:<correction_id>:topup` et `…:reversal`. `metadata {correction_id, wrong_tx_id}`.
- La bonne recharge ne reprend ni frais d'activation ni caution.

## 4. Contrat et API (WP03, WP04, WP07)

- `correctDeskTopup`, `listCashTopupCorrections` : `contracts/contract-delta.md`. Aucun code de `ProblemCode` nouveau.
- Fichiers : `apps/api/src/topups/correction/` (WP04), `apps/api/src/topups/cash-corrections-list/` (WP07).
- `apps/api/test/support/mission-re-operations.ts` (WP03) liste les opérations pas encore servies ; chaque lot en retire la sienne et écrit
  ses cas d'isolement et de rôles. WP08 vérifie qu'elle est vide.

## 5. Message (WP06)

- Décision du 29/12/2026 (ADR-476) : liste et alerte dans l'application, en plus. Migration `0167_customer_notification.sql` (liste, jetons),
  `post-roles.sql` section 43. La ligne de la liste s'écrit dans la même fonction que la mise en file.

- `enqueue_cash_correction_message(p_correction uuid) RETURNS void` : sans effet si le portefeuille n'a pas de compte. Avec un compte :
  ligne de la liste et alertes ; WhatsApp ou SMS seulement si le téléphone est vérifié.
- WP04 l'appelle en dernier si elle existe ; tant que WP06 n'est pas fusionné, l'appel est ajouté par WP06.
