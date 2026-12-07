# Lot 9 : champs réels, focus des fenêtres, sprite d'icônes, débordement

Index : [00_INDEX.md](00_INDEX.md). Suite de [09_lot8_ecrans_v2_1.md](09_lot8_ecrans_v2_1.md).

## Fait
- **Débordement** : mesuré à 390, 768 et 1024 px sur les 78 HTML, aucun défilement horizontal (le correctif du lot 2 tient). Rien à changer.
- **Champs composites** : les 46 champs en `<div>` (valeur et unité, mot de passe, listes) sont de vrais `<input>` ou `<button>`, avec libellé relié et aide reliée. Rendu identique à 1 px près.
- **Focus des fenêtres** : `html/dialog.js` (focus piégé, Échap, retour du focus, fond inerte), testé au clavier sur `OPE-09--confirmation`. Les 8 PNG de fenêtres montrent désormais l'anneau de focus du premier contrôle.
- **Sprite d'icônes** : les SVG en ligne deviennent des `<use>` d'un sprite par page ; 78 pages rendues sans différence visible. Gain de poids modeste (8 %) : le CSS de chaque page pèse plus que les icônes.
- Règles au guide §5.13.

## Non fait
- Le test au lecteur d'écran et à l'usage réel du clavier sur tout le parcours : à faire sur le code final.
- Un seul sprite partagé entre pages (impossible en `file://`, à faire à l'intégration).
- Version tablette et téléphone dessinée (le CSS tient sans débordement ; les maquettes dédiées ne sont pas faites).
