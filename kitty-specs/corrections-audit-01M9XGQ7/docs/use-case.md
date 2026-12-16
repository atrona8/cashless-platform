# Cas d'usage — mission corrections-audit-01M9XGQ7 (mission AU)

> État : **implémenté, revu (19 lots approuvés le 16/12/2026), non fusionné** (code dans les lanes `a` à `r`, mission ni acceptée ni consolidée). Diagramme `/illustre` regénéré le 16/12/2026 (bandeau « Implémenté, revu, non fusionné »), police sans-serif, relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage de la mission AU](diagrams/usecase-corrections-audit.png)

| Acteur | Cas d'usage | Exigences |
|---|---|---|
| Admins plateforme, prestataire, organisateur, commerçant | Inviter, retirer leurs administrateurs, renvoyer une invitation (commerçant : trois opérations dédiées, ADR-380) | FR-001 à FR-003 |
| Tous les rôles | Trouver une tâche en 2 clics (menu en 7 thèmes, un accueil, un endroit par réglage) | FR-004, FR-005, FR-006, NFR-001 |
| Admin prestataire, admin organisateur | Régler le plafond hors ligne, la politique hors ligne | FR-007 |
| Admins plateforme, prestataire, organisateur | Modifier une fiche | FR-012 |
| Admin plateforme | Gérer les règles de redevance et les modèles de téléphone | FR-014, FR-017 |
| Admin prestataire | Gérer les correspondances comptables, les travaux de clé, le justificatif du versement, le grand livre de l'app | FR-009, FR-010, FR-015, FR-018 |
| Admin organisateur, superviseur | Suivre la clôture (terminaux à remonter) et le terrain (lots, import de journal, détails) | FR-008, FR-016, FR-019, FR-020 |
| Admin organisateur | Lire les vendeurs de ses commerçants internes (droit ajouté, ADR-377) | FR-021 |

## Réalisé : écarts plan / implémentation

- **MCH-08** : le `MERCHANT_ADMIN` gère les administrateurs de son commerçant par trois opérations ajoutées au contrat
  (`inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin`, ADR-380, OP-N351) ; le plan disait
  « aucune opération ajoutée ». Un commerçant interne répond `404` (définition d'« interne » : OP-N352).
- **Fiche de la personne** : champ `kc_sync_pending` ajouté à `StaffUser` (ADR-381, question A8), non prévu au plan.
- **Dette** : `grantRole` donne encore `MERCHANT_ADMIN` sur un commerçant interne (ADR-382, OP-N352).
- **NFR-001** : les caisses du superviseur (SUP-09, CU-19) restent à 3 clics (OP-N353, dette acceptée).
- **Scénarios** : passage final du 16/12/2026, 45 tests : 44 passés, 1 `fixme` (CU-24, mission G), 0 échec ; banc avec
  activité réelle (`tools/audit-ui/seed-activite.ts`). Partiels : CU-16 (calendrier, mission F), CU-21 (grand livre de
  l'app en lecture seule, mission H), CU-28 (ISSUANCE_COVERAGE_GAP, partiel accepté par le porteur le 16/12/2026),
  et limites de CU-10, CU-13, CU-14, CU-29, CU-31.

Hors du périmètre : écran dédié de la liste noire (Q-C), autorité de débit (Q-E), guichet au back-office (Q-G).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Administrer le back-office » et « Gérer le personnel et les
droits ».

## Nécessaire pour cette mission ? Oui : la mission rend faisables des cas d'usage bloqués ou introuvables pour cinq rôles.
## Complet ? Oui, recalé sur le code livré (16/12/2026) ; proposition de l'Agent, en attente du porteur.
## Validé par : plan confirmé par le porteur le 15/12/2026 ; recalage post-revue proposé par l'Agent le 16/12/2026, en attente du porteur
