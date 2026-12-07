# Ce qui n'est pas corrigé

Retour à l'[index](00_INDEX.md).

## À dessiner (maquettes absentes)
Les six écrans de la v2.1 sont dessinés (lot 8, [09_lot8_ecrans_v2_1.md](09_lot8_ecrans_v2_1.md)). Reste :
Les états transverses du guide §5.7, COM-05 réordonné avec confirmation et refus, ORG-17 en échec, états vides et d'erreur.

## Écrans à retoucher (P2 non traités)
- F8 : une seule règle pour les boutons de décision positive (COM-05 vert contre boutons noirs).
- F13 : indice de clic sur les lignes de tableau (lien, chevron).
- F14 : pagination, tri, toast, infobulle au guide et aux maquettes.
- F15 : codes techniques repliés dans ORG-15, PLT-04, ORG-13.
- F23 : confirmations des actions financières (OPE-09, ORG-18, OPE-12, SUP-09).
- F24, F25 : regroupement des menus (OPE : 13 entrées) et un seul marqueur de contexte.
- F26 : assistant ORG-02 avec progression.
- F36 : écarts entre `screens.json` et les PNG (ORG-11, COM-02, COM-03).

## Accessibilité (reste du lot 2)
44 champs composés encore en `<div>`, piège de focus des fenêtres, débordements à 390 et 768 px, polices variables, sprite SVG.

## P3
F27, F31, F33 (wolof), F34 (actions en lot), F35, B24 à B30.

## Décisions pour vous
Valider les textes « proposés » ; décider du wolof ; décider d'une confirmation par ligne ou en lot pour les versements.

Mise à jour : voir [07_lot5_et_theme_i18n.md](07_lot5_et_theme_i18n.md) pour le lot 5, le thème et les cinq langues.

Mise à jour : F14, F23 et F36 traités dans [08_lot6_listes_confirmations.md](08_lot6_listes_confirmations.md).

Lot 9 ([10_lot9_champs_focus_sprite.md](10_lot9_champs_focus_sprite.md)) : champs composites, focus des fenêtres, sprite et débordement sont traités.

Lot 10 ([11_lot10_regles_communes.md](11_lot10_regles_communes.md)) : F8, F13, F15, F24, F25, F27, F31, F34, F35 traités en règles ; reste le redessin des menus et onglets après validation.
