# Cas d'usage : mission back-office-finition-01M9DCFY

> État : **implémentée, relue, 19 lots sur 19 approuvés le 09/12/2026 ; acceptée le 10/12/2026 après revue post-fusion, consolidée sur `feat/back-office-finition`, PR #52 vers main ouverte, non mergée dans main**. Mission 14k (spec `f2832d3e8`, spec amendée `62744be82`, plan `069f77b65`, artefacts `24ccd69a6`) ; elle absorbe l'ancienne 14l. Six décisions du porteur (Decision Moments) : 4 au specify, 2 au plan. **Écart au « front seul » décidé au plan** : quatre opérations ajoutées au contrat (ADR-330, OP-N297 à N299). Recalé sur le code de la lane `s` le 09/12/2026.

## Cas d'usage propres à cette mission

![Cas d'usage de la finition du back-office](diagrams/usecase-back-office-finition.png)

Sources : [`usecase-back-office-finition.excalidraw`](diagrams/usecase-back-office-finition.excalidraw), [`.svg`](diagrams/usecase-back-office-finition.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteurs | Règle prévue | Opérations |
|---|---|---|---|
| Gérer les administrateurs de la plateforme (US1, PLT-10) | administrateur de la plateforme | **livré** : liste des personnes au rôle, attribution depuis une liste de personnes, retrait après réauthentification (dialogue dédié) ; jamais soi-même ni le dernier administrateur (403 de l'API affiché tel quel ; refus et écriture sous verrou en base, fonction `revoke_platform_admin`, migration 0115) | `listPlatformAdmins` et `revokePlatformAdmin` (**ajoutées**), `createPlatformAdmin` |
| Abandonner une dette du guichet (US1, PLT-11) | administrateur de la plateforme | demande d'abandon à deux personnes si le contrat l'exige, écran qui affiche le 202 | `requestDeskDebtWriteoff` |
| Gérer personnel et règles de frais (US1, OPE-13, OPE-17) | administrateur du prestataire | rôles d'administrateur et de personnalisation attribués à une personne choisie dans une liste ; règle de frais créée ou remplacée, jamais modifiée en place (202 pendant LIVE) | `listUsers`, `createFeeRule`, `replaceFeeRule` |
| Lister et révoquer les identifications (US1, OPE-15, ORG-21) | administrateur du prestataire (son prestataire), de l'organisateur (`event_id` obligatoire) | quatre derniers caractères de la pièce seulement ; révocation à deux personnes avec motif | `listKycVerifications` (**ajoutée**), `revokeKycVerification` |
| Rapprocher les relevés (US1, OPE-16, ORG-22) | administrateur du prestataire ou de l'organisateur | import d'un relevé, lignes, rapprochement avec une écriture, soldes restants ; pages dédiées qui réutilisent les onglets de la finance | opérations existantes |
| Demander un dépôt d'espèces (US1, ORG-23) | administrateur de l'organisateur | demande à deux personnes, rien d'écrit avant l'approbation ; suivi de la liste du grand livre | `requestCashDeposit`, `listCashDeposits` (**ajoutée**) |
| Choisir la configuration de paiement (US2) | administrateur de l'organisateur | par moyen, seules les configurations actives, du même organisateur, du même moyen et du titulaire détenteur des fonds ; 202 pendant LIVE ; deux Wave se distinguent (titulaire, auteur, approbateur, dates, identifiant court, nom du secret pour le prestataire seul) | `getEventPspSelections`, `setEventPspSelection` |
| Voir un portefeuille et agir sur un terminal (US1, SUP-10, SUP-04) | superviseur | recherche par téléphone dans sa portée ; bracelet perdu, bloqué ou récupéré ; levée d'un numéro manquant (numéro saisi à la main par le superviseur, aucune lecture ouverte : limite fonctionnelle gardée par le porteur le 09/12/2026) et import du journal avec confirmations ; **plafond du relais relevé à 256 Kio pour cette seule opération** (écart de sécurité accepté par le porteur le 09/12/2026, voir `architecture-notes.md`) | opérations existantes (`waiveSeqGap`, `importDeviceJournal`) |
| Lire l'audit et régler la configuration (US4, US5, US6) | administrateurs de la plateforme, du prestataire, de l'organisateur | détail d'audit en panneau (avant et après champ par champ), filtres en listes générées du code ; réglage choisi dans le catalogue du niveau, saisie selon la nature, défaut, hérité et plafond | `listAuditEvents`, versions de configuration |
| Utiliser le back-office en cinq langues (US3) | toute personne du back-office | fr, en, es, it, pt complets ; un message par code d'erreur du contrat ; dette de traduction vide | sans opération |

Hors périmètre : OPE-14 (contradiction contrat et SPEC 2.0 §3.4, au porteur), COM-08, MCH-06, MCH-08, SUP-08 et le libellé libre des configurations de paiement.

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation » et « Argent et clôture » (complément de détail, aucun cas d'usage nouveau au niveau global).

## Cohérence des écrans avec les règles de l'API (WP20, ajouté hors plan)
Après les approbations, le porteur a ajouté (09/12/2026, hors du runtime Spec Kitty) un audit de cohérence : actions proposées que l'API refusera (rôle selon le bénéficiaire d'un versement, soi-même, état terminal), identifiants bruts à la place des noms, refus mal expliqués. Audit rendu (`docs/passation-bo14k/wp20-audit.md`, non versionné ici) ; corrections après la consolidation, relecture distincte. Aucun cas d'usage nouveau : ce sont des corrections de comportement des cas d'usage ci-dessus (table « action vers rôles » des approbations testée contre la SPEC §3.2 ; versements dont le bénéficiaire est absent des droits nets : bouton désactivé avec la raison).

## Mesures de clôture (WP19)
Accessibilité : 15 écrans contrôlés avec `@axe-core/playwright`, 0 violation critique ou grave. NFR-002 (liste de choix en moins de 1 s au p95) : 308 ms (personnes), 389 ms (événements).

## Nécessaire pour cette mission ? Oui : la mission livre dix écrans manquants pour quatre profils et fixe de nouveaux comportements (choix de la configuration de paiement, listes de choix, cinq langues).
## Complet ? Oui, recalé après la revue (09/12/2026) : neuf cas d'usage et un transverse livrés, un diagramme `/illustre` régénéré (bandeau « Implémenté, approuvé, non mergée ») et relu en image ; WP20 (corrections de cohérence) à venir. Proposition de l'Agent, questions de nécessité et de complétude posées au porteur, réponse en attente.
## Validé par : agent (proposition), à confirmer par le porteur
