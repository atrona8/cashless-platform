# Interfaces entre lots — mission 14d (écrans du prestataire et de la plateforme)

Ce fichier fait foi entre les lots pour les noms, les chemins, les signatures et la répartition des fichiers.

Abréviations :
- `<A>` = `apps/back-office`
- `<M>` = `kitty-specs/back-office-prestataire-plateforme-01M96BW6`
- `<O>` = `<M>/contracts/bff-operations.md`, la liste des 23 opérations

La base est le code des missions 14, 14b et 14c : coque, composants, `useWrite`, relais. On l'étend, on ne le réécrit pas.

## §0 Règles valables pour tous les lots

1. **Contrat** : `packages/contracts/openapi.yaml` reste **inchangé**. Les types viennent de `@cashless/contracts`
   (`components['schemas'][…]`, `Ok<'op'>` de `<A>/src/lib/api/types.ts`). Aucun champ n'est inventé.
2. **Relais** : seul WP01 touche `<A>/src/server/bff/**` et `<A>/src/lib/api/types.ts`. Une opération manquante se
   signale à l'orchestrateur, elle ne s'ajoute pas ailleurs.
3. **Écritures** :
   - elles passent toujours par `useWrite` (`<A>/src/lib/api/use-write.ts`) ;
   - un dialogue à un seul champ utilise `WriteDialog` ;
   - un formulaire à plusieurs champs utilise `useWrite` avec `ReauthPrompt` directement, comme `features/kyc/kyc-form.tsx`
     et `features/psp/create-psp-dialog.tsx` ;
   - la clé d'idempotence (`newIdempotencyKey`) est créée à l'ouverture et gardée pour tout nouvel essai ;
   - pour appeler `onDone`, passer par `onSuccess`.
4. **Réponse `202`** (demande à deux personnes) : afficher `Banner` ton `gold` « Demande créée, en attente d'une seconde
   personne », avec un lien vers `/${locale}/approvals/${approval_request_id}`. Aucune mise à jour locale de l'objet :
   invalider la liste concernée suffit. Le modèle est `features/psp/change-request-dialog.tsx`.
5. **Refus de l'API** :
   - erreur de champ (`violations`, `VALIDATION_FAILED`) affichée sous le champ concerné ;
   - sinon, message par code stable via `messageForFailure` ;
   - un `409` montre l'état réel après rechargement.
6. **Droits** : une action est masquée si `can(op)` est faux. C'est un confort : l'API juge. Chaque page est enveloppée
   dans `RequireOperation` avec son opération de lecture.
7. **Apparence** : composants et jetons de la 14c seulement (`PageHeader`, `Card`, `Table`/`DataTable`, `KeyFigures`,
   `KeyValueList`, `Tabs`, `Badge`, `Banner`, `Button`, `Money`, `DateTime`). Aucun attribut `style`, aucune couleur hors
   jetons. L'or est réservé à l'action attendue et au bandeau `202`.
8. **Textes** : chaque fonctionnalité a ses `messages.{fr,en}.json`. `common.*.json` n'est pas touché. Le test
   `i18n-keys` reste vert.
9. **Secrets** : aucune valeur secrète affichée, demandée, journalisée ni placée dans une URL. Les clés des bracelets
   n'affichent que les champs de `TagKey` et `TagKeyJob`.
10. **Listes** : pagination du contrat (`cursor`, `limit`) via `useCursorList` et `LoadMore`. Aucun chargement complet.

## §1 Relais (WP01)

- `<A>/src/server/bff/operations.ts` :
  - ajoute les 22 opérations de `<O>` (toutes sauf `listOrganizers`, déjà présente) ;
  - les lectures se déclarent comme les autres entrées ;
  - les écritures passent par l'assistant `post(path, pathParams, body)` ;
  - `requestDekRotation` et `requestTagKeyRetirement` prennent `body: 'none'`.
- Type `BffOperation` : nouvelle propriété facultative `intParams?: Record<string, { min: number; max: number }>`.
  - `getTagKey`, `requestDekRotation` et `requestTagKeyRetirement` déclarent
    `intParams: { key_index: { min: 0, max: 65535 } }`.
  - `key_index` figure dans `pathParams`.
- `<A>/src/server/bff/validate.ts` : pour un nom présent dans `intParams`, la valeur doit correspondre à
  `^(0|[1-9][0-9]{0,4})$` puis rester dans les bornes. Sinon, la règle actuelle s'applique (UUID ou `enumParams`).
- `<A>/src/lib/api/types.ts` : `BffOperationId` reçoit les mêmes 22 noms.
- Tests `<A>/test/server/bff/{operations-list,operations-contract}.test.ts` :
  - les bornes passent de 51 à **73** ;
  - la liste attendue est écrite en dur (nom, méthode, chemin) ;
  - toute écriture est sous garde ;
  - `<A>/test/server/bff/validate-int.test.ts` (nouveau) couvre `0`, `65535`, `65536`, `-1`, `+1`, `01`, `1e3`, ` 1`, `abc`
    et la chaîne vide.

## §2 Contrats partagés (WP02, `<A>/src/features/contracts/`)

```ts
export type ContractKind = 'platform' | 'organizer';
export function ContractsPanel(props: {
  kind: ContractKind;
  operatorId: string;
  organizerId?: string; // obligatoire si kind = 'organizer'
}): JSX.Element;
```

`ContractsPanel` :
- lit la liste par `listPlatformContracts`, ou par `listOrganizerContracts` ;
- affiche les versions (`Contract` : version, date d'effet, mode de redevance, porteurs, part des soldes en points de
  base, base des frais) ;
