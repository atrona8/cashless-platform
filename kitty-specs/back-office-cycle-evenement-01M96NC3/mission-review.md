# Revue post-fusion — mission 14e `back-office-cycle-evenement-01M96NC3`

Date : 7 décembre 2026. Revue faite par un agent qui n'a écrit aucun code de la mission. Périmètre : `git diff 016ab2de6 7996b3ed1`
(104 fichiers), sur la branche `feat/back-office-evenement`. Sources : `spec.md`, `plan.md`, `interfaces.md`,
`acceptance-matrix.json`, comptes rendus de relecture des 9 lots, fiche de passation, OP-N263 à OP-N270, ADR-320.

## Verdict

**Conforme avec réserves.** Aucun constat bloquant, aucun écart de sécurité non consigné. Un constat **important**
(clé d'idempotence rejouée à tort sur le `409 IDEMPOTENCY_KEY_IN_PROGRESS`), non consigné, à corriger ou à consigner
avant la fusion de la PR. Les points demandés sont tous vérifiés conformes, sauf l'application incomplète de la règle de clé.

## Vérifications demandées

| Point | Résultat |
|---|---|
| Relais à 87 opérations | Conforme : `operations.ts` + 14 opérations, test de liste fermée ; `jest test/server/bff` : 8 suites, 332 tests verts. |
| `PATCH`/`PUT` amont | Conforme : propriété `upstream` posée sur 3 opérations seulement (`updateEvent` PATCH ; `setEventOfflinePolicy`, `setDeviceOfflinePolicy` PUT), lue uniquement par `api-client.ts:56` ; le navigateur reste en `POST`, garde d'écriture (session, origine, réauthentification, clé, corps) inchangée car `postAs` passe par `post()` (`write: true`, `idempotent: true`). |
| `route.ts` | N'exporte que `GET` et `POST` (+ `dynamic`) ; seul le commentaire de tête change (51 → 87). |
| `step` | Validé contre `CLOSING_STEPS` (6 valeurs, comparées au contrat par `contract-match.test.ts`) via `enumParams` dans `validatePathValues`, avant la session. |
| Gardes | Aucune retirée ni contournée. Réservation à l'organisateur (`OrganizerOnly` + `RequireOperation`) seulement sur `events/new`, réglages, hors ligne, clôture, bouton « Nouvel événement » et liens ; liste et fiche existantes inchangées, cartes de la fiche sous `can(op)`. |
| `updateEvent` | `status` jamais envoyé : `updateBody` ne garde que les 12 clés de l'organisateur modifiées ; les 11 clés du prestataire sont en lecture seule ; test dédié (`diff.test.ts`). |
| Clôture | Aperçu `200` de la même étape (`data.step === step`) requis, bouton « Exécuter » non rendu sans lui ; aperçu remis à zéro après chaque exécution ; `sending` et `onBusy` bloquent le double envoi et le changement d'étape ; exécution seulement si `status === 'SETTLING'` (`closing-track.tsx`) ; `202` défensif traité en attente, jamais en succès. |
| Données personnelles | `listUsers` : seul `display_name` entre dans le cache React Query (mémoire, pas de stockage) ; aucun `localStorage`/`sessionStorage`/`console` ajouté dans les écrans de la mission ; identifiants en chemin uniquement (UUID validés par le relais), jamais de nom en URL. |
| Contrat et dépendances | `packages/contracts/`, `package.json`, `package-lock.json` : diff vide. Seul fichier hors back-office : `apps/api/test/.../consignation.spec.ts` (plafond OP 262 → 270, attendu). |
| Aucun faux en production (règle 2) | Aucun faux, bouchon ni terminal simulé introduit ; rien à refuser au démarrage. |
| Tests ciblés rejoués | `test/ui/closing, names, event-settings, offline-policy, events` : 13 suites, 160 tests verts. |

## Constats

### Bloquant

Aucun.

### Important

**I-1. La règle « nouvelle clé seulement après un refus 4xx définitif » est appliquée de quatre façons différentes, et
trois d'entre elles rejouent à tort une nouvelle clé après `409 IDEMPOTENCY_KEY_IN_PROGRESS`.**
Le contrat (`openapi.yaml`, l. 27 et 13004) et `idempotency.repository.ts:123` renvoient `409 IDEMPOTENCY_KEY_IN_PROGRESS`
quand une requête concurrente porte la même clé ; la réponse est levée avant l'enregistrement, elle n'est donc pas
rejouable : ce n'est pas un refus définitif. Or :
- `closing/write-feedback.tsx` (`isDefinitiveRefusal`, clôture et transition) : tout 4xx sauf 401, 408, 429 ;
- `event-settings/event-settings.tsx` (`isDefinitive`) : tout 4xx sauf 401, 408, 425, 429 ;
- `offline-policy/level-panel.tsx` (`isDefinitiveRefusal`) : idem, 425 exclu ;
- `events/event-wizard.tsx` : liste fermée `[400, 403, 404, 422]` (écarte tous les 409, donc sûr, mais divergent).

Scénario : perte de réponse (erreur réseau), nouvel envoi avec la même clé pendant que la première requête est encore en
cours, `409 IN_PROGRESS`, remontage avec une nouvelle clé, nouvel envoi. Pour une étape de clôture (irréversible), le
second envoi n'est arrêté que par l'état de l'étape côté API (pas vérifié ici). Aucun test ne couvre ce code
(`grep IN_PROGRESS test/` : rien). **Correction** : exclure `code === 'IDEMPOTENCY_KEY_IN_PROGRESS'` (et 425) dans une fonction
commune, un test par écran. À défaut, consigner en OP et ADR avec la condition de levée. Non consigné aujourd'hui
(OP-N267 ne vise que le défaut de `useWrite` des écrans antérieurs).

**I-2. La matrice d'acceptation ne couvre que FR-001 à FR-017.** Les NFR-001 à NFR-007, les contraintes C-001 à C-005 et les
SC-001 à SC-004 n'y figurent pas (17 critères, tous `pass`), alors que NFR-001 (relais borné), NFR-002, NFR-003 et NFR-007
sont les exigences de sécurité de la mission. Les preuves existent (tests du relais, `roles.test.tsx`, `contract-match.test.ts`),
mais ne sont pas tracées. Même défaut que la revue de la 14d (OP-N262). **Correction** : compléter la matrice (étiquettes
et preuves), SC-001 et SC-003 étant « vérifiés par captures », donc dépendants d'OP-N263.

### Mineur

- **M-1.** `listUsers` : la première étiquette de personne charge jusqu'à 5 pages de 100 (500 personnes) dont e-mail et
  téléphone transitent vers le navigateur (accepté par NFR-007, seul `display_name` conservé). Minimisation à reconsidérer
  si un filtre par identifiant apparaît au contrat. Couvert pour partie par OP-N265 (c).
- **M-2.** `nextStatus` déduit l'état suivant de l'ordre des clés de `TONES` (`events/status.ts`) ; si le cycle du contrat
  n'est pas linéaire, l'écran propose un état que l'API refuse. L'API juge, affichage seulement. Non consigné.
- **M-3.** Le commentaire d'en-tête de `step-panel.tsx` et d'`api-client.ts` renvoie à « à faire relire », bien ; mais
  `lib/api/types.ts` conserve un commentaire coupé en deux lignes (reformatage). Sans effet.
- **M-4.** Écarts de forme déjà consignés : OP-N265 à OP-N270 (clés de cache sans `operatorId`, cast `as BffOperationId`,
  état « hérite / surcharge » déduit, fuseau `:00Z`, `202` gardé en mémoire de l'écran seulement, etc.). Vérifiés : chacun
  existe dans le code comme décrit et aucun n'élargit un droit.

## Consignation (règle 4)

OP-N263 à OP-N270 et ADR-320 couvrent les restes relevés par les relectures de lots (a à d de WP02, WP03, WP05, WP06, WP07,
WP08). ADR-320 affirme « aucun écart qui affaiblit la sécurité » : confirmé pour les décisions 1 à 8. **Manque** : I-1
(non consigné) et M-2. L'élargissement du relais en `PATCH`/`PUT` est consigné et accepté (DM `01M96Q6DP6BM1B8CWQP53D31DD`).
OP-N263 (captures) reste ouverte : SC-001 et SC-003 ne sont pas vérifiés sur écran.

## Écarts de sécurité ouverts

1. **Élargissement borné du relais : `PATCH`/`PUT` amont sur 3 opérations** (OP-N264, ADR-320 §2) : accepté par le porteur,
   relecture humaine non faite. Sans effet sur ce que le navigateur peut envoyer (`POST` seul).
2. **I-1 : clé d'idempotence nouvelle après `409 IDEMPOTENCY_KEY_IN_PROGRESS`** : écart à la règle de la mission, non consigné,
   risque d'envoi doublé sur une écriture (étape de clôture comprise) borné par l'état côté API. À corriger ou consigner.
3. **OP-N265 (a)** : clés de cache des noms sans `operatorId` : renforcement à prévoir si un sélecteur de prestataire apparaît.
4. **OP-N267** : même clé rejouée après un refus 4xx dans les formulaires de la 14b et antérieurs (`useWrite`) : `409` à la
   saisie corrigée, sans risque de sécurité.
5. **OP-N270 (b)** : l'attente d'approbation d'une étape n'est gardée qu'en mémoire : un rechargement peut créer une
   seconde demande d'approbation (pas une seconde exécution).

Aucun faux, aucun secret exposé, aucun droit élargi, aucune garde retirée.

## Fichiers à faire relire par une personne

Confirmant OP-N264 (liste du porteur) :
- `apps/back-office/src/server/api-client.ts` (méthode amont `PATCH`/`PUT`) ;
- `apps/back-office/src/server/bff/operations.ts` et `validate.ts` (87 opérations, `upstream`, `step` énuméré) ;
- `apps/back-office/src/app/api/bff/[operation]/route.ts` (garde d'écriture, exports `GET`/`POST`) ;
- `apps/back-office/src/lib/names/use-object-name.ts` (cache des noms, `listUsers`) ;
- `apps/back-office/src/features/closing/step-panel.tsx`, `status-transition.tsx`, `write-feedback.tsx` (aperçu obligatoire, double envoi, clé) ;
- `apps/back-office/src/features/offline-policy/level-panel.tsx` (effacement d'un niveau par formulaire vidé) ;
- à ajouter : `apps/back-office/src/features/event-settings/diff.ts` et `event-settings.tsx` (répartition des clés par rôle, `status` jamais envoyé), et `events/event-wizard.tsx` (création, clé).

## Suites proposées

1. Corriger I-1 (fonction commune de refus définitif, test `409 IN_PROGRESS` par écran) ou la consigner (OP + ADR).
2. Compléter la matrice (NFR, C, SC) : I-2.
3. Produire les captures (OP-N263) et faire la relecture humaine (OP-N264) avant la fusion de la PR.
