# Interfaces entre lots — Back-office, refonte visuelle (mission 14c)

Ce fichier fait foi entre les lots pour les noms, les chemins, les signatures et la répartition des fichiers. Une
divergence se signale dans la note du lot, jamais tranchée en silence.

Abréviations : `<A>` = `apps/back-office`, `<M>` = `kitty-specs/back-office-maquettes-v2-01M95XY3`,
`<D>` = `docs/maquettes-backoffice-v2`.

Le code des missions 14 et 14b reste la base. On **restyle** : **aucune** logique d'écriture, garde, hook de données,
appel au relais, session, CSP ni middleware n'est modifié (FR-019, C-004).

## §0 Règles valables pour tous les lots

1. **CSP** : `style-src 'self' 'nonce-…'`. Aucun attribut `style={…}` ni `style="…"`, y compris dans les SVG. Les
   variables par élément passent par des classes, par exemple `grid-cols-4` au lieu de `--n:4`.
2. **Valeurs** : uniquement les jetons du §1. Aucune couleur `slate-*`, `blue-*`, `amber-*` ni hexadécimale en dur dans
   `<A>/src/` en fin de mission (WP11 le vérifie par `grep`).
3. **Or** (`gold`, `goldbg`, `goldink`), réservé à l'action attendue de la personne : barre de l'entrée active, pastille
   de nombre, bandeau `gold`, moitié « vous » du talon, étape en cours de la piste, état `st-gold`. **Jamais** pour un
   bouton principal, qui est `ink`, ni pour une décoration.
4. **Textes** : chaque texte ajouté existe en français et en anglais. Le test `<A>/test/ui/i18n-keys.test.ts` doit
   rester vert. Seul WP04 modifie `<A>/src/i18n/common.{fr,en}.json`. Les autres lots placent leurs textes dans les
   `messages.*.json` de leur fonctionnalité, ou reçoivent le libellé en propriété.
5. **API des composants gardée** : les exports actuels de `<A>/src/components/**` gardent leur nom et leurs propriétés.
   On peut ajouter des propriétés facultatives, jamais en retirer. Les écrans compilent sans modification après WP02.
6. **Tests** : les attentes changées ne portent que sur l'apparence (classe, format, structure de la mise en page). Chaque
   changement se justifie en une ligne dans le commit. Les tests de comportement (écritures, gardes, refus) ne changent
   pas.
7. **Accessibilité** : focus visible avec `focus-visible:outline-2 outline-ink outline-offset-2`. Contraste d'au moins
   4,5:1 pour le texte courant (NFR-004). `aria-current="page"` sur l'entrée courante, `aria-disabled="true"` sur une
   entrée grisée.

## §1 Jetons (WP01, `<A>/src/app/globals.css`)

Bloc `@theme` de Tailwind v4, valeurs de `<D>/tokens.json` et de `<D>/html/styles.css` :

| Classe Tailwind produite | Variable | Valeur |
|---|---|---|
| `ink`, `ink2`, `ink3` | `--color-ink`… | `#121214`, `#45454D`, `#6E6E76` |
| `line`, `line2` | `--color-line`… | `#E2E2E5`, `#CFCFD4` |
| `canvas`, `surface`, `sunk` | | `#F5F5F6`, `#FFFFFF`, `#F0F0F2` |
| `gold`, `goldbg`, `goldink` | | `#F2B705`, `#FDF3D3`, `#6B4E00` |
| `green`, `greenbg`, `red`, `redbg`, `orange`, `orangebg` | | `#17713F`, `#E6F2EA`, `#B3261E`, `#FBE9E7`, `#A84B00`, `#FCEEDF` |
| `shell`, `shelltext`, `shellline`, `shellmuted`, `shellactive` | | `#121214`, `#C8C8CE`, `#26262B`, `#8E8E96`, `#232328` |
| `rounded-r`, `rounded-r2` | `--radius-r`… | `6px`, `8px` |
| `font-sans`, `font-figures` | `--font-sans`, `--font-figures` | `var(--font-public-sans)`, `var(--font-outfit)` |

Points de détail :

