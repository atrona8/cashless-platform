# Cas d'usage : mission alignement-spec-01MAR4RK

> État : 🔍 **relecture terminée, pas encore fusionnée** (23 lots approuvés le 29/12/2026 ; ni acceptée, ni consolidée).
> Mission AL : le code rejoint la SPEC sur les écarts déjà tranchés par le porteur (ADR-411). Recalé sur le code.

## Cas d'usage propres à cette mission

![Cas d'usage de la mission AL](diagrams/use-case.png)

Sources : [`use-case.excalidraw`](diagrams/use-case.excalidraw), [`use-case.svg`](diagrams/use-case.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteur | Règle | Opération |
|---|---|---|---|
| Demander la résolution d'une anomalie | Administrateur du prestataire | Reconnecté depuis moins de 5 minutes ; motif seulement ; montant et parties débitées calculés par la base (FR-003, FR-004) | `requestAnomalyResolution` |
| Valider la résolution | Second administrateur du prestataire | Distinct de l'auteur ; anomalie encore ouverte ; une seule écriture par anomalie (FR-005, NFR-003) | `approveApprovalRequest` |
| Habiliter un vendeur par point de vente | Responsable du commerçant ; organisateur pour un commerçant interne | Tous les points de vente par défaut, ou une liste de 1 à 100 (FR-013 à FR-015) | `setVendorPosAccess` |
| Autoriser les comptes SMS des prestataires | Administrateur de la plateforme | Fermé par défaut ; le retrait désactive les comptes (FR-024) | `getPlatformSmsPolicy`, `setPlatformSmsPolicy` |
| Régler son compte SMS | Administrateur du prestataire | Seulement si la plateforme l'autorise ; essai réussi avant activation ; aucun secret relu (FR-024) | `setOperatorSmsAccount`, `testOperatorSmsAccount`, `setOperatorSmsAccountState` |
| Lire ses ventes par article et par taux | Commerçant (mêmes lecteurs que son relevé, sans l'administrateur de la plateforme) | Lecture seule, JSON ou CSV, avec taxe et hors taxe (FR-027, ADR-445) | `getMerchantArticleStatement` |
| Recharger un bracelet pour la première fois | Agent du guichet (ou festivalier par PSP) | Le premier crédit payé paie les frais d'activation puis la caution de mode C ; trop faible : refus ; activation à la recharge si l'événement l'admet (FR-028, FR-032) | `createDeskTopup` |

Sans acteur au clavier, mais livrés : coupure des transactions de plus de 60 s, destruction programmée des clés de
bracelets, conservation 30 jours des notifications refusées, contrôles en base sur les annulations et les versements.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Argent réel : PSP, caisses, rapprochements, versements » pour la
résolution d'une anomalie ; domaines « Terminaux et encaissement », « Bracelets NFC » et « Back-office web » pour le reste.

## Nécessaire pour cette mission ? Oui : sept cas d'usage nouveaux ou étendus.
## Complet ? Oui sur ce qui est codé et relu. Aucun essai dans un vrai navigateur (OP-N433).
## Validé par : en attente
