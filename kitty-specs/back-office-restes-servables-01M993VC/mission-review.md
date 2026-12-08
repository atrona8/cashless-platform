# Revue post-fusion — mission 14g `back-office-restes-servables-01M993VC`

Revue du 08/12/2026, squash `9af9cdd43` sur `feat/back-office-restes`. Relecteur : agent qui n'a écrit aucun code du lot.
Version proportionnée (lot de lecture seule). Périmètre lu : `git diff 9af9cdd43~1 9af9cdd43 -- apps docs/maquettes-backoffice-v2`,
spec, plan, `docs/architecture-notes.md`, contrat `packages/contracts/openapi.yaml`.

## Verdict : CONFORME AVEC RÉSERVES

Les 11 FR sont livrés, aucun écart de sécurité ouvert, aucun fichier à faire relire par une personne. Aucun constat
bloquant. Réserves : une dérive de classement non consignée (ORG-15), un comment faux sur une clé de cache, un filtre
vendeur qui peut être incomplet sans le dire, et un export non plafonné durement.

Vérifications exécutées : `npx jest test/ui/sales test/ui/events test/ui/anomalies test/ui/approvals test/ui/shared`
→ code de sortie 0 (20 suites, 148 tests). Aucun processus de ma part laissé en marche.

## Fidélité spec → code

