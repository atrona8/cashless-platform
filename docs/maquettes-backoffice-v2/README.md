# Maquettes du back-office, PC v2 (référence, transmises le 04/12/2026)

Paquet transmis par le supérieur du porteur le 04/12/2026 (« pas parfait, un guide plus ou moins »). Copie de
référence, **non normative** : en cas de contradiction, `docs/SPECIFICATION.md` §0.3 s'applique (tests exécutables >
schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPECIFICATION > `PRD.md`) ; les maquettes viennent après, et toute
contradiction se signale au porteur sans être tranchée en silence.

- `png/` : apparence de chaque écran (1440 × 900) ; `html/styles.css` et `tokens.json` : valeurs (couleurs, polices,
  espacements). Les `html/*.html` montrent la mise en page, à ne pas recopier.
- `screens.json` : 74 écrans, tous avec maquette HTML et PNG (62 avec SVG Figma) (profils COM, PLT, OPE, ORG, SUP, MCH) avec URL, accès, états, actions, erreurs, règles.
  Les URL et une partie des codes d'erreur sont des **propositions** ; beaucoup d'écrans supposent des routes que le
  contrat actuel ne sert pas.
- `GUIDE_IA_CODAGE.md`, `LISEZ_MOI.md` : notes de l'auteur ; `Carte_navigation_back-office_PC_v2.pdf` : règles
  transverses (cycle de l'événement, demandes à deux, versements, erreurs).
- Non copiés (volumineux) : `Maquettes_back-office_PC_v2.pdf` (maquettes annotées, 6,9 Mo) et `figma/` (plugin et SVG,
  13 Mo) ; ils restent chez le porteur.

Usage décidé par le porteur le 04/12/2026 : **refonte visuelle d'abord** (mission 14c), appliquée aux écrans déjà
codés, sans route nouvelle ; carte des 68 écrans face au contrat dressée dans la même mission.
