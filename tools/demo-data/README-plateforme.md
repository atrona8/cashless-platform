# Données de démonstration (modèle d'argent unique, ADR-407 et ADR-313)

## À lire d'abord : les bases de démonstration déjà en service refuseront la mise à jour

La migration `0146` arrête la mise à jour d'une base qui contient un événement ou un grand livre de
l'ancien modèle (`LEGACY`) : c'est le cas de toute base semée avant ce changement. Rien n'est
converti, chaque base **se régénère** et **toutes ses données sont perdues** (comptes et saisies
faites à la main compris) ; vérifier qu'aucune n'est à garder. Ces commandes sont lancées par le
porteur, jamais par un agent. « La racine » désigne la copie du dépôt qui contient ce changement.

**1. Démonstration locale** (`cashless_demo`, port 5433, conteneur `cashless-platform-pg17`). Depuis
la racine :

```
bash tools/demo-back-office/arreter.sh
REINIT_DB=1 bash tools/demo-back-office/demarrer.sh
```

`cashless_demo` sur le port 5433 est effacée, recréée et resemée : données perdues.

**2. Activité simulée** (`cashless_demo`, port 5435, conteneur `cashless-activite-pg`, servie par
`demarrer-ngrok.sh`). Depuis la racine :

```
bash tools/demo-back-office/arreter-ngrok.sh
ACTIVITE_CONTENEUR=cashless-activite-pg ACTIVITE_PORT=5435 bash tools/activite-simulee/generer.sh
```

Le conteneur est détruit et recréé : données perdues.

**3. API partagée lancée seule** (`cashless_dev`, port 5434, conteneur `cashless-api-db-1`). Depuis
`exports/cashless-api-main`, une fois ce dossier mis au code qui contient `0146` :

```
bash arreter-local.sh
REINIT_DB=1 bash demarrer-local.sh --fond
```

`cashless_dev` sur le port 5434 est effacée puis resemée : données perdues, y compris celles des
équipes clientes. L'arrêt est nécessaire : si une API répond encore, `demarrer-local.sh` sort avec
le code 0 sans rien effacer. Ne poser ni `API_DB_PORT` ni `PGDATABASE` : avec un autre port,
`REINIT_DB` est ignoré. `exports/cashless-api` utilise la même base : ne pas la relancer avec son
ancien code.

**4. Démonstration en ligne** (dépôt `Regiosis/xaamga-cashless-backoffice`, base `cashless_demo` du
serveur, restaurée depuis `deploy/data/cashless_demo.dump`). Sa mise à jour garde les données, donc
la migration y sera refusée. Aucune commande n'est donnée ici : il faut d'abord refaire le dump
depuis une base régénérée, puis faire recréer la base du serveur par le DevOps (données perdues).
Le `README.small.md` de ce dépôt interdit `docker compose down -v` sur l'instance actuelle : la
façon de faire reste à décider par le porteur. **Ne pas y pousser ce changement avant.**

## Activité simulée : six mois de vie, d'une base vide

```
bash tools/activite-simulee/generer.sh
```

Sans variable, le générateur crée le conteneur d'essai `cashless-activite-essai` sur le port 5446 et
ne touche à aucune autre base. Pour la base de démonstration, donner **les deux** variables :

```
ACTIVITE_CONTENEUR=cashless-activite-pg ACTIVITE_PORT=<port de la base> \
  bash tools/activite-simulee/generer.sh
```

Le conteneur nommé est détruit puis recréé. Il est refusé s'il publie un autre port que celui
demandé. Docker démarré et dépendances installées (`npm ci`) suffisent. Durée constatée : 11 à 13 minutes.
Journaux : `/tmp/activite-simulee` (variable `JOURNAL`). `EVENEMENTS=A,saly` limite le calendrier.

Ce que la base contient : huit événements d'activité, plus celui de `seed-demo` (quatre clos, un en règlement avec son versement préparé,
un en rapprochement, un en cours, un en préparation). Recharges en espèces et en ligne (Wave, Orange
Money, carte), converties en UV. Dépôts des espèces à deux personnes. Virement de chaque PSP vers la
banque, demandé par un administrateur de la plateforme et approuvé par un autre (ADR-429). Versement
unique au prestataire préparé par le système, validé par la plateforme, puis résultat saisi et validé
par deux personnes. Aucun contrat de plateforme dans ces données : aucune redevance n'est calculée.

La génération finit par `controles.sql`. Chaque contrôle affiche les lignes lues et les fautes ; il
échoue s'il ne lit aucune ligne ou trouve une faute, et le code de sortie est alors 1. Avec
`EVENEMENTS` partiel, des contrôles peuvent donc échouer faute de données (virement, versement).

