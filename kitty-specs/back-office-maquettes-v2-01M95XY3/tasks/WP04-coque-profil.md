---
work_package_id: WP04
title: Coque par profil, barre latérale, barre du haut
dependencies: [WP01, WP02, WP03]
requirement_refs:
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-018
- NFR-006
- C-005
- SC-002
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
subtasks: [T017, T018, T019, T020, T021, T022]
phase: Phase 3 - Coque et écrans
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/app/[locale]/(staff)/shell/
create_intent:
- apps/back-office/src/lib/nav/index.ts
- apps/back-office/src/lib/nav/profile.ts
- apps/back-office/src/lib/nav/nav-model.ts
- apps/back-office/src/app/[locale]/(staff)/shell/side-nav.tsx
- apps/back-office/src/app/[locale]/(staff)/shell/space-switcher.tsx
- apps/back-office/src/app/[locale]/(staff)/shell/top-bar.tsx
- apps/back-office/src/app/[locale]/(staff)/shell/breadcrumb.tsx
- apps/back-office/src/app/[locale]/(staff)/shell/event-switcher.tsx
- apps/back-office/test/ui/nav/profile.test.ts
- apps/back-office/test/ui/nav/nav-model.test.ts
- apps/back-office/test/ui/nav/nav-regression.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/app/[locale]/(staff)/shell/**
- apps/back-office/src/app/[locale]/(staff)/layout.tsx
- apps/back-office/src/app/[locale]/(staff)/page.tsx
- apps/back-office/src/app/[locale]/no-access/**
- apps/back-office/src/lib/nav/index.ts
- apps/back-office/src/lib/nav/profile.ts
- apps/back-office/src/lib/nav/nav-model.ts
- apps/back-office/src/lib/nav.ts
- apps/back-office/src/i18n/common.fr.json
- apps/back-office/src/i18n/common.en.json
- apps/back-office/test/ui/shell/shell.test.tsx
- apps/back-office/test/ui/shell/nav-ecritures.test.tsx
- apps/back-office/test/ui/shell/staff.test.tsx
- apps/back-office/test/ui/nav/profile.test.ts
- apps/back-office/test/ui/nav/nav-model.test.ts
- apps/back-office/test/ui/nav/nav-regression.test.tsx
- apps/back-office/test/ui/support/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — Coque par profil

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §5, §6 et §8 ; `<M>/data-model.md` « Profile et Space », « NavItem » ; `<M>/research.md`
  R-04 et R-08 ;
- `<M>/spec.md` : US1, FR-002 à FR-006, FR-018, C-005, NFR-004, NFR-006 ; cas limites ;
- `docs/maquettes-backoffice-v2/html/styles.css` lignes 20 à 64 (`.app`, `.side`, `.space`, `.nav`, `.me`, `.top`,
  `.crumb`, `.ctx`, `.lang`, `.content`) ;
- PNG : `ORG-03.png` (coque ORG avec groupe d'événement), `OPE-01.png`, `SUP-01.png`, `PLT-01.png` ;
- code actuel : `<A>/src/app/[locale]/(staff)/{layout.tsx,page.tsx,shell/*}`, `<A>/src/lib/{nav.ts,roles.ts}`,
  `<A>/src/lib/staff/staff-context.tsx`, `<A>/src/features/events/use-event.ts` (hook réutilisable pour
  `listEvents`), `<A>/test/ui/shell/{shell,nav-ecritures,staff}.test.tsx`, `<A>/test/ui/support/*`.

## Objective

Remplacer la barre actuelle (liste plate filtrée par opération) par la coque des maquettes :

- barre latérale noire par profil, avec les entrées grisées des écrans non servis ou non permis ;
- sélecteur d'espace ;
- barre du haut avec fil d'Ariane, sélecteur d'événement et étape, et langue.

Tout est calculé à partir de la carte des écrans (WP03) et des droits actuels (`can(op)`), **sans aucun appel d'API
nouveau** et sans toucher aux gardes (C-005).

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP01, WP02 et WP03 : `merge-deps.sh`, puis
  `npm ci` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T017 — Profil et espaces

- `profile.ts`, signatures d'interfaces §6 : correspondance rôle → profil donnée par R-04. Un espace correspond à une
  attribution. Les espaces sont dédoublonnés par `(profile, scopeId)` et triés dans l'ordre PLT, OPE, ORG, SUP, MCH,
  STAFF. `CASHIER` et `PERSONALIZER` donnent `STAFF`, même s'ils s'ajoutent à un autre rôle : l'espace STAFF existe
  alors en plus.
- `pickSpace` : une clé stockée inconnue ou absente donne le premier espace. Aucun espace (par exemple `sansrole.demo`)
  donne `undefined`.
- Le choix est gardé dans `sessionStorage[SPACE_STORAGE_KEY]` côté client (lecture dans un `useEffect` pour éviter un
  écart d'hydratation). La valeur ne contient que la clé de l'espace : **ni jeton ni donnée personnelle**.

## Subtask T018 — Modèle de la barre

- `nav-model.ts`, `buildNav` (interfaces §6) :
  - on part des entrées de `SCREEN_MAP` dont `nav.profiles` contient le profil, triées par groupe puis `order` ;
  - `href` vaut la `route` avec la locale ; si la route contient un paramètre (`[eventId]`), l'entrée prend la route de
    la liste parente ou devient `soon` si aucune n'existe ;
  - les états suivent la règle d'interfaces §6 ;
  - le libellé vient de `title_fr` ou `title_en` selon la locale ;
  - l'icône vient d'une table fixe `id → IconName`, dans `nav-model.ts`.
- Groupe `event` (ORG) : il n'apparaît que si un événement est choisi (route courante avec `[eventId]`). Son titre est
  le nom de l'événement, fourni par la barre du haut, sinon « Événement ».
- `index.ts` réexporte `screen-map.ts`, `profile.ts` et `nav-model.ts`. **Supprime `lib/nav.ts`** et corrige ses
  importeurs : `grep -rn "@/lib/nav'" src test`. Si un importeur est hors de tes fichiers, signale-le.

## Subtask T019 — Barre latérale

- `side-nav.tsx` : largeur 248 px, `bg-shell text-shelltext`, hauteur pleine et fixe. On y trouve, de haut en bas :
  - la marque (carré `gold` « X » et nom, comme `.brand`) ;
  - `space-switcher.tsx` ;
  - les groupes et leurs entrées ;
  - en bas, la personne (`display_name`), le lien vers la langue, et le formulaire de déconnexion actuel recopié tel
    quel (`POST /auth/logout`, champ `locale`).
- Entrée active : `bg-shellactive text-white font-semibold`, barre `gold` de 3 px à gauche, `aria-current="page"`.
- Entrée grisée : `<span aria-disabled="true">`, texte `shellmuted`, sans lien. Le texte `sr-only` et l'attribut
  `title` disent « Bientôt disponible » (`soon`) ou « Non disponible pour votre rôle » (`forbidden`). Le clavier la
  saute.
- `space-switcher.tsx` : avec un seul espace, libellé du profil et périmètre (« Organisateur ») sans menu. Avec
  plusieurs, un bouton à `aria-haspopup="listbox"` ouvre une liste au clavier. Changer d'espace change la barre ;
  si la page courante n'apparaît pas dans la nouvelle barre, on navigue vers le tableau de bord. Les droits (`can`) ne
  changent pas.
- Pastilles de nombre : **aucune** dans ce lot (aucune opération de compteur n'est appelée par la coque
  aujourd'hui). À noter dans la carte, en manque.

## Subtask T020 — Barre du haut

- `top-bar.tsx` : hauteur 56 px, `bg-surface border-b border-line`. Fil d'Ariane à gauche. À droite, le sélecteur
  d'événement (s'il s'applique) et la langue (`language-switcher.tsx` restylé en `.lang`, comportement inchangé).
- `breadcrumb.tsx` : `<nav aria-label>` et `<ol>`. Le premier niveau est le groupe ou le profil, puis l'entrée de
  barre, puis le détail (titre générique « Détail » s'il est inconnu, sans identifiant affiché). Le dernier niveau
  porte `aria-current="page"`.
- `event-switcher.tsx` : n'apparaît que sur une route qui contient `[eventId]`. Il lit `listEvents` avec le **même**
  hook et la même clé de requête que l'écran des événements : réutilise le hook existant, n'en écris pas un nouveau
  qui doublerait l'appel. Si `listEvents` n'est pas permis (`can`), le sélecteur affiche seulement l'événement courant
  sans liste.
- Choisir un autre événement remplace le segment `[eventId]` dans la route courante (`router.push`). L'étape est
  affichée à côté du nom : libellé de `EventStatus` dans `common.*.json` (clés `event.status.DRAFT`…, mêmes libellés
  que interfaces §7) et pastille de couleur absente (mot coloré). Ne dépends pas des fichiers de WP06.

## Subtask T021 — Tableau de bord, accès refusé, textes

- `(staff)/page.tsx` et `shell/dashboard.tsx` :
  - en-tête de page ;
  - pour la coque courante, une liste à lignes (`ListRow`) des entrées actives de la barre, avec leur icône ;
  - un bandeau `info` si des entrées sont grisées (« N écrans arrivent bientôt ») ;
  - **aucun chiffre inventé** : pas de chiffres clés sans opération.
- `no-access` : page centrée dans l'apparence des maquettes, message actuel gardé, sans coque de profil.
- `common.{fr,en}.json` : clés de la coque (groupes, états grisés, espace, fil d'Ariane, sélecteur d'événement,
  étapes, tableau de bord). Retire les clés `nav.*` devenues inutiles **seulement** si aucun fichier ne les utilise
  (`grep`).

## Subtask T022 — Tests

- `test/ui/nav/profile.test.ts` :
  - chaque rôle donne le bon profil ;
  - dédoublonnage et ordre ;
  - CASHIER avec SUPERVISOR donne deux espaces ;
  - aucun rôle donne une liste vide ;
  - `pickSpace` avec une clé inconnue.
- `test/ui/nav/nav-model.test.ts` : états `current`, `active`, `soon` et `forbidden` sur un jeu de rôles ; entrée à
  paramètre sans parent → `soon` ; groupe `event` absent hors événement.
- `test/ui/nav/nav-regression.test.tsx` (**FR-004, ratchet**) : pour chacun des rôles PLATFORM_ADMIN, OPERATOR_ADMIN,
  ORGANIZER_ADMIN, SUPERVISOR et CASHIER, chaque route de l'ancienne barre visible pour ce rôle (liste figée en dur :
  clé, route, opération, recopiée de l'ancien `lib/nav.ts`) est un lien actif dans la coque rendue, pour au moins un
  espace de la personne. **Contrôle positif** : ce test doit échouer si l'on grise une de ces entrées. Vérifie-le une
  fois à la main et dis-le dans la note.
- Mets à jour `shell.test.tsx`, `nav-ecritures.test.tsx` et `staff.test.tsx` vers la nouvelle coque, sans en retirer
  un cas de comportement (déconnexion, langue, entrées selon le rôle).
- Accessibilité : `aria-current` unique ; entrées grisées non focalisables ; `aria-disabled` présent.
- `i18n-keys` vert ; aucun attribut `style` dans la coque rendue.

## Points de sécurité

- **Griser n'est pas protéger** (C-005) : aucune garde de page ni de serveur n'est retirée ou contournée. La garde
  actuelle (`hasSession`, `RequireOperation`, refus de l'API) reste seule juge. Une URL tapée à la main se comporte
  exactement comme avant.
- `sessionStorage` ne garde que la clé d'espace. Le formulaire de déconnexion est inchangé (méthode, action, champs).
- Aucun appel d'API ajouté ; `listEvents` est réutilisé avec le même cache.

## Definition of Done

- `typecheck`, `jest test/ui` complet et `eslint` propres. `lib/nav.ts` est supprimé sans importeur restant.
- Note du lot : importeurs corrigés hors des fichiers du lot, contrôle positif de FR-004 fait, clés `nav.*` retirées.

## Ce que le relecteur doit casser

- Un rôle qui perd l'accès par la barre à un écran qu'il avait avant (contrôle avec le test de non-régression).
- Une entrée grisée cliquable, focalisable ou annoncée comme un lien.
- Un sélecteur d'espace qui change les droits ou qui écrit autre chose qu'une clé.
- Un second appel à `listEvents` (onglet réseau, ou espion du client dans les tests).
- Une coque sans espace pour `sansrole.demo` qui plante au lieu d'afficher l'accès refusé.
