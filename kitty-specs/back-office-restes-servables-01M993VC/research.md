# Research — 14g (back-office, restes servables)

## R1 — Graphique sans dépendance
- **Decision**: barres SVG maison (`hourly-bars.tsx`) + tableau de repli lisible par lecteur d'écran.
- **Rationale**: aucune bibliothèque de graphiques dans la pile (`docs/08-pile-logicielle.md`) ; un histogramme horaire
  tient en ~80 lignes ; pas d'attribut `style` (classes Tailwind et attributs SVG seulement).
- **Alternatives considered**: Recharts, Chart.js (dépendance nouvelle, revue de chaîne d'approvisionnement, CSP).

## R2 — Export CSV
- **Decision**: CSV RFC 4180, séparateur `;` pour fr (virgule décimale) et `,` pour en, BOM UTF-8, cellules commençant
  par `= + - @ \t \r` préfixées d'une apostrophe (OWASP, injection de formules), produit en mémoire puis `Blob`.
- **Rationale**: ne sort que les lignes déjà chargées et autorisées ; pas d'opération d'export au contrat pour les ventes.
- **Alternatives considered**: relais `DownloadLink` (aucune opération CSV des ventes au contrat).

## R3 — Comptages bornés
- **Decision**: `boundedCount(op, params)` lit jusqu'à 10 pages de 50 (`limit=50`) et rend `{ count, capped }`.
- **Rationale**: le contrat n'a pas d'opération de comptage ; plafond NFR-001 ; affichage « 500 ou plus » si `capped`.
- **Alternatives considered**: total côté API (ajout au contrat, hors périmètre C-001).

## R4 — Étape suivante d'un événement
- **Decision**: statut suivant tiré de l'ordre de `status.ts` ; conditions lues par `getEventStatusConditions` avec `to`.
- **Rationale**: déjà fait par la carte « conditions » de la 14e, réutilisé.

## R5 — Texte « ce qui se passera » d'une demande
- **Decision**: une phrase par valeur d'`ApprovalAction` (28 valeurs), écrite d'après la description du contrat ; repli
  générique pour toute valeur future non traduite.
- **Rationale**: aucune donnée d'effet dans `ApprovalRequest` ; le texte est éditorial, pas un calcul.

## Adversarial pass
Aucune décision de dépendance ni d'élargissement de droit : passe contradictoire non requise (DIRECTIVE_051 sans objet).
