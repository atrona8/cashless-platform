# Quickstart: vérifier la 14m

Prérequis : base Docker (`cashless-platform-pg17`, port 5433), base de lot (`PGDATABASE=cashless_<lot>`,
`bash packages/ledger-sql/scripts/reset-db.sh`), API et back-office de démonstration (voir la mémoire du poste).

## Annulation hors délai (SUP-08)

1. Sur la démonstration, régler `reversal_window_minutes` à 1, passer une vente au terminal, attendre 2 min.
2. Le terminal demande l'annulation (`createSaleReversalRequest`) : 201, demande `PENDING`.
3. Le superviseur de l'événement ouvre « Ventes : demandes d'annulation », se réauthentifie et valide : le solde du
   festivalier revient exactement, la vente est annulée, une seconde validation reçoit 409.
4. Variante : refus avec un motif, puis `listDeviceSaleReversalRequests` montre le motif au terminal.

## Portefeuilles bloqués (OPE-14)

Contestation de démonstration → portefeuille listé chez l'administrateur du prestataire → demande (réauthentification)
→ approbation par un second administrateur du prestataire → débloqué ; un administrateur de l'organisateur reçoit 403.

## Rappels (COM-08)

Événement LIVE avec `ends_at` passé d'1 h : `npm run worker -w @cashless/api -- closing-reminders --once` avec
l'horloge factice (hors production) → notification dans la cloche des administrateurs de l'organisateur ; avancer de
6 h trois fois → escalade aux administrateurs du prestataire ; passer l'événement en CLOSING → rappels arrêtés.

## Compte SMS (PLT-09)

Plateforme : régler le compte d'un prestataire (fournisseur factice), essai vers son propre téléphone, activer ; le
secret n'apparaît plus jamais. Le processus `notifier` envoie le SMS du rappel suivant (faux : enregistré, jamais
envoyé).

## Lectures

- Commerçant : versements (sans IBAN) et administrateurs (nom, date) de son commerce ; rien d'un autre.
- Plateforme : vue d'ensemble (agrégats), audit d'un prestataire avec motif ; la trace apparaît chez le prestataire.
- Organisateur : solde du compte d'attente sur l'écran des anomalies.
- Organisateur : code d'activation d'un caissier, affiché une fois.

## Contrôles

`npm run lint`, `npm run typecheck` (code de sortie, jamais à travers `| tail`), Jest API sur la base du lot, Jest du
back-office après tout ajout au contrat, pgTAP, `node tools/contract-stability/check.mjs`, `npm run i18n:status -w
@cashless/back-office`, Playwright axe sur les nouveaux écrans.