- `body` : `bg-canvas text-ink font-sans`, taille 14 px.
- Les anciennes variables `--background`, `--primary`… sont retirées.
- **Polices** : `<A>/src/app/fonts/` contient les 7 woff2 de `<D>/html/fonts/` et `OFL.txt`. Elles sont chargées par
  `next/font/local` dans `<A>/src/app/layout.tsx` (variables `--font-public-sans` et `--font-outfit`,
  `display: 'swap'`), avec `fallback: ['system-ui', 'sans-serif']`.

## §2 Icônes (WP01)

- `<A>/src/components/ui/icons/` contient un fichier par icône (`kebab-case.tsx`). Le tracé est recopié de Lucide. En
  tête de chaque fichier : `// Lucide (ISC) — https://lucide.dev — tracé recopié, voir LICENSE-lucide.txt`.
- `<A>/src/components/ui/icons/LICENSE-lucide.txt` contient le texte de la licence ISC.
- `<A>/src/components/ui/icon.tsx` :
  ```ts
  export type IconName = 'layout-dashboard' | 'calendar' | 'store' | 'monitor-smartphone' | 'users' | 'nfc'
    | 'triangle-alert' | 'flag' | 'banknote' | 'file-text' | 'settings' | 'shield-check' | 'scroll-text'
    | 'search' | 'bell' | 'chevron-right' | 'chevron-down' | 'arrow-left' | 'check' | 'x' | 'clock'
    | 'lock' | 'log-out' | 'globe' | 'smartphone' | 'credit-card' | 'building' | 'info' | 'circle-check'
    | 'circle-x' | 'download' | 'upload';
  export function Icon(props: { name: IconName; size?: 14 | 16 | 18; className?: string; label?: string }): JSX.Element;
  ```
  Le composant pose `stroke="currentColor"`, `strokeWidth={2}`, `fill="none"`, `aria-hidden` (sauf si `label` est
  donné, qui produit `role="img"` et `aria-label`), sans attribut `style`.
- La liste est fermée. Une icône manquante s'ajoute par le lot qui en a besoin, dans ses fichiers, et se signale dans
  sa note.

## §3 Formats (WP01, `<A>/src/lib/format.ts`)

| Fonction | Sortie `fr` | Sortie `en` | Règle |
|---|---|---|---|
| `formatMoney(minor, 'XOF', l)` | `1 184 500 FCFA`, `−2 000 FCFA`, `0 FCFA` | `1,184,500 FCFA` | séparateur de milliers de `Intl` (U+202F en `fr`) ; U+00A0 avant `FCFA` ; négatif avec U+2212 **avant** le nombre |
| `formatMoney(minor, autre, l)` | inchangé, sauf le signe U+2212 | | |
| `formatUv` | inchangé, signe U+2212 | | |
| `formatDateTime(iso, tz, l)` | `4 déc., 10:12` | `4 Dec, 10:12` | listes ; avec l'année si elle diffère de l'année courante dans `tz` : `4 déc. 2025, 10:12` ; sans `tz` : fuseau du navigateur et nom court du fuseau (règle actuelle) |
| `formatDate(iso, tz, l)` (nouvelle) | `4 décembre 2026` | `4 December 2026` | textes |

`Money` et `DateTime` (`<A>/src/components/`) gardent leurs propriétés. `Money` ajoute `figures?: boolean`, qui applique
`font-figures`.

## §4 Composants (WP02, `<A>/src/components/ui/` et `<A>/src/components/`)

Restylés sans changer l'API (§0.5) :