## Démonstration courte : la « Foire gourmande de Ngor »

Depuis la racine, variables de `tools/dev-db/env.sh` posées, `PGDATABASE` = la base de démonstration
(poser `PGDATABASE` **avant** de charger `env.sh`) :

```
npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-demo.ts
OIDC_ISSUER=http://localhost:8180/realms/cashless npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts
node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-backoffice-demo.ts
node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-platform-demo.ts
```

Développement seulement : les scripts refusent `NODE_ENV=production`, une configuration de production
et toute base hors de `seed-guard.ts` (`cashless_dev|test|demo|wp*`). **Production fermée (OP-B3).**

Le quatrième script se relance sans rien dupliquer. Durée : quelques secondes. Il affiche chaque
étape, puis une ligne `CONTRÔLES`.

### Ce que le script écrit (XOF seulement)

1. Événement du prestataire A, grand livre ouvert par `open_event_ledger`, deux commerçants,
   vendeurs, catalogues.
2. Deux achats Wave (10 000, 5 000) reçus sur `A-PSP-WAVE` de la plateforme, convertis par
   `C-CONVERSION`. Deux achats en espèces (5 000, 3 000) au guichet : dette du guichet 8 000. Quatre
   ventes. Caisse comptée et fermée.
3. Événement conduit à `RECONCILING`, passage en règlement **refusé** (409), dépôts de 5 000 puis
   3 000 à deux personnes, **virement de Wave vers la banque** à deux administrateurs de la
   plateforme, relevé Wave importé et rapproché, passage en règlement accepté.
4. Six étapes de clôture, puis **un seul versement** au prestataire, préparé par le système et
   validé par la plateforme (ADR-413), laissé `INITIATED` (non confirmé).

### Ce que montre chaque route

| Route (rôle)                                                                     | Résultat attendu                                      |
| -------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `GET /ledgers/{id}/desk-debt` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`)              | `in_transit` 8 000 avant dépôt, `outstanding` 0 après |
| `GET /ledgers/{id}/psp-settlements` (`PLATFORM_ADMIN`)                           | un virement Wave exécuté                              |
| `GET /ledgers/{id}/operator-payout-justification?payout_id=…` (`OPERATOR_ADMIN`) | 3 droits soldés, total = versement                    |
| `GET /platform/cash-position` (`PLATFORM_ADMIN`)                                 | `A-BANQUE` et `A-PSP-WAVE`                            |
| `GET /platform/issuance-coverage` (`PLATFORM_ADMIN`)                             | `converted` = `issued`, `gap` 0                       |

**Montants attendus** (XOF) : virement Wave **14 775** (15 000 moins 1,5 % de frais) ; dette du
guichet avant les dépôts **8 000** ; banque après virement **22 775**, `A-PSP-WAVE` **0** ; versement
unique au prestataire **22 775** ; couverture : `converted` 23 000 = `issued` 23 000, `gap` 0.

## Comptes à utiliser et limites

- **Keycloak (`tools/keycloak/README.md`)** : `plateforme.demo` (`PLATFORM_ADMIN`), `presta.demo`
  (`OPERATOR_ADMIN` du prestataire A) et `orga.demo` (`ORGANIZER_ADMIN` de l'organisateur A). Le
  virement PSP demande **deux** administrateurs de la plateforme : avec le seul `plateforme.demo`, on
  peut demander à l'écran, pas approuver. Les personnes des scripts (faux fournisseur d'identité) ne
  valent que dans leur processus.
- **Préparation écrite en base** : aucune route ne crée une configuration PSP au nom de la plateforme
  (OP-N237, mission HE). Les scripts la posent avec le rôle propriétaire (références
  `psp/<plateforme>/demo-*`, faux coffre). La démonstration part donc d'une configuration PSP **déjà
  en place**. Ce chemin ne tourne qu'en développement.
- **Passage en créance** (`DESK_DEBT_TO_OPERATOR`) : hors du parcours ; il est prouvé par
  `apps/api/test/integration/platform-conversion/desk-debt.spec.ts`.
- **Une seule devise** : `/platform/cash-position` renvoie 409 s'il y en a plusieurs.
- **Fichiers à faire relire par une personne** : la pose de la configuration PSP au titulaire
  plateforme (`seedEvent` dans `seed-platform-demo.ts`, `configurationsPlateforme` dans
  `generer.ts`, `seedPspConfigurations` dans `seed-demo.ts`).
