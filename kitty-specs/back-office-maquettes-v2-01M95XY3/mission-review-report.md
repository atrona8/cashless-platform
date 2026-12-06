# Mission Review Report : back-office-maquettes-v2-01M95XY3

**Relecteur** : agent de revue post-fusion (n'a écrit aucune ligne de ce code ; documente, ne corrige rien)
**Date** : 2026-12-06
**Mission** : `back-office-maquettes-v2-01M95XY3` (mission 14c), refonte visuelle du back-office selon les maquettes PC v2
**Commit du plan (base de la revue)** : `054790a2` (le `baseline_merge_commit` de `meta.json`, `44110811`, est le point de
consolidation ; la revue mesure depuis le plan)
**Fusion** : squash `809f44ca` sur `feat/back-office-maquettes-v2` (PR #42 empilée sur la #41)
**HEAD à la revue** : `120e6a3a` (aucun changement de `src/`, `test/`, `tools/` entre `809f44ca` et HEAD)
**Lots relus** : WP01 à WP11 (11 sur 11 `done`)
**Étendue du diff** : `git diff 054790a2..809f44ca --stat` = 290 fichiers, 16 050 insertions, 1 192 suppressions

---

## Gate Results

Les portes 1 à 3 du skill visent le dépôt de Spec Kitty ; elles sont adaptées à ce projet comme demandé.

### Gate 1 : Contrat (adaptée)
- `git diff 054790a2..HEAD --stat -- packages/contracts` : **vide**.
- `node tools/contract-stability/check.mjs` : dernière ligne `Total : 393 différence(s), 393 admise(s), 0 refusée(s)`,
  **rc=0**. Les 393 différences sont héritées de la référence épinglée (ajouts et retraits de la SPEC 2.0), pas de la 14c.
- Résultat : **PASS** (C-001).

### Gate 2 : Architecture et sécurité (adaptée)
| Contrôle | Commande | Résultat |
|---|---|---|
| Relais, sessions, CSP, gardes | `git diff 054790a2..HEAD --stat -- apps/back-office/src/server apps/back-office/src/middleware.ts` | vide |
| Aucun attribut `style` JSX | `grep -rn "style={" apps/back-office/src` | aucun résultat (rc=1) |
| `style` hors JSX (élargi par le relecteur) | `grep -rnE "style\s*=\|style:\|\.style\b\|cssText\|<style" src` | seulement `src/server/auth/pages.ts:24` et `src/app/auth/reauth/done/route.ts:25` (HTML serveur **antérieur** à la mission, non touché), et `style: 'currency'` d'`Intl` |
| Aucune dépendance | `git diff 054790a2..HEAD -- package.json apps/back-office/package.json package-lock.json` | seulement le script `gen:screen-map` dans `apps/back-office/package.json` |
| Tests UI | `npx jest --selectProjects ui --runInBand` | **rc=0** : 39 suites, 509 passés, 2 ignorés |
| Tests serveur | `npx jest --selectProjects server --runInBand` | **rc=0** : 25 suites, 396 passés, 11 ignorés (suites base de données) |
| Typage | `npm run typecheck -w @cashless/back-office` | **rc=0** |
| Formatage | `npx prettier --check` sur les fichiers modifiés | rc=0 (hors icônes) |
| Test de CSP | `git diff 054790a2..HEAD --stat -- apps/back-office/test/server` | vide : le test de la CSP est inchangé |
- Résultat : **PASS**.

### Gate 3 : E2E (non applicable tel quel)
Le parcours `e2e/demo/captures.spec.ts` n'a pas été relancé (il exige l'API partagée et un serveur). Le dossier
`docs/maquettes-backoffice-v2/captures-14c/` est jugé :
- Il contient 32 captures plus `LOGIN-keycloak.png` et `COM-01-theme-keycloak.png`, et un `index.md`. Les captures
  datent du commit `040bb05e` ; `git diff 040bb05e HEAD --stat -- apps/back-office/src` est **vide** : elles
  correspondent bien au code fusionné.
- Quatre PNG ouverts et comparés : `ORG-03-orga.demo.png` (contre `png/ORG-03.png`), `COM-04-orga.demo.png`,
  `COM-01-theme-keycloak.png`, et les deux références. Structure conforme (barre latérale noire par profil, entrées
  grisées, fil d'Ariane, sélecteur d'événement et étape, piste des six étapes, chiffres clés en Outfit, états en mots
  colorés). Écarts visibles : (1) ORG-03 n'a ni bouton « Relevé du jour », ni chiffres de vente, ni graphique, ni
  pastilles (écrans non servis, OP-N250 et OP-N254, cohérent) ; (2) le champ « Mot de passe » du thème Keycloak
  s'affiche avec un simple filet bas, sans le bord de 36 px du champ identifiant (cf. DRIFT-8) ; (3) la marque du thème
  est « Cashless / C » alors que la coque est « Xaamga / X » (consigné, OP-N248).
- **Trous** : COM-05 (le talon à deux signatures) n'est capturé pour aucun des trois comptes ; BO-08, BO-11, BO-13 et
  SUP-04 non plus ; aucun écran du commerçant (pas de compte). La colonne « Écarts visibles » de `index.md` est vide
  partout : aucune relecture humaine consignée. Consigné en OP-N247 (non bloquant), mais NFR-001 n'est pas atteint
  (cf. DRIFT-2).
- Résultat : **PASS WITH NOTES**.

### Gate 4 : Matrice des tickets
- Fichier : `kitty-specs/back-office-maquettes-v2-01M95XY3/issue-matrix.json` **absent de l'arbre final** (branche de
  coordination, `feat`, HEAD). Il existait dans l'historique : dernière version `e6bacaa6` (16:05), supprimée par les
  commits « align planning artifacts » (`4fedd97e`, `cf0d51bf`).