- sans aucun contrat, propose « Créer le contrat » : `createPlatformContract` (`PlatformContractCreate`) ou
  `createOrganizerContract` (`OrganizerContractCreate`) ;
- sinon, propose « Nouvelle version » (`createPlatformContractVersion` ou `createOrganizerContractVersion`,
  `ContractVersionCreate`), préremplie depuis la version la plus récente, avec la date d'effet obligatoire. Les champs
  énumérés s'affichent en listes fermées, avec les valeurs tirées des types du contrat ;
- traite la réponse `202` selon §0.4 ;
- conditionne les actions par `can(op)`.

Libellés dans `features/contracts/messages.*.json`.

## §3 Routes et fonctionnalités

| Lot | Route (`<A>/src/app/[locale]/(staff)/…`) | Fonctionnalité (`<A>/src/features/…`) | Opérations |
|---|---|---|---|
| WP03 | `platform/page.tsx` | `platform/` | `getPlatformCashPosition` |
| WP03 | `operators/page.tsx`, `operators/[operatorId]/page.tsx` | `operators/` | `listOperators`, `createOperator`, `getOperator`, `listOrganizers` (lecture, sur la fiche), `ContractsPanel kind=platform` |
| WP04 | `jurisdictions/page.tsx`, `jurisdictions/[profileId]/page.tsx` | `jurisdictions/` | `listJurisdictionProfiles`, `getJurisdictionProfile`, `createJurisdictionProfile`, `createJurisdictionProfileVersion` |
| WP05 | `organizers/page.tsx`, `organizers/[organizerId]/page.tsx` | `organizers/` | `listOrganizers`, `createOrganizer`, `getOrganizer`, `ContractsPanel kind=organizer` |
| WP06 | `tag-keys/page.tsx`, `tag-keys/[keyIndex]/page.tsx` | `tag-keys/` | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs` |

`operatorId` des pages du prestataire : `useStaff().operatorId`. Pour la plateforme (`operatorId` vide), les pages
`organizers` et `tag-keys` ne s'appliquent pas : l'API refuse, et `RequireOperation` affiche l'accès refusé.

## §4 Navigation et consignation (WP07)

- `<A>/src/lib/nav/screen-map.json` :
  - PLT-01 à PLT-03, PLT-05, OPE-02 et OPE-04 reçoivent leur route et leurs opérations, avec le classement `servi`, ou
    `partiel` pour PLT-01 avec ses manques ;
  - PLT-04, PLT-06, OPE-03 et OPE-05 sont des fenêtres (`nav: null`), avec la route de la fiche parente ;
  - OPE-08 reçoit `tag-keys` ;
  - l'icône vient de la table de `nav-model.ts`, en ajoutant une entrée par identifiant si elle manque.
- `docs/maquettes-backoffice-v2/carte-ecrans.md` est régénéré (`npm run gen:screen-map -w @cashless/back-office`).
- Tests `<A>/test/ui/nav/**` mis à jour : les invariants de WP03 de la 14c restent vrais.
- Captures : `e2e/demo/captures.spec.ts` prend le compte `plateforme.demo` (PLT) en plus. Le type `Staff` de
  `e2e/demo/support.ts` est étendu, avec un mot de passe lu par variable d'environnement.
- Consignation :
  - ADR suivant le dernier numéro ;
  - points ouverts suivant le dernier OP-N ;
  - relèvement de la borne dans `apps/api/test/integration/invariants-cloture/consignation.spec.ts` si des OP sont
    ajoutés.

## §5 Répartition des fichiers

| Lot | Fichiers |
|---|---|
| WP01 | `<A>/src/server/bff/operations.ts`, `<A>/src/server/bff/validate.ts`, `<A>/src/lib/api/types.ts`, `<A>/test/server/bff/**` |
| WP02 | `<A>/src/features/contracts/**`, `<A>/test/ui/contracts/**` |
| WP03 | `<A>/src/features/{platform,operators}/**`, `<A>/src/app/[locale]/(staff)/{platform,operators}/**`, `<A>/test/ui/{platform,operators}/**` |
| WP04 | `<A>/src/features/jurisdictions/**`, `<A>/src/app/[locale]/(staff)/jurisdictions/**`, `<A>/test/ui/jurisdictions/**` |
| WP05 | `<A>/src/features/organizers/**`, `<A>/src/app/[locale]/(staff)/organizers/**`, `<A>/test/ui/organizers/**` |
| WP06 | `<A>/src/features/tag-keys/**`, `<A>/src/app/[locale]/(staff)/tag-keys/**`, `<A>/test/ui/tag-keys/**` |
| WP07 | `<A>/src/lib/nav/screen-map.json`, `<A>/src/lib/nav/nav-model.ts`, `<A>/test/ui/nav/**`, `docs/maquettes-backoffice-v2/carte-ecrans.md`, `<A>/e2e/demo/{captures.spec.ts,support.ts}`, `docs/maquettes-backoffice-v2/captures-14d/**`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, `apps/api/test/integration/invariants-cloture/consignation.spec.ts` |

## §6 Contrôles (chaque lot, dans sa lane)

```bash
npm --workspace @cashless/back-office run typecheck   # lire le code de sortie
cd apps/back-office && npx jest <chemins du lot> --selectProjects ui --runInBand   # ou server pour WP01
npx eslint <fichiers du lot> --max-warnings=0 && npx prettier --check <fichiers du lot>
```
