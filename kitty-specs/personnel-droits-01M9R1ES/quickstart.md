# Vérifier la mission E

Prérequis : base Docker du lot, Keycloak de `exports/keycloak` avec le royaume `cashless-terminal` importé, semis de
démo rejoué (`tools/demo-data/`).

1. **Nettoyage** : avant `0128`, semer un `CASHIER` de portée `ORGANIZER` et un `SUPERVISOR` attribué par un
   `OPERATOR_ADMIN` ; après : 0 ligne active hors règle, autant de lignes `ROLE_REVOKED_BY_RULE` que de retraits, témoin
   conforme intact (SC-002).
2. **Qui gère qui** : `apps/api/test/integration/end-to-end/x-roles-matrix.spec.ts` (cas `people`) : matrice
   administrateur × rôle visé × action, 100 % conforme (SC-001).
3. **Back-office** : se connecter en `orga.demo`, « Utilisateurs » : créer un caissier pour l'événement A, code affiché
   une fois (ORG-12) ; en `presta.demo`, le caissier apparaît « lecture seule », sans bouton.
4. **Caissier** (SC-003) : `activateCashier` avec le code, PIN `482913` ; `createStaffSession` depuis le guichet →
   jeton ; le même jeton présenté par un autre terminal → `401`. 5 PIN faux → `401 STAFF_PIN_INVALID` pendant 15 min (audit `STAFF_LOCKED`) ; `unlockCashier`
   par `superviseur.demo` → session possible.
5. **Approbation** : `createApprovalToken` par le superviseur pour `unlockVendor` ; rejouer le jeton, ou l'utiliser
   pour une autre opération → `403 APPROVAL_INVALID`.
6. **Secrets** (SC-005) : test de parcours journalisé : 0 occurrence des codes, PIN et jetons semés dans les journaux,
   `audit_log` et `idempotency_record`.
7. **Production** : `production-guard.spec.ts` : démarrage refusé avec le faux Keycloak terminal, le faux SMS, le faux
   e-mail.
8. **CI** : contrat, lint, typecheck (code de sortie), Jest du back-office, `npm run i18n:status -w @cashless/back-office`.
