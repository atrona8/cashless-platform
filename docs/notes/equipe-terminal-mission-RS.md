# Note aux équipes clientes : mission RS (rattrapage de la SPEC 2.0)

Version du 22 décembre 2026. **À envoyer avant la fusion dans `main`** ; le porteur décide de l'envoi. Le contrat fait foi :
`packages/contracts/openapi.yaml`. Lire d'abord `docs/notes/equipe-terminal-mission-C.md` pour le guichet « Autre ».

## 1. App terminal

### `createCashTopup` retirée

Voir la note de la mission C : `createDeskTopup` la remplace, avec `method` obligatoire.

### `releaseMedia` : la casse se confirme

S'il reste un solde payé sur le bracelet, il est perdu pour le festivalier. L'app affiche ce montant, obtient son accord, puis
l'envoie dans `confirmed_breakage`.

```json
{ "tap_id": 918300, "confirmed_breakage": 2500 }
```

| Code | Statut | Sens |
|---|---|---|
| `BREAKAGE_CONFIRMATION_REQUIRED` | 422 | Un solde payé reste et le champ manque. Rien n'est écrit |
| `BREAKAGE_MISMATCH` | 409 | Le montant diffère du solde réel, par exemple après une vente entre-temps. Relire le solde, le réafficher, redemander l'accord |
| `DEPOSIT_NOT_REFUNDABLE` | 409 | Caution de mode `FROM_BALANCE` : elle n'est jamais rendue, le festivalier garde le bracelet (ADR-415) |

Solde payé nul : champ absent ou à 0. Une app qui n'envoie pas ce champ ne pourra plus restituer un bracelet qui a un solde.

## 2. Back-office et autres clients de l'API

- **Versement unique du modèle `PLATFORM`** (ADR-413) : le système le prépare à sa date. La plateforme le valide (`validatePayout`),
  le bloque ou le débloque avec un motif (`blockPayout`, `unblockPayout`). Le résultat est saisi par une personne (`confirmPayout`)
  puis validé (`validatePayoutResult`) ou refusé (`rejectPayoutResult`, ADR-418).
  - `Payout.status` gagne `PREPARED` et `BLOCKED` ; `approval_request_id` et `approved_by` peuvent être `null`.
  - `requestPayoutBatch` est refusée pour le bénéficiaire `OPERATOR` (`409 PAYOUT_TRANSITION_REFUSED`). Elle reste ouverte à la
    redevance et au compte légal (`beneficiary_kind: LEGAL`).
  - En modèle `PLATFORM`, le résultat de **tout** versement, redevance et compte légal compris, est saisi puis validé par deux
    `PLATFORM_ADMIN`. Un `OPERATOR_ADMIN` reçoit `403` sur `confirmPayout`, même pour un lot qu'il a demandé.
  - Refus nouveaux : `PAYOUT_TRANSITION_REFUSED`, `PAYOUT_SAME_PERSON` (409).
  - Le contrat ne dit pas qui a saisi un résultat : le client propose la validation, l'API refuse la même personne.
- **`exportPayoutBatch`** exige une connexion de moins de 300 secondes : `401 REAUTH_REQUIRED` sinon (ADR-424). Se reconnecter, puis
  relancer. Ce `401` n'est pas une fin de session.
- **`countCashSession`** accepte un `SUPERVISOR` sans terminal, seulement si le terminal de la session est révoqué (ADR-422).
- **`confirmRoyaltyPayment`**, événement en modèle `PLATFORM` : `payout_id` est exigé et désigne un versement confirmé au bénéficiaire
  `PLATFORM`, du même événement et du même montant. En modèle `LEGACY`, ne pas l'envoyer. Sinon : `409 ROYALTY_PAYOUT_MISMATCH`.
- **Caution d'un lot** : elle ne change plus une fois l'événement sorti du brouillon, `409 DEPOSIT_FROZEN` (ADR-412).
- **Jours fermés** : `listClosedDays`, `addClosedDay` et `removeClosedDay` sont ouvertes à `OPERATOR_ADMIN` pour son prestataire. Un
  jour passé, ou qui a servi à dater un versement encore préparé ou bloqué, ne se retire plus : `409 CLOSED_DAY_LOCKED`.
- **Tableau de bord** : trois alertes de plus, `CLOSING_LATE`, `PAYOUT_BLOCKED`, `ENROLLMENT_FAILURES`. Un client doit accepter une
  valeur inconnue.
- **Achats « Autre »** : `listOtherPaymentGaps`, `getOtherPaymentReceipt` (photo, chaque lecture est au journal d'audit),
  `requestOtherPaymentLoss` (à deux personnes).
- **Compte légal** : son solde n'est pas exposé par l'API.
