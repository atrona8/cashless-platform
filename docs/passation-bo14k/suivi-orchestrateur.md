# Suivi de l'orchestrateur (mission 14k) — à traiter avant ou pendant la consolidation

Fichier de l'orchestrateur (sur `feat/back-office-finition` seulement, jamais dans une lane).

## Reprises après approbation (relecture courte distincte, puis approbation sans `--force`)

**État au 09/12, 19 h : reprises 1 à 4 commitées** (lane a e52c538e9, lane n 443064244, lane l aa27f92aa, lane o
184e5286f). WP13 repris dans la lane m à partir du travail non commité laissé à 15 h 54.

1. **WP01** `src/components/ui/date-field.tsx` : prop `disabled?: boolean` passée à l'`Input` (constat de la relecture de WP14).
   **WP14** `src/features/event-settings/field-view.tsx` l. 141 : `disabled={disabled}` sur le `DateField` (une ligne).
2. **WP01** `src/components/ui/combobox.tsx` : ne pas monter les options tant que la liste est fermée ; rendu limité
   aux 100 premiers résultats filtrés avec « affiner la recherche » (NFR-002 tenu de justesse : 450 options, ~150 ms par
   frappe en jsdom ; tests à 30 s de délai). Puis retirer les `jest.setTimeout(30000)` ajoutés par WP14 si possible.
3. **WP14** clé inutilisée `filter.other` de `features/closed-days` (cinq langues) à retirer.
4. **WP12** `test/ui/field-inventory/wp12.json` : libellé « catalogue des réglages (devise) » du champ montant à corriger.

## À la consolidation (orchestrateur)

- Supprimer `apps/back-office/scripts/i18n-dette.json` (après WP16 à WP18) et vérifier `i18n:status` sans dette.
- `CLAUDE.md` : remplacer la ligne « Tout texte nouveau du back-office… » par la phrase de WP01 (dette `"*"`, entrée soldée
  signalée et non bloquante, seul WP01 écrit la dette, suppression à la consolidation).
- `PRD.md` et `PROMPTS-A-ENVOYER.md` : report d'ADR-330 et OP-N297 à N299 (règle 3) ; OP-N298 (relecture native) vers
  la mission de recette.
- `docs/POINTS_OUVERTS.md` : point ouvert « devise du plafond de remboursement en espèces au niveau prestataire : aucune
  source au contrat ; montant saisi en unités mineures de la devise de chaque événement ; lever par un champ de devise
  au contrat ou une règle explicite » (WP12).
- Commentaire de `operations.ts` : « treize » → « douze » opérations existantes relayées (relecture de WP02).

## Décisions du porteur (09/12/2026)

- **SUP-04** : plafond du relais relevé pour la seule opération d'import du journal (256 Kio, consigne passée à WP09 ;
  test de non-élargissement). Écart qui affaiblit un contrôle → à la consolidation : ADR + point ouvert (risque : déni
  de service sur le relais ; condition de levée : import par flux ou dépôt direct), report PRD/PROMPTS (règle 3).
- **Devise du plafond de remboursement** : point ouvert tel quel (voir ci-dessus).
- **Docs 03/05/09** : jugement « non nécessaires » validé ; à réévaluer au jalon post-relecture.

## Constats mineurs des relectures (à solder en WP13 ou à la consolidation)

- WP10 : `psp-selection.tsx` force `GET_SELECTIONS`/`SET_SELECTION` par `as BffOperationId` (absents de `types.ts`).
- WP10 : configurations ACTIVE lues sur la première page seulement de `useCursorList`.

## Fichiers à faire relire par une personne (règle 4)

- WP03 : `packages/ledger-sql/migrations/0115_backoffice_finition.sql` (`revoke_platform_admin`, SECURITY DEFINER),
  `post-roles.sql` § 21, `tests/tests_14k_rights.sql`, `apps/api/src/identity/users/platform-admins.service.ts`.
- WP06 : portée de `grantRole` dans `features/operator-admins/operator-admins-screen.tsx`.
- WP09 : plafond du relais propre à l'import du journal (256 Kio).

## Ajouts du 09/12 (après-midi)

- `src/lib/api/types.ts` (`BffOperationId`) modifié hors lot par WP05, WP06, WP09 (et WP10 par transtypage) : conflits
  probables à la consolidation ; garder l'union de toutes les lignes, puis retirer les `as BffOperationId` de WP10.
