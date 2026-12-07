# Audit de complétude : cas d'usage, erreurs, états

Index : [00_INDEX.md](00_INDEX.md). Date : 7 décembre 2026. Sources : `SPECIFICATION-2.0-CIBLE.md` (§3.2, §3.4, §5.7, §11, §12), `comportement-utilisateurs.md`, `packages/contracts/openapi.yaml` (226 opérations, 179 ouvertes à un rôle du back-office ; 94 codes `ProblemCode` ; 25 actions d'approbation), les 68 écrans de `screens.json` et les maquettes.

Méthode : recoupement par script (mots-clés) puis lecture des écrans douteux. Le décompte des opérations sans écran est une estimation, pas une preuve : un écran peut couvrir une opération sous un autre libellé.

## Verdict
Le back-office n'est **pas complet**. Les parcours de gouvernance (demandes à deux, événement, clôture, versements, personnes) sont couverts. Il manque des cas d'usage d'exploitation (une quarantaine d'opérations sans écran), trois actions d'approbation, et les messages d'erreur étaient incomplets. Les erreurs et états ont été complétés dans ce lot ; les écrans manquants sont à décider (§1).

## 1. Cas d'usage sans écran (à concevoir, à décider)
| # | Gravité | Cas d'usage | Opérations | Source |
|---|---|---|---|---|
| 1 | P1 | Rapprochement des relevés (étape RECONCILING) : importer un relevé, rapprocher une ligne, soldes restants des portefeuilles | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation`, `getEventRemainingBalances` | SPEC §12, comportement : étape 4 |
| 2 | P1 | Dépôt en banque des espèces, à deux personnes (`CASH_DEPOSIT`) | `requestCashDeposit` | contrat, SPEC §11.2 |
| 3 | P1 | Dette du guichet : lecture et passage en créance sur le prestataire (`DESK_DEBT_WRITEOFF`) | `getDeskDebt`, `requestDeskDebtWriteoff` | contrat |
| 4 | P2 | Règles de frais d'un événement en cours (`FEE_RULE_CHANGE`) | `listFeeRules`, `createFeeRule`, `replaceFeeRule` | SPEC §3.4 |
| 5 | P2 | Lots de bracelets : fichier de commande pour l'imprimeur, import de la correspondance code et puce, clore un lot, rattraper le préchargement, modifier un lot commandé | `issueClaimCodeOrder`, `importClaimCodeAssociations`, `closeMediaBatch`, `catchUpBatchPreload`, `updateMediaBatch`, `setMediaBatchStatus` | comportement : lots |
| 6 | P2 | Support client : recherche par téléphone, fiche portefeuille et bracelet, mise en liste noire, déclarer perdu ou retrouvé | `searchCustomerByPhone`, `getWalletOverview`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia` | comportement : liste noire (SUP-06 ne fait que la recherche par code et la sortie) |
| 7 | P2 | Terminaux : suspendre et réactiver | `suspendDevice`, `reactivateDevice` | comportement : terminaux (ORG-09 ne fait que révoquer) |
| 8 | P2 | Anomalies : classer sans suite financière | `classifyAnomaly` | contrat |
| 9 | P2 | Position d'argent de la plateforme et couverture de l'émission d'UV (en vue d'ensemble) | `getPlatformCashPosition`, `listIssuanceCoverage` | contrat, PLT-01 |
| 10 | P3 | Modèles de téléphone testés | `listPhoneModels`, `upsertPhoneModel`, `deletePhoneModel` | contrat |
| 11 | P3 | Contrôle quotidien des clés | `listTagKeyCheckRuns` | contrat, OPE-08 |
| 12 | P3 | Correspondances comptables (publier une version) | `listAccountMappings`, `createAccountMappingVersion` | contrat, ORG-19 |
| 13 | P3 | Modifier les fiches et désactiver une personne | `updateOrganizer`, `updateMerchant`, `updateOperator`, `renamePointOfSale`, `disableUser` | contrat |

Hors périmètre V1 (normal) : bascule d'autorité de débit et passerelle (`FORCE_CENTRAL_AUTHORITY`, V2).

## 2. Actions d'approbation (25 dans le contrat)
Couvertes par un écran : 20. Sans écran : `CASH_DEPOSIT`, `DESK_DEBT_WRITEOFF`, `FEE_RULE_CHANGE` (lignes 2 à 4 ci-dessus). Deux autres n'ont pas d'écran à dessiner : `FORCE_CENTRAL_AUTHORITY` (V2) et `EVENT_PSP_SELECTION`, remplacée par `APP_PSP_SELECTION` (ADR-303, OPE-06).
Écarts de contrat : la SPEC cite `EVENT_SETTLE`, `EVENT_CLOSE`, `APP_PSP_SELECTION` et `OFFLINE_LIMITS_CHANGE`, absentes de l'énumération `ApprovalAction` ; `requestWalletUnblock` est réservée à `ORGANIZER_ADMIN` au contrat alors que la SPEC la donne à `OPERATOR_ADMIN`.

## 3. Messages d'erreur
- Avant : 14 des 94 codes apparaissaient dans `screens.json` ; 17 écrans n'avaient aucune erreur ; le 503, les trois codes d'idempotence et les refus de clôture (`EVENT_CLOSING`, `LEDGER_LOCKED`, `PERIOD_CLOSED`) n'avaient aucun message.
- Fait : catalogue de 30 codes avec message français au guide §5.15 ; 503 ajouté au §5.5 ; 45 entrées d'erreur ajoutées sur 29 écrans, tous les écrans ont maintenant au moins une erreur.
- Environ 60 codes n'atteignent pas le back-office (terminal, hors ligne, bracelets au passage, festivalier, passerelle V2) et n'ont pas de message ici.
- Écarts de contrat : `PIN_TOO_WEAK` et `VENDOR_NOT_ALLOWED` sont dans la SPEC §3.3 mais absents de `ProblemCode`.
- Reste : les 403 par écran sont couverts par la règle générale du §5.5, pas écran par écran (54 écrans) ; c'est voulu, une seule page.

## 4. États
- Fait : 11 listes sans état vide en reçoivent un ; maquettes ajoutées pour chargement, vide, erreur du serveur, hors connexion, 403, 404, session expirée, demande envoyée (guide §5.12).
- Non dessinés : 429, 503, import trop gros, avertissement avant expiration de session.
- Les états d'erreur propres à chaque écran sont décrits dans `screens.json` mais non dessinés écran par écran.

## 5. Rôles
Les sept rôles du back-office (plateforme, prestataire, organisateur, superviseur, commerçant, et leurs invitations) ont leurs écrans. Caissier, vendeur, festivalier et poste de personnalisation n'ont pas d'écran de back-office, ce qui est conforme à la SPEC §3.2.

## 6. À valider ou décider
- Faut-il concevoir les écrans 1 à 3 avant la mise en service ? Sans eux, le rapprochement, le dépôt d'espèces et la dette du guichet se font hors du back-office.
- Tous les messages « proposés » du §5.15.
- Ajouter `PIN_TOO_WEAK`, `VENDOR_NOT_ALLOWED` et les actions manquantes au contrat.
