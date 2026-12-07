# Lot 6 : listes, retours d'action, confirmations d'argent (F14, F23, F36)

Index : [00_INDEX.md](00_INDEX.md). Suite de [07_lot5_et_theme_i18n.md](07_lot5_et_theme_i18n.md).

## Fait
- **F14** : `GUIDE_IA_CODAGE.md` §5.11 (pagination 25/50/100, tri avec `aria-sort`, squelette, liste vide, message d'état, infobulle).
- **F23** : confirmation avec montant, devise et bénéficiaire ajoutée dans `screens.json` à OPE-09, ORG-18, OPE-12, SUP-09 et ORG-13 (suspension d'un lot). Composant listé au guide §4.
- **F36** : ORG-11 aligné sur la maquette (méthode d'accès par caissier, défaut de l'événement préremplie) ; COM-02 reçoit le cas « lien déjà utilisé ». COM-03 était déjà conforme.

## À valider par le métier
Tous les textes et valeurs « proposé » : pages de 25, délai du message d'état (5 s), méthode d'accès par caissier.

## Non fait
- Maquettes HTML/PNG des fenêtres de confirmation, des états COM-02 supplémentaires et du pager : à dessiner une fois, composants dans `styles.css`.
- Six écrans sans maquette (COM-08, PLT-10, OPE-13, OPE-14, OPE-15, ORG-21).
- Champs composites encore en `<div>` (44), piège à focus des fenêtres, débordement à 390 et 768 px, sprite SVG.