| FR | Preuve (fichier:ligne approximative) | Statut |
|---|---|---|
| FR-001 filtre point de vente | `features/sales/sales-list.tsx` : état `posId`, transmis comme `pos_id` à `listEventSales` (filtre côté API, paramètre présent au contrat) ; options par `useSaleFilterData` (`use-sale-filters.ts`), sous `can('listParticipations') && can('listPointsOfSale')` | OK |
| FR-002 filtre vendeur | idem `vendor_id` ; visible seulement si `can('listParticipations') && can('listVendors')` (`use-sale-filters.ts`, `vendorEnabled`) ; `listVendors` = OPERATOR_ADMIN, MERCHANT_ADMIN au contrat, donc absent pour organisateur et superviseur | OK (voir M2) |
| FR-003 export CSV | `sales-list.tsx` (`csvColumns`, `exportCsv`), `lib/csv.ts` (RFC 4180, neutralisation `= + - @ tab CR`, BOM) ; liste fermée de 8 colonnes sans festivalier, portefeuille, bracelet ni paiement ; bouton désactivé si liste vide ; message `csv.capped` si `hasMore` | OK avec réserve (m3) |
| FR-004 graphique par heure | `components/hourly-bars.tsx` (SVG, `role="img"`, `<title>`, tableau de repli dans `<details>`), `lib/hourly.ts` (fuseau de l'événement, repli UTC signalé, `VALID` seulement, 168 cases max), `event-overview.tsx` `SalesByHourCard` (`useBoundedItems`, `status: 'VALID'`, mention du plafond) | OK |
| FR-005 carte « À traiter » | `event-overview.tsx` `TodoCard` : anomalies `OPEN` comptées (borné) + conditions `met === false`, liens vers `/anomalies?eventId=` et `#conditions` (`id="conditions"` ajouté à `ConditionsCard`) ; erreurs par source sans bloquer l'autre | OK |
| FR-006 chiffres anomalies | `anomalies-list.tsx` `KpiTiles` : deux `useBoundedCount('listAnomalies', {status})` avec les mêmes filtres kind/période que la liste ; `formatBounded` → « 500 ou plus » | OK (tuile « Traitées », consignée) |
| FR-007 chiffres événements | `events-list.tsx` `StatusKpis` : 6 `boundedCount('listEvents', {operator_id, status})` ; tuile cliquable qui filtre | OK |
| FR-008 étape suivante | `events-list.tsx` `useNextConditions` + `NextStepCell`, colonne conditionnée par `can('getEventStatusConditions')`, aucune lecture pour `CLOSED` ; `events/next-step.ts` | OK avec réserve (m1, m2') |
| FR-009 nom du vendeur | `sale-detail.tsx` (`useVendorName`, « Nom · 8 premiers caractères », sinon `ShortId`) ; lecture activée seulement si `can('listVendors')` | OK |
| FR-010 contexte demande | `approvals/approval-detail.tsx` carte « contexte » avant `DecisionPanel` : cible, auteur, dates, charge en clair ; `approvals/effects.ts` `EFFECT_KEYS: Record<ApprovalAction,string>` (exhaustif au typecheck) ; repli `effect.generic` ; temps passé si non `PENDING` | OK |
| FR-011 carte des écrans | `lib/nav/screen-map.json` + `docs/maquettes-backoffice-v2/carte-ecrans.md` régénérés : MCH-03, ORG-03, ORG-15, COM-05 servis ; MCH-02 et ORG-01 partiels avec manque nommé | OK avec réserve (M1) |

| NFR / C | Preuve | Statut |
|---|---|---|
| NFR-001 plafond 500 | `lib/api/bounded-count.ts` : 10 pages × 50 séquentielles, `capped` affiché ; `boundedItems` seul chemin des lectures agrégées | OK (m3 pour l'export) |
| NFR-002 temps | commit `3fbcd08c4` : p95 912 à 1055 ms contre l'API partagée | OK |
| NFR-003 export sans donnée personnelle | colonnes fermées, tests `test/ui/shared/csv.test.ts`, `sales-filters.test.tsx` | OK |
| NFR-004 langues | clés fr/en (+ es/it/pt pour `common`) ; test des clés présent | OK |
| NFR-005 alternative textuelle | `<title>` du SVG + tableau `<details>` | OK |
| C-001 / C-002 / C-003 | `git diff` sur `packages/`, `apps/api`, `apps/back-office/src/server/` : vide ; `operations.ts` inchangé (relais à 119 opérations) | OK |
| C-004 | aucun `style=` dans le diff hors tests qui l'interdisent ; aucune dépendance (`package.json` inchangés) ; graphique SVG maison | OK |
| C-005 | aucun écran hors périmètre touché | OK |

## Constats

### Bloquants
Aucun.

### Majeurs
**M1. Dérive de classement non consignée : ORG-15 passe « servi » alors que son manque d'origine n'est pas entièrement comblé.**
Le manque retiré de la carte (`screen-map.json`, entrée ORG-15) disait : « chiffres clés de l'en-tête absents (ouvertes,
compte d'attente, résolues) ; colonnes terminal ou bracelet, montant et effet à vérifier ». Le lot livre deux tuiles
(ouvertes, traitées, `anomalies-list.tsx` `KpiTiles`) ; la tuile « compte d'attente » et la vérification des colonnes
ne sont ni livrées ni nommées comme restantes, et `docs/architecture-notes.md` section « Écarts » n'en parle pas
(recherche de « attente » dans plan, research et notes : aucune occurrence). La règle de la mission est « servi, ou manque
restant nommé » (FR-011).
Correction : soit rétablir ORG-15 en « partiel » avec le manque « tuile compte d'attente ; colonnes à vérifier », soit
consigner dans `architecture-notes.md` pourquoi ces deux points sont jugés hors de la maquette ; régénérer
`carte-ecrans.md`.

**M2. Filtre vendeur silencieusement incomplet.**
`use-sale-filters.ts` limite les commerçants lus à `MAX_PARALLEL = 10` (`merchantIds ... .slice(0, MAX_PARALLEL)`) et chaque
liste de vendeurs à 500. Seul le point de vente reçoit l'avertissement `filter.posPartial` (affiché dans le bloc
`posEnabled` de `sales-list.tsx`) ; le bloc vendeur n'en a aucun. Au-delà de 10 commerçants, des vendeurs manquent dans le
menu sans que l'écran le dise, contre l'esprit de la règle « jamais un chiffre ou une liste donnés pour complets ».
Correction : afficher un avertissement équivalent sous le filtre vendeur (condition `all.length > MAX_PARALLEL` sur les
commerçants distincts, ou `vendorData.capped`), avec clé fr/en et test.

### Mineurs
- **m1. Commentaire faux sur le cache** (`events-list.tsx`, `useNextConditions`) : « clé partagée avec la vue d'ensemble ».
  La clé de la liste est `['event-overview','conditions',operatorId,{event_id, to}]`, celle de `ConditionsCard` et
  `TodoCard` est `[..., {operator_id, event_id}]` : jamais partagée, et la liste passe `to` explicitement quand la vue
  d'ensemble s'en remet au défaut de l'API. Conséquence : lectures en double à l'ouverture d'un événement depuis la
  liste (sans gravité). Correction : corriger le commentaire, ou aligner les paramètres.
- **m2'. Ordre du cycle de vie dérivé de l'ordre des clés d'un objet** (`events/status.ts` `EVENT_STATUSES =
  Object.keys(TONES)`, utilisé par `next-step.ts`). L'ordre DRAFT, LIVE, CLOSING, RECONCILING, SETTLING, CLOSED
  correspond aujourd'hui à l'enum du contrat, mais rien ne le garantit ; la liste affiche « étape suivante » d'après cet
  ordre alors que l'API calcule le défaut de `getEventStatusConditions`. Correction : table explicite `NEXT: Record<EventStatus, EventStatus|null>`
  typée, avec test.
- **m3. Export CSV non plafonné durement.** `exportCsv` sérialise `list.items`, c'est-à-dire tout ce que
  l'utilisateur a chargé par « Charger plus » : plus de 500 lignes possibles, alors que FR-003 dit « plafonné et le dit ».
  Le message `csv.capped` ne s'affiche que s'il reste des pages ; il n'y a pas de borne. La colonne Montant exporte les
  unités mineures sans devise (`Number(s.amount)`), ce qui peut surprendre un comptable. Correction : tronquer à 500
  lignes avec message, ajouter la devise ou une colonne `currency`.
- **m4. Cascade de lectures de la liste des événements.** Jusqu'à 6 comptages × 10 pages séquentielles (60 requêtes au
  pire) plus une lecture de conditions par ligne affichée (50 par page, sans plafond total si l'utilisateur charge plus de
  pages). Borné par page et mesuré (NFR-002 tenu sur les données de démonstration), mais non borné globalement.
  Correction possible : limiter les lectures de conditions aux 50 premières lignes, ou les déclencher à l'ouverture de la
  ligne.
- **m5. Détail d'une vente : lecture de 10 pages de vendeurs** (`useVendorName`) pour afficher un seul nom. Acceptable
  (borné, cache de 30 s) ; une lecture ciblée n'existe pas au relais (`getVendor` absent, consigné).
- **m6. Charge d'une demande affichée telle quelle** (`approval-detail.tsx:31-46`, `KeyValues`) : aucun masquage. La charge
  était déjà affichée dans le détail avant le lot (bloc « Charge », déplacé et non élargi) ; elle contient, selon
  l'action, des identifiants de portefeuille, un `bank_reference` ou un `compliance_ref`, déjà lisibles par les rôles qui
  décident. Pas de nouvelle exposition, mais le bloc est maintenant en tête de page. À signaler au porteur si l'on veut
  masquer.

### Textes « ce qui se passera » : relecture des six autres
Comparés à `openapi.yaml` (description de `ApprovalAction` et des opérations) :
- `DEVICE_JOURNAL_IMPORT` : « importé, opérations non acquittées traitées, de façon asynchrone » : conforme (traitement des lots asynchrone au contrat).
- `JURISDICTION_LIMITS_CHANGE` : « nouvelle version du profil publiée avec les plafonds modifiés » : conforme.
- `CONTRACT_VERSION`, `PLATFORM_CONTRACT_VERSION` : « nouvelle version publiée, avec sa date d'effet » : conforme.
- `TAG_DEK_ROTATE` : « nouvelle version de clé de données active, mots de passe de l'index rechiffrés par tranches » : conforme à `requestDekRotation`.
- `TAG_KEY_CREATE` : « création inscrite ; la clé est ensuite créée par l'exploitant » : cohérent avec `requestTagKey` (non vérifié ligne à ligne).
- `EVENT_SETTLE`, `EVENT_CLOSE` : « passe à SETTLING / CLOSED » : conforme au contrat, qui précise toutefois que ces actions sont de la cible 2.0 (opérations à ajouter) ; le texte décrit donc un effet que l'API actuelle n'exécute peut-être pas encore. À rapprocher des 7 textes « prudents » déjà notés.
Aucun texte affirmant un effet faux n'a été trouvé.

## Écarts de sécurité ouverts
Aucun.
- Relais `apps/back-office/src/server/bff/operations.ts` inchangé (aucun fichier de `src/server`, `apps/api`,
  `packages/` dans le diff) ; aucun `x-roles` ni contrat modifié ; aucune écriture ajoutée.
- Chaque lecture ajoutée est conditionnée par `can(op)` ou par `enabled` (`use-sale-filters.ts`, `TodoCard`,
  `useNextConditions`, `useVendorName`) ; les lectures de `listEvents` et `listAnomalies` restent derrière les gardes
  `RequireOperation` des pages.
- Export CSV : colonnes en liste fermée, aucune donnée de festivalier ni de paiement ; neutralisation des cellules de texte
  commençant par `= + - @ tab CR` (les noms de point de vente et de vendeur, saisis par des tiers, passent par là) ;
  les nombres ne sont pas préfixés (un montant négatif n'est pas une formule). Aucun envoi réseau.
- Aucun `style=` ; aucune origine externe ; aucune bibliothèque ajoutée.
- Point à confirmer par l'API, hors lot : un `MERCHANT_ADMIN` lit `listParticipations` et `listPointsOfSale` (au contrat) ;
  c'est l'API qui doit limiter ce qu'il voit des autres commerçants. Le lot ne l'élargit pas.

## Relecture humaine
Aucun fichier à faire relire par une personne au titre de la règle 4 (aucune clé, aucun droit de base, aucune
cryptographie touchés). Recommandation facultative : un coup d'œil du porteur sur `lib/csv.ts` (export vers tableur) et
sur le choix de laisser la charge d'une demande en clair (m6).

## Dérives plan / implémentation
Écarts consignés dans `docs/architecture-notes.md` : `VALID` au lieu de `COMPLETED`, `getVendor` absent, tuile « Traitées »,
classement MCH-02 et ORG-01 partiels, 7 textes prudents, correctif du test de la coque, changement d'heure. Non consignés :
M1 (ORG-15), m1 (clé de cache), m2' (ordre des statuts), m3 (export non plafonné durement).

## Suites traitées par l'orchestrateur (08/12/2026)

- **M1 (traité)** : ORG-15 repassé « partiel » ; manque restant nommé : tuile « compte d'attente » des maquettes, aucun
  solde de compte d'attente des anomalies lisible au contrat (ajout à décider par le porteur). Les colonnes terminal ou
  bracelet, montant et effet sont présentes (vérifié par le relecteur de WP05). Carte publiée régénérée.
- **M2 (traité)** : mention « Liste des vendeurs partielle. » quand plus de 10 commerçants ou plafond de pages atteint
  (`vendorPartial`, même règle que les points de vente). Pas de test dédié (même mécanique que `posPartial`).
- **m1 (traité)** : commentaire de `events-list.tsx` corrigé (clé distincte de la vue d'ensemble, `to` explicite).
- **m2' (traité)** : ordre du cycle de vie en table explicite dans `next-step.ts` (tests `next-step.test.ts` verts).
- **m3 à m6 (consignés, non traités)** : export au-delà de 500 lignes si l'utilisateur en charge plus (le plafond porte
  sur les lectures automatiques, l'export suit ce qui est affiché) ; montant sans devise (UV, comme l'écran) ;
  lectures par page de la liste des événements bornées par page ; détail d'une vente qui lit jusqu'à 10 pages de
  vendeurs (à remplacer par `getVendor` si le porteur l'ouvre au relais) ; charge d'une demande affichée sans
  masquage, comme avant la mission.
- Suite complète du back-office rejouée après les retouches : 112 suites, 1804 tests verts ; typecheck et eslint à 0.
