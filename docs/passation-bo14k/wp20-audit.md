# WP20 (mission 14k) — Audit de cohérence entre les écrans et les règles de l'API

Audit en lecture seule, 09/12/2026. Aucun code modifié, rien commité.

Périmètre lu : `apps/back-office/src/features/**` du checkout principal, plus les écrans nouveaux des lanes e (superadmins,
desk-debt), f (operator-admins, fee-rules), i (customer-wallet, supervisor-actions), j (psp-selection, psp), k (audit).
Non audités en détail (à reprendre à la consolidation) : lane h (reconciliation : onglets déjà filtrés par `can`), lane l
(config, catalogue de réglages), lane o (champs de formulaires), WP07 (lane g, exclu).

Convention. Gravité : forte = action proposée toujours refusée ; moyenne = identifiant brut ou message flou ; faible =
confort. Colonne « Donnée / droit » : « donnée déjà là » = rien à lire en plus ; « lecture X » = la lecture permise qui la
donne ; « DÉCISION PORTEUR » = élargirait un droit (ne rien coder).

Sources de règles : `openapi.yaml` (description de l'opération), `SPECIFICATION.md` §3.2, ADR-204 (versements : rôle selon
le bénéficiaire : `ORGANIZER_ADMIN` pour commerçants et organisateur, `OPERATOR_ADMIN` pour prestataire et plateforme ;
lot mixte : les deux rôles).

## 1. Versements (écran d'origine)

Fichiers : `src/features/finance/payouts-tab.tsx`, `src/features/payouts/batch-request-dialog.tsx`,
`src/features/payouts/pending-banner.tsx`. Rôles de l'utilisateur : `useStaff().roles`.

