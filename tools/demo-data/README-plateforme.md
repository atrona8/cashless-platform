# Démonstration du modèle « plateforme » (mission J, conversion en UV, ADR-313)

Événement **« Foire gourmande de Ngor »** du prestataire A, en modèle `PLATFORM` : la plateforme émet les UV et détient
l'argent (`A-BANQUE`, `A-PSP-WAVE`) ; le détenteur du guichet porte une **dette** (solde de `A-CAISSE-*` et `A-TRANSIT`).
L'événement A (`LEGACY`) n'est pas touché (le script le vérifie : même nombre de transactions avant et après).

Développement seulement : le script refuse `NODE_ENV=production`, une configuration de production et toute base hors de
`seed-guard.ts` (`cashless_dev|test|demo|wp*`). **Production fermée (OP-B3).**

## Lancer (base de dev ou de test, jamais l'API partagée)

Depuis la racine, variables de `tools/dev-db/env.sh` posées, `PGDATABASE` = la base de démo :

```
npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-demo.ts
OIDC_ISSUER=http://localhost:8180/realms/cashless npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts
node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-backoffice-demo.ts
node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-platform-demo.ts
```

**Nom de base admis** par `checkSeedTarget` (`seed-guard.ts`) : `cashless_(dev|test|demo|wp*)` ; une
base `cashless_rvXX` (relecture) est **refusée** : pour une relecture, utiliser une base
`cashless_wpXX` ou `cashless_demo`.

Le quatrième script se relance sans rien dupliquer (il reconnaît l'état en base). Durée : quelques secondes. Il affiche
chaque étape, puis une ligne `CONTRÔLES`. **Pour l'API partagée du porteur** (`exports/cashless-api-main`, base 5434) : le
porteur lance lui-même ces quatre commandes avec ses variables ; l'agent ne le fait jamais.

## Ce que le script écrit (XOF seulement)

1. Événement `PLATFORM`, grand livre ouvert par `open_event_ledger`, deux commerçants (Grillades, Bar), vendeurs, catalogues.
2. Deux achats Wave (10 000, 5 000) : réception sur `A-PSP-WAVE` de la plateforme, conversion par `C-CONVERSION`, UV
   créditées dans la même transaction. Deux achats en espèces (5 000, 3 000) au guichet : dette du guichet 8 000. Quatre
   ventes aux deux commerçants (route du terminal). Caisse comptée et fermée.
3. Événement conduit à `RECONCILING`, passage en règlement **refusé** (409 `DESK_DEBT_OPEN`), dépôts de 5 000 puis 3 000
   (routes à deux personnes), relevé Wave importé et rapproché, passage en règlement accepté.
4. Six étapes de clôture (route), puis **un seul versement** au prestataire (somme des droits des commerçants, de
   l'organisateur et du prestataire), préparé par le système et validé par la plateforme (ADR-413), laissé `INITIATED`
   (non confirmé).

## Ce que montre chaque route

| Route (rôle)                                                                     | Résultat attendu                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET /ledgers/{id}/desk-debt` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`)              | `in_transit` 8 000 avant dépôt, `outstanding` 0 après                      |
| `POST /operators/{op}/events/{ev}/status-transitions` `{to: SETTLING}`           | 409 `CLOSING_CONDITION_NOT_MET` (`DESK_DEBT_OPEN`) tant que la dette reste |
| `GET /ledgers/{id}/operator-payout-justification?payout_id=…` (`OPERATOR_ADMIN`) | 3 droits soldés, total = versement                                         |
| `GET /platform/cash-position` (`PLATFORM_ADMIN`)                                 | position en XOF (`A-BANQUE`, `A-PSP-WAVE`)                                 |
| `GET /platform/issuance-coverage` (`PLATFORM_ADMIN`)                             | `converted` = `issued`, `gap` 0                                            |

**Montants attendus** (XOF, relevés par la relecture de WP09) : position `A-PSP-WAVE` **14 775**
après les frais de 1,5 % ; espèces **8 000** (dette du guichet avant les dépôts) ; versement unique
au prestataire **22 775** ; couverture de l'émission : `converted` 23 000 = `issued` 23 000, `gap`
0.

Le relevé à deux temps (argent reçu puis conversion) se lit dans les lignes du grand livre (`C-CONVERSION` : un débit
et un crédit de même montant, net nul). Le relevé CSV du festivalier ne montre qu'un mouvement par recharge.

## Comptes à utiliser et limites

- **Keycloak (`tools/keycloak/README.md`)** : `plateforme.demo` (`PLATFORM_ADMIN`), `presta.demo`
  (`OPERATOR_ADMIN` du prestataire A) et `orga.demo`
  (`ORGANIZER_ADMIN` de l'organisateur A) voient l'événement B (même prestataire et même organisateur que l'événement A) :
  dette, justificatif, droits au versement. Les personnes du script (jetons du faux fournisseur d'identité) ne valent
  que dans son processus.
- **`PLATFORM_ADMIN`** : `plateforme.demo` est dans le royaume Keycloak (`seed-staff.ts`) ; pour les
  lectures `/platform/*` en direct, il reste à la semer sur l'API partagée, qui doit d'abord porter
  la mission J (OP-N244). Le script les **appelle** aussi (personne de plateforme du faux
  fournisseur) et affiche leur résultat dans sa sortie.
- **Dérogation de démo** : une configuration PSP au titulaire plateforme ne peut pas être créée par l'API (403/404,
  consigné, OP-N237). Le script la **pose en base avec le rôle propriétaire** (références
  `psp/<plateforme>/demo-wave`, faux
  coffre). Ce chemin ne tourne qu'en développement (règle 2).
- **Passage en créance** (`DESK_DEBT_TO_OPERATOR`) : un `PLATFORM_ADMIN` n'a pas d'accès HTTP aux routes
  `/ledgers/{id}/…` (403, consigné) ; il n'est donc **pas dans le parcours HTTP**. Il se prouve par les services (test
  `apps/api/test/integration/platform-conversion/desk-debt.spec.ts`).
- **Une seule devise** : `/platform/cash-position` renvoie 409 s'il y a plusieurs devises ; la démo reste en XOF.
- **Fichiers à faire relire par une personne** : la pose de la configuration PSP au titulaire plateforme
  (`seedEvent` dans `seed-platform-demo.ts`).
