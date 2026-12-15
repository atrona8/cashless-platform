# Back-office cashless Xaamga : maquettes PC v2, paquet Figma et dossier pour l'IA

Version du 7 décembre 2026 (v2.1), sur la SPEC 2.0 (ADR-01 à ADR-306, numérotation du dépôt). 78 écrans définis dans `screens.json` (plus 17 fiches d'écrans servis sans maquette, BO-01 à BO-17, ajoutées par la mission AU le 15/12/2026), format ordinateur 1440 × 900. Tous ont une maquette HTML et PNG ; les 62 premiers ont aussi le SVG et le PDF. Les 12 ajoutés ensuite (COM-08, PLT-10, OPE-13 à OPE-17, ORG-21 à ORG-23, PLT-11, SUP-10) et les 4 de la mission AU (PLT-12, OPE-19, ORG-13b, ORG-24, avec leurs états `--vide`, `--409`, `--lecture-seule`…) n'ont pas de SVG Figma. Voir `CORRECTIONS_UX_v2.1.md`. Données fictives, montants en francs CFA (XOF).

## Contenu

| Dossier ou fichier | À quoi il sert |
|---|---|
| `figma/plugin/` | Plugin Figma qui importe les 62 écrans d'un coup, dans une nouvelle page, une section par profil, dans l'ordre des interactions. |
| `figma/svg/` | Un SVG par écran (texte modifiable). À glisser dans Figma si on ne veut pas du plugin. |
| `png/` | Une image par écran, à 1440 px de large. Référence visuelle exacte. |
| `html/` | Un fichier HTML par écran, avec `styles.css` et les polices. Code de référence de la mise en page, pas du code de production. |
| `screens.json` | Index des écrans : profil, rôle, URL, accès, états, actions (cible et condition), erreurs, règles, changements SPEC 2.0, fichiers liés. |
| `tokens.json` | Jetons de design : couleurs, espacements, rayons, polices, icônes. |
| `GUIDE_IA_CODAGE.md` | **Guide pour l'IA qui code** : quelle source croire, champs de `screens.json`, architecture, composants, règles communes, ordre de développement, liste de contrôle, points non figés, messages types. |
| `Carte_navigation_back-office_PC_v2.pdf` | Carte de navigation : qui fait quoi, cycle de l'événement, demandes à deux, versements, erreurs, URL. |
| `Carte_ecrans_back-office_v2.pdf` | Carte des écrans à jour au 15/12/2026 (78 écrans, thèmes du menu, routes, opérations), rendue depuis `carte-ecrans-au.md`. Voir « Régénérer la carte PDF » ci-dessous. |
| `RELEVE_BRANCHE_V2.md` | Relevé de la branche distante `feat/back-office-maquettes-v2` (mission AU, avant sa fermeture). |
| `Maquettes_back-office_PC_v2.pdf` | Maquettes annotées : objectif, enchaînements, règles et textes de chaque écran. |

## Importer dans Figma

Avec le plugin (recommandé) :

1. Ouvrir l'application Figma pour ordinateur (le navigateur ne charge pas de plugin local).
2. Ouvrir ou créer un fichier de design.
3. Menu Plugins, Développement, « Importer un plugin depuis un manifeste… », choisir `figma/plugin/manifest.json`.
4. Lancer « Import maquettes back-office Xaamga PC v2 ». Compter une à deux minutes.

Sans le plugin : glisser les fichiers de `figma/svg/` sur le canevas.

Police à avoir dans Figma : Poppins (400 à 700), sur Google Fonts. Les PNG sont en thème sombre ; le thème clair est dans `html/styles.css` (`data-theme="light"`). Chaque écran arrive comme un cadre de 1440 px de large, nommé par son code et son titre (par exemple « ORG-17 Clôture de l'événement »). Les calques sont plats (pas d'auto-layout ni de composants) : c'est une conversion de la maquette, à restructurer en composants si le designer veut maintenir le fichier.

## Donner le dossier à une IA qui code

Donner tout le dossier et faire lire d'abord `GUIDE_IA_CODAGE.md`. Version courte du message de départ (à adapter à la pile technique choisie) :

> Tu codes le back-office web d'un système cashless pour événements. Le dossier joint décrit 78 écrans pour ordinateur (tous avec maquette HTML et PNG ; 16 sans SVG Figma).
> - Reproduis l'apparence de `png/` ; prends les mesures, couleurs et polices dans `html/styles.css` et `tokens.json`.
> - Prends la structure des écrans, les URL, les rôles autorisés, les états, les actions et les erreurs dans `screens.json`. La carte de navigation PDF explique le cycle de l'événement, les demandes à deux personnes et les versements.
> - Les fichiers de `html/` montrent la mise en page ; ne les copie pas tels quels. Construis des composants réutilisables : barre latérale par profil, barre du haut, tableau, carte de chiffres, piste des six étapes, talon à deux signatures, bandeaux d'alerte, formulaires.
> - Les données des maquettes sont fictives. Les URL, et les codes d’erreur marqués « proposé » dans la carte de navigation, ne sont pas encore dans le contrat d'API : demande avant de les figer.
> - Commence par l'authentification (COM-01 à COM-03), la coque (barre latérale, barre du haut, changement d'espace) et les demandes d'approbation (COM-04, COM-05).

