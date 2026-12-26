# Vérifier la mission MU

Depuis la racine, conteneur `cashless-platform-pg17` démarré, sur une base jetable :

```bash
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE=cashless_wpmu
bash docs/passation-RS/scripts/base-seule.sh bash packages/ledger-sql/scripts/reset-db.sh   # base neuve
PARTS=4 bash docs/passation-RS/scripts/pgtap-par.sh                                         # toutes les suites pgTAP
npm run check:generated -w @cashless/ledger-sql                                             # .sql générés intacts
npm run check:schema -w @cashless/ledger-sql                                                # schéma consolidé (livré par la mission)
```

1. **Ancien modèle impossible** : `psql -c "INSERT INTO ledger (…, funds_model) …"` échoue ; un titulaire autre que la plateforme aussi.
2. **Scénario** : `scenario_reference_test.sql` vert ; `apps/api/test/scenario` vert avec les mêmes lignes.
3. **Virement PSP** : demander en administrateur plateforme 1, approuver en administrateur plateforme 2, lire la position d'argent.
   Refus attendus : même personne, autre rôle, montant supérieur au solde, même référence.
4. **Contrat** : `node tools/contract-stability/check.mjs` vert ; retirer un autre champ le fait échouer.
5. **Démonstration** : régénérer sur la base jetable, jamais sur les ports 5434 et 5435, puis ouvrir les écrans d'argent.
