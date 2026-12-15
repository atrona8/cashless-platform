# Scénarios de test de bout en bout

Format Étant donné / Quand / Alors. Tout objet créé commence par `AUDIT-`. Comptes : à remplir par Fadel ; les mots de passe ne sont jamais écrits ici. Ces scénarios sont faits pour être rejoués à la main puis automatisés avec Playwright (les écrans nouveaux ont déjà des gabarits dans `apps/back-office/e2e/demo`). Les mentions « aujourd'hui » rappellent un défaut connu : le scénario doit échouer tant qu'il n'est pas corrigé.


## CU-01 — Créer le prestataire
Rôles : PLATFORM_ADMIN

**Étape 1** (compte : PLATFORM_ADMIN [compte])
- Étant donné l'accueil plateforme est ouvert
- Quand je clique Prestataires puis Créer un prestataire et remplis la fiche AUDIT-Prestataire
- Alors le prestataire apparaît dans la liste, sa fiche s'ouvre


## CU-02 — Inviter l'administrateur du prestataire
Rôles : PLATFORM_ADMIN

**Étape 1** (compte : PLATFORM_ADMIN [compte])
- Étant donné la fiche du prestataire AUDIT-Prestataire est ouverte
- Quand je cherche Inviter un administrateur
- Alors une invitation est créée pour l'e-mail saisi et l'état « invité » s'affiche (aujourd'hui : action absente, UX-001)


## CU-03 — Activer le compte (invitation 72 h)
Rôles : invité

**Étape 1** (compte : PLATFORM_ADMIN [compte])
- Étant donné une invitation de moins de 72 h
- Quand la personne ouvre le lien et choisit son mot de passe
- Alors elle arrive sur l'accueil du profil ; avec un lien de plus de 72 h, un message dit quoi faire


## CU-04 — Inviter deux administrateurs d'organisateur
Rôles : OPERATOR_ADMIN x2

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné le prestataire est actif
- Quand j'ouvre Organisateurs, crée AUDIT-Organisateur puis invite deux administrateurs
- Alors les deux invitations sont visibles ; avec un seul administrateur un bandeau l'indique (UX-002)

**Étape 2** (compte : OPERATOR_ADMIN [compte 2])
- Étant donné je suis le second compte
- Quand j'active mon invitation
- Alors je me connecte à l'espace organisateur


## CU-05 — Créer l'événement
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné deux administrateurs d'organisateur existent
- Quand je clique Nouvel événement et remplis les 4 étapes de AUDIT-Festival
- Alors l'événement est en Brouillon, visible dans Mes événements


## CU-06 — Régler l'événement
Rôles : ORGANIZER_ADMIN x2

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné AUDIT-Festival est en Brouillon
- Quand je règle l'événement, l'application festivalier et la politique hors ligne
- Alors les réglages sont enregistrés sans seconde personne

**Étape 2** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement est En cours
- Quand je change une limite hors ligne
- Alors une demande à deux est créée, la page dit « en attente de [nom] »

