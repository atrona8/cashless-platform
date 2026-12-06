# Cas d'usage : mission back-office-prestataire-plateforme-01M96BW6

> État : **planifiée (plan finalisé le 06/12/2026, plan `68daecdc`, artefacts `930f8909`), prévu, non implémenté** (mission 14d, écrans du prestataire et de la plateforme). Rien n'est codé ; tout ce qui suit est un engagement du plan.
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

Écrans servis : PLT-01 à PLT-06, OPE-02 à OPE-05, OPE-08 (11 écrans, 10 routes, 23 opérations dont 22 nouvelles au relais). PLT-04, PLT-06 et OPE-05 sont des fenêtres des fiches (sans entrée de barre).

Hors périmètre : redevance, jours ouvrés, identité et SMS, indicateurs du prestataire, préférences, grand livre de l'application, journal d'audit, écrans de l'organisateur, clôture.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (gestion du réseau : prestataires, organisateurs, contrats, profils de législation, clés des bracelets, position de trésorerie). Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : six cas d'usage de gestion du réseau nouveaux au back-office, dont trois créent une demande à deux ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan (les six récits de la spec et la décision de l'autre personne sont couverts) ; réserve : tout est prévu, non implémenté ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
