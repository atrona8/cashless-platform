# Quickstart — vérifier la mission B

Base Docker locale et réglages du poste : voir la mémoire du projet (base partagée, tests en série).

```bash
# Base : migrations puis pgTAP
npm run db:migrate            # applique 0104
npm run test:pgtap            # dont tests_refund_removal.sql

# Fichiers générés (jamais modifiés à la main)
python3 packages/ledger-sql/gen_tests.py
python3 packages/ledger-sql/gen_golden.py
bash packages/ledger-sql/scripts/check-generated.sh

# Contrat
npm run generate && npm run generate:dart -w @cashless/contracts
npm run check -w @cashless/contracts
npm run check:stability
node tools/contract-stability/x-roles/apply.mjs --check

# API (en série)
npm test -w apps/api -- --runInBand
```

Les noms exacts des scripts npm sont à reprendre de `package.json` au lot ; la commande de régénération des fichiers
générés est celle de `scripts/check-generated.sh`.

## Parcours manuel

1. Événement `LIVE`, bracelet à 3 000 UV, caution remboursable de 1 000 : `releaseMedia` → 1 000 rendus en espèces,
   casse de 3 000, bracelet restitué, portefeuille à zéro.
2. Bracelet à 95 000 UV, plafond 100 000 : `createCashTopup` de 10 000 → `422 WALLET_LIMIT_EXCEEDED`, rien d'écrit ;
   de 5 000 → accepté.
3. Événement en `SETTLING` avec soldes restants : étape `BREAKAGE` → portefeuilles à zéro ; étapes suivantes ; passage
   direct en `CLOSED` ; grand livre `LOCKED` ; toute écriture ensuite refusée (`CL003`).
4. `GET /me/refund-requests`, `POST /media/{id}/cash-due-refunds` : 404 (routes absentes).
