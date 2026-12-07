# Quickstart — 14f

```bash
npm run check:stability                                   # contrat, x-roles, base de stabilité
node tools/contract-stability/check-baseline-decision.mjs
npm --workspace @cashless/api run typecheck && npx jest -w @cashless/api <chemins>   # base Docker, en série
npm --workspace @cashless/back-office run gen:roles -- --check
npm --workspace @cashless/back-office run typecheck
cd apps/back-office && npx jest --selectProjects ui server --runInBand
```

Démonstration : `presta.demo` (OPE-01, OPE-06, OPE-07, OPE-09, OPE-11, OPE-12), `orga.demo` (ORG-06 à ORG-19),
superviseur et commerçant de démonstration (SUP-09, MCH-04). Essai SMTP en local : `SMTP_KEYRING` réglé, faux client
SMTP en développement ; le vrai client ne part qu'avec un serveur joignable non privé.
