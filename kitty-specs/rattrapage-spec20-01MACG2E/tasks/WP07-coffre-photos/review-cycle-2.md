---
affected_files: []
cycle_number: 2
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T11:47:19Z'
reviewer_agent: claude
wp_id: WP07
---

# Relecture de WP07 : rejet (2 constats à corriger)

## 1. Majeur : un passage d'effacement ne finit jamais quand le stockage ne répond plus et qu'il y a 100 clés ou plus

`apps/api/src/receipts/receipt-purge.worker.ts`, `runOnce` : la boucle ne s'arrête que si `claim` rend moins de 100
clés. Le commentaire « Les clés réservées ne sont pas rendues de nouveau avant 15 minutes : la boucle finit » est faux :
100 suppressions qui expirent à 10 s (`PHOTO_STORE_TIMEOUT_MS`) durent 1 000 s, plus que la réservation de 900 s. La
réclamation suivante rend de nouveau 100 clés, sans fin.

Preuve (spec temporaire, base `cashless_rv07`, vrai `MaintenanceProcessModule`, `delete` qui lève `Timeout` et avance
`claimed_at` de 10 s par appel) : 99 clés : 99 appels, fin ; 100 clés : 500 appels (5 par clé), arrêté seulement par le
garde-fou de l'essai.

Effet : `WorkerRegistry.runOnce` enchaîne les travailleurs en série (`processes/worker.ts`), donc
`staff-mirror-reconcile` (enregistré après) et tous les passages suivants du processus `maintenance` (purges, rappels de
clôture) sont bloqués tant que S3 ne répond pas ; l'alarme 4 n'est jamais rendue.

Correction attendue : borner le passage (par exemple : sortir dès qu'un lot contient un échec, ou un nombre maximal de
lots / une échéance de passage inférieure à 900 s), sans empêcher les clés saines d'être effacées au passage suivant
(la base sert d'abord les clés jamais essayées). Corriger le commentaire. Test vu rouge : 100 clés ou plus, toutes en
échec avec temps simulé, chaque clé n'est essayée qu'une fois par passage et `alarm()` vaut 4.

## 2. Moyen : rien ne prouve que le processus public ne peut pas supprimer

La séparation est vraie aujourd'hui, mais aucun test ne la garde. Mutation : ajouter `PhotoEraserModule` aux imports de
`app.module.ts` (le processus public reçoit `PHOTO_ERASER`) : 179 tests sur 179 restent verts
(`test/unit/receipts`, `architecture.spec.ts`, `test/integration/receipts`). Seul le sens inverse est gardé
(importateurs de `PhotoStoreModule`).

Correction attendue : un test par l'injection réelle (application `AppModule` : `get(PHOTO_ERASER, {strict:false})`
lève ; `MaintenanceProcessModule` : `get(PHOTO_ACCESS, …)` lève, à côté de `ReceiptVault`) et, dans « portée des
modules », les importateurs de `PhotoEraserModule` limités à `receipts/receipt-purge.worker.ts`. Vu rouge avec la
mutation ci-dessus.

## Mineurs, à consigner (non bloquants)

- Sur un vrai S3 sans `s3:ListBucket` (droits de l'ADR-417), un objet absent rend `AccessDenied` et non `NoSuchKey` :
  le motif `MISSING` devient `UNAVAILABLE` (500 dans les deux cas). À vérifier à la mission HE.
- `AWS_ENDPOINT_URL_S3` n'est pas refusé en production (seul `AWS_ENDPOINT_URL` l'est) alors que le SDK le lit quand
  aucune adresse n'est donnée ; défaut antérieur (copie des scellements), à porter à HE.
- `S3PhotoStore.get` charge l'objet sans borne de taille (le délai seul borne) ; l'empreinte est contrôlée après.
