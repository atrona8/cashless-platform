---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T14:35:22Z'
reviewer_agent: claude
wp_id: WP15
---

# Relecture WP15 (cycle 1) : à corriger

**Point 1 (bloquant) : `ORGANIZER_ADMIN` lit le versement unique d'un grand livre `PLATFORM`.**
SPEC §11.4 : « Le prestataire lit seulement […] l'`ORGANIZER_ADMIN` n'y a aucun accès » ; `interfaces.md` §2 : lecture pour
`PLATFORM_ADMIN` et `OPERATOR_ADMIN`. Sonde réelle : `GET /v1/ledgers/{ledger_id}/payouts` par l'organisateur de l'événement
rend `200` avec le montant, la date due et le statut (et, par le même DTO, le motif de blocage et la référence saisie non
validée, champs ajoutés par ce lot). Cause : `payouts.service.ts` `scoped()` admet `PAYOUT_ROLES` sur `PLATFORM`.
Correction : sur un grand livre `PLATFORM`, refuser (`403`) la lecture des versements à qui n'y tient que `ORGANIZER_ADMIN` ;
`LEGACY` inchangé ; le contrat garde le rôle (cas `LEGACY`). Test rouge d'abord : organisateur `403` en `PLATFORM`, `200` en `LEGACY`.

**Point 2 (à corriger dans le même cycle) : la garde donne un prestataire à la plateforme sur un versement `LEGACY`.**
`payout-target.ts` `PlatformPayoutGuard` ne regarde pas `fundsModel` : sur un vrai versement `LEGACY`, `/validation`, `/block`,
`/unblock`, `/result-validation` et `/result/reject` entrent dans la transaction cloisonnée et seule la base refuse (`409`
constaté, rien d'écrit). `confirmPayout`, `listPayouts` et le justificatif se limitent à `PLATFORM` : faire de même ici
(refus avant `aim`), avec un test sur un vrai versement `LEGACY`.

**Point 3 (texte du contrat faux).** La description de `requestPayoutBatch` dit que le compte légal (`LEGAL`) « se demande
toujours ici ». Aucune ligne `LEGAL` n'est exprimable (`PayoutLine.beneficiary_party_id` obligatoire, `PAYEE_KINDS` sans
`LEGAL`, `payout-action.ts:311` refuse tout sauf `PLATFORM`). Corriger la description (et régénérer) ; ne pas étendre le
contrat sans le porteur.

**Point 4 (note de `move-task`).** Lister les retouches hors carte (audit.service, identity-tenant-context, BFF, audit-codes et
messages, platform.dto, provisional-defaults, tests d'autres dossiers) et les mutations, comme le demande la fiche.

Le reste est conforme : ne pas le reprendre.