| Composant | Rendu attendu |
|---|---|
| `Button` | `default` (`.btn.pri` : fond `ink`) ; `secondary` (`.btn` : fond `surface`, bord `line2`) ; `ghost` ; `destructive` (`.btn.danger` : texte `red`, bord rouge clair) ; `sm` à 30 px et `md` à 36 px. Nouvelle variante facultative `ok` (fond `green`). Nouvelle propriété facultative `icon?: IconName`. |
| `Card` et ses sous-parties | `.box` (`.hd`, `.bd`, `.ft`) |
| `Table` | `.tw` : en-têtes `ink2` en 13 px, lignes séparées par `line` |
| `Input`, `Textarea`, `Label` | `.f` : hauteur 36 px, bord `line2`, focus `ink` |
| `Banner` | `.note` avec ses tons `info`, `warn`, `bad`, `okn`, `gold`. Les tons actuels sont gardés : `info`→`info`, `warning`→`warn`, `error`→`bad`, `success`→`okn`. Le ton `gold` est ajouté. |
| `Badge` | devient l'**état en mot coloré** (`.st-*`), sans fond ni pastille : `ok`→`text-green`, `warn`→`text-orange`, `danger`→`text-red`, `info`→`text-ink2`, `neutral`→`text-ink2`, nouveau ton `gold`→`text-goldink`, tous en `font-semibold`. Alias exporté : `StatusWord = Badge`. |
| `Spinner` | trait `ink3` |
| `PageHeader` | `.ph` : `h1` en 24/30, sous-titre `ink2`, actions à droite. Propriété facultative `back?: { href: string; label: string }`. |
| `DataTable`, `EmptyState`, `ErrorBanner`, `LoadMore`, `NotFound`, `AccessDenied`, `ReauthPrompt`, `DownloadLink`, `WriteDialog` (fenêtre `.modal` et `.scrim`) | **classes seulement**, aucune logique touchée |

Composants nouveaux (`<A>/src/components/ui/`) :

```ts
export function KeyFigures(props: { items: { label: string; value: ReactNode; hint?: string }[] }): JSX.Element; // .figs/.fig, 2 à 5 colonnes, valeur en font-figures
export function Tabs(props: { items: { key: string; label: string; href?: string; count?: number }[]; current: string; onSelect?: (k: string) => void; label: string }): JSX.Element; // .tabs, role=tablist si onSelect, liens sinon
export function KeyValueList(props: { items: { label: string; value: ReactNode }[]; variant?: 'dl' | 'rows' }): JSX.Element; // .dl ou .kv
export function ListRow(props: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode; href?: string }): JSX.Element; // .lrow + chevron si href
```

Composants livrés par d'autres lots : le talon (`TwoSignatureStub`, WP05) et la piste (`EventTrack`, WP06), décrits au
§7.

## §5 Carte des écrans (WP03)

- Source : `<A>/src/lib/nav/screen-map.json`, conforme à `<M>/contracts/screen-map.schema.json`. Elle contient 62
  entrées dont l'identifiant figure dans `<D>/screens.json`, plus des entrées `BO-xx` marquées `hors_maquette: true`.
