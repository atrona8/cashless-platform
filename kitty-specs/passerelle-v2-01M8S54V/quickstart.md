# Quickstart — Passerelle locale reportée en V2

## Vérifier la garde

```bash
npm run reset-db -w @cashless/ledger-sql
npm run test:pgtap -w @cashless/ledger-sql      # dont tests_gateway_v2_guard.sql
cd apps/api && SKIP_LATENCY=1 npx jest test/unit/production-guard.spec.ts test/unit/processes.spec.ts
```

## Lancer à la main les tests de la passerelle (hors production)

1. Base de test neuve, puis ouvrir l'interrupteur **en propriétaire de la base** (jamais en production) :
   ```sql
   INSERT INTO gateway_v2_switch (operator_id, enabled) VALUES ('<prestataire de test>', true)
     ON CONFLICT (operator_id) DO UPDATE SET enabled = true, changed_at = now();
   ```
2. Lancer les preuves de bout en bout comme le faisait la CI (sans `tools/dev-db/env.sh`) :
   ```bash
   cd apps/gateway && npx jest -c test/e2e/jest.e2e.config.cjs --runInBand
   ```
3. Refermer l'interrupteur (`enabled = false`) ou jeter la base.

## En production

Rien à faire : le processus `edge` et la passerelle refusent de démarrer, la base refuse l'inscription.
