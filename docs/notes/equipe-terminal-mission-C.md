# Note à l'équipe de l'app terminal : guichet « Autre » (mission C, livrée par la mission RS)

Version du 22 décembre 2026. **À envoyer avant la fusion dans `main`** ; le porteur décide de l'envoi. Le contrat fait foi :
`packages/contracts/openapi.yaml`. Décisions : ADR-307, ADR-351, ADR-352, ADR-417, ADR-420 à ADR-422. La suite est dans
`docs/notes/equipe-terminal-mission-RS.md`.

## 1. `createCashTopup` est retirée

`POST /topups/cash` n'existe plus. `createDeskTopup` (`POST /topups/desk`) la remplace. Ne changent pas : la sécurité (trois preuves
du terminal et `X-Staff-Authorization`), les rôles (`CASHIER` ou `SUPERVISOR` de l'événement) et la clé `<série>:<seq>`.

| | `createCashTopup` | `createDeskTopup` |
|---|---|---|
| Corps | champs d'une recharge | les mêmes, plus `method` **obligatoire** (`CASH` ou `OTHER`), `other_method`, `proof` |
| Réponse | recharge | la même, plus `method`, `other_method`, `other_payment_id` |

- `other_method` : `WAVE`, `ORANGE_MONEY`, `CARD_TPE`, `BANK_TRANSFER` ou `OTHER`. Obligatoire avec `OTHER`, interdit avec `CASH`.
- `proof` : admis avec `OTHER` seulement.
- `cash_tendered` : avec `CASH` seulement.
- La recharge est rattachée à la session de caisse `OPEN` du terminal.

Espèces :

```json
{
  "amount": 10000,
  "currency": "XOF",
  "occurred_at": "2026-12-11T18:02:00Z",
  "tap_id": 918200,
  "method": "CASH",
  "cash_tendered": 10000
}
```

« Autre », avec la fin de la référence :

```json
{
  "amount": 25000,
  "currency": "XOF",
  "occurred_at": "2026-12-11T18:05:00Z",
  "tap_id": 918201,
  "method": "OTHER",
  "other_method": "WAVE",
  "proof": { "kind": "REFERENCE_SUFFIX", "reference_suffix": "7K2P" }
}
```

## 2. Preuve et superviseur

- Au-delà de `other_payment_proof_threshold` (10 000 par défaut), une preuve est exigée, au choix du caissier :
  - `REFERENCE_SUFFIX` : les 4 derniers caractères de la référence (lettres et chiffres) ;
  - `PHOTO` : `media_type` (`image/jpeg` ou `image/png`) et `content_base64`. 2 Mio au plus une fois décodée, corps de 3 Mio au plus.
- Au-delà de `other_payment_supervisor_threshold` (50 000 par défaut), l'en-tête `X-Approval-Token` est obligatoire. Le jeton vient
  de `createApprovalToken`, pour l'opération `createDeskTopup`. Il est donné par un `SUPERVISOR` de l'événement autre que le caissier,
  dure 5 minutes, sert une fois et vaut pour ce corps précis : tout changement du corps demande un nouveau jeton.
- La photo ne doit rester ni sur le terminal, ni dans ses journaux.

## 3. Refus à traiter

| Code | Statut | Que faire |
|---|---|---|
| `OTHER_PAYMENT_PROOF_REQUIRED` | 422 | Demander une preuve |
| `RECEIPT_INVALID` | 422 | Photo illisible, trop grande ou d'un autre format : la reprendre |
| `APPROVAL_REQUIRED` | 403 | Appeler un superviseur |
| `APPROVAL_INVALID` | 403 | Jeton expiré, déjà utilisé ou lié à un autre corps : en demander un nouveau |
| `OTHER_PAYMENT_NOT_ALLOWED` | 409 | Achat « Autre » impossible ici : espèces seulement |
| `PAYLOAD_TOO_LARGE` | 413 | Corps au-dessus de 3 Mio |
| `SERVICE_UNAVAILABLE` | 503 | Stockage des photos indisponible, rien n'est écrit : rejouer la même requête avec la même clé, ou recommencer avec la fin de la référence sous un nouveau numéro de séquence |

Après un refus `403`, `409` ou `422` de ce tableau, l'essai suivant part avec un **nouveau numéro de séquence** : sous l'ancienne clé, un
refus enregistré est rejoué et un corps différent est refusé (`IDEMPOTENCY_KEY_REUSED`). Après un `503`, rejouer la même
requête sous la même clé ; si le corps change, prendre un nouveau numéro.

**Jamais d'achat « Autre » hors ligne**, ni par la passerelle, qui le refuse.

## 4. Comptage et fermeture de la caisse

- `countCashSession` accepte `other_totals` : un total déclaré par moyen « Autre » utilisé, un seul par moyen. Un moyen sans achat se
  tait ou se déclare à 0 ; un total positif sur un moyen sans achat est refusé (`422`).
- Le comptage reste à l'aveugle : aucune réponse ne donne au caissier le montant attendu.
- `closeCashSession` refuse par `409 OTHER_COUNT_MISSING` si un moyen utilisé n'a pas de total au dernier comptage.
- Si une opération a touché la session après le dernier comptage, la fermeture est refusée (`409 CONFLICT_STATE`) : recompter, puis
  fermer (ADR-421).
- Si le terminal est révoqué, le comptage se fait au back-office par un superviseur (ADR-422). L'app n'a rien à faire.
- `CashSession.other_lines` vaut `null` dans la réponse de `countCashSession` et pour le caissier tant que la session est ouverte.
  Après la fermeture, la réponse de `closeCashSession` donne au superviseur, au terminal comme au back-office, le déclaré, l'attendu
  et l'écart par moyen.
- `note` : 200 caractères au plus. Le contrat annonce 500, mais l'API refuse au-delà de 200 (`422`).

## 5. Modèles Dart et passerelle

- Les modèles sont régénérés dans `packages/contracts/dart/lib/src/generated/` : `DeskTopupRequest`, `DeskTopupResult`, `OtherMethod`,
  `OtherPaymentProof`, `OtherCountLine`. `CashTopupRequest` disparaît.
- `EdgeStaffTokenAudit.route` vaut `createDeskTopup` au lieu de `createCashTopup` (passerelle, fermée jusqu'à la V2).
- La passerelle refuse désormais une recharge ou une caution sur la session de caisse d'un collègue, comme le serveur central.