**Étape 3** (compte : ORGANIZER_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je la valide dans Demandes
- Alors le réglage change


## CU-07 — Ajouter commerçants, points de vente, 1er administrateur
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement existe
- Quand j'ajoute AUDIT-Commerçant avec le premier administrateur
- Alors le commerçant et son invitation apparaissent (aujourd'hui : invitation absente, UX-003)


## CU-08 — Créer superviseurs et caissiers
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement existe
- Quand je crée un superviseur et un caissier
- Alors le superviseur est invité ; le code d'activation du caissier s'affiche une fois


## CU-09 — Gérer vendeurs et administrateurs du commerçant
Rôles : MERCHANT_ADMIN

**Étape 1** (compte : MERCHANT_ADMIN [compte])
- Étant donné je suis administrateur du commerçant
- Quand j'ajoute un vendeur puis un second administrateur
- Alors le vendeur a un PIN ; le second administrateur est invité (aujourd'hui : refusé, UX-004)


## CU-10 — Enrôler les terminaux
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné des caissiers existent
- Quand je crée un code d'enrôlement dans Terminaux
- Alors le code s'affiche et le terminal apparaît dans la liste après enrôlement


## CU-11 — Brouillon vers En cours (à deux)
Rôles : ORGANIZER_ADMIN x2

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné la configuration est complète
- Quand je clique Demander le passage En cours dans Clôture
- Alors une demande EVENT_GO_LIVE est créée

**Étape 2** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné la demande est mienne
- Quand j'essaie de la valider
- Alors refus : « Cette demande n'est plus à décider »

**Étape 3** (compte : ORGANIZER_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je la valide
- Alors l'événement passe En cours


## CU-12 — En cours vers Fin des ventes puis Rapprochement
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement est En cours
- Quand je passe à Fin des ventes puis Rapprochement
- Alors chaque passage se fait seul, avec confirmation des conséquences


## CU-13 — Rapprochement vers Règlement (à deux)
Rôles : ORGANIZER_ADMIN x2

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement est en Rapprochement et aucune condition n'est ouverte
- Quand je demande le Règlement
- Alors une demande EVENT_SETTLE est créée ; une anomalie ISSUANCE_COVERAGE_GAP ouverte bloque le bouton

**Étape 2** (compte : ORGANIZER_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je valide
- Alors l'événement est en Règlement, irréversible


## CU-14 — Règlement vers Clôturé (à deux)
Rôles : ORGANIZER_ADMIN x2

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement est en Règlement et les versements sont confirmés
- Quand je demande la Clôture
- Alors une demande EVENT_CLOSE est créée

**Étape 2** (compte : ORGANIZER_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je valide
- Alors l'événement est Clôturé, en lecture seule


## CU-15 — Action à deux : demander, valider, refuser, auteur, expiration
Rôles : tous

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné une action à deux est lancée
- Quand je consulte Mes demandes
- Alors elle apparaît « en attente de … »

**Étape 2** (compte : ORGANIZER_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je la refuse avec une note
- Alors l'auteur voit le refus et la note

**Étape 3** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné une demande a plus de 24 h
- Quand j'ouvre la demande
- Alors elle est « expirée » et peut être refaite


## CU-16 — Versements : demander, valider, confirmer, échec, contestation
Rôles : ORGANIZER_ADMIN, OPERATOR_ADMIN, MERCHANT_ADMIN, PLATFORM_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné des versements sont à valider
- Quand je prépare un lot, le valide
- Alors le payeur confirme ou enregistre l'échec ; l'écran garde la trace

**Étape 2** (compte : MERCHANT_ADMIN [compte])
- Étant donné un versement me concerne
- Quand j'ouvre Relevés et versements
- Alors je vois le statut et le justificatif


## CU-17 — Supervision : terminaux, appels, personnel bloqué
Rôles : SUPERVISOR

**Étape 1** (compte : SUPERVISOR [compte 1])
- Étant donné l'événement est En cours
- Quand j'ouvre le poste de supervision puis Terminaux
- Alors je vois les terminaux, les appels des stands et le personnel bloqué


## CU-18 — Ventes et annulation
Rôles : SUPERVISOR, ORGANIZER_ADMIN

**Étape 1** (compte : SUPERVISOR [compte 1])
- Étant donné une vente est à annuler
- Quand je demande l'annulation dans Ventes
- Alors une demande à deux est créée

**Étape 2** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné la demande existe
- Quand je la valide
- Alors la vente est annulée


## CU-19 — Caisses, numéros manquants, liste noire
Rôles : SUPERVISOR

**Étape 1** (compte : SUPERVISOR [compte 1])
- Étant donné une session de caisse est ouverte
- Quand je la ferme
- Alors elle apparaît fermée avec l'écart

**Étape 2** (compte : SUPERVISOR [compte 1])
- Étant donné un bracelet est en liste noire
- Quand je demande la sortie
- Alors une demande à deux est créée

**Étape 3** (compte : SUPERVISOR [compte 1])
- Étant donné un numéro est manquant
- Quand je demande la levée
- Alors une demande à deux est créée


## CU-20 — Commerçant : catalogue, vendeurs, ventes, relevés
Rôles : MERCHANT_ADMIN

**Étape 1** (compte : MERCHANT_ADMIN [compte])
- Étant donné le catalogue est délégué
- Quand je crée puis modifie un article
- Alors le prix modifié est visible (aujourd'hui : modification absente, UX-013)


## CU-21 — App festivalier : mode, paiement, frais, interrupteurs, grand livre
Rôles : OPERATOR_ADMIN, ORGANIZER_ADMIN

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné le mode de l'app est permis
- Quand je règle le mode, les moyens de paiement, les frais
- Alors la demande à deux est créée

**Étape 2** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné les réglages de l'événement sont ouverts
- Quand je ferme l'achat dans l'app
- Alors l'interrupteur change, à deux en cours


## CU-22 — Retirer un rôle ou une personne, renvoyer une invitation
Rôles : OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné une personne a un rôle
- Quand je retire son rôle
- Alors une confirmation dit les conséquences ; son accès disparaît

**Étape 2** (compte : PLATFORM_ADMIN [compte])
- Étant donné je tente de retirer le dernier PLATFORM_ADMIN
- Quand je clique Retirer
- Alors l'action est refusée avec un message (texte à décider)


## CU-23 — Plusieurs rôles : changer d'espace
Rôles : tout rôle

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné mon compte a deux rôles
- Quand j'utilise le sélecteur d'espace
- Alors la barre et l'accueil changent, l'événement choisi est gardé


## CU-24 — Notifications : rappels de clôture et escalade (Q9)
Rôles : ORGANIZER_ADMIN, OPERATOR_ADMIN

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné un événement dépasse son heure de fin de 3 rappels
- Quand j'ouvre Notifications
- Alors je vois l'escalade, sans pouvoir avancer l'événement


## CU-25 — Session expirée et perte de connexion (Q6, Q12)
Rôles : tout rôle

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné je suis connecté
- Quand j'attends 30 minutes sans agir
- Alors je reviens à la connexion puis à ma page (?retour=)

**Étape 2** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné je coupe le réseau
- Quand je regarde l'écran
- Alors un bandeau « Connexion perdue » apparaît et les écritures sont désactivées (aujourd'hui : absent, UX-011)


## CU-26 — Révoquer une identification KYC
Rôles : OPERATOR_ADMIN, ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné une identification existe
- Quand je demande la révocation avec un motif de 10 caractères
- Alors une demande à deux est créée

**Étape 2** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné la demande est en attente
- Quand je la valide
- Alors l'identification est révoquée


## CU-27 — Débloquer un portefeuille de l'app
Rôles : OPERATOR_ADMIN x2

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné le mode APP_WALLET est permis
- Quand j'ouvre Portefeuilles bloqués puis demande un déblocage
- Alors une demande à deux est créée

**Étape 2** (compte : OPERATOR_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je valide
- Alors le portefeuille est débloqué


## CU-28 — Anomalies et ISSUANCE_COVERAGE_GAP
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné une anomalie ISSUANCE_COVERAGE_GAP est ouverte
- Quand je la résous dans le détail
- Alors la condition d'ORG-17 se libère


## CU-29 — Contrats, législation, versions à deux
Rôles : PLATFORM_ADMIN, OPERATOR_ADMIN

**Étape 1** (compte : PLATFORM_ADMIN [compte])
- Étant donné un contrat existe
- Quand je publie une nouvelle version
- Alors une demande à deux est créée

**Étape 2** (compte : PLATFORM_ADMIN [compte])
- Étant donné un profil de législation existe
- Quand je publie une version
- Alors une demande à deux est créée


## CU-30 — Clés des bracelets (à deux)
Rôles : OPERATOR_ADMIN x2

**Étape 1** (compte : OPERATOR_ADMIN [compte 1])
- Étant donné aucune clé dédiée
- Quand je demande une nouvelle clé
- Alors une demande à deux est créée

**Étape 2** (compte : OPERATOR_ADMIN [compte 2])
- Étant donné la demande est en attente
- Quand je valide
- Alors la clé apparaît


## CU-31 — Bracelets : lots, codes, inventaire
Rôles : ORGANIZER_ADMIN

**Étape 1** (compte : ORGANIZER_ADMIN [compte 1])
- Étant donné l'événement existe
- Quand je crée un lot, commande les codes, importe la correspondance
- Alors le lot passe à l'état suivant et l'inventaire se met à jour
