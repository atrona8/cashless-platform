# Interfaces entre lots — 14k (fixées au /spec-kitty.tasks, 09/12/2026)

Source unique des noms, formes et règles partagées par les lots. Un lot qui croit devoir s'en écarter l'écrit dans son
rapport, sans le coder (règle 1 de `CLAUDE.md` si l'écart touche un droit). `<M>` = `kitty-specs/back-office-finition-01M9DCFY`.

## 0. Règles communes (tous les lots)

- Lire d'abord `docs/passation-bo14k/fiche-implementation.md` (fiche commune de l'orchestrateur), puis ce fichier.
- Rester dans ses `owned_files`. Écart d'une ligne justifié : le noter dans le rapport.
- Avant de rendre : `npm run lint` et `npm run typecheck` (code de sortie, jamais à travers `| tail`) ; jest du paquet
  touché en `--runInBand` sur la base du lot (`PGDATABASE=cashless_wpXX`, voir la fiche) ; pour le back-office
  `cd apps/back-office && npx jest <chemins>`.
- Aucun texte en dur à l'écran : clés i18n. Aucune traduction ne contient de HTML. Aucun faux en production.
- Commandes Spec Kitty sous `LC_ALL=C LANG=C`. Commandes shell sans guillemets doubles dans les 100 premiers caractères
  (hook local) : passer par un script du scratchpad si besoin.

## 1. Contrat : quatre opérations (WP02 écrit, WP03 et WP04 implémentent)

Voir `<M>/contracts/contract-additions.md` (chemins, rôles, erreurs, audit). Inscription : base de stabilité avec
`Décision du porteur : 09/12/2026 ADR-330`, `x-roles` par `tools/contract-stability/x-roles/apply.mjs`. Numéros
réservés : **ADR-330** (contrat élargi de la 14k), **OP-N297** (lectures élargies : identifications et dépôts),
**OP-N298** (relecture native des traductions es, it, pt, C-007), **OP-N299** (fichiers à faire relire par une personne).
Schémas nouveaux : `PlatformAdmin`, `PlatformAdminPage`, `KycVerificationPage`, `CashDeposit`, `CashDepositPage`
(pages `{data, has_more, next_cursor}` comme `VendorPage`). Aucun `ProblemCode` nouveau.

## 2. Relais BFF (`apps/back-office/src/server/bff/operations.ts`, WP02 seul)

WP02 ajoute **toutes** les opérations relayées dont la mission a besoin, avec chemin, paramètres, `idempotent`,
`write`, `body` exacts du contrat :
`listPlatformAdmins`, `revokePlatformAdmin`, `createPlatformAdmin` (si absent), `listKycVerifications`,
`listCashDeposits`, `requestCashDeposit`, `getDeskDebt`, `requestDeskDebtWriteoff`, `listFeeRules`, `createFeeRule`,
`replaceFeeRule`, `waiveSeqGap`, `importDeviceJournal`, `getEventPspSelections`, `setEventPspSelection`, et toute
lecture existante utile aux listes de choix qui manquerait (`listPlatformFeeRules` non). Les lots d'écrans n'éditent pas
ce fichier : un manque se signale dans le rapport.

## 3. Composants partagés (WP01, `apps/back-office/src/components/ui/`)

```ts
// combobox.tsx — liste cherchable ARIA 1.2 (rôle combobox + listbox), jamais de repli en saisie libre
export interface ComboboxOption { value: string; label: string; hint?: string; disabled?: boolean }
export interface ComboboxProps {
  id: string; label: string;                    // libellé visible (traduit par l'appelant)
  options: readonly ComboboxOption[];
  value: string | null; onChange(value: string | null): void;
  loading?: boolean; error?: string | null;     // erreur de lecture : affichée, sélection bloquée
  emptyText: string;                            // liste vide : message explicite
  placeholder?: string; required?: boolean; disabled?: boolean;
  searchable?: boolean;                         // défaut : vrai au-delà de 8 options
  onSearch?(query: string): void;               // recherche côté serveur (listes longues)
}
// side-panel.tsx — dialogue modal latéral : focus piégé, Échap ferme, focus rendu à l'élément d'origine
export interface SidePanelProps { title: string; open: boolean; onClose(): void; children: React.ReactNode; width?: 'md' | 'lg' }
// date-field.tsx — champ date ou date-heure natif enveloppé, libellé et erreur traduits
export interface DateFieldProps { id: string; label: string; value: string | null; onChange(v: string | null): void;
  kind?: 'date' | 'datetime'; min?: string; max?: string; required?: boolean; error?: string | null }
export function useOptionsFrom<T>(items: readonly T[] | undefined, toOption: (t: T) => ComboboxOption): ComboboxOption[];
```