## Ce qu'il faut savoir

- **Profils.** COM commun, PLT plateforme (PLATFORM_ADMIN), OPE prestataire (OPERATOR_ADMIN), ORG organisateur (ORGANIZER_ADMIN), SUP superviseur (SUPERVISOR), MCH commerçant (MERCHANT_ADMIN). Les rôles CASHIER, VENDOR et PERSONALIZER n'ont pas accès au back-office.
- **Codes retirés, non réutilisés.** OPE-10, ORG-14, SUP-05.
- **Responsive.** Seule la version PC est à jour. Les versions tablette et téléphone sont encore sur l'ancienne spécification ; `styles.css` contient déjà les règles responsive (requêtes de conteneur à 1279, 1023 et 699 px), à vérifier quand elles seront mises à jour.
- **Hauteur.** Trois écrans dépassent 900 px de haut (PLT-01, ORG-02, ORG-03) : la page défile.

Audit Impeccable (7 déc. 2026) : voir [audit-impeccable/00_INDEX.md](audit-impeccable/00_INDEX.md).

## Régénérer la carte PDF

`Carte_navigation_back-office_PC_v2.pdf` (cycle de l'événement, demandes à deux, matrice « qui fait quoi ») n'a pas de source dans le dépôt : elle n'est pas régénérable ici et reste telle quelle (elle cite encore l'ancienne numérotation des ADR, voir `CORRECTIONS_UX_v2.1.md` §5). La carte des écrans à jour est rendue depuis `carte-ecrans-au.md` (tenu à la main) avec les outils déjà présents sur le poste (Python 3 et Google Chrome, aucune installation) : le Markdown est converti en HTML (page A4 paysage), puis imprimé par Chrome sans en-tête :

```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
  --print-to-pdf=Carte_ecrans_back-office_v2.pdf file:///chemin/vers/carte-ecrans.html
```

`carte-ecrans.md` est généré depuis `apps/back-office/src/lib/nav/screen-map.json` (`npm run gen:screen-map`) et ne se modifie pas à la main ; `carte-ecrans-au.md` le complète (thèmes, écrans nouveaux, fusions). Relancer le rendu après toute modification de ce dernier.

## Maquettes des écrans nouveaux (mission AU)

Les maquettes `html/PLT-12*.html`, `OPE-19*.html`, `ORG-13b*.html`, `ORG-24*.html` et `OPE-07--plafond.html` reprennent la coque d'une maquette existante du même profil (mêmes jetons, mêmes composants) ; les captures `png/` sont prises par Chrome sans affichage (`--headless=new --screenshot`, 1440 px de large, hauteur du contenu, 900 px au moins). Aucune maquette ne montre de code de rattachement, de PIN ni de secret.

## Pour WP07

`apps/back-office/test/ui/nav/screen-map.test.ts` compte les fiches de `screens.json` (74 attendues) et exige que `carte-ecrans.md` soit la sortie du générateur. `screens.json` a maintenant 95 fiches (4 écrans nouveaux et 17 fiches BO-01 à BO-17) : WP07 doit adapter ce test (écarter les BO-xx, compter 78 maquettes) et étendre le générateur (colonne « Thème du menu », écrans nouveaux et fusions de `carte-ecrans-au.md`), puis régénérer `carte-ecrans.md`.
