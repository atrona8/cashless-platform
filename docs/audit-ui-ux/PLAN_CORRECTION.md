# Plan de correction par lots

Référence : `main` (5f364fc). Ordre : bloquants, puis le parcours de mise en place, puis le cycle de l'événement, puis le reste. Chaque lot est livrable seul. Les défauts sont décrits dans `AUDIT_UI_UX_BACK-OFFICE.md` ; les écrans dans `ecrans_manquants.json` ; les scénarios à faire passer dans `SCENARIOS_TEST.md`.

Fichiers de référence communs à tous les prompts : `docs/archive/SPECIFICATION-2.0-CIBLE.md`, `docs/maquettes-backoffice-v2/{screens.json,GUIDE_IA_CODAGE.md,CORRECTIONS_UX_v2.1.md}`, `packages/contracts/openapi.yaml`, `apps/back-office/src/lib/nav/screen-map.json`, `audit-ui-ux/`.

## Lot 0 — Décisions préalables
Traiter Q-A, Q-B, Q-F (§7 du rapport) avant les lots 1 et 6. Fermer la branche `feat/back-office-maquettes-v2` si Q-F = A.

## Lot 1 — Chaîne d'invitation (bloquants)
- **Défauts :** UX-001, UX-002, UX-003, UX-004 ; UX-012 selon Q-A.
- **Écrans à maquetter :** onglet Administrateurs de PLT-03 (nouveau), onglet Administrateurs de OPE-04 (défini, maquette à dessiner), champ administrateur de ORG-07, MCH-08 avec Inviter et Retirer.
- **Contrat :** `grantRole`, `revokeRole` et `setCatalogPolicy` ouverts à `MERCHANT_ADMIN` pour son commerçant seulement (Q4) ; renvoi d'invitation si Q-A = A. Régénérer `operation-roles.ts`.
- **Prompt :**
  > Mission de code, back-office. Lis `audit-ui-ux/AUDIT_UI_UX_BACK-OFFICE.md` (UX-001 à UX-004), `docs/maquettes-backoffice-v2/CORRECTIONS_UX_v2.1.md` §2, la SPEC §3.2 et `ecrans_manquants.json` (PLT-03, OPE-04, ORG-07, MCH-08). 1) Contrat : ouvre `grantRole`, `revokeRole`, `setCatalogPolicy` à `MERCHANT_ADMIN`, limité à son commerçant (cloisonnement testé : un autre commerçant répond 404). 2) Ajoute les quatre emplacements d'invitation en réutilisant `createUser` et `grantRole` (voir `features/staff` et `features/operator-admins`). 3) Retrait avec confirmation qui dit les conséquences ; le dernier administrateur d'un organisateur n'est pas retirable sans avertissement. **Critères d'acceptation :** les scénarios CU-02, CU-04, CU-07, CU-09 et CU-22 de `SCENARIOS_TEST.md` passent en Playwright avec deux comptes par rôle ; chaque nouvel écran a ses états vide, chargement, erreur 409 et lecture seule ; textes en fr, en, es, it, pt (le test i18n passe) ; aucun appel par URL tapée.

## Lot 2 — Menus
- **Défauts :** UX-010, UX-025, UX-026, UX-027.
- **Écrans à maquetter :** COM-10 (arborescence par thème).
- **Contrat :** aucun.
- **Prompt :**
  > Refonds la barre latérale selon `audit-ui-ux/AUDIT_UI_UX_BACK-OFFICE.md` §5.3. Modifie `screen-map.json` (champs `nav.group`, `nav.order`), `nav-model.ts` et `i18n/common.*.json`. Thèmes dans cet ordre : Accueil, Événement, Personnes, Terrain, Argent, Contrôle, Réglages. Ajoute l'entrée Identité et SMS (PLT-09). Retire les doublons BO-01 et OPE-01. Remplace les identifiants tronqués par des noms dans les filtres (`approvals-screen.tsx`, `vendors-screen.tsx`, `enrollment-dialog.tsx`). **Critères d'acceptation :** chaque tâche fréquente de `SCENARIOS_TEST.md` s'atteint en deux clics depuis l'accueil du rôle ; aucune route sans entrée ou lien entrant (test automatique sur `screen-map.json`) ; les e2e qui cherchent un lien par son texte sont mis à jour.

## Lot 3 — États communs
- **Défauts :** UX-011.
- **Écrans à maquetter :** COM-09 (connexion perdue, session expirée).
- **Prompt :**
  > Ajoute à la coque le bandeau « Connexion perdue. Les données affichées datent de HH:MM. » (événements `online`/`offline` et échecs réseau du client `bff-client.ts`) et désactive les boutons d'écriture tant que la connexion manque. Session expirée : retour à la connexion avec `?retour=`. Durée 8 h, inactivité 30 min (Q12). **Critères :** scénario CU-25 ; test d'interface ; contraste AA ; le bandeau n'est pas signalé par la seule couleur.

## Lot 4 — Cycle de l'événement
- **Défauts :** UX-019, UX-022, UX-023.
- **Prompt :**
  > Dans ORG-17 ajoute le bloc « Terminaux à remonter » (`getEventDeviceSyncStatus`), visible avant la demande de règlement. Dans SUP-04 affiche l'état d'un import de journal (`getDeviceJournalImport`). Ajoute le lien Justificatif dans les versements (`getOperatorPayoutJustification`). **Critères :** CU-13 et CU-19 ; chaque bloc a ses états vide, en cours, erreur.

## Lot 5 — Réglages manquants
- **Défauts :** UX-013 à UX-018, UX-020, UX-021, UX-024 à UX-026 selon décisions.
- **Écrans à maquetter :** PLT-12, OPE-19, compléments OPE-18, MCH-06, ORG-13b, OPE-08, BO-05, OPE-12.
- **Contrat :** à vérifier pour les règles de redevance (champs, approbation) : SPEC muette, voir `ecrans_manquants.json`.
- **Prompt :**
  > Un sous-lot par écran, dans l'ordre : catalogue (UX-013), fiches modifiables (UX-014), plafonds et politique hors ligne (UX-015), lots de bracelets (UX-018), modèles de téléphone (UX-020), clés (UX-021), redevance (UX-016), correspondances comptables (UX-017), grand livre de l'app (UX-024). Pour chacun : fiche dans `screens.json`, maquette validée, puis code. **Critères :** chaque opération de `audit-ui-ux/AUDIT_UI_UX_BACK-OFFICE.md` §4.1 marquée « écran à créer ou compléter » a un appel dans l'interface ou une décision écrite « hors back-office ».

## Lot 6 — Nettoyage
- **Défauts :** UX-028, UX-029, UX-040 à UX-047.
- **Prompt :**
  > Q11 : renomme `cash_refund_single_max` en `deposit_cash_return_single_max` (contrat, libellés), retire le type `REFUND`. Ajoute le message de `APP_USE_NOT_ALLOWED`. Décide pour BO-01 à BO-17 selon §4.4 du rapport. Renumérote les ADR dans le PDF de la carte (Q8). **Critères :** `npm run typecheck`, tests d'interface et i18n verts ; carte PDF régénérée.

## Lot 7 — Revérification
Rejouer tous les scénarios de `SCENARIOS_TEST.md` avec les comptes de test sur l'environnement de test, prendre une capture à chaque rupture (`captures/UX-nnn.png`), refaire les contrôles d'accessibilité (clavier, focus, contraste AA) et mettre à jour `AUDIT_UI_UX_BACK-OFFICE.md`.