- Contenu de la dernière version : 2 lignes, `#41` (`not-applicable`, référence de PR) et `#121214` (`not-applicable`,
  « couleur hexadécimale des maquettes, lue à tort comme référence de ticket »). Verdicts vides ou `unknown` : 0.
  `deferred-with-followup` sans suite : 0.
- Résultat : **PASS** (verdicts terminaux, `not-applicable` attendu pour `#121214`), avec la note que l'artefact n'est
  plus dans l'arbre.

---

## FR Coverage Matrix

Question posée à chaque test : « si on supprimait l'implémentation, ce test échouerait-il ? ». Les contrôles positifs
déclarés par les lots (FR-002, FR-004, FR-009, FR-011) sont crédibles : `nav-regression.test.tsx:75-90` remplace un lien
par un `<span aria-disabled>` et attend l'échec ; `stub.test.tsx` échoue sur l'ancien détail (8 tests, d'après la matrice).

| ID | Exigence (court) | Lot | Tests | Adéquation | Constat |
|---|---|---|---|---|---|
| FR-001 | Jetons, polices | WP01 | `socle/components-v2`, test CSP inchangé, `globals.css:1-31` | ADEQUATE (valeurs relues contre `tokens.json`) | DRIFT-6 (couleurs hors jetons : `white`, `black`) |
| FR-002 | Barre par profil | WP04 | `nav/nav-model.test.ts`, `shell/shell.test.tsx` | ADEQUATE | — |
| FR-003 | Entrées grisées | WP04 | `shell.test.tsx` (aria-disabled, sans `href`, non focalisable), `nav-model.test.ts` (états `soon` et `forbidden`) | ADEQUATE | `side-nav.tsx:20-35` : `<span aria-disabled>` sans `href` |
| FR-004 | Aucun écran perdu | WP04 | `nav/nav-regression.test.tsx` (liste figée en dur, 5 rôles, cas multi-rôles, contrôle positif), `screen-map.test.ts:154-178` | ADEQUATE pour 1 rôle ; PARTIAL en multi-rôles | DRIFT-7 |
| FR-005 | Sélecteur d'espace | WP04 | `nav/profile.test.ts`, `shell.test.tsx` | ADEQUATE | DRIFT-7 (deux périmètres du même profil indiscernables) |
| FR-006 | Barre du haut | WP04 | `shell.test.tsx:229-252` (un seul `listEvents`, sans droit pas d'appel) | ADEQUATE | RISK-3 (première page seulement) |
| FR-007 | Composants communs | WP02 puis WP05-WP09 | `socle/components-v2.test.tsx`, tests d'écran | ADEQUATE | RISK-2 (`CardFooter`, `DateTime long` sans appelant) |
| FR-008 | États en mots colorés | WP02, WP05-WP08 | `devices.test.tsx:44-60`, `anomalies.test.tsx:71-82`, `media.test.tsx` | ADEQUATE | — |
| FR-009 | Formats | WP01 | `shell/format.test.ts` (U+2212, U+00A0, FCFA, dates) | ADEQUATE ; contrôle positif 9/11 échecs sur l'ancien `format.ts` | RISK-2 : la date longue n'a aucun appelant de production |
| FR-010 | Or réservé | WP02-WP09 | tests de classes (`goldink`) ponctuels | PARTIAL (aucun test d'ensemble) | DRIFT-5 |
| FR-011 | Talon à deux signatures | WP05 | `approvals/stub.test.tsx` (attente, approuvée, refusée, échue, inconnue, « Vous », en anglais) | ADEQUATE ; `canDecide` unique | COM-05 jamais capturé (DRIFT-2) |
| FR-012 | Piste des six étapes | WP06 | `events/event-track.test.tsx` (6 états, valeur inconnue, un seul `aria-current=step`), `events.test.tsx:103-110` | ADEQUATE | DRIFT-9 (libellés dupliqués sans test d'égalité) |
| FR-013 | Icônes Lucide sans dépendance | WP01 | `socle/icon.test.tsx` (32 icônes, aucun `style`, licence) | ADEQUATE | — |
| FR-014 | Thème de connexion | WP10 | `tools/keycloak/verifier-theme.sh` seulement (Docker) | PARTIAL (aucun test dans la batterie ni dans la CI) | DRIFT-8 |
| FR-015 | Parcours inchangé | WP10 | `diff` du gabarit contre le parent 26.8.2 (ci-dessous) ; diff du royaume | ADEQUATE (vérifié par le relecteur) | OK : seule ligne ajoutée au royaume = `loginTheme` |
| FR-016 | Carte des écrans | WP03 | `nav/screen-map.test.ts` (62 identifiants contre `screens.json`, schéma, routes sur disque, opérations dans le contrat, manques non vides, `carte-ecrans.md` régénéré) | ADEQUATE (lit les vrais fichiers, pas de fixture) | — |
| FR-017 | Barre alignée sur la carte | WP03, WP04 | `nav-model.test.ts`, `screen-map.test.ts:140-150` | ADEQUATE | — |
| FR-018 | Deux langues | WP04-WP09 | `i18n-keys.test.ts` (existant, vert) | ADEQUATE | — |
| FR-019 | Comportement inchangé | tous | tests existants verts ; diffs relus un à un (ci-dessous) | ADEQUATE | aucun écart de logique trouvé |
| NFR-001 | Captures de 100 % des écrans servis | WP11 | `captures-14c/` | **NON ATTEINT** (7 non résolues, aucun écran du commerçant, aucune relecture) | DRIFT-2 (consigné OP-N247) |
| NFR-002 | CSP inchangée | WP01 | `test/server` inchangé, `git diff` sur `src/server` et `middleware.ts` vide | ADEQUATE | — |
| NFR-003 | Thème sans origine externe | WP10 | `verifier-theme.sh` (b) ; CSS relu : seuls `url(../fonts/*.woff2)` relatifs | PARTIAL (script Docker hors CI) | DRIFT-8 |
| NFR-004 | Accessibilité | WP01 | calculé par le relecteur (voir ci-dessous) ; focus visible dans `globals.css:38-41` | PARTIAL (aucun test automatisé) | consigné OP-N251 |
| NFR-005 | Non-régression | tous | jest ui et serveur verts (relancés) | **PARTIAL** : Playwright existant (`parcours.spec.ts`, `ecritures.spec.ts`, `socle.spec.ts`) non relancé | DRIFT-1 |
| NFR-006 | Clés fr et en | WP04-WP09 | `i18n-keys.test.ts` | ADEQUATE | — |
| NFR-007 | Carte de 62 lignes | WP03 | `screen-map.test.ts:30-35` | ADEQUATE | — |
| C-001 | Contrat inchangé | — | Gate 1 | PASS | — |
| C-002 | Aucune dépendance | — | Gate 2 | PASS | — |
| C-003 | URL actuelles | — | `screen-map.test.ts` (route sur disque) | PASS | — |
| C-004 | Sécurité non touchée | — | Gate 2 | PASS | — |
| C-005 | Griser n'est pas protéger | WP04 | voir Security Notes | PASS | — |
| C-006 | Ordinateur seulement | — | cible 1440 × 900 | PASS | — |
| C-007 | Thème limité | WP10 | diff du gabarit (ci-dessous) | PASS | relecture humaine encore due (OP-N249) |
| C-008 | Contradictions signalées | WP03 | OP-N254, OP-N255 ; FCFA tranché par le porteur | PASS WITH NOTES | DRIFT-5 (or décoratif des maquettes non signalé) |

**Légende** : ADEQUATE, PARTIAL, MISSING, FALSE_POSITIVE selon le skill. Aucun FR n'est MISSING ni FALSE_POSITIVE.

### Preuves des contrôles transverses
- **FR-019 (diffs de logique)** : relus un à un `write-dialog.tsx`, `reauth-prompt.tsx`, `decision-panel.tsx`,
  `device-actions.tsx`, `media-actions.tsx`, `classify-dialog.tsx`, `match-dialog.tsx`, `change-request-dialog.tsx`,
  `create-psp-dialog.tsx`, `csv-download.tsx`, `statement-import.tsx`, `kyc-form.tsx`, `kyc-panel.tsx`, `short-id.tsx`.
  Seules des classes et du balisage changent ; `use-*.ts`, `diff.ts` et `csv-check.ts` ne figurent pas dans le diff.
  Deux refactorisations de logique minimes, toutes deux à iso-comportement : `decision-panel.tsx:55`
  (`offerChoice = canDecide(...)` remplace l'expression `decidable && !mine && (canApprove || canReject)`) et
  `anomalies-list.tsx:55` (`canClassify`, source unique de la condition du bouton et de l'état « À traiter »).
- **Gardes** : `git grep -c RequireOperation` par fichier : identique entre `054790a2` et HEAD (18 fichiers, mêmes
  comptes). Aucune ligne `op=` retirée ou modifiée dans le diff de `src/` (`op="exportAccounting"` seulement déplacé
  dans un bloc).
- **`can-decide.ts`** (règle « jamais à l'auteur ») : `can-decide.ts:12-17` reprend exactement les conditions du
  panneau (`PENDING`, non échue, `requested_by !== userId`, droit d'approuver ou de refuser) ; appelée par
  `decision-panel.tsx:55` et `approvals-screen.tsx:137`. Testée par `stub.test.tsx:150-157` (auteur, droit absent,
  statut décidé, échue). Le test du panneau existant (14b) reste inchangé. Un détail : `decision-panel.tsx` calcule encore
  localement `expired` et `decidable` pour ses bannières ; il y a donc deux horloges (`Date.now()` appelé deux fois), écart
  de quelques millisecondes sans effet.
- **Exposition** : `grep` du diff pour `masked_phone`, `secret_ref`, `console.`, `localStorage`, `sessionStorage` :
  `masked_phone` affiché tel quel dans `customer-search.tsx:113` comme avant ; `secret_ref` affiché comme avant
  (`psp-detail.tsx`, test `psp.test.tsx` « secret_ref toujours affiché tel quel ») ; seul ajout de stockage :
  `sessionStorage['bo.space']` = clé `<profil>:<périmètre>` (`profile.ts:14`, `shell-context.tsx:44`), ni jeton ni donnée
  personnelle ; rien dans une URL ou un journal. Le test `nav/profile.test.ts` vérifie qu'une clé forgée est sans effet sur `can`.
- **Contraste (NFR-004), calculé** : `ink3` sur `surface` 5,05:1 ; sur `canvas` 4,64:1 ; sur `sunk` **4,44:1** (consigné
  OP-N251) ; `shellmuted` sur `shell` 5,76:1 (entrées grisées lisibles) ; `shelltext` sur `shell` 11,2:1 ; `goldink` sur
  `goldbg` 6,98:1 ; `orange` sur `orangebg` 5,02:1 ; `green` sur `greenbg` 5,26:1 ; `red` sur `redbg` 5,58:1.
- **Thème Keycloak (diff contre le parent 26.8.2)** : `diff` du `template.ftl` du parent
  (`raw.githubusercontent.com/keycloak/keycloak/26.8.2/.../keycloak.v2/login/template.ftl`, 289 lignes) contre
  `tools/keycloak/themes/cashless/login/template.ftl` (316 lignes) : **seulement** (a) un commentaire d'en-tête FreeMarker
  de 16 lignes, (b) 9 lignes insérées après la ligne 151 du parent (`<div class="cl-split">`, `<aside class="cl-art">` avec
  `msg("cashlessBrandName")`, `msg("cashlessBrandTagline")`, `msg("cashlessBrandText")`, `<div class="cl-pane">`), (c) deux
  `</div>` avant `</body>`. Aucun `<script>`, aucune URL, aucun `<#nested>`, `message.summary` ni formulaire retiré ou
  déplacé. `theme.properties` : `parent=keycloak.v2`, `styles`, `locales=fr,en`, `darkMode=false` (retire la bascule
  sombre, signalé par le script). Messages : libellés seulement (`cashlessBrand*`, `loginAccountTitle`,
  `updatePasswordTitle`). `git diff 054790a2..HEAD -- tools/keycloak/realm-cashless.json` : **une seule ligne**,
  `"loginTheme": "cashless"`. `docker-compose.yml` : un volume en lecture seule. `cashless.css` : `grep` de `url(`,
  `@import`, `http` ne trouve que six `@font-face` en `url(../fonts/…woff2)` relatifs. Le style `display:none` sur
  `.pf-v5-c-login__header` masque le titre de royaume du parent (apparence seulement).

---

## Drift Findings

### DRIFT-1 : Playwright existant non relancé après la refonte
**Type** : NFR-MISS · **Gravité** : MEDIUM · **Référence** : NFR-005 (« 100 % des tests unitaires et Playwright
existants restent verts »)
**Preuve** : la matrice d'acceptation (`FR-019`) cite « 509 tests UI et 396 tests serveur verts, build OK » ; aucune
mention de `parcours.spec.ts`, `ecritures.spec.ts` ou `socle.spec.ts` dans la matrice, ADR-318, `OP-N247` à `OP-N255`,
`06-docs-status.md` ou le prompt WP11 (qui ne demande que « `captures.spec.ts` compile et est listé »). Ces parcours
dépendent de textes et de sélecteurs que la refonte a déplacés : `parcours.spec.ts:43-47` (`menuLink` : lien dans la
navigation par libellé exact), `:104`, `:113` (`getByRole('link', { name: 'Ventes', exact: true })`), `:162`,
`:248` (`span.font-mono`), `ecritures.spec.ts:57`, `:135` (`créée par vous`). Relecture statique : les libellés sont
conservés (`NAV_LABEL_KEYS`), `masked_phone` garde `font-mono`, mais rien n'a été joué.
**Analyse** : les attentes sont probablement toujours tenues, mais l'exigence est « verts », pas « probablement ».
Ni consigné ni échoué : un trou de preuve non déclaré.

### DRIFT-2 : captures incomplètes, aucune relecture humaine consignée
**Type** : NFR-MISS (consigné) · **Gravité** : MEDIUM · **Référence** : NFR-001, SC-001, SC-005
**Preuve** : `captures-14c/index.md` : « Non résolues : COM-05 pour les trois comptes, BO-08 et BO-11, BO-13, SUP-04 » ;
« Aucun compte commerçant : les écrans MCH ne sont pas capturés » ; colonne « Écarts visibles » vide pour toutes les lignes.
`ls captures-14c` : pas de `COM-05-*.png`.
**Analyse** : COM-05 est la signature visuelle du produit (User Story 3) et le seul écran où le CSS `.stub`
(`globals.css:46-99`, découpes en `clip-path`, pointillé, dégradé) est la partie à risque ; il n'a été vu dans aucun
navigateur, seulement en jsdom (où le CSS n'est pas évalué). Consigné en OP-N247, donc **non bloquant**, mais la
revue visuelle de NFR-001 reste à faire par une personne.

### DRIFT-3 : processus, deux lots ré-approuvés par la machine après retouches de l'orchestrateur
**Type** : process · **Gravité** : MEDIUM · **Référence** : règle 4 du 13/10/2026 (relecture indépendante), `fiche` §Relecture
**Preuve** : `status.events.jsonl` : WP10 et WP11 passent `approved -> for_review` avec `force: true` (« Commit postérieur à
l'approbation (orchestrateur) : f192fed2, correction du contrôle (d) de verifier-theme.sh » ; « Commits postérieurs :
040bb05e et 3a50140c (captures.spec.ts ; index, OP-N247/248, ADR-318 point 7) »), puis `for_review -> approved` avec la
référence `auto-approval:WP10:20261206` / `auto-approval:WP11:20261206` et le relecteur `spec-kitty auto-rebase`
(« Relecture des retouches post-approbation : conforme (voir compte rendu) »). Aucun `review-cycle-2.md` pour WP10 ni WP11.
**Analyse** : le lot qui porte le fichier le plus sensible (le gabarit de la page de mot de passe) et le script qui
sert de preuve à FR-014/FR-015/NFR-003 ont été modifiés par l'orchestrateur après la relecture, et la « relecture courte »
n'a laissé aucune trace propre à un relecteur. Le relecteur de cette revue a refait le diff du gabarit contre le parent
(propre, voir ci-dessus), mais ne relit pas le script ; `verifier-theme.sh` est donc au mieux relu par son auteur.
Les deux autres retours forcés (WP03, WP05) sont de vrais rejets suivis de cycles 2 corrects.

### DRIFT-4 : la matrice d'acceptation ne couvre que les FR
**Type** : PUNTED (documentaire) · **Gravité** : LOW · **Référence** : acceptation
**Preuve** : `acceptance-matrix.json` : 19 critères, `FR-001` à `FR-019` ; aucun `NFR-*`, `SC-*` ni `C-*`. Chaque
critère porte la note `"TODO: replace with a real acceptance criterion"` (texte du générateur). Les invariants
négatifs `NI-001` à `NI-003` ne grep que `style={`, `slate-` et `blue-` (aucune couleur `white`/`black`, aucun `style=`
hors JSX).
**Analyse** : NFR-001 (non atteint) et NFR-005 (non prouvé) ne figurent donc dans aucune porte. À corriger au prochain
cycle d'acceptation (ajouter les NFR et SC à la matrice).

### DRIFT-5 : l'or n'est pas réservé à l'action attendue
**Type** : spec fidelity · **Gravité** : LOW · **Référence** : FR-010, spec US2 scénario 3 (« l'or n'apparaît nulle part
comme décoration »), C-008
**Preuve** : `side-nav.tsx:76` (pastille de marque `bg-gold`), `side-nav.tsx:49` (barre `bg-gold` de l'entrée active),
`event-track.tsx:57` (`text-gold` sur « Étape 2 sur 6 » de l'étape en cours), `globals.css:63-65` (`.stub-you` : filet
doré sur la moitié « Vous », y compris quand « Vous » est l'**auteur** ou celui qui a déjà décidé, donc quand aucune
action n'est attendue : `approval-detail.tsx:96-103`, `isYou` calculé sur `requested_by` et `decided_by`),
`two-signature-stub.tsx:17` (`waiting: 'gold'` pour tout lecteur, pas seulement celui qui doit valider).
**Analyse** : les maquettes font les mêmes usages (marque, entrée active), le choix est donc fidèle aux PNG, mais la
spec dit le contraire et la contradiction maquettes/spec n'a pas été signalée (C-008). Le filet `.stub-you` sur l'auteur
et le badge d'attente doré pour un lecteur sans action à faire sont, eux, une vraie entorse à FR-010.

### DRIFT-6 : jetons contournés par des couleurs Tailwind par défaut
**Type** : spec fidelity · **Gravité** : LOW · **Référence** : FR-001, fiche (« seulement les jetons d'interfaces §1 »)
**Preuve** : `side-nav.tsx:43,72,80,112,117`, `space-switcher.tsx:35,78,103`, `event-track.tsx:24` emploient `text-white`,
`border-black`, `outline-white` (couleurs Tailwind par défaut, hors `@theme`) ; `globals.css` définit `--color-surface:
#ffffff` mais pas de jeton blanc sur noir. Les invariants NI-002/003 ne le détectent pas. Aucun `#hex` ni `rgb(` hors
`globals.css` (grep vide).
**Analyse** : cosmétique, mais le blanc et le noir de la coque ne suivent pas `tokens.json` si celui-ci évolue.

### DRIFT-7 : cas multi-rôles et espaces de même profil
**Type** : spec fidelity · **Gravité** : LOW · **Référence** : FR-004, FR-005, spec « Cas limites »
**Preuve** : (a) `nav-regression.test.tsx:41-55` : le cas multi-rôles passe si la route est un lien dans **au moins un**
espace (`linked` = union sur les espaces) ; l'espace affiché par défaut est le premier par ordre de profil
(`profile.ts:50-58`), donc une personne `PLATFORM_ADMIN` + `ORGANIZER_ADMIN` arrive dans l'espace PLT, où `/anomalies`,
`/devices`, `/psp` n'ont pas de lien tant qu'elle ne change pas d'espace. (b) `spacesOf` (`profile.ts:36-48`) dédoublonne par
`<profil>:<scope_id>` ; deux organisateurs donnent deux espaces portant le **même** libellé `shell.space.ORG`
(`space-switcher.tsx:31`), alors que le choix n'a aucun effet sur les données (affichage seulement).
**Analyse** : c'est une lecture défendable de FR-004 (« depuis la barre latérale » = depuis l'une de ses coques) ; elle
mériterait d'être écrite dans la spec ou le plan, et le libellé de l'espace devrait porter le nom du périmètre.

### DRIFT-8 : thème Keycloak, preuve hors batterie et finition
**Type** : NFR-MISS (partiel) · **Gravité** : LOW · **Référence** : NFR-003, FR-014, FR-015
**Preuve** : `tools/keycloak/verifier-theme.sh` (Docker, conteneur `kc-theme-14c`) est la seule preuve de NFR-003 ; il
n'est dans aucune CI ni batterie jest. Son contrôle (b) accepte tout `href`/`src` qui **commence par** l'origine
(`url.startswith(base)`) ; il ne contrôle pas les `url()` du CSS (relus à la main par le relecteur : relatifs).
`COM-01-theme-keycloak.png` : champ « Mot de passe » sans le bord de 36 px de l'identifiant (le sélecteur
`.cl-pane .pf-v5-c-form-control` ne s'applique pas au groupe du champ mot de passe de `keycloak.v2`), marque « Cashless »
au lieu de « Xaamga » (OP-N248).
**Analyse** : le gabarit est propre ; ce qui manque est une garde automatique qui échouerait si un futur changement
ajoutait une origine externe. Le thème n'est pas encore appliqué au Keycloak partagé (README, procédure du porteur).

### DRIFT-9 : libellés des six étapes écrits deux fois
**Type** : cross-WP · **Gravité** : LOW · **Référence** : `analysis-report.md` I1
**Preuve** : `common.fr.json:73-78` (`event.status.*`, WP04, coque) et `features/events/messages.fr.json:7-12`
(`status.*`, WP06, piste) : mêmes valeurs aujourd'hui (fr et en). `grep -rn "event.status" test/` : aucun test d'égalité,
alors que l'analyse recommandait que WP11 la vérifie.
**Analyse** : dérive possible à la première retouche d'un seul des deux jeux.

### DRIFT-10 : un cas de test retiré, ADR-318 en retard sur OP-N248
**Type** : documentaire · **Gravité** : LOW
**Preuve** : (a) `git diff 054790a2..HEAD -- test/ui/shell/nav-ecritures.test.tsx` supprime le cas « configuration : la
seule opération de l'entrée couvre les trois niveaux (superensemble) » sans équivalent ; NFR-005 : « les seules attentes
modifiées portent sur l'apparence ». (b) `DECISIONS_ADR.md` ADR-318 point 6 : « Le thème n'a pas pu être essayé faute de
Docker pendant les lots (OP-N248) » alors que `POINTS_OUVERTS.md` OP-N248 et `captures-14c/index.md` disent qu'il a été
essayé le 06/12/2026 sur `kc-theme-14c`.
**Analyse** : (a) l'invariant (« `listOrganizerConfigVersions` couvre les rôles des deux autres niveaux ») disparaît ;
(b) deux documents se contredisent sur l'essai du thème.

---

## Risk Findings

### RISK-1 : aucun CRITICAL ni HIGH
La recherche de (a) à (j) n'a trouvé ni garde retirée, ni `href` sur une entrée grisée, ni écran rendu sans
`RequireOperation`, ni fuite de donnée personnelle ou de PSP, ni diff de logique.

### RISK-2 : code sans appelant de production
**Type** : DEAD-CODE · **Gravité** : LOW · **Emplacement** : `src/lib/format.ts:72-80` (`formatDate`) et
`src/components/date-time.tsx:5-20` (propriété `long`) ; `src/components/ui/card.tsx:30` (`CardFooter`)
**Preuve** : `grep -rn "formatDate\b" src` : `format.ts` et `date-time.tsx` seulement ; aucun `<DateTime ... long>`.
`CardFooter` : défini seulement. FR-009 promet « `4 décembre 2026` (textes) » : la forme existe et est testée
(`format.test.ts:77-80`) mais aucun écran ne l'emploie. (`DownloadLink` est aussi sans appelant, mais **antérieur** à la
mission.)
**Analyse** : livré et testé, non branché : à brancher dans une mission suivante ou à retirer.

### RISK-3 : sélecteur d'événement limité à la première page
**Type** : BOUNDARY-CONDITION · **Gravité** : LOW · **Emplacement** : `event-switcher.tsx:63-66`
**Condition** : `useCursorList('listEvents', ...)` ne charge que la première page ; un événement au-delà n'apparaît pas
dans `<select>` (l'option de repli porte « Événement »). Même cache que la liste des événements, par choix (un seul appel).
**Analyse** : sans impact sur la sécurité ; à connaître pour un opérateur à beaucoup d'événements.

### RISK-4 : valeurs par défaut silencieuses de la coque
**Type** : ERROR-PATH · **Gravité** : LOW
Voir « Silent Failure Candidates ».

### RISK-5 : partage de `globals.css` et de `common.*.json`
**Type** : CROSS-WP-INTEGRATION · **Gravité** : LOW · **Emplacement** : `globals.css:43-45` (commentaire « Blocs
réservés : stub (WP05), track (WP06) » : seul `.stub` existe, la piste est en classes utilitaires), `common.*.json`
(le squash ne permet pas de distinguer les lots ; le test de clés fr et en est vert).
**Analyse** : aucun conflit de fusion résiduel, ni clé manquante (le test de clés est vert) ; un commentaire périmé.

---

## Silent Failure Candidates

| Emplacement | Condition | Résultat silencieux | Impact |
|---|---|---|---|
| `shell-context.tsx:35-39` | `sessionStorage` indisponible | `null` : premier espace | sans impact, affichage seulement |
| `shell-context.tsx:48-52` | écriture `sessionStorage` impossible | choix gardé en mémoire | sans impact |
| `nav-model.ts:131` | `NAV_ICONS[e.id]` absent | icône `file-text` par défaut | cosmétique |
| `nav-model.ts:141,148-149` | `resolveRoute` renvoie `null` (paramètre sans parent) | entrée `soon` (« bientôt disponible ») | une entrée servie mais mal résolue serait annoncée « bientôt » sans erreur ; couvert par `nav-model.test.ts` pour les cas connus |
| `event-switcher.tsx:44-52` | `getEvent` en erreur | libellé « Événement », sans statut | l'erreur n'est pas affichée (la page, elle, affiche la sienne) |
| `event-track.tsx:20-24,60` | statut inconnu | six étapes « à venir » + statut brut | voulu (FR-012, testé) |
| `approval-detail.tsx:40-47` | statut inconnu | état `other` + libellé brut | voulu (testé) |

Aucun `catch` qui renvoie une valeur vide sur une erreur de sécurité ; aucun `except`/`catch` ajouté dans le code serveur
(`src/server` inchangé).

---

## Security Notes

| Constat | Emplacement | Classe | Recommandation |
|---|---|---|---|
| Griser n'est pas protéger : état `soon`/`forbidden` rendu en `<span aria-disabled>` sans `href` ni `tabindex`, `title` + texte `sr-only` ; l'API reste seul juge | `side-nav.tsx:20-35`, `nav-model.ts` (état), test `shell.test.tsx` | CONTRÔLE D'ACCÈS (vérifié) | Aucune. 18 `RequireOperation` identiques par fichier ; `src/server` et `middleware.ts` inchangés |
| `can()` est calculé sur **tous** les rôles, jamais sur l'espace choisi | `shell-context.tsx:84-88`, `profile.ts:34`, test `profile.test.ts` | ESCALADE PAR ÉTAT CLIENT (écarté) | Aucune : une clé forgée dans `sessionStorage` ne change que l'affichage |
| Aucun appel d'API ajouté hors opérations existantes ; `useEvent` reste gardé par `can('getEvent')` (`use-event.ts:14`), `listEvents` par `can('listEvents')` (`event-switcher.tsx:38`) | `event-switcher.tsx` | EXPOSITION (écartée) | Aucune |
| `masked_phone` et `secret_ref` : affichage inchangé | `customer-search.tsx:113`, `psp-detail.tsx` | DONNÉES PERSONNELLES / PSP (écartée) | Aucune |
| Gabarit de la page de mot de passe : diff au parent limité à la mise en page ; aucun script ni URL ; aucune clé de message de sécurité surchargée | `template.ftl`, `messages_*.properties` | CREDENTIAL-EXPOSURE (écartée par le diff) | **Relecture humaine due** (OP-N249) |
| Pages HTML serveur (`/auth/reauth/done`, pages d'erreur) portent un `style=` en ligne et l'ancienne apparence | `src/server/auth/pages.ts:24`, `src/app/auth/reauth/done/route.ts:25` | CSP (antérieur, non touché) | À traiter dans une mission qui touche `src/server` (hors C-004 ici) ; SC-005 n'est pas littéralement vrai pour ces pages |

---

## Final Verdict

**PASS WITH NOTES**

### Verdict rationale

Les 19 FR ont une chaîne spec, lot, test, code fermée ; aucun n'est MISSING ni FALSE_POSITIVE, et les tests
déterminants lisent les vrais fichiers (carte, `operation-roles`, `screens.json`) ou rendent les vrais composants. Les
portes 1, 2 et 4 passent (contrat inchangé, `check.mjs` rc=0, `src/server` et `middleware.ts` inchangés, aucun `style={`,
aucune dépendance, jest ui rc=0, jest serveur rc=0, typecheck rc=0). Aucun diff de logique dans les fichiers à comportement ;
aucune garde retirée ; les entrées grisées n'ont ni `href` ni focus ; le gabarit Keycloak ne diffère du parent 26.8.2 que par la
mise en page et le diff du royaume se limite à `loginTheme`. Aucun constat CRITICAL ou HIGH : le verdict n'est donc pas FAIL.
Les réserves sont à noter, pas bloquantes : le Playwright existant n'a pas été relancé (DRIFT-1, NFR-005 non prouvé),
les captures sont incomplètes et jamais relues par une personne, COM-05 (le talon) n'a jamais été vu dans un navigateur
(DRIFT-2, consigné OP-N247), deux lots ont été ré-approuvés par la machine après des retouches de l'orchestrateur
(DRIFT-3), et la matrice d'acceptation ne couvre pas les NFR (DRIFT-4).

### Écarts de sécurité ouverts (règle du porteur du 13/10/2026, point 4)

**Aucun écart qui affaiblit la sécurité n'est ouvert** : aucun droit élargi, aucune garde retirée, aucun secret plus
exposé, aucun faux gardé (ADR-318 le déclare ; la revue le confirme par le diff). Les restes consignés sont tous des
limites de fonction ou de forme, pas de sécurité : OP-N247 (captures à relire), OP-N248 (thème non appliqué au Keycloak
partagé), **OP-N249 (relecture humaine, bloquant avant d'appliquer le thème au Keycloak partagé)**, OP-N250 à OP-N255.
Rien d'ouvert n'est resté non consigné côté sécurité. Les constats ci-dessus qui **ne sont pas** consignés (DRIFT-1,
DRIFT-3, DRIFT-4, DRIFT-5, DRIFT-6, DRIFT-7, DRIFT-9, DRIFT-10, RISK-2, RISK-3) ne touchent pas la sécurité ; ils sont à
reporter par le porteur en POINTS_OUVERTS s'il les retient.

### Fichiers à faire relire par une personne (l'agent qui les a écrits ne vaut pas relecture indépendante)

1. `tools/keycloak/themes/cashless/login/template.ftl` : la page qui reçoit les mots de passe (le relecteur de cette revue
   a fait le diff contre le parent, mais ce n'est pas une relecture humaine).
2. `tools/keycloak/realm-cashless.json` : une ligne ajoutée (`loginTheme`).
3. `tools/keycloak/verifier-theme.sh` : sert de preuve à FR-014, FR-015 et NFR-003 ; modifié par l'orchestrateur après
   l'approbation (`f192fed2`) sans relecture indépendante (DRIFT-3).
4. `tools/keycloak/themes/cashless/login/resources/css/cashless.css` et `theme.properties` (`darkMode=false`) : apparence,
   mais chargés par la page de mot de passe.
5. `apps/back-office/src/features/approvals/can-decide.ts` et `decision-panel.tsx` : règle « jamais à l'auteur »
   (affichage seulement, l'API juge ; refactorisation d'une condition de sécurité d'affichage).
6. `apps/back-office/src/lib/nav/nav-model.ts` et `src/app/[locale]/(staff)/shell/side-nav.tsx` : le seul code qui décide
   de l'état grisé ou actif (affichage seulement, C-005).

### Points non bloquants à reporter

- Relancer `parcours.spec.ts`, `ecritures.spec.ts` et `socle.spec.ts` (DRIFT-1) ; capturer COM-05, BO-08, BO-11, BO-13,
  SUP-04 et un compte commerçant, puis remplir la colonne « Écarts visibles » (DRIFT-2).
- Ajouter les NFR et SC à la matrice d'acceptation (DRIFT-4) ; corriger la phrase d'ADR-318 point 6 (DRIFT-10).
- Décider de l'or décoratif des maquettes (DRIFT-5) et du blanc/noir hors jetons (DRIFT-6).
- Écrire la lecture multi-rôles de FR-004 et nommer le périmètre dans le sélecteur d'espace (DRIFT-7).
- Ajouter un test d'égalité des deux jeux de libellés d'étapes (DRIFT-9) et une garde automatique contre toute origine
  externe dans le thème (DRIFT-8).
- Brancher `formatDate`/`DateTime long` ou les retirer (RISK-2).

## Retrospective Reminder

Chaîne canonique après la revue : **revue de mission, puis rédiger ou vérifier la rétrospective, puis faire remonter les
constats**. `retrospective.yaml` existe déjà dans `kitty-specs/back-office-maquettes-v2-01M95XY3/` (commit `0bc3a61b`,
« capture mission retrospective ») ; à vérifier plutôt que recréer :

```bash
cat .kittify/missions/01M95XY3W9BZGW616W27K7H9D0/retrospective.yaml
spec-kitty retrospect summary
spec-kitty agent retrospect synthesize --mission back-office-maquettes-v2-01M95XY3
```

La synthèse est en essai à blanc par défaut ; `--apply` modifie. Toute commande `spec-kitty` se lance sous
`LC_ALL=C LANG=C`. La revue post-fusion doit aussi apparaître dans le « Journal des mises à jour » de
`docs/06-docs-status.md` si le porteur veut garder la trace de cette étape.