Libellés d'un objet lu : `nom · 8 premiers caractères de l'identifiant` (comme `grant-role-dialog.tsx`). Pays :
`Intl.DisplayNames([locale], { type: 'region' })` sur la liste ISO 3166 du contrat ; devise et fuseau : listes du
contrat ou `Intl.supportedValuesOf` filtré.

## 4. Langues

- **Dette au niveau du lot** (WP01, seul propriétaire de `apps/back-office/scripts/i18n-dette.json`) : un lot de textes
  traduit à 0 % dans une langue y est noté `"*"` pour cette langue : toute clé de ce lot peut manquer dans cette langue ;
  les autres lots gardent la liste exacte des clés manquantes (cliquet inchangé : une clé nouvelle non traduite échoue).
  Une entrée déjà traduite n'échoue plus le test (signalée par `i18n:status`) ; nettoyage à la consolidation.
- **Lot qui crée un dossier** `features/<nouveau>/` : `messages.{fr,en,es,it,pt}.json` complets (glossaire
  `docs/i18n/glossaire.md`).
- **Lot qui ajoute des clés à un lot existant** : fr et en si le lot est noté `"*"` ; sinon (aujourd'hui `closed-days`,
  `royalty`, `supervision`, `staff`, `i18n/common`, `i18n/errors`) dans les cinq langues, et le lot en possède les fichiers.
- **Traductions finales** : WP16 (es), WP17 (it), WP18 (pt), chacun propriétaire des `messages.<langue>.json` des lots
  existants listés ; aucun ne touche la dette. WP19 exige 0 clé manquante dans les cinq langues (`i18n-complete.test.ts`).
- Énumérations : `enumLabel(t, '<préfixe>', valeur)` ; libellé manquant = code brut + mention « code inconnu » seulement
  pour les données anciennes (audit).

## 5. Inventaire des champs (WP14 crée le format ; chaque lot d'écran remplit le sien)

`apps/back-office/test/ui/field-inventory/<lot>.json` (un fragment par lot, jamais partagé) :

```json
[{ "screen": "PLT-10", "file": "src/features/platform-admins/platform-admins-screen.tsx", "field": "user",
   "nature": "identifiant", "control": "liste", "source": "listUsers", "justification": null }]
```

`nature` ∈ énumération, référentiel, identifiant, texte-libre, nombre, montant, date ; `control` ∈ liste, recherche, date,
libre, nombre ; `justification` obligatoire si `control = libre`. Le test de WP14
(`test/ui/field-inventory/field-inventory.test.ts`) valide chaque fragment et refuse `libre` sur un paramètre ou champ
`enum` du contrat. La couverture complète (tout champ de tout écran dans un fragment) est vérifiée par WP19.

## 6. Écrans nouveaux et menu

Page : `apps/back-office/src/app/[locale]/(staff)/<route>/page.tsx` qui enveloppe l'écran dans
`<RequireOperation op="…">`. Routes : `platform/admins` (PLT-10), `platform/desk-debt` (PLT-11), `operator/admins`
(OPE-13), `kyc` (OPE-15, ORG-21 par `?event=`), `reconciliation` (OPE-16, ORG-22 par `?event=`), `fee-rules` (OPE-17),
`cash-deposits` (ORG-23), `customers` (SUP-10), `events/[eventId]/psp` (choix PSP). Les lots d'écrans n'éditent pas
`screen-map.json` : WP13 ajoute les entrées (id de la carte, route, opérations, libellés des cinq langues).

## 7. Écritures et retours

Deux personnes : `202` → bandeau « Demande créée, en attente d'une autre personne » + lien « Demandes à approuver » ;
rien n'est présenté comme fait. Réauthentification : parcours existant (`reauth-prompt`). Règles de frais et
configurations PSP : jamais modifiées en place (remplacement). `importDeviceJournal` : fichier fourni par la personne,
lu et envoyé tel quel, jamais modifié.

## 8. Fichiers à faire relire par une personne (règle 4)

Migration `0115_*`, `post-roles.sql` (§ 14k), `apps/api/src/identity/users/platform-admins.*`, services de liste des
identifications et des dépôts, `contract-baseline.json`, `x-roles/roles.json`, `operations.ts`.
