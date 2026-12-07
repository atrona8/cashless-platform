# Lot 12 : corrections des défauts de l'audit de complétude

Index : [00_INDEX.md](00_INDEX.md). Suite de [12_audit_completude.md](12_audit_completude.md).

## Écrans ajoutés (68 → 74)
| Écran | Cas d'usage couvert (ligne du rapport 12) |
|---|---|
| ORG-22 Rapprochement des relevés | 1 : import CSV, rapprochement, soldes restants |
| OPE-16 Rapprochement du grand livre de l'app | 1 : même fonction côté prestataire |
| ORG-23 Dépôts d'espèces en banque | 2 : `CASH_DEPOSIT` |
| PLT-11 Dette du guichet | 3 : `DESK_DEBT_WRITEOFF` |
| OPE-17 Règles de frais | 4 : `FEE_RULE_CHANGE` |
| SUP-10 Portefeuille d'un festivalier | 6 : recherche par téléphone, liste noire, perdu ou retrouvé |

Chacun a sa fiche dans `screens.json`, sa maquette HTML et PNG, son entrée dans la carte `screen-map.json` (classement « manquant », aucune page codée) ; le test `screen-map.test.ts` attend 74 écrans et `carte-ecrans.md` est régénérée par `npm run gen:screen-map`.

## Écrans étendus
- ORG-13 : fichier de commande des codes, import de la correspondance, modification, clôture du lot, rattrapage du préchargement (ligne 5 ; maquette `ORG-13--lot`).
- ORG-09 : suspendre et réactiver un terminal (ligne 7 ; `ORG-09--suspension`).
- ORG-16 : classer une anomalie sans suite (ligne 8 ; `ORG-16--classer`).
- PLT-01 : position d'argent et couverture de l'émission d'UV (ligne 9 ; bloc dessiné).
- OPE-08 (relance des travaux, contrôle quotidien), OPE-11 (correspondances comptables), OPE-04, ORG-06, ORG-08, PLT-03 (modifier les fiches, renommer un point de vente), PLT-10 (désactiver une personne) : actions ajoutées dans `screens.json` (lignes 10 à 13).

## États dessinés en plus
429 (`OPE-09--limite`), 503 (`OPE-09--indisponible`), avertissement avant expiration de session (`OPE-09--expiration`), import refusé (`ORG-22--import-refuse`). Les champs composites ont maintenant un anneau de focus propre (CSS).

## Pas fait, et pourquoi
- **Modèles de téléphone** (ligne 10) : la page existe déjà dans le code (BO-05) ; pas de maquette dessinée.
- **Contrat** : ajouter `PIN_TOO_WEAK`, `VENDOR_NOT_ALLOWED`, `EVENT_SETTLE`, `EVENT_CLOSE`, `APP_PSP_SELECTION`, `OFFLINE_LIMITS_CHANGE` et corriger le rôle de `requestWalletUnblock` relève de `packages/contracts/openapi.yaml`, que je n'ai pas modifié.
- **Pages codées** des six écrans : hors périmètre (documents et maquettes seulement).
- SVG Figma et PDF des 12 écrans ajoutés depuis la v2.1.
- Tous les textes ajoutés sont « proposés » et à valider par le métier.
