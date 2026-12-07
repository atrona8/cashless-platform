# Audit Impeccable des specs UX/UI du back-office (v2.1) : synthèse

Retour à l'[index](00_INDEX.md). Lots de correction : [1](02_lot1_etats_et_parcours.md), [2](03_lot2_accessibilite_css.md), [3](04_lot3_textes_et_donnees.md), [4](05_lot4_ecrans_a_risque.md). Reste : [06](06_reste_a_faire.md).
État des scores ci-dessous : avant corrections.

Méthode : dual-agent. A = revue de design (36 PNG sur 62 lus, CSS, tokens, guide, screens.json). B = détecteur Impeccable + mesures en rendu (62 HTML, styles.css, tokens.json) + cohérence mécanique. Aucun fichier du dépôt modifié. Skill : pbakaus/impeccable (v4.13.1), copié dans `.claude/skills/impeccable`, non commité.
Surface : mode Operate. Pas de PRODUCT.md ni DESIGN.md.

## Scores

Nielsen (A) : 22/40, Acceptable (55 %).
Audit technique (B) : 11/20, Acceptable.

| # | Heuristique | Note |
|---|---|---|
| 1 | Visibilité de l'état | 2 |
| 2 | Correspondance monde réel | 2 |
| 3 | Contrôle et liberté | 3 |
| 4 | Cohérence | 3 |
| 5 | Prévention des erreurs | 3 |
| 6 | Reconnaissance | 2 |
| 7 | Flexibilité | 1 |
| 8 | Minimalisme | 3 |
| 9 | Reprise après erreur | 2 |
| 10 | Aide | 1 |

| Dimension technique | Note |
|---|---|
| Accessibilité | 1 |
| Performance | 3 |
| Thématisation | 2 |
| Responsive | 2 |
| Intégrité d'implémentation | 3 |

Détecteur : 86 constats (78 cramped-padding, 7 low-contrast, 1 nested-cards), presque tous des faux positifs. 3 contrastes sont réels (B13, B23).

## Défauts de conception (revue A)

