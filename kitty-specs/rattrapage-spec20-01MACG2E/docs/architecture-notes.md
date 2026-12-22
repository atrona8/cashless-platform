# Notes d'architecture : mission rattrapage-spec20-01MACG2E

> État : **planifiée** (plan finalisé le 21/12/2026, rien n'est codé). Aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (prévus)

- **Base** (PostgreSQL 17) : migrations `0136` à `0138` (guichet « Autre », repris de C : type `TOPUP_OTHER`, comptes `A-AUTRE-*`, tables `other_payment`, `receipt_photo`, `cash_session_other_count`, vues `desk_debt` et `issuance_coverage` étendues, `post_transaction` redéfini depuis 0107, codes `CL093` à `CL096`, `purge_receipt_photos()`), `0139` (caution figée après `DRAFT`), `0140` (versements : délai et type de jours, jours fermés du prestataire, statuts `PREPARED` et `BLOCKED`, `ops_prepare_due_payouts`, résultat à deux, lien `royalty_line` vers `payout`, lecture du justificatif), `0141` (rappels depuis l'entrée dans l'état, réglages d'enrôlement), puis celles de l'alignement au premier numéro libre. Aucun `.sql` généré modifié à la main.
- **API centrale** (NestJS) : `topups/desk`, `cash-sessions`, `receipts/` (coffre sur le modèle d'`iban-vault.ts`), `reconciliation/`, `media/lifecycle` (casse confirmée), `payouts/`, `platform/closed-days/`, `royalty/`, `notifications/`, `operator-console/`, `devices/enrollment/`.
- **Processus de maintenance** : effacement quotidien des photos ; préparation des versements dus (auteur « système » explicite) ; rappels de clôture. Aucun conteneur nouveau.
- **Contrat** : `createCashTopup` retiré (ADR-307) ; `createDeskTopup`, `listOtherPaymentGaps`, `getOtherPaymentReceipt`, `validatePayout`, `blockPayout`, `unblockPayout`, `validatePayoutResult` ajoutés ; `releaseMedia`, `listPayouts`, `getPayout`, `confirmPayout`, `requestPayoutBatch`, jours fermés, `confirmRoyaltyPayment`, `getOperatorDashboard`, `countCashSession`, `closeCashSession` modifiés (liste soumise au porteur avant le lot du contrat).
- **Back-office** : finance, versements, jours fermés, redevance, tableau de bord du prestataire, politique hors ligne ; cinq langues.
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| La SPEC prime sur les tests, le schéma et le contrat (ADR-411) ; inventaire soumis avant alignement | Règle R1 du porteur ; un alignement qui affaiblit la sécurité reste soumis | Tests d'abord (ordre du 01/12) |
| Une mission pour C, D, F et G, avant MU (ADR-412) | Décision du porteur ; les lanes gardent les parties indépendantes | Missions séparées |
| Guichet « Autre » : décisions de la mission C reprises (écriture `TOPUP_OTHER`, compte par moyen, seuils sous plafond, jeton existant, déclaration au comptage, perte à deux) | Plan déjà arrêté le 11/12/2026, rien codé | Refaire le plan |
| Photo chiffrée en base, clé dans la configuration (écart accepté, OP-N324, ADR-352) | Stockage objet en Object Lock ; KMS reporté à l'hébergement | S3 chiffré par KMS |
| Casse : le terminal renvoie le montant affiché, le serveur compare sous verrou et refuse sans écrire | Lève OP-N225 ; le festivalier a vu le montant | Le serveur passe le solde sans vérifier |
| Versement préparé par le système, validé par **une** personne de la plateforme (ADR-413) | Le système prépare à date connue ; la plateforme paie (`PLATFORM`) | Validation à deux (refusée par le porteur) |
| **Écart de sécurité accepté : OP-N378** (une personne et le système au lieu de deux) | Borne : montant au plus le justificatif, bénéficiaire `OPERATOR`, `PLATFORM` ou `LEGAL`, validation réservée au `PLATFORM_ADMIN`, résultat toujours à deux | Retour à deux personnes ; levée par la mission HE |
| Le prestataire lit son versement, la plateforme agit (réduction de droits) ; justificatif ouvert au `PLATFORM_ADMIN` par fonction de lecture étroite | Renforcement ; OP-N237 levé sans droit de table | Droit de table |
| Préparation : fonction dédiée à auteur « système » (`cashless_maint`), jamais appelable par une personne | `create_payout_batch` exige un auteur humain | Réutiliser `create_payout_batch` |
| Redevance : ligne liée à un versement `PLATFORM` confirmé, même événement et même montant | Payer sa redevance est un versement de la plateforme à elle-même | Suivi séparé sans lien |
| Rappels depuis l'entrée dans l'état, escalade après 3, cinq langues | Alignement sur la SPEC ; la 14m comptait depuis `ends_at` et escaladait au 4e | Garder la cadence de la 14m |

## Écarts de sécurité ouverts à ce stade

OP-N324 (clé de la photo dans la configuration, levée par la mission d'hébergement), OP-N325 (photo d'un achat jamais rapproché, durée à fixer avec le juriste), **OP-N378** (validation du versement par une seule personne, levée par la mission HE ou sur demande du porteur). Tout autre écart trouvé par l'inventaire est soumis ligne par ligne. Fichiers à faire relire par une personne : `0136_desk_other_payment.sql`, `receipt-vault.ts`, `0140` (préparation, `settle_payout`, droits de `cashless_maint` et `cashless_platform`), `release.service.ts`, action `OTHER_PAYMENT_LOSS`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et tableau « Détail par mission ».

## Nécessaire pour cette mission ? Oui : un stockage chiffré nouveau, des migrations sensibles (`post_transaction`, versements) et deux écarts de sécurité consignés (proposition de l'Agent le 21/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (21/12/2026) ; les migrations de l'alignement s'ajoutent après l'inventaire ; à recaler à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 21/12/2026, en attente de confirmation du porteur.
