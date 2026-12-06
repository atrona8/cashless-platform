# Notes d'architecture : mission back-office-maquettes-v2-01M95XY3

> État : **implémentée, revue terminée le 06/12/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée** (mission 14c ; code testé dans la lane k, plan `054790a2`, artefacts `ba94a7b2`). Addendum post-review du 06/12/2026 : documentation recalée sur le code de la lane k. **Non prouvés** : les captures Playwright (`captures.spec.ts`, OP-N247) et l'essai du thème Keycloak (`verifier-theme.sh`, OP-N248), faute de Docker : NFR-001, NFR-003 et SC-001 ne sont donc pas mesurés. Décrit par **ADR-318** ; restes : **OP-N247 à OP-N255**. Sources : `plan.md`, `research.md`, le code de la lane k.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, **implémenté**) : jetons de `tokens.json` en `@theme` Tailwind v4 (`globals.css`) ; polices Public Sans et Outfit (OFL, 7 woff2, 112 ko) par `next/font/local` ; icônes Lucide (ISC) recopiées en composants SVG inline, sans attribut `style` ; coque réécrite (`shell/` : barre latérale, sélecteur d'espace, barre du haut, fil d'Ariane, sélecteur d'événement) ; composants `src/components/ui/` restylés et nouveaux (en-tête de page, chiffres clés, onglets, liste clé-valeur, mot d'état, talon à deux signatures, piste des six étapes) ; `src/lib/nav/` (`screen-map.json`, `profile.ts`, `nav-model.ts`, remplace `src/lib/nav.ts`) ; `src/lib/format.ts` (FCFA, signe `−`, dates) ; 22 pages servies adaptées au rendu seulement.
- **Carte des écrans** (`src/lib/nav/screen-map.json`, nouveau, source unique) : 62 écrans classés servi, partiel ou manquant, plus des entrées `BO-xx` pour les écrans servis sans équivalent ; `docs/maquettes-backoffice-v2/carte-ecrans.md` généré, lisible par le porteur.
- **Thème Keycloak `cashless`** (`tools/keycloak/themes/cashless/login/`, nouveau, **implémenté, non essayé**) : `theme.properties` (`parent=keycloak.v2`), `template.ftl`, CSS, polices, messages fr et en ; montage en lecture seule dans `docker-compose.yml`, `"loginTheme": "cashless"` dans `realm-cashless.json` ; appliqué au Keycloak partagé par le porteur (procédure dans le `README.md`).
- **Captures** (`e2e/demo/captures.spec.ts`, dossier `docs/maquettes-backoffice-v2/captures-14c/`) : PNG 1440 × 900 à côté des maquettes, pour relecture humaine.
- **API centrale, `packages/contracts`, relais, sessions, CSP, gardes** : inchangés (C-001, C-004).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Jetons en `@theme` Tailwind, pas de `styles.css` recopié (R-01) | une seule source de valeurs, pas de sélecteurs globaux qui débordent | importer `styles.css` tel quel |
| Polices par `next/font/local` (R-02) | aucune dépendance, servies sous `/_next/static/media` que le middleware ne redirige pas, CSP inchangée | `public/fonts` ; Google Fonts (origine externe, refusé) |
| Icônes Lucide recopiées en SVG (R-03, DM-01M95Y2VKAFXZQKBKY3ABZKJ2E) | décision du porteur, C-002 | `lucide-react` (refusé) ; sprite `<use>` |
| Profil déduit des rôles du profil existant ; « Personnel » pour CASHIER et PERSONALIZER (R-04, DM-01M95YFCQF4GT7HV4JNT206NDE) | aucune donnée nouvelle ; l'espace ne règle que l'affichage | cookie ; changement de session |
| Piste des six étapes = `EventStatus` (R-05) | six valeurs ordonnées par le contrat ; inconnu : rien en avant | étapes inventées |
| Barre latérale tirée de la carte et de `can(op)` (R-08, DM-01M95XZYNSKWQ5XWWY0F2TZQPV) | une seule liste ; entrées grisées plutôt que masquées | deux listes à tenir ; masquer |
| Thème Keycloak dans la mission, gabarits et CSS seulement (R-09, DM-01M95Y33CQAVKKWPBXQC4K173N, DM-01M95YFKZ3Z4N4DEV480M5R7GM) | apparence de COM-01 et COM-02 sans toucher aux flux ; appliqué au partagé par le porteur | mission séparée |
| Montants en `FCFA` et non « F » (R-07, DM-01M95YZD7V7GH6DYHFM21AKBNS, ADR-275) | contradiction maquettes et ADR-275 signalée au porteur, tranchée le 06/12/2026 ; seuls l'espacement et le signe moins suivent les maquettes | « F » des maquettes |

## Écarts plan / implémentation (post-review du 06/12/2026)

| Écart | Nature | Où c'est consigné |
|---|---|---|
| Entrées servies par un onglet : table `TAB_SERVED` (ORG-18, OPE-09 vers `?tab=payouts` ; ORG-19, MCH-07 vers `?tab=statement` ; SUP-09 vers `?tab=cash`) | décision du porteur du 06/12/2026 ; `screen-map.json` non modifié | `fiche-implementation.md`, ADR-318 |
| Carte : 62 écrans = 0 servi, 22 partiels, 40 manquants, + 13 `BO-xx` (75 entrées) | un seul écran « servi » aurait demandé un rendu complet face aux maquettes | OP-N254, OP-N255 |
| Libellés de la barre (`nav.events`…) gardés | lus par le parcours e2e | `fiche-implementation.md` |
| MCH-02 grisée (impasse) ; aucune pastille de nombre | opération absente ou non permise au contrat | OP-N253, OP-N250 |
| `can-decide.ts` partagé entre la liste et le panneau de décision | règle « jamais à l'auteur » en une source ; renforce la cohérence | `fiche-implementation.md` |
| `EventTrack` avec `stepLabel` et `ariaLabel` en plus | accessibilité | `fiche-implementation.md` |
| Table de configuration sans colonne « valeur en vigueur » ; `finance-table.tsx` nouveau | choix d'implémentation | `fiche-implementation.md` |
| Thème Keycloak avec `darkMode=false` | une seule apparence, celle des maquettes | `fiche-implementation.md` |
| Contraste `ink3` sur `sunk` de 4,44:1 (NFR-004 visait 4,5:1) | jetons repris des maquettes | OP-N251 |
| Lignes de plus de 100 caractères | à reformater à la fusion (Prettier) | OP-N252 |

Preuves : 509 tests UI et 396 tests serveur verts sur la lane fusionnée ; typecheck, eslint et build verts ; relais, sessions, CSP, middleware, `packages/contracts` et `apps/api` sans diff depuis le plan ; aucune dépendance ajoutée (seul un script `gen:screen-map`). **Non prouvés** : captures Playwright (OP-N247) et essai du thème sur un Keycloak (OP-N248, `verifier-theme.sh` à lancer).

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026)

