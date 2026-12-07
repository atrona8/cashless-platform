# Interfaces entre lots — mission 14e (cycle de l'événement de l'organisateur)

Ce fichier fait foi entre les lots pour les noms, les chemins, les signatures et la répartition des fichiers.

Abréviations :
- `<A>` = `apps/back-office`
- `<M>` = `kitty-specs/back-office-cycle-evenement-01M96NC3`
- `<O>` = `<M>/contracts/bff-operations.md`, la liste des 14 opérations ajoutées au relais
- `<S>` = `<A>/src/app/[locale]/(staff)`

La base est le code des missions 14, 14b, 14c et 14d : coque, composants, `useWrite`, relais. On l'étend, on ne le
réécrit pas.

## §0 Règles valables pour tous les lots

1. **Contrat** : `packages/contracts/openapi.yaml` reste **inchangé**. Les types viennent de `@cashless/contracts`
   (`components['schemas'][…]`, `Ok<'op'>` de `<A>/src/lib/api/types.ts`). Aucun champ n'est inventé.
2. **Relais** : seul WP01 touche `<A>/src/server/bff/**` et `<A>/src/lib/api/types.ts`. Une opération manquante se
   signale à l'orchestrateur, elle ne s'ajoute pas ailleurs.
3. **Code existant inchangé** : `useWrite` (`<A>/src/lib/api/use-write.ts`), `WriteDialog`, `RequireOperation` et
   `ReauthPrompt` ne sont pas modifiés ; on les utilise.
   - Toute écriture passe par `useWrite`. Un dialogue à un seul champ utilise `WriteDialog` ; un formulaire à plusieurs
     champs utilise `useWrite` avec `ReauthPrompt` directement (modèles : `features/kyc/kyc-form.tsx`,
     `features/psp/create-psp-dialog.tsx`).
   - La clé d'idempotence (`newIdempotencyKey`) est créée à l'ouverture et gardée pour tout nouvel essai ; `onDone` passe
     par `onSuccess`.
4. **Réponse `202`** (demande à deux) : `Banner` ton `gold` « Demande créée, en attente d'une seconde personne », avec un
   lien vers `/${locale}/approvals/${approval_request_id}`. Aucune valeur locale présentée comme appliquée. Modèle :
   `features/psp/change-request-dialog.tsx`.
5. **Refus de l'API** : erreur de champ (`violations`, `VALIDATION_FAILED`) sous le champ concerné, saisie conservée ;
   sinon message par code stable (`messageForFailure`) ; un `409` invite à recharger et montre l'état réel.
6. **Droits** : une action est masquée si `can(op)` est faux (confort : l'API juge). Chaque page **nouvelle**
   (`events/new`, `settings`, `offline`, `closing`) est enveloppée dans `RequireOperation` avec son opération de
   lecture **et** dans `OrganizerOnly` (§2). Un autre rôle voit « accès refusé », sans requête d'écriture.
   **Pages existantes** : la liste `events/page.tsx` et la fiche `events/[eventId]/page.tsx` ne sont **pas**
   enveloppées dans `OrganizerOnly` et restent accessibles comme aujourd'hui aux rôles qui les ont (PLATFORM_ADMIN,
   OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR ; NFR-006). Seules leurs **nouvelles actions** sont réservées à
   l'organisateur : bouton « Nouvel événement » et liens vers `settings`, `offline` et `closing` (masqués aux autres
   rôles par `OrganizerOnly` posé autour de l'action, pas de la page).
7. **Apparence** : composants et jetons de la 14c seulement (`PageHeader`, `Card`, `Table`/`DataTable`, `KeyFigures`,
   `KeyValueList`, `Tabs`, `Badge`, `Banner`, `Button`, `Money`, `DateTime`). **Aucun attribut `style`** (CSP), aucune
   couleur hors jetons. L'or est réservé à l'action attendue et au bandeau `202`.
8. **Textes** : chaque fonctionnalité a ses `messages.{fr,en}.json` lus par `useT`. **Seul WP02** modifie
   `<A>/src/i18n/common.{fr,en}.json`. Le test `i18n-keys` reste vert.
9. **Lecture seule des listes** : pagination du contrat (`cursor`, `limit`) via `useCursorList` et `LoadMore`.
10. **Fichiers** : seulement les `owned_files` du lot (§5), lignes de 100 caractères au plus, pas de `any` sans
    commentaire. Aucune dépendance ajoutée.
11. **Opérateur** : `operatorId` des appels = `useStaff().operatorId`.

