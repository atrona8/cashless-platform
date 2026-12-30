# Note aux équipes du terminal et de l'application : correction d'une recharge en espèces

**Non envoyée.** Rédigée le 29/12/2026. Le porteur décide de l'envoi. Le contrat (`packages/contracts/openapi.yaml`) fait foi.
Rien n'est retiré : une version ancienne continue de marcher.

## Terminal (guichet `TOPUP_DESK`)

### Écran attendu

1. Le caissier relit le bracelet et choisit la recharge en espèces à corriger.
2. Il choisit **Corriger** (saisir le bon montant, plus petit) ou **Annuler** en entier.
3. Il choisit un motif : montant mal saisi (`AMOUNT_ERROR`), mauvais bracelet (`WRONG_MEDIA`), argent non reçu (`CASH_NOT_RECEIVED`).
4. Un superviseur de l'événement, autre que le caissier, saisit son identifiant et son code.
5. Le terminal montre l'ancien montant, le nouveau et le solde du bracelet. Jamais le théorique de la caisse.
6. Après une correction, la caisse demande un nouveau comptage avant de fermer.

S'il manque de l'argent au festivalier, on ne corrige pas : on fait une seconde recharge.

### Appels

1. `createApprovalToken` `POST /approval-tokens`, avec `operation_id` = `correctDeskTopup` et l'`act_hash` de la requête exacte
   qui suit (méthode, chemin, corps). Jeton de 5 minutes, à usage unique. Ici, `Idempotency-Key` est un UUID, pas le numéro du
   terminal. Code faux : `403 APPROVAL_INVALID`.
2. `correctDeskTopup` `POST /topups/desk/{transaction_id}/correction` : terminal, caissier (`X-Staff-Authorization`),
   `X-Approval-Token`, `X-Authority-Epoch`, `Idempotency-Key` `<série>:<seq>`. Corps : `mode`, `corrected_amount` (avec
   `CORRECT` seulement), `currency`, `reason`, `tap` ou `tap_id`, `cash_session_id`, `occurred_at`.
3. Réseau coupé : renvoyer la même requête avec la même clé. La réponse est la même, rien n'est écrit deux fois.

### Refus à afficher (rien n'est écrit)

| Code | Message à donner |
|---|---|
| `403 APPROVAL_REQUIRED`, `403 APPROVAL_INVALID` | Validation du superviseur à refaire. |
| `409 ALREADY_REVERSED` | Cette recharge est déjà corrigée ou annulée. |
| `422 REVERSAL_NOT_ALLOWED` | Cette opération ne se corrige pas, ou le bracelet n'est pas celui de la recharge. |
| `422 INSUFFICIENT_FUNDS` | Afficher `detail` : il dit si un montant corrigé plus grand reste possible. |
| `409 CONFLICT_STATE` | Caisse fermée, autre caissier ou autre terminal, ou bracelet déjà actif. |
| `409 EVENT_CLOSING` | L'événement ferme : seule l'annulation reste possible, puis plus rien. |
| `409 DEBIT_AUTHORITY_EDGE`, `409 STALE_AUTHORITY_EPOCH` | Correction impossible sur ce terminal pour le moment. |
| `409 TAP_UNUSABLE` ou code `MEDIA_*` | Relire le bracelet. |
| `503 SERVICE_UNAVAILABLE` | Réessayer avec la même clé. |

La correction n'existe pas hors ligne.

## Application du festivalier

### Écrans attendus

- **Notifications** : liste (`listMyNotifications` `GET /me/notifications`), pastille (`getMyNotificationUnreadCount`), marquage lu
  (`markMyNotificationRead`). Titre et texte viennent du serveur, dans la langue de `Accept-Language`. Gardées 12 mois.
- **Historique** : la recharge erronée, son annulation et la bonne recharge sont liées par `reverses_id`, `reversed_by_id` et
  `corrects_id` (sur la bonne recharge, `null` ailleurs).

### Alerte sur le téléphone

- À la connexion : `registerMyPushToken` `PUT /me/push-tokens/{installation_id}` (`platform` `ANDROID` ou `IOS`, `token`).
- **À la déconnexion : `deleteMyPushToken` `DELETE /me/push-tokens/{installation_id}`.** Sans cet appel, le téléphone continue de
  recevoir les alertes du compte.
- `markMyNotificationRead`, `registerMyPushToken` et `deleteMyPushToken` exigent un `Idempotency-Key` (UUID).
- Aucune réponse ne rend le jeton. L'alerte a un texte général : l'application ouvre la liste pour le détail.
- L'alerte est éteinte tant que les clés Firebase et Apple ne sont pas posées (OP-N457) ; la liste marche.
