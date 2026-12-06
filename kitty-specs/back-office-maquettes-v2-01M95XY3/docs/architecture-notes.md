# Notes d'architecture : mission back-office-maquettes-v2-01M95XY3

> État : **planifiée (plan finalisé le 06/12/2026, plan `054790a2`, artefacts `ba94a7b2`), prévu, non implémenté.** Sources : `plan.md`, `research.md` R-01 à R-09, `data-model.md`, `contracts/screen-map.schema.json`, `contracts/keycloak-theme.md`. Aucun ADR propre au plan à ce jour (la décision FCFA suit ADR-275).

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, **prévu**) : jetons de `tokens.json` en `@theme` Tailwind v4 (`globals.css`) ; polices Public Sans et Outfit (OFL, 7 woff2, 112 ko) par `next/font/local` ; icônes Lucide (ISC) recopiées en composants SVG inline, sans attribut `style` ; coque réécrite (`shell/` : barre latérale, sélecteur d'espace, barre du haut, fil d'Ariane, sélecteur d'événement) ; composants `src/components/ui/` restylés et nouveaux (en-tête de page, chiffres clés, onglets, liste clé-valeur, mot d'état, talon à deux signatures, piste des six étapes) ; `src/lib/nav/` (`screen-map.json`, `profile.ts`, `nav-model.ts`, remplace `src/lib/nav.ts`) ; `src/lib/format.ts` (FCFA, signe `−`, dates) ; 22 pages servies adaptées au rendu seulement.
- **Carte des écrans** (`src/lib/nav/screen-map.json`, nouveau, source unique) : 62 écrans classés servi, partiel ou manquant, plus des entrées `BO-xx` pour les écrans servis sans équivalent ; `docs/maquettes-backoffice-v2/carte-ecrans.md` généré, lisible par le porteur.
- **Thème Keycloak `cashless`** (`tools/keycloak/themes/cashless/login/`, nouveau, **prévu**) : `theme.properties` (`parent=keycloak.v2`), `template.ftl`, CSS, polices, messages fr et en ; montage en lecture seule dans `docker-compose.yml`, `"loginTheme": "cashless"` dans `realm-cashless.json` ; appliqué au Keycloak partagé par le porteur (procédure dans le `README.md`).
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

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026)

Aucun prévu : CSP, relais, sessions et gardes ne sont pas touchés (C-004) ; griser une entrée n'est jamais un contrôle d'accès (C-005) ; le thème ne change aucun flux ni réglage du royaume (C-007). Aucun faux introduit. Fichiers à faire relire par une personne : `tools/keycloak/themes/cashless/login/template.ftl` et `tools/keycloak/realm-cashless.json`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (apparence, carte des écrans) et ligne « Keycloak » (thème, prévu), table « Décisions notables » ; `docs/08-pile-logicielle.md` (note : polices OFL et icônes Lucide ISC recopiées, prévu). `docs/03-context-diagram.md` non touché : aucun acteur ni système externe nouveau.

## Nécessaire pour cette mission ? Oui : nouvelle structure du front (coque, carte des écrans), nouveau livrable de déploiement (thème Keycloak) et contrainte de CSP à tenir ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan : composants, décisions et absence d'écart de sécurité listés ; réserve : prévu, non implémenté, thème non essayé sur un Keycloak réel ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : le porteur pour les décisions du specify et du plan (06/12/2026) ; documents en attente de confirmation du porteur.