## §1 Relais (WP01)

- `<A>/src/server/bff/operations.ts` ajoute les 14 opérations de `<O>` : `createEvent`, `updateEvent`,
  `getEventStatusConditions`, `transitionEventStatus`, `listEventClosingSteps`, `previewEventClosingStep`,
  `executeEventClosingStep`, `getEventOfflineRisk`, `getEventOfflinePolicy`, `setEventOfflinePolicy`,
  `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy`, `getMerchant`, `listUsers`. Lectures déclarées comme les autres
  entrées ; chemins sans `/v1`.
- **Méthodes `PATCH` et `PUT`** (DM `01M96Q6DP6BM1B8CWQP53D31DD`, acceptée par le porteur le 06/12/2026) (`updateEvent`, `setEventOfflinePolicy`, `setDeviceOfflinePolicy`) : le relais ne connaît
  que `GET` et `POST`. Décision de ce découpage : le **navigateur continue de n'envoyer que `POST`** au relais
  (`bffPost`, `useWrite` inchangés ; mêmes contrôles d'origine, d'en-tête, de garde de réauthentification et de clé
  d'idempotence) ; l'entrée porte `method: 'POST'` et une nouvelle propriété `upstream?: 'PATCH' | 'PUT'` ; seul
  `<A>/src/server/api-client.ts` l'utilise (`method: op.upstream ?? op.method`, corps envoyé comme pour `POST`). Aucune
  route `PATCH` ou `PUT` n'est exposée par le relais. Ce point est un élargissement borné du relais : à faire relire par
  une personne.
- Toute écriture (y compris `updateEvent`, `set*OfflinePolicy`, `createEvent`, `transitionEventStatus`,
  `executeEventClosingStep`) est `write: true` et `idempotent: true` ; `previewEventClosingStep` est une **lecture**
  (`GET`).
- Paramètre `step` : déclaré dans `enumParams` avec les six valeurs de l'énumération `ClosingStep` du contrat
  (`PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE`, `BREAKAGE`, `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`) ; toute autre valeur est
  refusée par `validate.ts`.
- `<A>/src/lib/api/types.ts` : `BffOperationId` reçoit les mêmes 14 noms.
- Tests `<A>/test/server/bff/**` : bornes 73 → **87** ; liste des 14 ajouts écrite en dur (nom, méthode amont, chemin) ;
  toute écriture sous garde ; `upstream-method.test.ts` (nouveau : `fetch` simulé, la méthode amont est `PATCH`/`PUT` pour
  les trois opérations, `POST` ailleurs, et le relais refuse un `PATCH`/`PUT` venant du navigateur) ; script de
  vérification de la correspondance au contrat (chemin, méthode, paramètres).

## §2 Libellé d'objet et résolveur de noms (WP02)

```ts
// <A>/src/lib/names/types.ts
export type ObjectType =
  | 'event' | 'organizer' | 'operator' | 'merchant' | 'jurisdiction' | 'user' | 'device';

// <A>/src/lib/names/sources.ts
export interface NameSource {
  operationId: OperationId | null; // null = aucun nom au contrat (device)
  field: string | null;            // champ du nom dans la réponse
}
export const NAME_SOURCES: Readonly<Record<ObjectType, NameSource>>;
// event → getEvent.name ; organizer → getOrganizer.legal_name ; operator → getOperator.legal_name ;
// merchant → getMerchant.legal_name ; jurisdiction → getJurisdictionProfile.country_code (le contrat n'a pas de
// nom de profil : le libellé est « SN · abcd1234 », code pays puis identifiant abrégé, choix assumé) ;
// user → listUsers.display_name ; device → { operationId: null, field: null }

// <A>/src/lib/names/use-object-name.ts
export function useObjectName(type: ObjectType, id: string): string | undefined;
```

`useObjectName` :
- teste `can(operationId)` **avant tout appel** ; sans droit, `operationId` nul, `id` vide ou rôle sans l'opération :
  aucun appel, retour `undefined` ;
- cache TanStack Query, clé `['name', type, id]`, `staleTime` 5 min, pas de nouvel essai sur `403`/`404` ; échec ou nom
  vide : `undefined` (jamais d'exception ni d'erreur d'écran) ;
- pour `user` : lecture de `listUsers` du prestataire (`useStaff().operatorId`), **au plus 5 pages de 100**, clé
  `['name', 'user', '*list*']` partagée par tous les libellés de la page ; **seul `display_name`** est retenu (jamais
  e-mail ni téléphone), rien n'est écrit dans l'URL, la console, les journaux ni le stockage du navigateur ; personne
  absente après 5 pages : `undefined` ;
- `device` : jamais d'appel (le contrat n'a aucun champ de nom).

```tsx
// <A>/src/components/object-label.tsx
export function ObjectLabel(props: { type: ObjectType; id: string; name?: string }): JSX.Element;
```

Le type `jurisdiction` s'affiche par son code pays (« SN · abcd1234 ») : choix assumé, faute de nom au contrat.
`ObjectLabel` : le nom est `props.name` s'il est fourni, sinon `useObjectName`. Affichage `Nom · id.slice(0, 8)` ; sans
nom, `id.slice(0, 8)` seul. `title` = identifiant complet. Un bouton « Copier » (libellé `useCommonT`, `aria-label`)
copie l'identifiant complet (`navigator.clipboard`, aucune trace). Aucun style en ligne ; jetons de la 14c.

```tsx
// <A>/src/components/organizer-only.tsx
export function OrganizerOnly(props: { children: ReactNode }): JSX.Element;
```

`OrganizerOnly` rend `children` si `useStaff().roles` contient `ORGANIZER_ADMIN`, sinon `AccessDenied`.

Clés ajoutées à `common.{fr,en}.json` : `objectLabel.copy`, `objectLabel.copied`, `objectLabel.fullId`.

## §3 Routes et fonctionnalités

| Lot | Route (`<S>/…`) | Fonctionnalité (`<A>/src/features/…`) | Opérations |
|---|---|---|---|
| WP05 | `events/page.tsx` (ORG-01, existante, accessible comme aujourd'hui) | `events/` | `listEvents` ; `createEvent` (action réservée à l'organisateur) |
| WP05 | `events/new/page.tsx` (ORG-02) | `events/` | `createEvent`, `listJurisdictionProfiles`, `listOrganizerContracts` |
| WP05 | `events/[eventId]/page.tsx` (ORG-03, existante, accessible comme aujourd'hui) | `events/` | `getEvent`, `getEventStatusConditions`, `getEventOfflineRisk`, lectures de soldes, d'anomalies et de terminaux déjà au relais |
| WP06 | `events/[eventId]/settings/page.tsx` (ORG-04, ORG-20) | `event-settings/` | `getResolvedEventConfig`, `updateEvent` |
| WP07 | `events/[eventId]/offline/page.tsx` (ORG-05) | `offline-policy/` | `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy` |
| WP08 | `events/[eventId]/closing/page.tsx` (ORG-17) | `closing/` | `listEventClosingSteps`, `previewEventClosingStep`, `executeEventClosingStep`, `getEventStatusConditions`, `transitionEventStatus` |

WP05 relie la vue d'ensemble aux pages `settings`, `offline` et `closing` par des liens (chemins ci-dessus), visibles
du seul organisateur (§0.6) ; ces
pages n'existent qu'après WP06 à WP08, la barre n'est activée qu'en WP09. Le détail des lectures de la vue d'ensemble
(soldes, anomalies, terminaux) est tiré des opérations **déjà au relais** : le lot les choisit par recherche dans
`operations.ts` et le dit dans sa note ; aucune opération n'est ajoutée.

## §3 bis Règles par rôle de `updateEvent` (WP06)

D'après la description de l'opération dans `packages/contracts/openapi.yaml` (`PATCH` événement, `x-roles` :
OPERATOR_ADMIN, ORGANIZER_ADMIN) et le schéma `EventUpdate` :

- **Clés de `ORGANIZER_ADMIN`** : `name`, `starts_at`, `ends_at`, `jurisdiction_id`, `contract_id`, `funds_holder`,
  `funds_holder_party_id`, `identity_mode`, `activation_modes`, `lost_media_policy`, `cash_refund_single_max`,
  `reversal_window_minutes`. **Clés de `OPERATOR_ADMIN`** : toutes les autres de `EventUpdate`. Le schéma fait foi ;
  aucune clé n'est inventée. Devise, fuseau et organisateur ne changent pas ; `funds_holder` seulement en `DRAFT`.
- Les écrans étant réservés à l'organisateur, seuls les champs de ses clés sont éditables ; les champs des clés du
  prestataire sont affichés en **lecture seule** (valeur résolue). Un envoi ne porte donc que des clés d'un seul rôle.
- Réponses : `200` en `DRAFT` (valeurs relues) ; `202` en `LIVE` (demande à deux, §0.4) ; `409 CONFLICT_STATE` à partir de
  `CLOSING` (message, formulaire en lecture seule, rechargement) ; `403` si une clé n'est pas celle du rôle (message
  « réglage réservé à un autre rôle », saisie conservée) ; `422` pour des clés de deux rôles (deux demandes distinctes)
  ou hors bornes (`VALIDATION_FAILED`, `violations` sous le champ) ; `400` si une clé `status` est envoyée : **jamais
  envoyée** (le statut ne change que par `transitionEventStatus`).

## §4 Navigation et consignation (WP09)

- `<A>/src/lib/nav/screen-map.json` : ORG-01 à ORG-05, ORG-17 et ORG-20 reçoivent leur route et leurs opérations,
  classement `servi` (ou `partiel` avec les manques) ; ORG-02 est une fenêtre/étape (`nav: null`) rattachée à ORG-01 si
  la carte le prévoit ; l'icône vient de la table de `nav-model.ts`.
- `docs/maquettes-backoffice-v2/carte-ecrans.md` régénéré (`npm run gen:screen-map -w @cashless/back-office`).
- Tests `<A>/test/ui/nav/**` : invariants de la 14c verts ; pour ORGANIZER_ADMIN, les entrées de la mission sont des
  liens actifs ; pour les autres rôles, absentes, **sauf ORG-01** (liste des événements) qui reste visible aux profils
  qui l'ont aujourd'hui (PLT, OPE, ORG, SUP).
- Captures : `e2e/demo/captures.spec.ts` étendu au compte `orga.demo` (lecture seule), sortie
  `docs/maquettes-backoffice-v2/captures-14e/` ; écrites, **pas lancées**.
- Consignation : ADR-320 ; points ouverts après OP-N262 ; borne de
  `apps/api/test/integration/invariants-cloture/consignation.spec.ts` relevée si des OP sont ajoutés.

## §5 Répartition des fichiers

| Lot | Fichiers |
|---|---|
| WP01 | `<A>/src/server/bff/{operations,validate}.ts`, `<A>/src/server/api-client.ts`, `<A>/src/lib/api/types.ts`, `<A>/test/server/bff/**` |
| WP02 | `<A>/src/components/{object-label,organizer-only}.tsx`, `<A>/src/lib/names/**`, `<A>/test/ui/names/**`, `<A>/src/i18n/common.{fr,en}.json` |
| WP03 | `<A>/src/features/{anomalies,approvals,devices,media,search,sales}/**`, `<A>/test/ui/{anomalies,approvals,devices,media,search,sales}/**` |
| WP04 | `<A>/src/features/{finance,psp,config,kyc,contracts,operators,organizers,platform,tag-keys,jurisdictions}/**`, `<A>/test/ui/{finance,psp,config,kyc,contracts,operators,organizers,platform,tag-keys,jurisdictions}/**` |
| WP05 | `<A>/src/features/events/**`, `<S>/events/page.tsx`, `<S>/events/new/**`, `<S>/events/[eventId]/page.tsx`, `<A>/test/ui/events/**` |
| WP06 | `<A>/src/features/event-settings/**`, `<S>/events/[eventId]/settings/**`, `<A>/test/ui/event-settings/**` |
| WP07 | `<A>/src/features/offline-policy/**`, `<S>/events/[eventId]/offline/**`, `<A>/test/ui/offline-policy/**` |
| WP08 | `<A>/src/features/closing/**`, `<S>/events/[eventId]/closing/**`, `<A>/test/ui/closing/**` |
| WP09 | `<A>/src/lib/nav/{screen-map.json,nav-model.ts}`, `<A>/test/ui/nav/**`, `docs/maquettes-backoffice-v2/carte-ecrans.md`, `<A>/e2e/demo/{captures.spec.ts,support.ts}`, `docs/maquettes-backoffice-v2/captures-14e/**`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, `apps/api/test/integration/invariants-cloture/consignation.spec.ts` |

Les lots WP03 et WP04 ne font **que** remplacer l'affichage brut d'un identifiant par `<ObjectLabel type id />` ; les
attentes de test ne changent que pour le sélecteur. Aucune clé de texte n'est ajoutée hors de WP02.

## §6 Contrôles (chaque lot, dans sa lane)

```bash
npm --workspace @cashless/back-office run typecheck   # lire le code de sortie
cd apps/back-office && npx jest <chemins du lot> --selectProjects ui --runInBand   # ou server pour WP01
npx eslint <fichiers du lot> --max-warnings=0 && npx prettier --check <fichiers du lot>
```
