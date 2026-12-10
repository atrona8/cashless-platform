# Notes d'architecture : mission back-office-finition-01M9DCFY

> État : **implémentée, 19 lots approuvés le 09/12/2026, acceptée le 10/12/2026 après revue post-fusion, consolidée sur `feat/back-office-finition`, PR #52 vers main ouverte, non mergée dans main** ; revue post-fusion : `mission-review-report.md`. **ADR-330** et **OP-N297 à N299** écrits par le lot du contrat (WP02) ; l'ADR et le point ouvert du plafond du relais (SUP-04) restent **à écrire à la consolidation**. Recalé sur le code le 09/12/2026.

## Composant(s) introduit(s) ou modifié(s) par cette mission
- Aucun conteneur nouveau, aucune table nouvelle. **Migration `0115_backoffice_finition.sql` réalisée** : une seule fonction `revoke_platform_admin` (SECURITY DEFINER, verrou `FOR UPDATE` sur toutes les attributions et personnes `PLATFORM_ADMIN` actives avant le compte, codes `CL001`, `CL071` à `CL074`, audit sans donnée personnelle) ; `EXECUTE` accordé par `post-roles.sql` § 21 (aucun nom de rôle dans la migration). La liste n'a pas de fonction (lectures déjà permises par les politiques de la plateforme). Le garde-fou « jamais zéro administrateur » existait (`role_assignment_guard`, 0003) mais sans verrou : deux retraits concurrents pouvaient tous deux réussir.
- API (chemins réels) : `identity/users/platform-admins.list.controller.ts` et `platform-admins.service.ts` (`listPlatformAdmins`, `revokePlatformAdmin` : `@RequireRecentAuth`, `Idempotency-Key` de portée `plt:`), `kyc/kyc-list.controller.ts` et `kyc-list.service.ts` (`listKycVerifications`), `cash-sessions/cash-deposit-list.controller.ts` et `cash-deposit-list.service.ts` (`listCashDeposits`).
- Back-office (Next.js 15) : composants partagés `combobox` (options non montées tant que la liste est fermée, 100 premiers résultats filtrés avec « affiner la recherche »), `side-panel`, `date-field` écrits dans le projet ; dossiers d'écrans nouveaux `superadmins`, `desk-debt`, `operator-admins`, `fee-rules`, `identity-checks`, `cash-deposits`, `psp-selection`, `customer-wallet`, `audit` et actions de terminal dans `devices` (SUP-04, `supervisor-actions.tsx`) ; générateur `scripts/gen-audit-codes.mjs` ; copie du catalogue des réglages (`config/settings-catalog.ts`) ; glossaire `docs/i18n/glossaire.md` ; messages par fonctionnalité en fr, en, es, it, pt.
- Dépendance de développement unique : `@axe-core/playwright` **4.14.1 installée** (version exacte, `npm audit` inchangé, MPL-2.0, aucun script d'installation, absente de l'image de production), utilisée par `e2e/a11y/` seulement ; `docs/08-pile-logicielle.md` § 10 à jour.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Quatre opérations ajoutées au contrat (`listPlatformAdmins`, `revokePlatformAdmin` avec réauthentification, `listKycVerifications`, `listCashDeposits`), DM `01M9DD8DCXEVPTDNM68BQWG8GN` | PLT-10, OPE-15/ORG-21 et ORG-23 n'ont aucune lecture | version réduite front seul, écartée par le porteur |
| `@axe-core/playwright` en dépendance de développement, DM `01M9DDQSB634H728VW9ED8KWXX` | couverture du contrôle d'accessibilité (NFR-003) | tests clavier seuls, écartés |
| Composants partagés écrits dans le projet (R-02) | pile sans paquet d'interface (`docs/08-pile-logicielle.md`) | Radix, Headless UI |
| Pages dédiées qui réutilisent les composants existants (R-03) | pas de réécriture de la finance, de la recherche, du KYC | déplacer les onglets |
| Listes d'audit générées du code (union `AuditAction`, littéraux `objectType`, `INSERT INTO audit_log` du SQL), test d'écart (R-04) | aucune lecture au contrat, front seul | lecture ajoutée au contrat |
| Copie du catalogue des réglages comparée au catalogue de l'API par un test (R-05) | le back-office n'importe rien de l'API | exposer le catalogue au contrat |
| Traductions es, it, pt par agents, relecture d'un agent distinct, glossaire commun ; relecture native en point ouvert (C-007) | volume (~1 900 clés × 3) | traducteur humain avant la fin |
| Configurations de paiement distinguées par les champs existants seulement | aucun libellé ajouté au contrat | libellé libre |
| **Non prévue au plan** : plafond du corps JSON du relais relevé à 256 Kio pour la seule opération `importDeviceJournal` (`MAX_JOURNAL_IMPORT_BYTES`, `JOURNAL_MAX_BYTES` ; les autres opérations restent à 16 Kio) | le journal exporté d'un terminal dépasse 16 Kio ; décision du porteur du 09/12/2026 | import par flux ou dépôt direct (hors périmètre) |