Aucun codé (ADR-318 : aucun écart de sécurité) : CSP, relais, sessions et gardes ne sont pas touchés (C-004) ; griser une entrée n'est jamais un contrôle d'accès (C-005) ; le thème ne change aucun flux ni réglage du royaume (C-007). Aucun faux introduit. Fichiers à faire relire par une personne (règle 4, OP-N249) : `tools/keycloak/themes/cashless/login/template.ftl` et `tools/keycloak/realm-cashless.json` ; aucune relecture indépendante à ce jour.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (apparence, carte des écrans) et ligne « Keycloak » (thème, livré, non essayé), table « Décisions notables » ; `docs/08-pile-logicielle.md` (note : polices OFL et icônes Lucide ISC recopiées, prévu). `docs/03-context-diagram.md` non touché : aucun acteur ni système externe nouveau.

## Nécessaire pour cette mission ? Oui : nouvelle structure du front, carte des écrans, livrable Keycloak ; confirmé par le code de la lane k ; proposition de l'Agent le 06/12/2026 (post-review), en attente de confirmation du porteur.
## Complet ? Oui, avec réserves : écarts au plan et restes (OP-N247 à OP-N255) consignés ; captures et essai du thème non faits ; fichiers à relire listés ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : le porteur pour les décisions du specify et du plan (06/12/2026) ; documents en attente de confirmation du porteur.
