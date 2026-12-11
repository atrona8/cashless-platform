# Quickstart : vérifier la mission C

Prérequis : base de test recréée (`apps/api/test/support/db.ts`, `PGDATABASE` du lot), migrations jusqu'à `0123`.

1. **Achat « Autre » simple** : session ouverte sur un terminal `TOPUP_DESK` d'un événement `LIVE` du modèle
   `PLATFORM`, `createDeskTopup` `{ method: OTHER, other_method: WAVE, amount: 8000 }` → `201` ; le bracelet a 8 000 UV
   payées ; `A-AUTRE-WAVE` = 8 000 ; contrôles du grand livre à 0 (`tools/activite-simulee/controles.sql`).
2. **Preuve** : 10 001 sans `proof` → `422 OTHER_PAYMENT_PROOF_REQUIRED` ; avec `REFERENCE_SUFFIX` → `201`.
3. **Superviseur** : 50 001 avec preuve sans `X-Approval-Token` → `403 APPROVAL_REQUIRED` ; jeton d'un superviseur
   distinct → `201` ; même jeton rejoué → `403 APPROVAL_INVALID` ; jeton du caissier lui-même → refus.
4. **Hors périmètre** : grand livre `LEGACY` → `409 OTHER_PAYMENT_NOT_ALLOWED` ; plafond dépassé →
   `422 WALLET_LIMIT_EXCEEDED`, rien d'écrit.
5. **Fermeture** : comptage `{ counted: 20000, other_totals: [{ WAVE, 28000 }] }` après 30 000 de Wave, fermeture par
   un superviseur qui n'a pas compté → `CASH_CLOSE` : `A-TRANSIT` +48 000, manque de 2 000 au payeur des écarts,
   comptes de la session à 0 ; sans `other_totals` → `409 OTHER_COUNT_MISSING`.
6. **Dette et dépôt** : `desk_debt.outstanding` = 48 000 ; `SETTLING` refusé (`DESK_DEBT_OPEN`) ; dépôt de 48 000 à deux
   → dette à 0 ; dépôt de 48 001 → refus.
7. **Rapprochement** : relevé CSV du compte `A-AUTRE-WAVE` importé, ligne rapprochée d'un achat ; un achat sans ligne
   apparaît dans `listOtherPaymentGaps` ; `OTHER_PAYMENT_LOSS` à deux → `ADJUSTMENT`, dette réduite.
8. **Photo** : achat avec photo PNG ; `getOtherPaymentReceipt` par `ORGANIZER_ADMIN` → image et audit ; par `CASHIER`
   → `403` ; après rapprochement et `purge_receipt_photos(now + 91 jours)` → `410`.
9. **Production** : démarrage avec `NODE_ENV=production` sans `RECEIPT_KEYRING` → refusé.
10. **Contrat** : `createCashTopup` absente du contrat et du code vivant (`git grep`, hors exceptions de
    `occurrence_map.yaml`) ; contrôle de stabilité vert.
