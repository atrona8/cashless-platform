# Lot 2 : accessibilité et CSS de référence

Retour à l'[index](00_INDEX.md). Corrige B1 à B10, B12 à B14, B17, B20, B21, B23, F9, F20, F21 (en partie), F22 ([synthèse](01_synthese_audit.md)).

## CSS (`html/styles.css`) et `tokens.json`
- Bordures de contrôle à 3,4:1 (`--linectl`), texte d'aide à 13 px.
- États survol, focus visible, actif, désactivé, chargement, mouvement réduit.
- Cibles de 44 px à partir de la tablette, 40 px pour les écrans SUP.
- 16 couleurs en jetons, `font-display:swap`, tableaux et onglets défilants.
- `.in.ph` devient `.in.is-ph` ; `tr.sel` devient `tr.is-selected` (la ligne cassée de SUP-08 et SUP-09 est réparée).
- Options inactives : seul le contrôle s'efface, la raison reste lisible (`.is-off`).

## 62 HTML
Meta viewport, largeur fluide (1440 px au plus), vrais `<button>` et `<a href>`, `<nav>` et `<main>`, `aria-current`, `aria-label` des icônes, SVG masqués aux lecteurs d'écran, `scope` des colonnes, `aria-label` des tableaux, 22 champs simples en vrais `<input>`, `role="dialog"` sur MCH-06 et ORG-12.

## PNG
Les 62 PNG sont régénérés depuis le HTML. Avant les changements, le rendu reproduisait les PNG existants au pixel près.

## Détecteur Impeccable
86 constats avant, 80 après (75 faux positifs `cramped-padding`).

## Guide
§7 (liste de contrôle) et §7 bis (règles d'accessibilité du code de référence).
