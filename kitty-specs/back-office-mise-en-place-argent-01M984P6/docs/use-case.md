# Cas d'usage : mission back-office-mise-en-place-argent-01M984P6

> État : **implémentée, revue terminée (13 lots approuvés le 07/12/2026), acceptation et fusion à venir, non mergée** (mission 14f, mise en place, argent et écrans du prestataire). Recalé le 07/12/2026 sur le code de la lane m (toutes les lanes fusionnées). Décisions : 3 DM au specify (OPE-01, OPE-11, OPE-12), 6 au plan, et la décision du porteur du 07/12/2026 sur la garde de réauthentification côté API (ADR-321).
> Diagramme `/illustre` régénéré le 07/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) (pastille « Implémenté », notes recalées, trois notes raccourcies après un débordement) et relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage de la mise en place, de l'argent et des écrans du prestataire](diagrams/usecase-back-office-mise-en-place-argent.png)

Sources : [`usecase-back-office-mise-en-place-argent.excalidraw`](diagrams/usecase-back-office-mise-en-place-argent.excalidraw), [`usecase-back-office-mise-en-place-argent.svg`](diagrams/usecase-back-office-mise-en-place-argent.svg).

| Cas d'usage (réalisé) | Acteurs | Règle | Opérations |
|---|---|---|---|
| Préparer l'événement (US1) | organisateur | commerçants et participations, points de vente et catalogue, codes d'enrôlement (affichage unique), personnel et rôles, lots de bracelets ; `202` affiché « en attente d'une seconde personne » (FR-018) | 26 opérations existantes ajoutées au relais (ORG-06 à ORG-13, ORG-16 servis ; ORG-12 partiel : pas de code d'activation, mission E) |
| Agir sur l'argent (US2) | organisateur, prestataire | demande de lot, confirmation et export des versements, relevés, export comptable, détail d'anomalie ; montants de l'API seulement | `requestPayoutBatch`, `confirmPayout`, `exportPayoutBatch`, lectures déjà relayées |
| Fermer une session de caisse (US2) | superviseur | ferme une session **déjà comptée** au terminal ; écart rendu par l'API, aucun montant saisi (contradiction 1) | `closeCashSession` |
| Gérer les vendeurs (US3) | commerçant | création, statut, PIN (écriture seule, jamais relu) | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` |
| Régler événements et mode de l'app (US4) | prestataire | seules ses clés changées partent, jamais `status` ni une clé de l'organisateur ; mode de l'app au niveau du prestataire (contradiction 3), `NONE` seul en production | `updateEvent`, `createOperatorConfigVersion` (existantes) |
| Suivre le tableau de bord (US5) | prestataire | chiffres de l'API pour lui seul, autre prestataire refusé (`404`) | `getOperatorDashboard` (nouvelle) |
| Régler le compte d'envoi des e-mails (US6) | prestataire | mot de passe en écriture seule (« enregistré le … »), e-mail d'essai sans détail technique | `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail` (nouvelles) ; réauthentification récente exigée aussi par l'API (`401 REAUTH_REQUIRED`) |
| Lire le grand livre de l'app (US7) | prestataire | lecture seule, partiel (pas de liaisons ni de comptes de l'app avant la mission H) | `getOperatorAppLedger` (nouvelle) ; OPE-12 partiel |
| Décider la demande (COM-04, COM-05) | seconde personne | onglets, filtres et talon à deux signatures | `listApprovalRequests` et décisions (existantes) ; COM-04 sans colonne Montant, filtres demandeur et événement limités aux pages chargées, COM-05 sans blocs « conditions » ni « ce qui se passera » (absents du contrat, OP-N282) |

Écrans visés : 22 de la carte des écrans. **Livré : 20 « servi », ORG-12 et OPE-12 « partiel »** (et non 21 + 1 + 1 comme écrit au plan). OPE-11 est « servi » mais limité à l'onglet E-mails (OP-N273).

## Réalisé : écarts entre le plan et l'implémentation

| # | Plan | Implémentation | Sécurité |
|---|---|---|---|
| 1 | Réauthentification récente exigée par le relais seul | **Aussi par l'API** sur `setOperatorEmailSettings` et `sendOperatorTestEmail` (`RecentAuthGuard`, `auth_time` du jeton d'accès, 300 s, `401 REAUTH_REQUIRED`) ; le relais garde la session sur ce 401 ; `REAUTH_REQUIRED` ajouté au contrat (ADR-321) | renforce |
| 2 | Écrans : 21 servis, OPE-12 partiel | 20 servis ; ORG-12 et OPE-12 partiels ; restes d'écrans nommés (ORG-06, ORG-07, ORG-18, COM-04, COM-05, OPE-06, OPE-11) (OP-N273, N274, N282) | neutre |
| 3 | Alertes et indicateurs du tableau de bord | Indicateurs approchés : `topups_today` sans annulations ni remboursements PSP, `to_validate` sur tous les événements, `by_event` limité à 500 sans signal (OP-N283, ADR-325) | neutre |
| 4 | Garde anti-SSRF de l'essai | Livrée mais incomplète : ni SIIT `::ffff:0:a.b.c.d`, ni `64:ff9b:1::/48`, ni `fec0::/10` ; limite de 5 essais en mémoire du processus (OP-N275, N278, ADR-323) | affaiblit (accepté, consigné) |
| 5 | Service `mail.smtp` | Jamais essayé contre un vrai serveur ; hors `PRODUCTION_ENABLED_SERVICES` ; réglages `SMTP_KEYRING`, `SMTP_ACTIVE_KID`, `MAIL_SMTP_REAL` (OP-N279, bloque la production) | neutre |
| 6 | Écritures du personnel | Gardées par le relais seul (`createUser`, `grantRole`, `setVendorPin`, `createDeviceEnrollmentCode`…) (OP-N277) | affaiblit (accepté, consigné) |
| 7 | `customer_app_mode` | Valeur inconnue en production refusée par `catalog.enum` et non par `APP_MODE_NOT_ALLOWED_IN_PRODUCTION` ; violations portées par `rule` (OP-N272, ADR-324) | neutre |
| 8 | Captures de relecture | Écrites, non produites (API partagée, accord du porteur) ; aucun compte commerçant de démonstration (OP-N281) | neutre |
| 9 | `auth_time` du flux navigateur | **Vérifié en vrai** le 07/12/2026 par l'orchestrateur (`tools/keycloak/verifier-auth-time.sh presta.demo`, présent dans les jetons d'identité et d'accès, rafraîchi par `prompt=login`) ; reste à prouver : l'enregistrement du compte d'envoi par le back-office (OP-N285, à lever après la fusion) | neutre |

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (mise en place de l'événement, argent, vendeurs) ; les trois écrans nouveaux du prestataire ouvrent le sous-domaine « Pilotage du prestataire ». Aucun domaine nouveau côté organisateur, superviseur et commerçant.

## Nécessaire pour cette mission ? Oui : huit cas d'usage livrés au back-office, dont trois écrans qui demandent des routes nouvelles de l'API ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui, recalé sur l'implémentation (07/12/2026, après la revue : 20 écrans servis, 2 partiels, 9 écarts listés) ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