- `tools/contract-stability/x-roles/roles.json` : sources fausses pour `listKycVerifications`
  (`kyc/kyc-verifications.controller.ts`) et `listCashDeposits` (`approvals/cash-deposits.controller.ts`) ; vrais
  fichiers : `apps/api/src/kyc/kyc-list.controller.ts`, `apps/api/src/cash-sessions/cash-deposit-list.controller.ts`.
- WP04 : `limit` hors plage → 400 (usage du dépôt) alors que le contrat dit 422 pour un filtre invalide : à trancher.
- WP09 : numéro manquant saisi à la main par le superviseur (aucune lecture ouverte) : question posée au porteur.
- À faire relire par une personne : WP04 `kyc-list.service.ts`, `cash-deposit-list.service.ts` et leurs contrôleurs ;
  WP05 `create-admin-dialog.tsx`, `revoke-admin-dialog.tsx` ; WP15 `kyc-form.tsx`, `email-settings-form.tsx`.
- WP05 (approuvé) : `create-admin-dialog.tsx` et `revoke-admin-dialog.tsx` sans piège de focus (dialogues dédiés au
  lieu de `WriteDialog`) : à reprendre en WP19 (accessibilité).

## Décisions du porteur (09/12/2026, fin d'après-midi)

- **WP09** : saisie à la main du numéro manquant par le superviseur, gardée (aucun droit élargi) ; limite fonctionnelle
  à consigner au rapport de mission.
- **WP20 ajouté** (hors runtime, voir `wp20-coherence-droits.md`) : chercher dans tous les écrans les actions proposées
  que l'API refusera (règles plus fines que `x-roles`), les identifiants bruts à la place des noms, les refus mal
  expliqués, et les corriger. Audit maintenant, corrections après consolidation, relecture distincte. Report à faire
  dans `PRD.md` (section 14k) et à la clôture.
- WP07 (approuvé) : à faire relire par une personne `features/identity-checks/*` (données d'identité) et
  `features/cash-deposits/amount.ts` (conversion de montant) ; 409 de révocation au message générique, confié à WP13.

## WP13 (approuvé le 09/12 au soir)

- `app/auth/reauth/done/route.ts:27` : attribut `style` sur `<body>` (antérieur au lot), contraire à la règle CSP : à
  retirer en WP19 ou à la consolidation.
- `test/ui/errors/problem-codes.test.ts` : le test « peut échouer » est faible (le test principal échoue bien).
- À faire relire par une personne : `app/api/bff/[operation]/route.ts`, `app/auth/reauth/done/route.ts` ; traductions
  es, it, pt par un locuteur (messages juridiques et financiers).

## Traductions (WP16 à WP18, 09/12 au soir)

- `features/staff/messages.*.json` (52 clés) n'est dans les owned_files d'aucun lot de traduction : es, it, pt restent en
  dette sur ce dossier. À traduire par l'orchestrateur avant de supprimer `i18n-dette.json` à la consolidation.
- À faire relire par des locuteurs : es (fianza, contracargo, derechos de puesto), it (stralcio, chargeback, normativa,
  cauzione), pt-PT (taxa de utilização, estorno, fundo comum, acesso local, operação técnica) ; glossaire n° 31-32
  (OP-N298).
- WP16 approuvé. À corriger à la consolidation : `contracts/messages.es.json` `feeMode.INVOICED` « Facturado » →
  « Facturada » (vérifier les autres `feeMode.*`) ; es antérieurs au lot : `royalty` « regalía »/« proveedor » →
  « canon »/« prestador », `desk-debt` « deuda de la caja »/« prestatario » → « deuda de la taquilla »/« prestador ».
- WP17 approuvé. À corriger à la consolidation : `audit` `action.MEDIA_CLAIM_BLOCKED` → « Rivendicazione del supporto
  bloccata » ; `finance` `cash.anomalyLink` → « Visualizza le anomalie » ; `royalty` `title.platform` « Royalty » →
  « Canone » ; registre it : boutons à l'impératif « tu » tolérés (usage courant), phrases en Lei (`closed-days`/`config`
  `empty.noCountry`, `invalid.weekday`) ; trancher dans le glossaire.
- WP18 approuvé. À corriger à la consolidation : `approvals` `stub.you` « Você » (brésilianisme) → forme en 3e personne ;
  `superadmins` `revoke.forbidden` « você mesmo » idem ; `audit` « acesso local » (passerelle) → « gateway local », à
  ajouter au glossaire (aussi `approvals` `effect.FORCE_CENTRAL_AUTHORITY`) ; « operação técnica » → « operações »
  (facultatif).

