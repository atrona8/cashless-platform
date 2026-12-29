# Note à l'équipe festivalier : mission AL (alignement sur la SPEC)

**Non envoyée. Le porteur décide de l'envoi.**

Version du 26 décembre 2026. Changements applicables dès la fusion de la mission AL dans `main`. `info.version` reste `1.0.0`.
Le contrat fait foi : `packages/contracts/openapi.yaml`.

## En premier : le QR commerçant dure toujours 60 s

Le terminal ne peut plus demander une autre durée (`ttl_seconds` : `60` seulement, avant 15 à 300). L'app n'envoie pas ce champ :
aucun appel à changer. Après un scan, afficher le temps restant d'après `expires_at` ; une demande expirée répond toujours
`409 PAYMENT_REQUEST_NOT_PENDING`.

## Le reste

Les autres ajouts concernent le back-office et le terminal (résolution d'anomalie, habilitation
des vendeurs, relevé par article, réglage SMS, recharge au guichet). Régénérer les types.

## Frais d'activation et caution (ADR-441)

La première recharge d'un bracelet doit couvrir les frais d'activation et la caution « sur le solde » de son événement.

- `GET /me/wallets` : `minimum_first_credit` par portefeuille, présent seulement si un minimum s'applique. L'afficher avant la
  saisie du montant.
- Demande de recharge sous le minimum : `422 TOPUP_BELOW_MINIMUM` avec `minimum_amount`. Aucun paiement n'est lancé.
- Une recharge peut finir `FAILED` avec `failure_reason = BELOW_MINIMUM` (frais changés entre la demande et le paiement) : rien
  n'est crédité et le montant payé reste à rendre au festivalier. Prévoir le message.
