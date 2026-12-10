# Research: Back-office, finition (14k)

Recherche du 09/12/2026 (deux états des lieux du code, lecture du contrat). Format : décision, raison, alternatives.

## R-01 — Opérations des écrans et trous du contrat

- **Constat**. Toutes les opérations listées par la carte des écrans existent ; aucune n'exige la réauthentification
  aujourd'hui (le décorateur n'est posé que sur la redevance, les jours fermés et le compte d'envoi). Deux personnes :
  `requestDeskDebtWriteoff` (`DESK_DEBT_WRITEOFF`), `revokeKycVerification` (`KYC_REVOCATION`), `requestCashDeposit`
  (`CASH_DEPOSIT`), `waiveSeqGap` (`WAIVE_SEQ_GAP`), `importDeviceJournal` (`DEVICE_JOURNAL_IMPORT`) ; conditionnel
  pendant LIVE : `createFeeRule`, `replaceFeeRule` (`FEE_RULE_CHANGE`), `setEventPspSelection` (`EVENT_PSP_SELECTION`).
- **Trous**. Aucune lecture des administrateurs de la plateforme (création par `createPlatformAdmin` seulement ;
  `revokeRole` est sous `/operators/{operator_id}` et refuse le dernier `PLATFORM_ADMIN`) ; aucune liste des
  identifications ; aucune liste des dépôts d'espèces. `listUsers` rend `role_assignments` : OPE-13 est servable.
- **Décision**. Quatre opérations ajoutées (plan), droits confirmés par le porteur.
- **Alternatives**. Version réduite front seul (écartée par le porteur) ; retrait des écrans (écarté).

## R-02 — Composants de saisie

- **Constat**. Aucun combobox, panneau ni sélecteur de date partagés ; ~30 fichiers ont un `<select>` natif à classe
  locale ; `WriteDialog` est le seul dialogue partagé (piège de focus, Échap). Pile : shadcn copié sans Radix.
- **Décision**. `Combobox` (ARIA 1.2 combobox + listbox, recherche, états vide / erreur / chargement, jamais de repli
  libre), `SidePanel` (dialogue modal latéral, focus piégé, Échap, retour du focus), `DateField` (champ date natif
  enveloppé, libellés traduits) dans `src/components/ui`.
- **Alternatives**. Paquet de composants (Radix, Headless UI) : écarté par la pile (aucun paquet d'interface).

## R-03 — Écrans déjà servis ailleurs

- **Constat**. Relevés, rapprochement et soldes : onglets de `features/finance` ; recherche par téléphone et
  portefeuille : `features/search` ; bracelets : `features/media` ; révocation KYC : `features/kyc/kyc-panel`.
- **Décision**. Pages dédiées (entrées de menu propres aux maquettes) qui composent ces éléments ; aucune réécriture.

## R-04 — Codes d'audit

- **Constat**. Table `audit_log` (action `text`, object_type `text`). API : `AuditService.record`, union `AuditAction`
  (~146 membres, `apps/api/src/audit/audit.service.ts`) ; ~118 `objectType` littéraux, casse mixte ; au moins 15
  migrations font `INSERT INTO audit_log` avec des constantes.
- **Décision**. `scripts/gen-audit-codes.mjs` : union `AuditAction`, littéraux `objectType: '…'` de `apps/api/src`,
  constantes des `INSERT INTO audit_log` des migrations ; écrit `src/generated/audit-codes.ts` ; `--check` en test.
  Libellés traduits pour les codes connus, code brut sinon (« code inconnu » pour une ligne ancienne).
- **Alternatives**. Lecture au contrat (écartée au specify).

## R-05 — Catalogue des réglages

- **Constat**. `SETTINGS_CATALOG` exporté par `apps/api/src/configuration/settings-catalog.ts` ; le back-office n'importe
  rien de l'API ; ses tests lisent déjà `openapi.yaml` par chemin relatif.
- **Décision**. Copie typée dans `features/config/settings-catalog.ts` (clé, niveaux, nature, valeurs, défaut, plafond,
  valeur interdite en production, clés de libellé et d'aide) ; test qui charge le catalogue de l'API (import relatif via
  le transformeur swc du projet `server`, à défaut lecture du source) et compare champ par champ.

## R-06 — Langues

- **Constat**. `translate` retombe sur le français ; menu : `title_fr`/`title_en` dans `screen-map.json` (es, it, pt
  retombent sur le français) ; erreurs : `errors.generic` « Erreur {code} » pour un code inconnu ; chaînes serveur en dur
  (`app/layout.tsx`, `app/auth/reauth/done/route.ts`, `app/api/bff/[operation]/route.ts` TITLES).
- **Décision**. Libellés du menu par clés i18n (5 langues) ; un message par code `ProblemCode` du contrat (test de
  complétude contre `openapi.yaml`) ; chaînes serveur par la langue de la session ; glossaire `docs/i18n/glossaire.md` ;
  fin : dette vide, `REQUIRED` = en, es, it, pt.

## R-07 — Accessibilité

- **Décision**. `@axe-core/playwright`, version exacte, `npm audit`, licence MPL-2.0 vérifiée, entrée dans
  `docs/08-pile-logicielle.md` ; e2e qui ouvre chaque écran nouveau et échoue sur une violation critique ou sérieuse.
- **Chaîne d'approvisionnement** (DIRECTIVE_051, consultatif) : contrôles faits et consignés par le lot qui l'ajoute ;
  dépendance de développement seulement, absente de l'image de production.
