# Ajouts au contrat — à accepter par le porteur avant le code

Rien n'est retiré ni modifié. Un terminal ou une application qui ignore ces ajouts continue de marcher.

## 1. `correctDeskTopup` — `POST /topups/desk/{transaction_id}/correction`

- **Accès** : terminal `TOPUP_DESK`, et caissier de la session (`X-Staff-Authorization`), et `X-Approval-Token` d'un superviseur : toujours obligatoire.
- **Corps** : `mode` (`CORRECT` ou `CANCEL`), `corrected_amount` (avec `CORRECT` seulement), `currency`, `reason`, lecture du bracelet, `cash_session_id`, `occurred_at`.
- **Réponse `201`** : `correction_id`, `reversal_transaction_id`, `corrected_transaction_id` (nul pour `CANCEL`), ancien et nouveau montant, solde du bracelet. Jamais le théorique de la caisse.
- **Refus**, avec des codes existants : `APPROVAL_REQUIRED`, `APPROVAL_INVALID`, `ALREADY_REVERSED`, `REVERSAL_NOT_ALLOWED`, `INSUFFICIENT_FUNDS`, `CONFLICT_STATE`, `EVENT_CLOSING`, `VALIDATION_FAILED`.

## 2. `listCashTopupCorrections` — `GET /events/{event_id}/cash-topup-corrections`

- **Accès** : `SUPERVISOR` de l'événement, `ORGANIZER_ADMIN`.
- **Filtres** : caissier, superviseur, période ; par pages.

## 3. Liste des opérations validables sur place

`correctDeskTopup` s'ajoute aux cinq valeurs acceptées lors de l'émission du jeton d'un superviseur.
