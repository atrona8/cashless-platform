# Cas d'usage : mission back-office-prestataire-plateforme-01M96BW6

> État : **implémentée, revue terminée le 06/12/2026 (7 lots approuvés, lane-g `165e4daf`), non consolidée sur feat, non fusionnée** (mission 14d, écrans du prestataire et de la plateforme). Recalé le 06/12/2026 sur le code de la lane finale ; ADR-319, OP-N256 à OP-N261.
> Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (un débordement corrigé : deux libellés de cas d'usage raccourcis).

## Cas d'usage propres à cette mission

![Cas d'usage des écrans du prestataire et de la plateforme](diagrams/usecase-back-office-prestataire-plateforme.png)

Sources : [`usecase-back-office-prestataire-plateforme.excalidraw`](diagrams/usecase-back-office-prestataire-plateforme.excalidraw), [`usecase-back-office-prestataire-plateforme.svg`](diagrams/usecase-back-office-prestataire-plateforme.svg).

| Cas d'usage | Acteurs | Règle | Opérations (toutes au contrat, aucune route nouvelle de l'API) |
|---|---|---|---|
| Gérer les prestataires (US1) | administrateur de la plateforme (liste, création) ; administrateur du prestataire (sa fiche en lecture) | création directe (raison sociale, pays, identifiant fiscal facultatif) ; refus de l'API sous le champ ; premier contrat plateforme–prestataire par création directe | `listOperators`, `createOperator`, `getOperator`, `listPlatformContracts`, `createPlatformContract` |
| Faire évoluer un contrat (US2) | administrateur de la plateforme (contrat plateforme–prestataire) ; administrateur du prestataire (contrat prestataire–organisateur) | formulaire prérempli depuis la version en vigueur, date d'effet obligatoire ; **demande à deux (`202`)** affichée « en attente d'une seconde personne » avec lien vers la demande, jamais un succès | `createPlatformContractVersion`, `createOrganizerContractVersion` |
| Gérer les organisateurs (US3) | administrateur du prestataire (liste, création, premier contrat) ; plateforme et organisateur concerné en lecture | organisateurs de son prestataire seulement ; création directe | `listOrganizers` (déjà relayée), `createOrganizer`, `getOrganizer`, `listOrganizerContracts`, `createOrganizerContract` |
| Tenir les profils de législation (US4) | administrateur de la plateforme (écriture) ; prestataire et organisateur (lecture) | champs typés seuls saisis ; `rules` repris de la version en vigueur et affiché en lecture, jamais saisi (DM-01M96BXFN1F1WH75Y6MF81KP61) ; profil d'un nouveau pays créé avec `rules` vide ; nouvelle version : `201` ou `202` | `listJurisdictionProfiles`, `getJurisdictionProfile`, `createJurisdictionProfile`, `createJurisdictionProfileVersion` |
| Suivre et demander les clés des bracelets (US5) | administrateur du prestataire | métadonnées seulement, **aucun secret** affiché ni demandé ; nouvelle clé, rotation, retrait : demande à deux ; avertissement avant le retrait définitif ; travaux affichés tels que l'API les rend | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs` |
| Voir la position de trésorerie (US6) | administrateur de la plateforme | total et détail par événement tels que rendus (PLT-01 réduit, DM-01M96BX8AH8ZA10XAPEC3FJDES) | `getPlatformCashPosition` |
| Décider la demande dans les approbations | seconde personne (rôle de l'action) | écran des approbations de la mission 14b, sans écran nouveau ; jamais sa propre demande (l'API juge) | `approveApprovalRequest`, `rejectApprovalRequest` (inchangées) |

Écrans réalisés (carte des écrans de la lane finale) : PLT-02, PLT-03, PLT-05, OPE-02, OPE-04 et OPE-08 **servis** ; PLT-04, PLT-06, OPE-03 et OPE-05 **servis comme fenêtres** de la fiche parente (aucune route propre) ; PLT-01 **partiel** (position de trésorerie seule, agrégats de contrôles et de redevance absents du contrat, OP-N261). **9 routes**, 23 opérations dont 22 nouvelles au relais (73 au total).

**Écart plan/implémentation (sans conséquence de sécurité)** : le plan annonçait 10 routes ; la réalisation en compte 9 et quatre fenêtres (PLT-04, PLT-06, OPE-03, OPE-05), parce qu'une route n'appartient qu'à une seule entrée de la carte. Restes consignés : captures non produites (OP-N256), `last_error` des travaux de clé affiché tel quel (OP-N257), bouton de retrait proposé sur une clé `SHARED` que l'API refuse (OP-N258), pas de piège de focus dans les deux dialogues de création (OP-N259).

Hors périmètre : redevance, jours ouvrés, identité et SMS, indicateurs du prestataire, préférences, grand livre de l'application, journal d'audit, écrans de l'organisateur, clôture.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (gestion du réseau : prestataires, organisateurs, contrats, profils de législation, clés des bracelets, position de trésorerie). Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : six cas d'usage de gestion du réseau nouveaux au back-office, dont trois créent une demande à deux ; proposition de l'Agent le 06/12/2026.
## Complet ? Oui, recalé sur l'implémentation (réserves : PLT-01 partiel, captures non produites OP-N256, restes OP-N257 à OP-N261) ; proposition de l'Agent le 06/12/2026.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026, recalées après la revue).
