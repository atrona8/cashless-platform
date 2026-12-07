# Audit Impeccable des maquettes du back-office : index

Date : 7 décembre 2026. Cible : `docs/maquettes-backoffice-v2/` (68 écrans au départ, 74 après l’audit de complétude). Outil : skill Impeccable (pbakaus/impeccable, Apache 2.0), deux revues indépendantes puis synthèse.

Les corrections sont découpées en lots. Chaque lot a son fichier et son patch (`git am`, à appliquer dans l'ordre sur `f82debc2`). Le patch `01_audit_couverture.patch` (68 écrans, `screens.json`, carte du code) passe en premier.

| Fichier | Contenu | Patch |
|---|---|---|
| [01_synthese_audit.md](01_synthese_audit.md) | Scores, 36 défauts de conception (F) et 30 défauts techniques (B) | aucun |
| [02_lot1_etats_et_parcours.md](02_lot1_etats_et_parcours.md) | États de coque, COM-05, ORG-17, « demande envoyée » | `02_lot1.patch` |
| [03_lot2_accessibilite_css.md](03_lot2_accessibilite_css.md) | CSS de référence, 62 HTML, 62 PNG, tokens | `03_lot2.patch` |
| [04_lot3_textes_et_donnees.md](04_lot3_textes_et_donnees.md) | Chronologie, UV, aide, messages d'erreur | `04_lot3_lot4.patch` |
| [05_lot4_ecrans_a_risque.md](05_lot4_ecrans_a_risque.md) | SUP-02, PLT-07, ORG-12, ORG-16, barre de l'heure | `04_lot3_lot4.patch` |
| [06_reste_a_faire.md](06_reste_a_faire.md) | Ce qui n'est pas corrigé, par défaut | aucun |
| [GLOSSAIRE.md](GLOSSAIRE.md) | Termes du back-office, avec leur définition | dans le lot 3 |
| [CHRONOLOGIE_REFERENCE.md](CHRONOLOGIE_REFERENCE.md) | Horloge et dates uniques des jeux de données | dans le lot 3 |

Documents voisins : [../GUIDE_IA_CODAGE.md](../GUIDE_IA_CODAGE.md) (§5.7, §7, §7 bis, §5.8), [../CORRECTIONS_UX_v2.1.md](../CORRECTIONS_UX_v2.1.md), [../screens.json](../screens.json), [../tokens.json](../tokens.json).

Tous les textes marqués « proposé » sont à valider par le métier.
- [07_lot5_et_theme_i18n.md](07_lot5_et_theme_i18n.md) : lot 5, thème sombre/clair, Poppins, cinq langues.

- [08_lot6_listes_confirmations.md](08_lot6_listes_confirmations.md) : F14, F23, F36.
- [09_lot8_ecrans_v2_1.md](09_lot8_ecrans_v2_1.md) : les six écrans v2.1 dessinés.
- [10_lot9_champs_focus_sprite.md](10_lot9_champs_focus_sprite.md) : champs réels, focus des fenêtres, sprite, débordement.
- [11_lot10_regles_communes.md](11_lot10_regles_communes.md) : règles d'interface communes, ORG-10, COM-04.
- [12_audit_completude.md](12_audit_completude.md) : audit de complétude (cas d'usage, erreurs, états).
- [13_lot12_corrections_completude.md](13_lot12_corrections_completude.md) : écrans ajoutés (74), états, corrections de l'audit de complétude.