## Écart de sécurité soumis et accepté au plan (règle 1) : ADR-330, OP-N297
Les quatre opérations ajoutées **élargissent ce que deux rôles peuvent lire** (identifications des clients, dépôts d'espèces) et ajoutent un retrait mieux gardé que `revokeRole` (renforcement : réauthentification). Droits confirmés par le porteur le 09/12/2026 : `PLATFORM_ADMIN` seul pour les deux opérations de la plateforme ; `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` (`event_id` obligatoire) pour les identifications, sans aucun champ de plus que `KycVerification` (quatre derniers caractères de la pièce) ; `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` pour les dépôts de leur portée ; 404 hors portée ; superviseur, caissier et plateforme exclus des identifications. Dette nommée par le lot du contrat (WP02) : OP-N297, ADR-330, tests de borne (base de stabilité, isolement, `x-roles`) ; report dans `PROMPTS-A-ENVOYER.md` et `PRD.md` à faire à la consolidation (règle 3). Garde-fous : dernier administrateur vérifié et retrait écrit dans une même transaction avec verrou, balayages d'isolement étendus, matrice `x-roles`.

## Écart de sécurité non prévu au plan : plafond du relais de l'import du journal (règle 1)
Relevé de 16 Kio à 256 Kio pour la seule opération `importDeviceJournal` (SUP-04) : un contrôle de taille est desserré (risque : déni de service par des corps plus gros sur le relais ; les autres opérations ne changent pas). Soumis au porteur avant le code, accepté le 09/12/2026, consigne passée à WP09, test de non-élargissement. **À consigner à la consolidation** (règle 3) : ADR, point ouvert (condition de levée : import par flux ou dépôt direct), report dans `PRD.md` et `PROMPTS-A-ENVOYER.md`. Fichier à faire relire : `server/bff/operations.ts` et `server/bff/validate.ts`.

## Écarts plan / implémentation relevés à la revue (09/12/2026)
1. **Migration `0115`** : « seulement si nécessaire » au plan, réalisée (retrait sous verrou).
2. **ADR-330** au lieu de « ADR-329 et suivants » (ADR-329 déjà pris) ; OP-N297 à N299.
3. **Chemins de l'API** différents de ceux du plan (voir ci-dessus) ; `tools/contract-stability/x-roles/roles.json` cite pour `listKycVerifications` et `listCashDeposits` des fichiers sources faux (`kyc/kyc-verifications.controller.ts`, `approvals/cash-deposits.controller.ts`) : à corriger à la consolidation.
4. **Plafond du relais à 256 Kio** (SUP-04) : écart de sécurité non prévu, accepté (ci-dessus).
5. **`limit` hors plage** des listes nouvelles : 400 (usage du dépôt) alors que le contrat dit 422 pour un filtre invalide : à trancher.
6. **Devise du plafond de remboursement en espèces** (WP12) : aucune source au contrat, montant en unités mineures de la devise de chaque événement : point ouvert à écrire à la consolidation.
7. **WP20 ajouté hors runtime** (cohérence écrans et règles de l'API), corrections après la consolidation.
8. **Dette de traduction** : `scripts/i18n-dette.json` encore présent dans la lane `s` ; sa suppression et le passage des cinq langues en obligatoire se font à la consolidation. Traductions es, it, pt sans relecture native (OP-N298, reportée à la mission de recette).
9. **Accessibilité** : les dialogues `create-admin-dialog.tsx` et `revoke-admin-dialog.tsx` (WP05) n'ont pas de piège de focus (à reprendre) ; `app/auth/reauth/done/route.ts` pose un attribut `style` sur `<body>` (antérieur au lot, contraire à la règle CSP).
10. **Saisie à la main du numéro manquant** (SUP-04) par le superviseur : gardée par le porteur, limite fonctionnelle à consigner au rapport de mission.

## Fichiers à faire relire par une personne (règle 4)
- `packages/ledger-sql/migrations/0115_backoffice_finition.sql` (SECURITY DEFINER sur les droits d'administration de la plateforme), `packages/ledger-sql/post-roles.sql` § 21, `tests_14k_rights.sql`, `apps/api/src/identity/users/platform-admins.service.ts`.
- `kyc-list.service.ts`, `cash-deposit-list.service.ts` et leurs contrôleurs ; `tools/contract-stability/contract-baseline.json` et `x-roles/roles.json` ; `apps/back-office/src/server/bff/operations.ts` (OP-N299).
- Plafond du relais de l'import du journal (SUP-04) ; portée de `grantRole` dans `operator-admins-screen.tsx` ; `features/identity-checks/*` et `features/cash-deposits/amount.ts` ; `create-admin-dialog.tsx`, `revoke-admin-dialog.tsx`, `kyc-form.tsx`, `email-settings-form.tsx` ; `app/api/bff/[operation]/route.ts`, `app/auth/reauth/done/route.ts`.
- Traductions es, it, pt par un locuteur (messages juridiques et financiers) ; glossaire n° 31 et 32.

## Lien avec la synthèse globale
## Après la revue post-fusion (10/12/2026)

- `listKycVerifications` : `revoked_reason` (texte libre) rendu à `OPERATOR_ADMIN` seul, `null` pour `ORGANIZER_ADMIN`
  (décision du porteur, renforcement consigné dans ADR-330 et OP-N297).
- Dialogues modaux du back-office : hook commun `components/ui/use-modal-focus.ts` (focus piégé, Échap, focus rendu),
  appliqué aux dialogues de PLT-10.
- OP-N302 : règles de l'API recopiées par l'écran (WP20) sans test de dérive.
- Essais humains SC-003 et SC-004 reportés à la recette (mission 13).

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » (ligne de la mission 14k).

## Nécessaire pour cette mission ? Oui : trace l'écart au « front seul », la migration 0115, la dépendance nouvelle, les droits des quatre opérations et l'écart du plafond du relais.
## Complet ? Oui, recalé après la revue (09/12/2026) ; vue C4 non redessinée (aucun conteneur nouveau) ; ADR et point ouvert du plafond du relais et du plafond de devise à écrire à la consolidation. Proposition de l'Agent, questions posées au porteur, réponse en attente.
## Validé par : agent (proposition), à confirmer par le porteur