| # | Fichier:ligne | Opération | Règle de l'API (source) | Comportement actuel | Correctif proposé | Gravité | Donnée / droit |
|---|---|---|---|---|---|---|---|
| 1.1 | payouts-tab.tsx:177 | `confirmPayout` | « Rôle : celui du lot » (openapi `confirmPayout`, `requestPayoutBatch`) ; ADR-204, SPEC §3.2 | Bouton si `can('confirmPayout') && INITIATED` : un `OPERATOR_ADMIN` le voit sur un versement de commerçant (403) ; inversement `ORGANIZER_ADMIN` sur prestataire/plateforme | Déduire le rôle requis du type du bénéficiaire (MERCHANT, ORGANIZER -> `ORGANIZER_ADMIN` ; OPERATOR, PLATFORM -> `OPERATOR_ADMIN`) et n'afficher le bouton que si `roles` le contient ; sinon masquer ou désactiver avec la raison « réservé à l'organisateur / au prestataire » | Forte | Le type n'est pas dans `Payout` (seulement `beneficiary_party_id`). Il se lit dans `PayoutEntitlement.party_kind` (`listPayoutEntitlements`, déjà chargée dans l'onglet) en croisant `party_id`. Si le bénéficiaire est absent de la liste (droit net nul, page suivante) : désactiver avec raison « rôle non déterminable » plutôt que d'offrir. Pas d'élargissement |
| 1.2 | payouts-tab.tsx:189 | `exportPayoutBatch` | idem : rôle du lot ; lot mixte : les deux rôles | Bouton d'export sur chaque ligne dès que `can('exportPayoutBatch')`, y compris pour un lot dont le rôle manque (403) | Même calcul, par `approval_request_id` : regrouper les versements d'un même lot, rôle requis = union des rôles de ses bénéficiaires ; bouton seulement si toutes présentes dans `roles` | Forte | Idem 1.1 (kinds via entitlements ; tous les versements du lot sont dans `listPayouts`). Pas d'élargissement |
| 1.3 | payouts-tab.tsx:177-188 | `confirmPayout` (ADR-295 : valideur distinct) | `payout.approved_by` distinct de `initiated_by` (SPEC §3.2) | Pas de contrôle visible ; le contrat ne dit pas que la confirmation refuse l'auteur, donc non classé refus certain | Aucun (à vérifier côté API avant tout correctif) | Faible | `Payout.initiated_by`/`approved_by` sont déjà là |
| 1.4 | payouts-tab.tsx:62-66 + batch-request-dialog.tsx:112-114 | `requestPayoutBatch` | Rôle selon le bénéficiaire (openapi `requestPayoutBatch`) ; lot mixte : les deux rôles chez l'auteur | Le bouton « demander un lot » est offert aux deux rôles ; la liste des bénéficiaires du formulaire contient tous les droits : un `OPERATOR_ADMIN` peut choisir un commerçant (403 à l'envoi, message générique) ; le champ montre `kind + 8 caractères` | Ne proposer, dans le sélecteur, que les bénéficiaires dont le rôle est détenu (même table kind -> rôle) ; sinon « réservé à … » | Forte | `party_kind` déjà dans `PayoutEntitlement` |
| 1.5 | payouts-tab.tsx:111-113 (colonne « bénéficiaire ») | `listPayouts` | — | Affiche `p.beneficiary_party_id` en clair (UUID entier) | Nom + 8 caractères via `ObjectLabel` selon le type (kind trouvé par entitlements 1.1) : `merchant` (`getMerchant`/`listMerchants`), `organizer`, `operator` | Moyenne | `ObjectLabel` + `useObjectName` existent ; types `merchant`, `organizer`, `operator` pris en charge ; `PLATFORM` sans type : garder 8 caractères |
| 1.6 | payouts-tab.tsx:206-210 (`PartyLabel`, colonne droits) | `listPayoutEntitlements` | — | Gère ORGANIZER, OPERATOR, MERCHANT ; kind `PLATFORM` ou autre : UUID entier | Afficher « Plateforme » pour PLATFORM, et 8 caractères pour l'inconnu | Faible | Donnée déjà là |
| 1.7 | pending-banner.tsx:48 | `requestPayoutBatch` (202) | — | Lignes du bandeau : `beneficiary_party_id.slice(0, 8)` seul | Résoudre le nom (kind inconnu dans la charge : prendre via entitlements de l'onglet, passées en prop) | Moyenne | Entitlements de l'onglet |
| 1.8 | confirm-payout-dialog.tsx:51-62 | `confirmPayout` | 403 si rôle manquant ; 409 si déjà décidé | 409 expliqué ; 403 passe par `messageForFailure` (message générique d'accès refusé) | Après 1.1 le 403 n'est plus prévisible ; sinon message « réservé à l'organisateur / au prestataire » | Moyenne | Donnée déjà là |

## 2. Approbations (deux personnes)

Fichiers : `src/features/approvals/can-decide.ts`, `decision-panel.tsx`, `approvals-screen.tsx`, `approval-detail.tsx`.

| # | Fichier:ligne | Opération | Règle de l'API | Comportement actuel | Correctif proposé | Gravité | Donnée / droit |
|---|---|---|---|---|---|---|---|
| 2.1 | can-decide.ts:17, decision-panel.tsx:53-55,64 | `approveApprovalRequest` / `rejectApprovalRequest` | Approbation : « Rôle : celui exigé par l'action (SPEC §3.2), sur la même portée ; sinon 403 FORBIDDEN » (openapi `approveApprovalRequest`). Tableau SPEC §3.2 : `WAIVE_SEQ_GAP`, `REINSTATE_MEDIA`, `DEVICE_JOURNAL_IMPORT` -> SUPERVISOR ; `FORCE_CENTRAL_AUTHORITY`, clés, PSP_CONFIGURATION -> OPERATOR_ADMIN ; `EVENT_PSP_SELECTION` -> ORGANIZER_ADMIN ; `DESK_DEBT_WRITEOFF` -> PLATFORM_ADMIN ; `PAYOUT` selon bénéficiaire ; `KYC_REVOCATION` -> OPERATOR_ADMIN ou ORGANIZER_ADMIN | `canDecide` ne teste que `can('approveApprovalRequest')` (4 rôles) : un `SUPERVISOR` voit « Approuver » sur une demande `PAYOUT` ou `FORCE_CENTRAL_AUTHORITY`, un `ORGANIZER_ADMIN` sur une demande SUPERVISOR (403) | Table action -> rôles acceptés (à lire dans SPEC §3.2, source unique) et test sur `roles` ; sinon masquer les boutons et expliquer « cette demande doit être validée par un SUPERVISOR » | Forte | Aucune donnée en plus pour les actions à rôle fixe. Pour `PAYOUT` : rôle selon la charge (`payload.lines[].beneficiary_party_id`) donc mêmes lectures qu'en 1.1. Pas d'élargissement (on restreint l'affichage). La table doit rester synchronisée avec la SPEC (risque de dérive : à documenter) |
| 2.2 | approvals-screen.tsx:108,215 | idem (liste « à valider ») | idem ; `listApprovalRequests` : « chaque personne voit les demandes des actions qu'elle peut lancer ou approuver » | Filtre « à valider » : bon pour auteur/état/échéance, pas pour le rôle de l'action | Même table que 2.1 | Moyenne | idem 2.1 |
| 2.3 | decision-panel.tsx:64-66 | approve/reject | Auteur ne peut pas décider (409 APPROVAL_INVALID) | Géré (`!mine`, bannière « auteur ») | Rien : conforme | — | — |
| 2.4 | approval-detail.tsx:76-77 | `getApprovalRequest` | — | `who()` : 8 caractères du `requested_by`/`decided_by` dans le bloc deux signatures ; ailleurs `ObjectLabel type="user"` | Utiliser `ObjectLabel type="user"` | Moyenne | `getUser`/liste des utilisateurs si `can` ; sinon 8 caractères (déjà le cas pour l'ObjectLabel) |
| 2.5 | approval-detail.tsx:107,134,142 ; decision-panel.tsx:45 ; page header ligne 87 | `getApprovalRequest` | — | `target_id`, `executed_tx_id` en UUID entier ; `payload` rendu en paires clé/valeur brutes (beneficiary_party_id, ledger_id, psp_config_id…) | Libeller la cible selon l'action (événement, commerçant, terminal) ; payload : au moins résoudre les identifiants connus (`beneficiary_party_id`) | Moyenne | Lectures permises par type via `useObjectName` ; certaines n'existent pas (transaction) -> 8 caractères |

## 3. Personnel et rôles

Fichiers : `src/features/staff/staff-screen.tsx`, `grant-role-dialog.tsx`, `role-scope.ts` ; lane f `operator-admins-screen.tsx`.

| # | Fichier:ligne | Opération | Règle de l'API | Comportement actuel | Correctif proposé | Gravité | Donnée / droit |
|---|---|---|---|---|---|---|---|
| 3.1 | staff-screen.tsx:89 | `revokeRole` | « jamais sa propre attribution (403) » (openapi `revokeRole`) | Bouton « Retirer » sur toutes les attributions, y compris les siennes | Masquer quand `u.user_id === profile.user_id` (la lane e le fait déjà pour `revokePlatformAdmin`) | Forte | `profile.user_id` déjà là |
| 3.2 | staff-screen.tsx:89 | `revokeRole` | « Même droit que pour attribuer ce rôle sur cette portée » | Bouton pour toute attribution : un `ORGANIZER_ADMIN` voit « Retirer » sur un `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` (403) | Utiliser `grantableFor(roles)` : montrer le bouton si `grantable[a.role]` contient `a.scope_type` | Forte | `role-scope.ts` existe déjà. Pas d'élargissement. Même limite que `grantRole` : la portée exacte (événement, commerçant participant) reste jugée par l'API |
| 3.3 | staff-screen.tsx:108 | `grantRole` | « Jamais à soi-même (403) » | Bouton « Attribuer » proposé sur sa propre ligne | Masquer pour `u.user_id === profile.user_id` | Forte | Donnée déjà là |
| 3.4 | staff-screen.tsx:86 | `listUsers` | `RoleAssignment.revoked_at` | La liste affiche `role_assignments` sans tester `revoked_at` (la lane f le teste) : une attribution retirée garderait un bouton -> 409 | Filtrer `revoked_at == null` | Moyenne (à confirmer : dépend de ce que l'API renvoie) | Donnée déjà là |
| 3.5 | lane f operator-admins-screen.tsx:141 | `revokeRole` | idem 3.1 et 3.2 (rôle administrateur du prestataire : seul `OPERATOR_ADMIN` peut en attribuer/retirer) | Bouton sur toute ligne, y compris la sienne | Masquer sur soi-même | Forte | `profile.user_id` |
| 3.6 | lane f operator-admins-screen.tsx:88 | `grantRole` | `OPERATOR_ADMIN` -> `OPERATOR_ADMIN` seulement par un `OPERATOR_ADMIN` ou `PLATFORM_ADMIN` | `can('grantRole')` est vrai pour un `ORGANIZER_ADMIN` qui n'a pas le droit d'attribuer ce rôle | Montrer seulement si `grantableFor(roles).OPERATOR_ADMIN` existe | Forte | `role-scope.ts` |
| 3.7 | lane e superadmins-screen.tsx:45-46 | `listPlatformAdmins` | — | Auteur de l'attribution : nom si trouvé dans la liste, sinon 8 caractères | Acceptable (nom non lisible autrement) | Faible | — |

## 4. Terminaux, caisse, superviseur

| # | Fichier:ligne | Opération | Règle de l'API | Comportement actuel | Correctif proposé | Gravité | Donnée / droit |
|---|---|---|---|---|---|---|---|
| 4.1 | finance/cash-session-page.tsx:147 | `closeCashSession` | « SUPERVISOR de l'événement, qui n'a fait AUCUN comptage de la session (403 FORBIDDEN sinon) » ; comptage requis (409) | Bouton si `OPEN`, `last_count` présent et `can` ; ignore `last_count.counted_by` : le superviseur qui a compté voit le bouton (403, puis message `cash.close.forbidden`) | Masquer ou désactiver avec raison « une autre personne que celle qui a compté doit fermer » quand `last_count.counted_by === profile.user_id` | Forte | `CashSession.last_count.counted_by` déjà là. Un message 403 existe déjà (atténue) |
| 4.2 | supervision/stand-call-screen.tsx:173 | `closeStandCall` | « Clôt un appel pris par la personne connectée … appel pris par une autre personne : 409 CONFLICT_STATE » | Formulaire de clôture proposé à tout superviseur dès `status === 'TAKEN'` | Comparer `call.taken_by` à `profile.user_id` ; sinon afficher « pris par <taken_by_name> » sans formulaire | Forte | `StandCall.taken_by`, `taken_by_name` déjà là |
| 4.3 | supervision/stand-call-screen.tsx:158-171 | `takeStandCall` | Événement `CLOSED` : 403 ; déjà pris : 409 | Bouton « prendre » si `OPEN` ; le conflit est expliqué par le `detail` | Si l'événement est clos, masquer (donnée événement non chargée ici) | Faible | `getEvent` (lecture permise) ; non indispensable |
| 4.4 | devices/device-actions.tsx:35, lane i supervisor-actions.tsx:48 | `suspendDevice` etc. | `suspendDevice` : `OPERATOR_ADMIN` ; `ORGANIZER_ADMIN` seulement pour un terminal d'un événement de son organisateur | Actions par statut + `can` : conforme au confort prévu | Rien (portée jugée par l'API, 404 neutre) | — | — |
| 4.5 | lane i supervisor-actions.tsx:48 | `waiveSeqGap` | Deux personnes, rôle SUPERVISOR sur le terminal ; `importDeviceJournal` seulement terminal `REVOKED` | `importDeviceJournal` conditionné à REVOKED (conforme) ; refus 409 expliqués | Rien | — | — |
| 4.6 | lane i customer-wallet/wallet-panel.tsx:101,106 | `reportMediaLost`, `blacklistMedia`, `recoverMedia` | `blacklistMedia` : « 409 si le statut du bracelet ne permet pas ce passage » ; recouvrer n'a de sens que pour un bracelet perdu | Les trois actions offertes pour tout bracelet, quel que soit `m.status` | Filtrer par statut (perdu : seulement « récupéré » ; actif : « perdu », « liste noire ») en reprenant la table des transitions du lot des bracelets (`features/media`) | Moyenne (409 probable ; table exacte à vérifier dans `media_status_transition` / contrat) | `m.status` déjà là |
| 4.7 | lane i customer-wallet-screen.tsx:134-137 | `getWalletOverview` | — | Portefeuille listé par 8 caractères de `wallet_id` | Afficher l'événement (nom) et le statut à côté | Moyenne | `event_id` + `ObjectLabel type="event"` ; `wallet_id` seul si la liste ne l'a pas |
| 4.8 | features/enrollment/enrollment-codes-screen.tsx:74 ; devices-screen.tsx:82 ; offline-policy.tsx:117 ; enrollment-dialog.tsx:260 | lectures | — | Point de vente et événement en 8 caractères (`pos_id.slice`, `eventId.slice`) | `ObjectLabel` événement ; point de vente via `listPointsOfSale` si `can` | Moyenne | Lectures `listPointsOfSale`, `getEvent` |

## 5. Configuration, événement, clés, PSP, frais

| # | Fichier:ligne | Opération | Règle de l'API | Comportement actuel | Correctif proposé | Gravité | Donnée / droit |
|---|---|---|---|---|---|---|---|
| 5.1 | tag-keys/tag-key-detail.tsx:76-79 | `requestTagKeyRetirement` | « Possible seulement pour une clé dédiée dont tous les lots sont clos (409 sinon) » | Retrait proposé pour toute clé `ACTIVE` ou `DECRYPT_ONLY`, y compris `SHARED` (409 certain) | Proposer « retirer » seulement si `d.scope === 'DEDICATED'` ; mention « clé partagée : non retirable » | Forte | `TagKey.scope` déjà là. La condition « tous les lots clos » n'est pas connue de l'écran : reste jugée par l'API (lecture possible : `listMediaBatches`) |
| 5.2 | tag-keys/tag-key-detail.tsx:76-79 | `requestDekRotation` | « Refusée (409) si la clé n'est pas active ou si une rotation est déjà en cours » | Statut testé ; rotation en cours non testée | Désactiver si une tâche de rotation est en cours (`listTagKeyJobs`, déjà affichée sur l'écran) | Faible | `listTagKeyJobs` |
| 5.3 | lane f fee-rules/fee-rules-screen.tsx:167 | `replaceFeeRule` | « Même rôle que pour la créer » ; rôle selon la portée : `OPERATOR_CONTRACT`, `PSP_CONFIGURATION` -> `OPERATOR_ADMIN` ; `EVENT`, `PARTICIPATION` -> `ORGANIZER_ADMIN` (openapi `createFeeRule`) | Bouton « remplacer » sur toute règle ouverte dès `can('replaceFeeRule')` : un `OPERATOR_ADMIN` le voit sur une règle `EVENT` (403) et inversement ; la création, elle, filtre déjà par `SCOPES_BY_ROLE` | Réutiliser `SCOPES_BY_ROLE` : bouton seulement si `r.scope_type` y figure pour un rôle détenu | Forte | `FeeRule.scope_type` déjà là ; table déjà dans `fee-rules/purposes.ts` |
| 5.4 | lane f fee-rules-screen.tsx:138 ; fee-rule-form.tsx:208 | `listFeeRules` | — | Objet de la portée : 8 caractères de `scope_id` | Nom de l'événement, de l'organisateur, du commerçant (le sélecteur le fait déjà à la création via `ScopePicker`) ; réutiliser ses lectures | Moyenne | `listEvents`, `listOrganizers`, `listMerchants` selon la portée (bornées) |
| 5.5 | psp/psp-detail.tsx:117 (principal) | `getPspConfiguration` | — | `holder_party_id` en UUID entier (la lane j a `HolderLabel`) | Reprendre `HolderLabel` à la consolidation de la lane j | Moyenne | Déjà résolu en lane j |
| 5.6 | psp/psp-detail.tsx:55-56 | `requestPspConfigurationChange` | `ACTIVE` depuis `DRAFT` ou `SUSPENDED` (+ `compliance_ref`), `SUSPENDED` depuis `ACTIVE` ; deux personnes | Conforme (`CHANGES[status]`) | Rien | — | — |
| 5.7 | lane j psp-selection.tsx:187,216 | `setEventPspSelection` | `ORGANIZER_ADMIN` ; Wave, Orange, carte : titulaire = détenteur des fonds, sinon 422 | Libellé des configurations : fournisseur + 8 caractères d'identifiant ; le 422 affiche un texte fixe « titulaire » (bien) | Remplacer l'identifiant par le titulaire ou la version | Faible | `holder_party_id` via `HolderLabel` |
| 5.8 | event-settings/event-settings.tsx:98 | `updateEvent` | « Chaque clé n'est acceptée que du rôle qui la règle » ; à partir de `CLOSING` 409 | Verrouillage par statut OK ; filtrage des clés par rôle via `keysOf(role)` ; `roleOf(roles) ?? 'ORGANIZER'` choisit un seul rôle si la personne en a deux | Aucun défaut certain ; à vérifier : personne `OPERATOR_ADMIN` + `ORGANIZER_ADMIN` | Faible | — |
| 5.9 | closing/status-transition.tsx:88 | `transitionEventStatus` | « `ORGANIZER_ADMIN` de l'organisateur, `OPERATOR_ADMIN` » ; `DRAFT -> LIVE` à deux personnes (202) | Bouton selon `can` et cycle ; 202 géré | Rien | — | — |
| 5.10 | merchants/catalog-panel.tsx:57,75 | `createCatalogCategory/Item` | `MERCHANT_ADMIN` seulement si `merchant_manages = true`, sinon 403 ; événement `CLOSED` : 409 | `can(...)` seul : un `MERCHANT_ADMIN` voit « ajouter » alors que la délégation est désactivée (la valeur `merchant_manages` est lue à la ligne 53 mais ne conditionne pas le bouton) | Pour un utilisateur qui n'a que `MERCHANT_ADMIN`, masquer si `!q.data.merchant_manages` avec raison « catalogue géré par l'organisateur » | Forte | `q.data.merchant_manages` déjà lue |
| 5.11 | merchants/pos-screen.tsx:70, merchants-screen.tsx:59, media-batches/batches-screen.tsx:46 | `createPointOfSale`, `createParticipation`, `createMediaBatch` | Rôle `ORGANIZER_ADMIN` de l'organisateur ; participation sur événement `LIVE` : deux personnes (202) | `can(op)` : suffisant (x-roles = ORGANIZER_ADMIN) ; l'événement clos (409) non anticipé | Faible : masquer si événement `CLOSED` | Faible | `getEvent` |
| 5.12 | kyc/kyc-panel.tsx:116 | `revokeKycVerification` | Identifiant de la vérification saisi à la main (UUID) | Saisie d'un UUID : pas d'alternative (aucune liste de vérifications dans le contrat) | Rien | Faible | — |

## 6. Rapprochement, redevances, divers

| # | Fichier:ligne | Opération | Règle de l'API | Comportement actuel | Correctif proposé | Gravité | Donnée / droit |
|---|---|---|---|---|---|---|---|
| 6.1 | royalty/royalty-screen.tsx:223-237,301-306 | validate / block / unblock / contest / pay | États : validate (TO_VALIDATE, CONTESTED), block (ni PAID ni BLOCKED), contest (TO_VALIDATE, TO_PAY) ; réauthentification (401) | Conforme aux états et rôles (PLATFORM_ADMIN / OPERATOR_ADMIN) ; réauth gérée | Rien | — | — |
| 6.2 | anomalies/anomaly-detail.tsx:65 ; anomalies-list.tsx:59 | `classifyAnomaly` | `classifiable`, `OPEN` | Conforme | Rien | — | — |
| 6.3 | anomalies/anomaly-detail.tsx:118-127 ; anomalies-list.tsx:233 | `getAnomaly` | — | `media_id`, `transaction_id`, `classified_by` en 8 caractères | Bracelet par numéro imprimé ; auteur par `ObjectLabel user` | Moyenne | `getMedia` ; `listUsers` si `can` |
| 6.4 | media/media-detail.tsx:96,123-125 | lectures | — | `wallet_id`, `actor_id`, `approved_by` en 8 caractères | `ObjectLabel type="user"` pour les acteurs | Moyenne | `listUsers` (bornée) si `can` |
| 6.5 | sales/short-id.tsx ; sales-list.tsx:62 ; sale-detail.tsx:107 | lectures | — | Identifiants courts de transactions, de contreparties | Faible : les transactions n'ont pas de nom | Faible | — |
| 6.6 | lane e desk-debt/desk-debt-screen.tsx:240 | `requestDeskDebtWriteoff` | `PLATFORM_ADMIN` ; refus avant 15 jours après clôture ; dette 0 : 409 | Bouton désactivé tant que la date d'ouverture n'est pas atteinte, avec la date affichée ; dette soldée masque le bouton | Conforme | — | — |
| 6.7 | lane k audit/audit-screen.tsx:233 | `listAuditLog` | — | Colonne « acteur » : `ShortId` (8 caractères) dans la liste, `ObjectLabel` dans le détail (audit-detail.tsx:85) | Utiliser `ObjectLabel type="user"` dans la liste (attention au volume de lectures : une par acteur distinct, mises en cache) | Moyenne | `listUsers` via `useObjectName` |
| 6.8 | operators/* , organizers/* | `createOperator`, `createOrganizer` | x-roles = rôle unique | `can(op)` suffit | Rien | — | — |
| 6.9 | account/account-screen.tsx:41,63 | profil | — | `operator_id` et `scope_id` en 8 caractères | Nom du prestataire / de l'événement | Moyenne | `getOperator` / `ObjectLabel` |

## Décomptes (40 constats, plus 9 lignes conformes)

- Forte : 14 (1.1, 1.2, 1.4, 2.1, 3.1, 3.2, 3.3, 3.5, 3.6, 4.1, 4.2, 5.1, 5.3, 5.10).
- Moyenne : 16 (1.5, 1.7, 1.8, 2.2, 2.4, 2.5, 3.4, 4.6, 4.7, 4.8, 5.4, 5.5, 6.3, 6.4, 6.7, 6.9).
- Faible : 10 (1.3, 1.6, 3.7, 4.3, 5.2, 5.7, 5.8, 5.11, 5.12, 6.5).
- Conformes, sans correctif : 2.3, 4.4, 4.5, 5.6, 5.9, 6.1, 6.2, 6.6, 6.8.

## Ce qui demanderait une décision du porteur

Aucun correctif ci-dessus n'élargit un droit : tous restreignent l'affichage ou remplacent un identifiant par un nom déjà lisible par une lecture permise. Points à trancher tout de même :

1. **Table action -> rôles pour les approbations (2.1).** Elle serait recopiée de `SPECIFICATION.md` §3.2 dans le front (risque de dérive). Option : la dériver du contrat si `x-roles` d'une opération par action existe (non : une seule `approveApprovalRequest`), sinon la figer avec un test qui lit la SPEC. Choix de forme à valider ; pas de nouveau droit.
2. **Bénéficiaire hors des droits chargés (1.1, 1.2).** Quand le type d'un bénéficiaire ne se trouve pas dans `listPayoutEntitlements` (droit net nul), l'écran ne peut pas décider : proposer le bouton (refus possible) ou le désactiver (action impossible tant que la ligne n'est pas rafraîchie). Recommandation : désactiver avec explication. Un champ « rôle requis » ou « type du bénéficiaire » sur `Payout` éviterait ce cas mais est un ajout au contrat (consigne du 05/11 : signaler avant, rétrocompatible).
3. **Suppression de boutons pour un rôle (3.2, 5.10).** Ne change aucun droit, mais retire une action que l'API autoriserait peut-être dans une portée fine (ex. `ORGANIZER_ADMIN` retirant un rôle sur un événement de son organisateur : `grantableFor` le permet). À vérifier contre l'API pour ne pas masquer une action permise.

Fichiers non commités : ce rapport seulement (`docs/passation-bo14k/wp20-audit.md`).