- Libellés et ordre des groupes : `<D>/GUIDE_IA_CODAGE.md` §3. Groupes : `main` (sans titre), `event` (ORG : titre =
  nom de l'événement choisi), `control` (« Contrôle »), `staff` (coque « Personnel »).
- Types : `<A>/src/lib/nav/screen-map.ts` exporte `ScreenMapEntry`, `SCREEN_MAP: readonly ScreenMapEntry[]` (import
  typé du JSON) et `findByRoute(pathnameWithoutLocale: string): ScreenMapEntry | undefined`. Le motif `[param]`
  correspond à un segment quelconque.
- Génération : `<A>/scripts/gen-screen-map-md.mjs` écrit `<D>/carte-ecrans.md` (tableau par profil, puis une synthèse :
  servis, partiels, manquants, opérations manquantes). Script npm `gen:screen-map`.

## §6 Coque (WP04)

- `<A>/src/lib/nav/profile.ts` :
  ```ts
  export type Profile = 'PLT' | 'OPE' | 'ORG' | 'SUP' | 'MCH' | 'STAFF';
  export interface Space { key: string; profile: Profile; role: string; scopeType: string; scopeId: string | null }
  export function spacesOf(assignments: StaffAssignment[]): Space[];   // ordre : PLT, OPE, ORG, SUP, MCH, STAFF ; CASHIER/PERSONALIZER → STAFF ; dédoublonné par (profile, scopeId)
  export function pickSpace(spaces: Space[], storedKey: string | null): Space | undefined; // clé inconnue → premier
  export const SPACE_STORAGE_KEY = 'bo.space';
  ```
- `<A>/src/lib/nav/nav-model.ts` :
  ```ts
  export type NavState = 'active' | 'current' | 'soon' | 'forbidden';
  export interface NavItem { id: string; label: string; href: string | null; state: NavState; icon: IconName; group: string }
  export function buildNav(profile: Profile, can: (op: OperationId) => boolean, pathname: string, locale: Locale, t: TFunction): NavItem[];
  ```
  Une entrée est `soon` si `classement === 'manquant'` ou `route === null`. Elle est `forbidden` si l'une de ses
  `operations` n'est pas permise. Elle est `current` si `findByRoute(pathname)` désigne cette entrée ou l'un de ses
  écrans de détail.
- `<A>/src/lib/nav.ts` est **supprimé**. Les imports `@/lib/nav` se résolvent alors vers `<A>/src/lib/nav/index.ts`, qui
  réexporte §5 et §6. `NAV` n'existe plus. Le test de non-régression FR-004 fige l'ancienne liste en dur : clé, route,
  opération.
- Coque `<A>/src/app/[locale]/(staff)/shell/` :
  - `shell.tsx` assemble la barre latérale et la barre du haut ;
  - `side-nav.tsx` affiche la barre latérale, avec le sélecteur d'espace en haut (`space-switcher.tsx`) et en bas la
    personne connectée et la déconnexion (formulaire actuel gardé) ;
  - `top-bar.tsx` affiche le fil d'Ariane (`breadcrumb.tsx`), le sélecteur d'événement (`event-switcher.tsx`) et la
    langue (`language-switcher.tsx`, restylé).
- **Entrée grisée** : `<span aria-disabled="true">` (pas de lien), texte `shellmuted`, mention « bientôt disponible »
  (`soon`) ou « non disponible » (`forbidden`) en `sr-only` et en infobulle `title`. Le clavier la saute.
- **Sélecteur d'événement** : affiché seulement sur une route qui contient `[eventId]` (événement, finances, caisse). Il
  liste les événements par `listEvents`, déjà appelée par l'écran des événements (même hook, même cache). Choisir un
  événement remplace l'`eventId` dans la route courante. L'étape affichée est le libellé de l'état de l'événement (§7).
- **Fil d'Ariane** : construit depuis la carte (titre de l'entrée), avec un niveau de plus sur un écran de détail.

## §7 Composants métier

`<A>/src/components/ui/event-track.tsx` (WP06) :

```ts
export const EVENT_STEPS = ['DRAFT', 'LIVE', 'CLOSING', 'RECONCILING', 'SETTLING', 'CLOSED'] as const;
export function stepStates(status: string): ('done' | 'current' | 'todo')[];   // valeur inconnue → 6 × 'todo'
export function EventTrack(props: { status: string; labels: Record<(typeof EVENT_STEPS)[number], string>; unknownLabel: string }): JSX.Element;
```

Libellés (`features/events/messages`) : Brouillon, En cours, Fin des ventes, Rapprochement, Règlement, Clôturé ; en
anglais Draft, Live, End of sales, Reconciliation, Settlement, Closed. Rendu `.track` : étape en cours en fond `ink`,
texte blanc, numéro en `gold` ; étapes faites cochées.

`<A>/src/components/ui/two-signature-stub.tsx` (WP05) :

```ts
export interface StubSide { title: string; who: string; at?: string; isYou?: boolean }
export function TwoSignatureStub(props: { requester: StubSide; second: StubSide & { state: 'waiting' | 'approved' | 'rejected' | 'expired' | 'other'; stateLabel: string; note?: string } }): JSX.Element;
```

Rendu `.stub` : deux moitiés, séparation pointillée, encoches haut et bas faites de pseudo-éléments (CSS dans
`globals.css` sous `@layer components`, ajouté par WP05 dans un bloc balisé `/* stub (WP05) */`). Moitié `isYou` :
filet `goldbg`. Attente : texte `goldink`.

> Exception de propriété : `globals.css` appartient à WP01. WP05 et WP06 y ajoutent **chacun un seul bloc balisé** à
> la fin du fichier (`/* stub (WP05) */`, `/* track (WP06) */`). WP06 peut aussi l'écrire en classes Tailwind dans le
> composant ; c'est préférable.

## §8 Répartition des fichiers

