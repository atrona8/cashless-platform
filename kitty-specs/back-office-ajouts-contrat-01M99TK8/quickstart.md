# Quickstart — 14h

```bash
node tools/contract-stability/check.mjs && node tools/contract-stability/check-baseline-decision.mjs
node tools/contract-stability/x-roles/apply.mjs --check
cd apps/api && PGDATABASE=cashless_wpXX npx jest test/integration/merchants test/integration/devices \
  test/integration/audit test/integration/platform test/integration/end-to-end/x-roles-matrix.spec.ts
cd apps/back-office && npx jest test/ui/merchant test/ui/supervision test/ui/audit test/ui/account test/ui/platform
```

Démonstration (API de la branche, back-office 3100) : `merchant.demo` (si semé) → Mes événements → ventes ;
`superviseur.demo` → poste de supervision ; `presta.demo` → journal d'audit ; `plateforme.demo` → Identité et SMS.
