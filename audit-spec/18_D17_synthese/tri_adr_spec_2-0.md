# Tri des ADR-243 à 306 (SPEC 2.0)

Validé par le porteur le 18/12/2026 (D-045 ; applique D-003 et D-044). 64 ADR. Une fois le tri reporté (phase 3), la réserve de l'ADR-307 (« sans effet tant
que non reporté ») disparaît : chaque ADR est en vigueur, porté par une mission, ou abandonné.

## En vigueur : déjà repris dans la SPEC (17)

Les reconnaître en vigueur ; plus de réserve ADR-307.

- ADR-265 : Jeton d'approbation sur place (`createApprovalToken`)
- ADR-269 : Déclaration de perte au guichet
- ADR-270 : Remise en stock d'un bracelet `POOL` au guichet
- ADR-275 : Unité affichée : UV pour le solde et les paiements, FCFA pour l'argent réel (« 1 UV = 1 FCFA »)
- ADR-277 : Vendeurs : habilitation par point de vente, PIN tiré ou choisi, code d'activation
- ADR-278 : Verrouillage par inactivité, et déverrouillage d'une session pendant une coupure
- ADR-279 : Déblocage d'un vendeur
- ADR-280 : Superviseurs rattachés à l'organisateur, habilités par événement
- ADR-281 : Appel d'un superviseur depuis un stand ou un guichet
- ADR-284 : Commerçants rattachés à l'organisateur
- ADR-285 : Code d'enrôlement des terminaux : 8 caractères, créé par l'organisateur (12 caractères tant que les limites d'essais ne sont pas livrées, D-010)
- ADR-286 : Caissiers : compte en ligne géré par l'organisateur
- ADR-287 : E-mails envoyés par le compte de messagerie du prestataire
- ADR-288 : SMS : compte de la plateforme ou du prestataire, facturation par lots
- ADR-289 : Un seul serveur d'identité, configuré par la plateforme
- ADR-290 : Réconciliation du 23/11/2026 : décisions K1 à K11 et M1
- ADR-291 : SPEC 2.0, §0 à §4 : décisions du porteur des 24 et 25/11/2026 (Q1, Q2, Q4, Q5)

## En partie en vigueur (5)

Garder ce que la SPEC a repris. Le reste suit le tri des missions ci-dessous.

- ADR-293 : Moyen « Autre » au guichet : seuil, preuve, plafond et comptage
- ADR-302 : Simplification : pas de borne, pas de remboursement, portefeuille de l'app permanent
- ADR-304 : Simplifications des parcours et passerelle locale reportée en V2
- ADR-305 : Revue de cohérence n° 5 : priorité de la SPEC, activation, caution, clôture, portefeuille de l'app
- ADR-306 : Questions restantes : usages de l'app selon le pays (P8), achat au guichet, délai et validation des versements, rappels

## À garder pour les applications mobiles (23)

Choix d'applications non commencées : à reprendre au lancement de ces missions, contre le contrat v3.

- ADR-243 : App festivalier : une seule app, habillée selon l'événement
- ADR-244 : App festivalier : prestataire retrouvé depuis le code imprimé, ou choisi dans la liste des événements
- ADR-245 : App festivalier : code PIN de paiement vérifié par le serveur, sans biométrie en V1
- ADR-246 : App festivalier : messages par WhatsApp ou SMS, sans notifications de l'app en V1
- ADR-247 : App festivalier : page du PSP dans un onglet de navigateur par-dessus l'app, retour par lien du domaine
- ADR-248 : App festivalier sans réseau : dernier état connu, déclaration de perte mise en file
- ADR-249 : App festivalier en cinq langues : français, anglais, espagnol, italien, portugais
- ADR-250 : App festivalier publiée par une société de la plateforme
- ADR-251 : App festivalier : neuf modules, réalisés dans l'ordre, contre un serveur simulé
- ADR-258 : App terminal : neuf modules
- ADR-259 : App terminal : ordre de réalisation, simulateur de puce, faux serveur
- ADR-261 : Client Dart sur un transport abstrait `ApiTransport`
- ADR-262 : Authentification par la pile réseau native et jeton lié
- ADR-263 : État de l'app : un Bloc par automate
- ADR-264 : Connexion du personnel : vendeurs sur le terminal, caissiers et superviseurs en ligne
- ADR-266 : Verrouillage : app propriétaire de l'appareil sur la borne, épinglage ailleurs
- ADR-267 : Type d'appareil cohérent avec le mode, contrôlé par la base
- ADR-268 : Reçus : affichés partout, imprimés au guichet en option
- ADR-271 : Confiance dans le serveur : autorité de certification de la plateforme seule
- ADR-274 : Libellés du catalogue : français obligatoire, traductions facultatives
- ADR-276 : App terminal en cinq langues, sans arabe ; langue choisie à l'enrôlement, préférence de chaque personne
- ADR-282 : Historique et export des transactions sur le terminal
- ADR-283 : Écrans « Mon compte » et « État du terminal »

## À garder, porté par une mission (7)

Voir le tri des missions : C (292, 298 pour le moyen « Autre »), D (299), F (295 à 297), H (303).

- ADR-292 : Achats d'UV : app et borne encaissées par le prestataire, guichet en « Espèces » ou « Autre »
- ADR-295 : Versements programmés : délais en cascade, départ, calendrier des jours ouvrés
- ADR-296 : Versements : validation, confirmation, échec et blocage
- ADR-297 : Contestation d'un versement vers le haut, selon la confiance
- ADR-298 : Grand livre : comptes du moyen « Autre », type `TOPUP_OTHER`, compensation entre détenteurs
- ADR-299 : Caution payée à part (mode D) : espèces seulement, rendue en espèces
- ADR-303 : Moyens de paiement de l'app réglés par le prestataire, sans choix par événement

## Abandonné (12)

Borne retirée (ADR-302), ou déjà remplacé par un autre ADR.

- ADR-252 : Borne de recharge en libre-service (`SELF_TOPUP_KIOSK`), sans espèces, toujours en ligne
- ADR-253 : Borne : appareil dédié, bracelet identifié par lecture NFC seulement
- ADR-254 : Borne : solde affiché, recharge suivie jusqu'à son état final, écran effacé
- ADR-255 : Recharge PSP lancée avec une lecture (`tap_id`), une recharge par lecture
- ADR-256 : Borne : limites contre les abus, côté serveur
- ADR-257 : Borne : maintenance par code à usage unique signé
- ADR-260 : Générateur Dart maison du contrat
- ADR-272 : App terminal sur Android seulement en V1
- ADR-273 : Langues : six langues, arabe compris
- ADR-294 : Deux détenteurs d'argent par événement, compensation entre prestataire et organisateur
- ADR-300 : Configurations PSP du prestataire, moyens activés événement par événement
- ADR-301 : Remboursement par virement bancaire payé par le prestataire