## WP19 (approuvé le 09/12 au soir) — 19 lots sur 19 approuvés

- axe : 15 écrans, 0 violation critical/serious ; NFR-002 : p95 308 ms (personnes), 389 ms (événements).
- Écarts hors lot : `audit/audit-detail.tsx:58` `bg-line` → `bg-sunk` (contraste) ; 10 entrées ajoutées à `wp14.json` et
  `wp15.json`. Mineurs : audit avec panneau vérifié seulement en compte prestataire (démo) ; `coverage.test.ts` compte
  par fichier (une entrée périmée peut en masquer une manquante) ; justification générique de `merchants.fields`/`name`.
- `staff/messages.{es,it,pt}.json` déjà complets dans la lane s : le point « dette staff » ci-dessus est levé.

## Décisions du porteur (09/12/2026, soir)

- Documentation post-review : nécessité Oui (03 non nécessaire), complétude Oui avec restes notés.
- **`limit` hors plage** (`listKycVerifications`, `listCashDeposits`) : garder 400 dans l'API, aligner la description du
  contrat (`openapi.yaml`, rétrocompatible, sans changer le code) à la consolidation.
- Audit pré-conclusion : `back-office-langues-listes-01M9AXB9` et `resolutions-anomalies-argent-01M8ERKA` absentes de
  `spec-index.json` et `docs-state.json` (écart antérieur) : à rattraper à l'audit périodique.

## Consolidation (09/12 au soir)

- Consolidée (`153f471`, 4 essais : lane g puis m à s chaînées, comptes rendus de relecture rétablis dans la lane s).
- Fusionnés dans feat : dette documentée (ADR-331, OP-N300, OP-N301, reports), corrections (dette i18n supprimée,
  `roles.json`, `limit` 400 au contrat, `style` retiré, traductions), WP20 (approuvé par relecture distincte).
- WP20, constats mineurs restants : droits à versement paginés (bénéficiaire hors page → bouton désactivé) ;
  `lotGate` sous-estime les rôles d'un lot sous filtre de statut (l'API refuse) ; historique des attributions retirées
  non affiché ; 15 lignes « API » de `approvals/action-roles.ts` sans test de dérive contre `apps/api`.
- À faire relire par une personne (WP20) : `approvals/action-roles.ts`, `payouts/payout-roles.ts`,
  `staff/role-scope.ts`, `media/action-statuses.ts`, `config/settings-catalog.ts`.
- Mission 14m cadrée (`2e1ea30b8`).

## CI de la PR #52 (10/12/2026)

- Échec pgTAP sur GitHub (exécutions 48405149807 et 48405189013), deux causes :
  1. `revoke_platform_admin` (0115) déclarée `SET search_path = public` sans `pg_temp` en dernier (OP-N59) : détectée par
     `tests_definer_search_path.sql` (3 tests) et `tests_definer_trigger_writers.sql` (test 23). Corrigée en
     `SET search_path = public, pg_temp` (renforce la sécurité : consigné ici, pas d'ADR). Migration non encore dans
     `main`, modifiée en place.
  2. `tests_14k_rights.sql` test 5 : l'inventaire attendait `cashless_bo_app`, rôle créé seulement par le Jest du
     back-office sur la base de développement partagée (leçon n° 1 de la CI locale). Retiré de la liste attendue,
     comme dans `tests_9b_rights.sql`.
- Les relecteurs des lots ont validé pgTAP sur la base partagée : le défaut 2 y était invisible, le défaut 1 aurait dû
  être vu (suite `tests_definer_search_path.sql` non relancée par WP03).
- CI du 10/12 (run 48448395830) : 6 tests Jest de garde ignoraient les ajouts de la 14k (jamais exécutés avant : la CI
  s'arrêtait à pgTAP) : `media-isolation` et `topup-isolation` (motif de chemin qui attrape les 4 opérations ;
  `MISSION_14K_CONTRACT_OPERATIONS`), `consignation.spec.ts` (OP-N300 à N302 ; contrôleur de PLT-10 dans la liste
  OP-N277). Instabilités hors 14k : `tests_offline_snapshot_source_no_stats.sql` (délai de 15 s dépassé une fois),
  `apps/gateway/test/queue/drain.spec.ts` (« deadlock detected » dans le test des deux instances, run 48448385864 ;
  vert sur l'exécution jumelle) : à surveiller, possible interblocage réel de `DrainService.markSent`.
