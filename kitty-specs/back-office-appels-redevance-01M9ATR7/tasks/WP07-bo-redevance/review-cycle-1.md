---
affected_files: []
cycle_number: 1
mission_slug: back-office-appels-redevance-01M9ATR7
reproduction_command:
reviewed_at: '2026-12-08T15:05:55Z'
reviewer_agent: claude
wp_id: WP07
---

# Relecture WP07 — retour 1 (corrections ciblées)

## R1 (à corriger) — « Contester » proposé hors contrat
`apps/back-office/src/features/royalty/royalty-screen.tsx:298-299` : la vue prestataire propose « Contester » sur une ligne `CONTESTED`.
Le contrat (`openapi.yaml`, `contestRoyaltyLine`) ne l'autorise que sur `TO_VALIDATE` et `TO_PAY` (409 `CONFLICT_STATE` sinon). Le contrat prime sur le prompt.
Correction : `contestable = status === 'TO_VALIDATE' || status === 'TO_PAY'`. Ajouter un test : aucune action « Contester » sur une ligne `CONTESTED`.

## R2 (à corriger, petit) — garde explicite du délai
`royalty-delay.tsx:25` / `royalty-screen.tsx:253` : protéger `ContestDelayCard` (écriture) par `can('setRoyaltyContestDelay')` (formulaire masqué ou en lecture seule sans ce droit).

## Hors retour (consignés, non exigés)
R3 minimum de 10 caractères jugé par l'API ; R4 dialogue de paiement maison (focus, Échap, date future) ; R5 affichage des montants.