| Lot | Fichiers |
|---|---|
| WP01 | `<A>/src/app/globals.css`, `<A>/src/app/layout.tsx`, `<A>/src/app/fonts/**`, `<A>/src/components/ui/icon.tsx`, `<A>/src/components/ui/icons/**`, `<A>/src/lib/format.ts`, `<A>/src/components/money.tsx`, `<A>/src/components/date-time.tsx`, `<A>/src/components/uv.tsx`, `<A>/test/ui/shell/format.test.ts`, `<A>/test/ui/socle/icon.test.tsx` |
| WP02 | `<A>/src/components/ui/{button,card,table,input,label,textarea,banner,badge,spinner,key-figures,tabs,key-value,list-row}.tsx`, `<A>/src/components/{page-header,data-table,empty-state,error-banner,load-more,not-found,access-denied,reauth-prompt,download-link,write-dialog,require-operation}.tsx`, `<A>/test/ui/socle/{button,write-dialog,components-v2}.test.tsx`, `<A>/test/ui/shell/components.test.tsx` |
| WP03 | `<A>/src/lib/nav/screen-map.json`, `<A>/src/lib/nav/screen-map.ts`, `<A>/scripts/gen-screen-map-md.mjs`, `<D>/carte-ecrans.md`, `<A>/test/ui/nav/screen-map.test.ts` (+ ligne `gen:screen-map` de `<A>/package.json`) |
| WP04 | `<A>/src/app/[locale]/(staff)/shell/**`, `<A>/src/app/[locale]/(staff)/layout.tsx`, `<A>/src/app/[locale]/(staff)/page.tsx`, `<A>/src/app/[locale]/no-access/**`, `<A>/src/lib/nav/{index,profile,nav-model}.ts`, `<A>/src/lib/nav.ts` (suppression), `<A>/src/i18n/common.{fr,en}.json`, `<A>/test/ui/shell/{shell,nav-ecritures,staff}.test.tsx`, `<A>/test/ui/nav/{profile,nav-model,nav-regression}.test.ts*`, `<A>/test/ui/support/**` |
| WP05 | `<A>/src/components/ui/two-signature-stub.tsx`, `<A>/src/features/approvals/**`, `<A>/src/app/[locale]/(staff)/approvals/**`, `<A>/test/ui/approvals/**` |
| WP06 | `<A>/src/components/ui/event-track.tsx`, `<A>/src/features/{events,sales}/**`, `<A>/src/app/[locale]/(staff)/{events,sales}/**`, `<A>/test/ui/{events,sales}/**` |
| WP07 | `<A>/src/features/finance/**`, `<A>/src/app/[locale]/(staff)/finance/**`, `<A>/test/ui/finance/**`, `<A>/test/ui/shell/statement-lines-droit.test.tsx` |
| WP08 | `<A>/src/features/{devices,media,anomalies}/**`, `<A>/src/app/[locale]/(staff)/{devices,media,anomalies,phone-models}/**`, `<A>/test/ui/{devices,media,anomalies}/**` |
| WP09 | `<A>/src/features/{search,kyc,config,psp}/**`, `<A>/src/app/[locale]/(staff)/{search,config,psp}/**`, `<A>/test/ui/{search,kyc,config,psp}/**` |
| WP10 | `tools/keycloak/themes/**`, `tools/keycloak/docker-compose.yml`, `tools/keycloak/realm-cashless.json`, `tools/keycloak/README.md`, `tools/keycloak/verifier-theme.sh` |
| WP11 | `<A>/e2e/demo/captures.spec.ts`, `<D>/captures-14c/**`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md` |

**Retouches hors de la répartition, permises et à signaler** :

- WP01 corrige, dans `<A>/test/ui/finance/{finance,reconciliation-export,statement-writes}.test.tsx`, les seules
  attentes de format de montant ou de date que son changement casse. Ces tests appartiennent à WP07, qui démarre après
  WP01.
- WP03 ajoute la ligne de script `gen:screen-map` dans `<A>/package.json`.

## §9 Commandes de contrôle (chaque lot, dans sa lane)

```bash
npm --workspace @cashless/back-office run typecheck   # lire le code de sortie, pas `| tail`
npm --workspace @cashless/back-office test
npx eslint apps/back-office/src apps/back-office/test --max-warnings=0
```

`npm run build` du back-office est lancé à la fin par l'orchestrateur (WP11). Playwright ne l'est que par
l'orchestrateur ou par le porteur, car il exige l'API partagée et Keycloak.