| ID | P | Où | Constat | Correctif |
|---|---|---|---|---|
| F1 | P1 | Coque, tous écrans | Pas d'état chargement, hors ligne, session expirée, 500 dessinés | Dessiner 4 états de coque, avertissement 5 min avant expiration, brouillons conservés |
| F2 | P1 | ORG-17, ORG-05, SUP-06, SUP-08, OPE-07, ORG-04 | Pas d'état « demande envoyée, en attente de la 2e personne » | Variante post-envoi avec heure et expiration |
| F3 | P1 | COM-05 | Approbation irréversible en un clic, bouton avant les conséquences, champ note du refus non dessiné | Conséquences avant le bouton, récapitulatif au clic, champ note |
| F4 | P1 | 20+ écrans | « UV » et jargon (pool, PSP, snapshot, battement de cœur, raboté) jamais définis | Glossaire, définition à la première occurrence, reformulations |
| F5 | P1 | Tous | Aucune aide, aucune infobulle | Bouton Aide, tiroir contextuel |
| F6 | P2 | Barre du haut | Loupe, cloche, tampon sans libellé; deux accès aux approbations | Libeller, un seul accès |
| F7 | P2 | Tous | Or surchargé (marque, nav, compteurs, barre de l'heure, jauge, focus), jamais « l'action attendue » comme dit le guide | Une règle d'usage, barre de l'heure en encre |
| F8 | P2 | COM-05, ORG-18, PLT-07, OPE-09 | Un seul écran avec bouton principal vert; boutons noirs répétés par ligne | Un bouton principal par écran, règle unique |
| F9 | P2 | SUP-08, SUP-09 | `tr.sel` collisionne avec `.sel` (liste déroulante): ligne cassée dans les PNG | Renommer en `is-selected`, régénérer les PNG |
| F10 | P2 | Jeux de données | Chronologie incohérente (événement « jour 2 » après sa fin, demandes de 24 h « En attente » 9 jours après, Sabar Night Octobre en Rapprochement et en Règlement) | Une horloge et une chronologie uniques |
| F11 | P2 | PLT-07, SUP-07, ORG-03/05 | Compteurs contradictoires, deux « risque maximal » | Aligner et nommer |
| F13 | P2 | ORG-15, SUP-03, MCH-02, COM-04 | Aucun indice de clic sur les lignes | Lien, chevron, survol |
| F14 | P2 | Guide §4 | Ni pagination, tri, skeleton, état vide, toast, confirmation, infobulle | Les ajouter au guide et aux maquettes |
| F15 | P2 | ORG-15, PLT-04, ORG-13 | Codes techniques toujours visibles | Replier en « Détails techniques » |
| F16 | P2 | SUP-02 | Le chemin lent (double approbation 24 h) est le bouton principal, le chemin rapide est du texte | Inverser |
| F17 | P2 | SUP-08, ORG-05, OPE-07, ORG-04, PLT-04, SUP-06 | Ne disent pas qui valide ni sous quel délai | Phrase type sous le bouton |
| F18 | P2 | ORG-16 | « Perte supportée par » ressemble à un champ; motif obligatoire pré-rempli | Valeur calculée en lecture, motif vide + suggestions |
| F19 | P2 | ORG-12 | Code affiché une fois, sans copie, sans sortie, instructions à la 3e personne | Copier, Imprimer, reformuler |
| F20 | P2 | Contrôles | Bordures `--line2` à 1,55:1; texte 11,5 à 12,5 px | Bordures ≥ 3:1, texte secondaire ≥ 13 px |
| F21 | P2 | SUP, tableaux | Boutons de 30 px sur tablette terrain | 40 px minimum |
| F22 | P2 | Guide, CSS | Pas d'états hover, focus-visible, actif, désactivé, chargement, erreur; pas de rôle dialog ni piège de focus | Les définir dans tokens.json et le guide |
| F23 | P2 | SUP-09, SUP-07, ORG-13, OPE-12, OPE-09, ORG-18 | Actions financières sans confirmation ni retour | Confirmation avec montant et bénéficiaire, toast |
| F24 | P2 | Navigation | Menus de 13 entrées (OPE), 7 onglets (Réglages) | Regrouper en 4, libeller les badges |
| F25 | P2 | Coque, OPE-07, COM-04, ORG-02 | 3 à 4 marqueurs de contexte concurrents | Un seul, effacé sur les pages transversales |
| F26 | P2 | ORG-02 | Assistant sans progression; décision irréversible avertie trop tard | Stepper, bandeau avant le choix |
| F29 | P2 | ORG-17 | État d'échec (conditions rouges, ISSUANCE_COVERAGE_GAP) non dessiné | Le dessiner |
| F30 | P2 | PLT-07 | « Valider » sur un versement contesté | « Examiner » + note obligatoire |
| F32 | P2 | 8 écrans, 17 écrans | 14 « à décider », 17 écrans sans erreur, messages sans reprise, accord au féminin | Les écrire, problème + reprise |
| F27 | P3 | ORG-03, MCH-01, OPE-01, PLT-01 | Chiffres sans tendance, graphique sans axe | Delta, valeurs au survol |
| F28 | P3 | ORG-17, OPE-01 | Ton de pression | Reformuler neutre |
| F31 | P3 | 22 écrans | États vides rares et secs | Dire quoi faire ensuite |
| F33 | P3 | Langues | FR/EN seulement | Décider pour le wolof |
| F34 | P3 | Listes | Pas d'action en lot, raccourcis, fraîcheur | Lot, Ctrl+K, « mis à jour il y a 12 s » |
| F35 | P3 | ORG-10 | Code sans copie ni état expiré | Copier, état expiré |
| F36 | P3 | Guide, screens.json | Écarts avec les PNG (règles du mot de passe, ORG-11, COM-03, ISSUANCE_COVERAGE_GAP absent d'ORG-15 et COM-05) | Régénérer, ajouter au contrôle §7 |

## Défauts techniques (détecteur + mesures, B)

| ID | P | Où | Constat | Correctif |
|---|---|---|---|---|
| B1 | P1 | 62 HTML | Largeur 1440 px en inline, pas de meta viewport: 416 px de débordement à 1024, les `@container` ne se déclenchent jamais | `width:100%; max-width:1440px`, meta viewport |
| B2 | P1 | 62 HTML | 0 élément focusable: 1400 `<a>` sans href, 104 `.btn` en `<span>` | Vrais `<a href>` et `<button>` ou note « maquette » |
| B3 | P1 | styles.css | 0 `:focus`, `:hover`, `:active`, `outline` | `:focus-visible` global |
| B4 | P1 | 19 fichiers | Champs en `div.in`, 75 `<label>` sans `for` | `<label for>` + `<input>` dans le guide |
| B5 | P1 | 177 `.iconbtn` | 0 `aria-label`, 0 `aria-hidden` sur 2001 SVG | Ajouter |
| B6 | P1 | 59 écrans | Aucun `<nav>` visible, COM-01 à 03 sans `<main>` | `<nav aria-label>`, `<main>` |
| B7 | P1 | 62 HTML | 0 `aria-current` | `aria-current="page"` |
| B8 | P1 | Contrôles | `--line2` #CFCFD4 à 1,55:1 (seuil 3:1) | Bordure de contrôle ≥ 3:1 |
| B9 | P1 | 36 écrans | 182 `<th>` sans `scope`, 0 `<caption>` | `scope="col"`, légende |
| B10 | P2 | styles.css | `.ph` = en-tête de page et placeholder (COM-02, OPE-11, ORG-16) | Renommer |
| B11 | P2 | styles.css | `--vh` jamais lue, 11 classes mortes, `.btn[disabled]` inatteignable | Nettoyer |
| B12 | P2 | styles.css l.273 | Renvoie à un `print.css` absent | Retirer ou fournir |
| B13 | P2 | OPE-06, PLT-06, ORG-20 | Texte du motif d'un état inactif à 1,86:1, 2,01:1 (opacité .45) | Opacité sur le contrôle seulement |
| B14 | P2 | styles.css | 7 `@font-face` sans `font-display`, Outfit sans repli | `swap`, repli, préchargement |
| B15 | P2 | 62 HTML | 2001 SVG inline = 70 % du HTML | Sprite `<symbol>` |
| B16 | P2 | woff2 | 4 fichiers Public Sans statiques | Police variable |
| B17 | P2 | styles.css | 16 couleurs hors tokens (43 occurrences) | Ajouter les tokens |
| B18 | P2 | styles.css | `--s1..s6` jamais utilisés, 114 espacements sur 186 hors échelle | Brancher ou réduire l'échelle |
| B19 | P2 | Tous | 97 % des cibles < 44 px; 44 cibles < 24 px | 44 px tablette/téléphone |
| B20 | P2 | SUP-08, SUP-09, OPE-06, OPE-12 | Tableaux coupés sans défilement (`.tw{overflow:hidden}`) | `overflow-x:auto` + `tabindex` |
| B21 | P2 | ORG-04, ORG-20, OPE-04, OPE-09, ORG-02, ORG-08, SUP-03 | Onglets coupés à 768 et 390 | Défilement ou menu |
| B22 | P2 | OPE-09, ORG-02, ORG-04, ORG-08, ORG-20, SUP-03, SUP-08 | Débordements à 390 et 768 | Revoir |
| B23 | P2 | ORG-03, ORG-17 | `.track .stp.done .k` à 4,44:1 | `--ink2` |
| B24 | P3 | Fil d'Ariane | Séparateur à 1,55:1 | `aria-hidden` |
| B25 | P3 | `.pip`, `.hbx`, rail | Textes de 10 à 11,5 px | Relever |
| B26 | P3 | styles.css | 20 `font-size` sans échelle | Jetons de taille |
| B27 | P3 | `.device>.app` | Hauteur min fixe | Retirer |
| B28 | P3 | 62 HTML | Fil d'Ariane sans sémantique | `<nav><ol>` |
| B29 | P3 | tokens.json | Pas de points de rupture, ombres, z-index | Les ajouter |
| B30 | P3 | CSS | Pas de `prefers-reduced-motion`, sans objet (aucune animation) | Prévoir dès qu'il y aura du mouvement |

## Où les deux revues se rejoignent

- Accessibilité et états: F6 = B5, F20 = B8, F21 = B19, F22 = B2 + B3. C'est le défaut le plus solide: les maquettes n'ont aucune interaction définie.
- Deux collisions de noms de classes cassent le rendu: `.sel` (F9) et `.ph` (B10).
- Le détecteur n'a rien vu de ce que A trouve de plus grave (F1 à F5): il ne juge pas les parcours ni les textes.

## Faux positifs du détecteur

`cramped-padding` (78): cadres racine, tableaux bord à bord, marque centrée, champs. `nested-cards` sur MCH-06: la modale sur un voile. 4 des 7 `low-contrast`: états désactivés exemptés par WCAG 1.4.3, sauf le texte du motif (B13).

## Non fait

Lecteur d'écran, clavier réel, gestes tactiles et zoom texte non testés. Les 6 écrans v2.1 sans maquette sont jugés sur screens.json. 26 PNG sur 62 non lus par A. ORG-03 et PLT-06 capturés par B mais non examinés. Rapport non persisté dans `.impeccable/`.
