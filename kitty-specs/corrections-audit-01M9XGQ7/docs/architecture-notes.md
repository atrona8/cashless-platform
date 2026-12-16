# Notes d'architecture — mission corrections-audit-01M9XGQ7 (mission AU)

> État : **implémenté, revu (19 lots approuvés le 16/12/2026), non fusionné** (code dans les lanes `a` à `r`, mission ni acceptée ni consolidée) ; recalé sur la lane `r` le 16/12/2026.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office (Next.js)** : environ 25 écrans complétés ou créés (PLT-12, OPE-19 et ORG-13b nouveaux) ; menu en
  7 thèmes (`lib/nav/nav-model.ts`) ; coque (connexion perdue, session expirée) ; écrans en double fondus ; relais du BFF
  étendu (une trentaine d'opérations, 404 sur un paramètre de chemin invalide) ; écran MCH-08 des administrateurs.
- **API (NestJS)** : `x-roles` de `listVendors` et `getVendor` ; module `merchants/merchant-admins.*` (trois opérations MCH-08, ADR-380) ; champ `kc_sync_pending` de `StaffUser` (ADR-381) ; miroir du royaume des terminaux (recherche par
  identifiant) ; réactivation dans le royaume `cashless` avec la marque « à synchroniser » ; idempotence entre l'API et
  le processus `vendor-pin`.
- **Base (PostgreSQL)** : migrations `0132` et `0133`, reprises de la PR #68 et renumérotées ; migration `0134_audit_corrections` :
  `user_reactivate` resserré (DRIFT-1), marque `kc_sync_pending` et quatre fonctions DEFINER dont `staff_mirror_register_missing`
  (droit de `cashless_maint`, ADR-379, OP-N350).
- **Keycloak `cashless-terminal`** : liste fermée du compte de service, `bruteForceStatus` remplacé par une recherche.
- **Outillage** : `tools/audit-ui/run-scenarios.sh` (pile locale, Playwright, axe-core), `seed-activite.ts` (activité réelle du banc ; écrit directement en base pour la clé et le lot de bracelets, le catalogue, les rôles de vendeur et le client KYC, jamais au grand livre : écart consigné, base du banc seulement) ; rapport `docs/audit-ui-ux/resultats-2026-12-16/RESULTATS.md`.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| PR #68 reprise avant les lots, hors lane (DM-01M9XJWA2S38V5PNA840X7F95V) | 287 fichiers dans une lane rendent la consolidation fragile | Lot WP01 dans une lane |
| Scénarios et accessibilité en local, rapport commité (DM-01M9XJWHGRDQXH1Z08E03Y2MN1) | Dépôt privé, minutes de CI limitées | Job de CI GitHub |
| Recherche par identifiant à la place de `bruteForceStatus` (ADR-378, OP-N349) | Rattraper un miroir orphelin sans agrandir la liste fermée | Suppression du compte créé ; consigner seulement |
| Lecture des vendeurs par l'organisateur (ADR-377, OP-N348) | L'organisateur écrit les vendeurs sans pouvoir les relire | Consigner l'écart ; retirer l'écriture |
| Marque « à synchroniser » et travailleur existant (R-04) | Rétablir l'accès après une panne de Keycloak ; la sécurité reste en base | Rattrapage manuel |
| Idempotence sans secret dans `vendor-pin` (R-05) | Une coupure après validation ne doit pas désorienter le vendeur ; résultat gardé 10 min en mémoire, rien de secret | Délai allongé |
| Maintenance : `staff_mirror_register_missing` et audit du rattrapage (ADR-379, OP-N350) | Le travailleur ne pouvait ni enregistrer le miroir retrouvé ni écrire l'audit | Droit direct sur `audit_log` |
| Administrateurs du commerçant par opérations dédiées (ADR-380, OP-N351) | Pas d'ouverture des invitations génériques | Ouvrir `createStaffInvitation` au `MERCHANT_ADMIN` |
| Marque « à synchroniser » affichée (ADR-381) | L'échec reste visible jusqu'au rattrapage | Alerte d'exploitation seule |
| `grantRole` laisse poser `MERCHANT_ADMIN` sur un commerçant interne (ADR-382, OP-N352) | Dette acceptée, test 13 la fige | Refus dans `grantRole` (mission ultérieure) |

## Écarts plan / implémentation

1. Trois opérations ajoutées au contrat (MCH-08) alors que le plan n'en ajoutait aucune ; `listMerchantAdmins` rend `assignment_id` et des indicateurs d'action.
2. `StaffUser.kc_sync_pending` ajouté (ADR-381), hors `required` (garde de stabilité du contrat).
3. ADR-379 et OP-N350 : droit nouveau de `cashless_maint`, non prévu au plan (le plan ne citait qu'ADR-377 et ADR-378).
4. ADR-382 et OP-N352 : dette de `grantRole` consignée ; OP-N353 : SUP-09 à 3 clics.
5. Limite acceptée en relecture de WP02 : la pose de la marque ne reçoit pas l'acteur (levée à la prochaine migration de `user_reactivate`).
6. La règle « commerçant interne » est recopiée dans `vendors.service.ts` (ADR-377) et dans `vendor_admin_allowed` (0128).
7. Banc d'audit : écritures directes en base du banc pour cinq éléments (consigné), aucune au grand livre.
8. Migration `0134` conforme au plan ; `0132` et `0133` reprises de la PR #68 sans changement de numéro.

**Fichiers à faire relire par une personne** : `0134_audit_corrections.sql`, `post-roles.sql`, `staff-mirror-reconcile.worker.ts`, `terminal-identity.ts` (liste fermée Keycloak), `vendor-pin-idempotency.ts`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et « Détail par mission ».

## Nécessaire pour cette mission ? Oui : un changement de contrat, une migration, la liste fermée Keycloak et un outil de vérification.
## Complet ? Oui, recalé sur le code livré (16/12/2026) ; proposition de l'Agent, en attente du porteur.
## Validé par : plan confirmé par le porteur le 15/12/2026 ; recalage post-revue proposé par l'Agent le 16/12/2026, en attente du porteur
