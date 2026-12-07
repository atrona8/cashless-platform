# Cas d'usage : mission back-office-mise-en-place-argent-01M984P6

> État : **plan finalisé le 07/12/2026, prévu, non implémenté, rien n'est codé** (mission 14f, mise en place, argent et écrans du prestataire). Décisions : 3 DM au specify (OPE-01, OPE-11, OPE-12), 6 au plan.
> Diagramme `/illustre` généré le 07/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (un libellé de participant trop long corrigé sur la séquence).

## Cas d'usage propres à cette mission

![Cas d'usage de la mise en place, de l'argent et des écrans du prestataire](diagrams/usecase-back-office-mise-en-place-argent.png)

Sources : [`usecase-back-office-mise-en-place-argent.excalidraw`](diagrams/usecase-back-office-mise-en-place-argent.excalidraw), [`usecase-back-office-mise-en-place-argent.svg`](diagrams/usecase-back-office-mise-en-place-argent.svg).

| Cas d'usage (prévu) | Acteurs | Règle | Opérations |
|---|---|---|---|
| Préparer l'événement (US1) | organisateur | commerçants et participations, points de vente et catalogue, codes d'enrôlement (affichage unique), personnel et rôles, lots de bracelets ; `202` affiché « en attente d'une seconde personne » (FR-018) | 26 opérations existantes ajoutées au relais |
| Agir sur l'argent (US2) | organisateur, prestataire | demande de lot, confirmation et export des versements, relevés, export comptable, détail d'anomalie ; montants de l'API seulement | `requestPayoutBatch`, `confirmPayout`, `exportPayoutBatch`, lectures déjà relayées |
| Fermer une session de caisse (US2) | superviseur | ferme une session **déjà comptée** au terminal ; écart rendu par l'API, aucun montant saisi (contradiction 1) | `closeCashSession` |
| Gérer les vendeurs (US3) | commerçant | création, statut, PIN (écriture seule, jamais relu) | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` |
| Régler événements et mode de l'app (US4) | prestataire | seules ses clés changées partent, jamais `status` ni une clé de l'organisateur ; mode de l'app au niveau du prestataire (contradiction 3), `NONE` seul en production | `updateEvent`, `createOperatorConfigVersion` (existantes) |
| Suivre le tableau de bord (US5) | prestataire | chiffres de l'API pour lui seul, autre prestataire refusé (`404`) | `getOperatorDashboard` (nouvelle) |
| Régler le compte d'envoi des e-mails (US6) | prestataire | mot de passe en écriture seule (« enregistré le … »), e-mail d'essai sans détail technique | `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail` (nouvelles) |
| Lire le grand livre de l'app (US7) | prestataire | lecture seule, partiel (pas de liaisons ni de comptes de l'app avant la mission H) | `getOperatorAppLedger` (nouvelle) |
| Décider la demande (COM-04, COM-05) | seconde personne | onglets, filtres et talon à deux signatures | `listApprovalRequests` et décisions (existantes) |

Écrans visés : 22 de la carte des écrans (21 « servi », OPE-12 « partiel », ORG-12 « partiel » faute de code d'activation).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (mise en place de l'événement, argent, vendeurs) ; les trois écrans nouveaux du prestataire ouvrent le sous-domaine « Pilotage du prestataire ». Aucun domaine nouveau côté organisateur, superviseur et commerçant.

## Nécessaire pour cette mission ? Oui : huit cas d'usage nouveaux au back-office, dont trois écrans qui demandent des routes nouvelles de l'API ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui pour le plan ; à recaler à la revue (écrans réellement livrés, écarts) ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
