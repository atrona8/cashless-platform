# Décisions d'architecture (ADR) — système cashless multi-tenant

Ce document explique **pourquoi** la spécification est ce qu'elle est. Une fiche par décision. Il n'est pas normatif : ce qu'il faut implémenter est dans `SPECIFICATION.md`. Une exception : un ADR « Acceptée » postérieur au schéma prime sur lui (SPEC §0.3, ADR-394).

**Règles du registre.**

- Une décision acceptée ne se réécrit pas. Pour la changer, on ajoute une fiche qui la remplace (statut « Remplace ADR-xx ») et on passe l'ancienne en « Remplacée par ADR-yy ». Si la nouvelle fiche ne change qu'une partie de l'ancienne, celle-ci passe en « Modifiée par ADR-yy ». Un renvoi devenu faux se corrige par une note datée à la fin de la fiche, sans toucher au texte.
- Chaque fiche renvoie aux sections de la spécification qu'elle justifie.
- Statuts possibles : Proposée, Acceptée, Acceptée sous condition, Modifiée, Remplacée, Abandonnée.

| # | Décision | Statut |
|---|---|---|
| ADR-01 | Grand livre en partie double par pool de fonds, mono-devise | Acceptée |
| ADR-02 | Point d'écriture unique `post_transaction` en base | Acceptée |
| ADR-03 | Idempotence par clé et empreinte du contenu | Acceptée |
| ADR-04 | Comptes chauds sans solde en cache | Acceptée |
| ADR-05 | Cloisonnement par RLS et garde dans chaque fonction | Acceptée |
| ADR-06 | Stack : NestJS, PostgreSQL, KMS, Next.js, Flutter, monorepo | Acceptée |
| ADR-07 | Liste fermée des types de transaction | Acceptée |
| ADR-08 | Codes d'erreur stables au format RFC 9457 | Acceptée |
| ADR-09 | Calculs entiers, taxe extraite du TTC ligne par ligne | Acceptée |
| ADR-10 | Configuration en cascade, versionnée, bornée par la législation | Acceptée |
| ADR-11 | Détenteur des fonds choisi à chaque événement | Acceptée |
| ADR-12 | Pertes, écarts de caisse, redevance et casse fixés par contrat | Modifiée par ADR-58 |
| ADR-13 | Versements en deux temps, manuels en V1 | Acceptée |
| ADR-14 | Plafonds réglementaires appliqués par la base | Modifiée par ADR-54 |
| ADR-15 | Plusieurs devises : un portefeuille par devise sur un même bracelet | Acceptée |
| ADR-16 | En ligne d'abord, hors ligne en secours et réglable | Acceptée |
| ADR-17 | Commerçant garanti, compte d'attente pour les manques | Modifiée par ADR-49 et ADR-58 |
| ADR-18 | Numérotation unique par terminal et registre serveur | Acceptée |
| ADR-19 | Passerelle locale en option, une seule autorité de débit | Acceptée |
| ADR-20 | Bracelet Ultralight EV1 au format B | Acceptée |
| ADR-21 | Mot de passe du bracelet dérivé dans KMS (SP 800-108) | Acceptée |
| ADR-22 | Mots de passe dérivés stockés chiffrés (enveloppe) | Acceptée |
| ADR-23 | Détection de copie par UID lié et compteur, pas de puce AES en V1 | Acceptée |
| ADR-24 | Lots de bracelets, validité par événement, clé dédiée en option | Acceptée |
| ADR-25 | Réutilisation réglée par lot | Acceptée |
| ADR-26 | Activation et bracelet perdu réglables par événement | Acceptée |
| ADR-27 | Caution facultative, mode C ou D au choix | Acceptée |
| ADR-28 | Billet hors du pool, bracelet-billet à usage unique | Remplacée par ADR-41 |
| ADR-29 | NFC sur Android seulement, QR pour iOS, QR toujours en ligne | Modifiée par ADR-64 |
| ADR-30 | Quatre modes d'encaissement et caisses tierces par API | Modifiée par ADR-43 (caisses tierces en V2) et ADR-69 (pas de MDM) |
| ADR-31 | Identité du festivalier réglable par événement | Modifiée par ADR-53 |
| ADR-32 | Tests exécutables et scénario de référence comme source de vérité | Acceptée |
| ADR-33 | Région d'hébergement paramétrable | Acceptée (région provisoire : ADR-65) |
| ADR-34 | Conservation des données fixée par le profil de législation | Acceptée |
| ADR-35 | Catalogue V1 : prix TTC fixe, taux de taxe par article | Acceptée |
| ADR-36 | Code de rattachement imprimé : QR et code en clair | Modifiée par ADR-56 et ADR-57 |
| ADR-37 | Caisses tierces : capture automatique seulement en V1 | Modifiée par ADR-43 (caisses tierces en V2) |
| ADR-38 | Identification des festivaliers : au guichet en V1, en ligne plus tard | Acceptée ; modification décidée, suspendue (ADR-464, OP-N445) |
| ADR-39 | Validation terrain NFC : téléphones disponibles, deux niveaux, dès maintenant | Acceptée |
| ADR-40 | Droit de place : mode par commerçant, déduction avec reste dû par défaut | Acceptée ; Modifiée par ADR-460 (à coder) |
| ADR-41 | Bracelets exclusivement cashless : abandon des bracelets-billets | Acceptée |
| ADR-42 | App festivalier : compte par téléphone, perte avec relais QR, consultation anonyme par code | Modifiée par ADR-57 et ADR-64 |
| ADR-43 | Caisses tierces reportées en V2 | Acceptée |
| ADR-44 | Audit de sécurité : revue de conception maintenant, test d'intrusion avant le pilote | Acceptée ; Modifiée par ADR-395 |
| ADR-45 | Cible de charge V1 : festivals moyens à grands, démontrée à deux fois | Acceptée |
| ADR-46 | Scellement périodique du journal plutôt que chaînage par transaction | Acceptée |
| ADR-47 | Éléments de schéma critiques écrits et testés avant la remise à l'agent | Modifiée par ADR-54 |
| ADR-48 | Régime visé : instrument à usage limité (réseau limité), sous réserve d'un avis juridique | Acceptée sous condition |
| ADR-49 | Fin d'événement : synchronisations tardives, expiration et contestations en clôture, clôture avec soldes restants | Acceptée |
| ADR-50 | Renvoi réseau d'une lecture de bracelet reconnu par le serveur, délai réglable | Acceptée |
| ADR-51 | Une fonction SQL unique pour le statut de l'événement et de ses grands livres | Acceptée |
| ADR-52 | Passerelle intermédiaire : activation et caution en espèces servies pendant une coupure | Acceptée |
| ADR-53 | Remboursements : canaux, espèces au guichet sous plafond, bracelets anonymes | Acceptée |
| ADR-54 | Niveau d'identification porté par le client et calculé à chaque usage | Acceptée |
| ADR-55 | PostgreSQL 17 pour borner la durée des transactions, avec surveillance en filet | Acceptée |
| ADR-56 | Code imprimé sur tous les lots publics, généré à la commande | Acceptée ; Modifiée par ADR-459 (à coder) |
| ADR-57 | Rattachement d'un bracelet approvisionné confirmé au guichet | Acceptée |
| ADR-58 | Perte d'une opération non conforme portée par qui a fourni le terminal | Acceptée |
| ADR-59 | Signature d'originalité lue et contrôlée à chaque paiement | Acceptée |
| ADR-60 | Objectif de latence découpé en trois tranches | Acceptée |
| ADR-61 | Réglages de fonctionnement des terminaux par événement, dans des bornes | Acceptée |
| ADR-62 | Comptes commerçants chauds par défaut | Acceptée |
| ADR-63 | Recharge espèces hors ligne au-delà d'un plafond : marge au portefeuille, reste dû au client | Acceptée |
| ADR-64 | Paiement par QR : deux sens toujours autorisés, pas de jeton préchargé | Acceptée |
| ADR-65 | Région d'hébergement provisoire : Paris (eu-west-3) | Acceptée sous condition |
| ADR-66 | Codes à usage unique : WhatsApp d'abord, SMS en repli avec deux fournisseurs | Acceptée |
| ADR-67 | Casse réversible pendant 5 ans | Acceptée ; remplacée par ADR-302, retirée par la mission B (ADR-307, ADR-309) |
| ADR-68 | Assiette des frais du prestataire choisie dans chaque contrat | Acceptée |
| ADR-69 | Pas d'outil de gestion de flotte (MDM) | Acceptée |
| ADR-70 | Paiements : comptes au détenteur des fonds, mobile money en direct, carte configurée par organisateur | Acceptée ; Modifiée par ADR-292, ADR-294 et ADR-313 |
| ADR-71 | Corrections de la revue de cohérence n° 2 | Acceptée |
| ADR-72 | Configuration PSP : de l'organisateur, choisie par événement | Acceptée ; Modifiée par ADR-292 |
| ADR-73 | Date limite de synchronisation : 72 h après la fin, contrôlée en base | Acceptée |
| ADR-74 | Validation à deux personnes : jeton sur place au guichet, demande et approbation au back-office | Acceptée |
| ADR-75 | Bornes des réclamations tardives contrôlées par la base | Acceptée ; retirée par la mission B (ADR-307, ADR-309) |
| ADR-76 | Remboursement mobile vers un autre numéro que le numéro vérifié | Acceptée |
| ADR-77 | Contestations carte : payeur fixé par contrat, contestation tardive dans le grand livre verrouillé | Acceptée ; Modifiée par ADR-464 (à coder) |
| ADR-78 | Pile logicielle : l'existant prime sur le document du porteur | Acceptée |
| ADR-79 | Clés d'idempotence conservées 30 jours | Acceptée |
| ADR-80 | Rôle de base distinct pour les écritures de plateforme | Acceptée |
| ADR-81 | Profils de législation gérés par la plateforme ; colonnes de configuration ajoutées au schéma | Acceptée |
| ADR-82 | Configuration : rôle strict par réglage, règle de frais portée par les lignes, dates d'effet par défaut | Acceptée ; Modifiée par ADR-291 |
| ADR-83 | Quatre processus à droits séparés sur les clés, et une commande d'administration | Acceptée |
| ADR-84 | Rôles de base distincts : seuls les processus des clés lisent les chiffrés | Acceptée (OP-N44 levé par la mission 5a le 21/10/2026) |
| ADR-85 | Rôle `PERSONALIZER` dédié | Acceptée |
| ADR-86 | Mot de passe de bracelet jamais en clair hors du processus qui le calcule | Acceptée |
| ADR-87 | Codes imprimés : empreinte à clé, consultation anonyme par une fonction dédiée | Acceptée |
| ADR-88 | Ports et faux pour le KMS, l'identité du terminal et celle du festivalier | Acceptée (OP-N42 levé par la mission 5a le 21/10/2026) |
| ADR-89 | Pas de compte de caisse avant la mission des caisses | Acceptée |
| ADR-90 | Rattachement par code : consultation réduite, lecture consommée, activation depuis l'app | Acceptée (OP-N50 levé par la mission 5a le 21/10/2026) |
| ADR-91 | Guichet de retour : enchaînement des étapes servi par la mission 9 | Acceptée (levée par la 9a le 16/11/2026) |
| ADR-92 | Contrôle quotidien des mots de passe : alerte d'audit, pas d'anomalie | Acceptée |
| ADR-93 | Remise en stock d'un bracelet rendu : route `reassignPoolMedia` distincte de la restitution | Acceptée |
| ADR-94 | Sortie de liste noire vérifiée par la base (demande approuvée concordante) | Acceptée |
| ADR-95 | Adresse du client : `trust proxy` borné par `TRUST_PROXY_HOPS`, obligatoire en production | Acceptée |
| ADR-96 | Fonctions SECURITY DEFINER sans `pg_temp` (OP-N59) : limite acceptée, levée par la mission 5, bloque la production | Acceptée ; **levée par la mission 5a le 21/10/2026** |
| ADR-97 | Écritures directes de `cashless_app` sur `media_batch` (OP-N60) : limite acceptée, levée par la mission 11, bloque la production | Acceptée |
| ADR-98 | Traitements par tranches (NFR-008, OP-N61) : preuve sur 5 000 bracelets reportée à la mission 13, bloque la production | Acceptée |
| ADR-99 | Empreinte de requête sans clé au registre d'idempotence (OP-N54) : limite acceptée, levée par la mission 5 | Acceptée (mission de levée confirmée par le porteur le 15/10/2026) ; **levée par la mission 5a le 21/10/2026** |
| ADR-100 | Espèces dues d'un bracelet remplacé (OP-N55) : limite acceptée, levée par la mission 9 | Acceptée (levée par la 9a le 16/11/2026) |
| ADR-101 | Missions de levée d'OP-N41, OP-N44, OP-N45, OP-N46 et OP-N50 | Acceptée (confirmée par le porteur le 15/10/2026) |
| ADR-102 | Travaux de clé nés d'une demande approuvée à deux seulement, vérifiés par la base et par les exécutants (SEC-1) | Acceptée (décision du porteur du 16/10/2026) ; **levée par la mission 5a le 21/10/2026** |
| ADR-103 | `activateMedia` et `replaceMedia` : lecture du bracelet embarquée dans la requête (contradiction contrat / schéma) | Acceptée (consignée le 16/10/2026) |
| ADR-104 | Mission de levée d'OP-N47 (rotation de `CLAIM_CODE_HMAC_KEY`) : mission 10 | Proposée par l'agent le 16/10/2026 ; **levée effective par la mission 10a le 20/11/2026 (décision du porteur : rotation immédiate, ADR-228)** |
| ADR-105 | Clé d'accord d'un terminal (`device.agreement_public_key`) réécrivable par l'API (OP-N63) : limite acceptée, levée par la mission 5 | Acceptée (décision du porteur du 16/10/2026) ; **levée par la mission 5a le 21/10/2026** |
| ADR-106 | Terminal iOS : clé de signature non attestée, liée à l'instance App Attest (OP-N64) : limite acceptée, réexaminée par la mission 12 | Acceptée (décision du porteur du 19/10/2026) |
| ADR-107 | Terminaux : jeton lié, mTLS et signature de chaque requête exigés ensemble (contradiction avec SPEC §10.3 et le contrat) | Acceptée (décision du porteur du 19/10/2026) |
| ADR-108 | Rafraîchissement d'un jeton d'appareil : grâce de 60 s pour le même terminal (OP-N65) : limite acceptée, réexaminée par la mission 13 | Acceptée (décision du porteur du 19/10/2026) |
| ADR-109 | `serial` d'un terminal unique par prestataire (écart au schéma de référence) | Acceptée (décision du porteur du 19/10/2026) |
| ADR-110 | Attestation Android : `attestationApplicationId` lu dans la liste logicielle (OP-N67) : limite acceptée, réexaminée par la mission 13 | Acceptée (décision du porteur du 19/10/2026) |
| ADR-111 | Fonctions nouvelles : droits rejoués dans la transaction des migrations, droit par défaut reporté (OP-N68, mission 7) | Acceptée (décision du porteur du 20/10/2026) |
| ADR-112 | Colonnes d'exploitation de `device` encore écrites par l'API (OP-N69) : levée en mission 7 | Acceptée (décision du porteur du 20/10/2026) |
| ADR-113 | Routes de guichet : jeton de la personne dans `X-Staff-Authorization` | Acceptée (décision du porteur du 20/10/2026) |
| ADR-114 | Purges des nonces et des essais d'enrôlement exécutées par l'API publique (droit plus large, borné par test) | Acceptée (décision du porteur du 20/10/2026) |
| ADR-115 | Terminal révoqué : `403 DEVICE_REVOKED` à la requête suivante | Acceptée (décision du porteur du 20/10/2026) |
| ADR-116 | Idempotence : chemin concret et appelant dans la clé (OP-N71) | Acceptée (décision du porteur du 21/10/2026) ; mise en œuvre par WP18 |
| ADR-117 | Enrôlement : audit de tous les refus, limites sans oracle, atomiques (OP-N72) | Acceptée (décisions du porteur du 21/10/2026) |
| ADR-118 | Configuration servie durcie en base (migration 0029), deux contradictions tranchées | Acceptée (décisions du porteur du 21/10/2026) |
| ADR-119 | Autorité des terminaux et signataire des jetons d'appareil : faux seulement (OP-N73), levée par la mission 7 | Acceptée (décision du porteur du 21/10/2026) ; mise à jour du 30/11/2026 (ADR-241) : levé côté code, en attente de l'essai réel |
| ADR-120 | Enrôlement sur un événement clos ou un point de vente supprimé (OP-N74) : écart consigné, **levé le 26/10/2026 par la mission 5b** (migration 0035) | Acceptée (décision du porteur du 21/10/2026), levée |
| ADR-121 | PIN des vendeurs vérifié dans l'API, session ouverte par la base sur la transaction de l'API (OP-N76) : limite acceptée, levée avec OP-N56 | Acceptée (décision du porteur du 22/10/2026) |
| ADR-122 | Annulation au back-office : `SALE_REVERSAL` demandable par un `SUPERVISOR` ou un `ORGANIZER_ADMIN` | Acceptée, 22 octobre 2026 |
| ADR-123 | Codes de refus de l'annulation et du QR client : le contrat existant est gardé | Acceptée, 23 octobre 2026 |
| ADR-124 | Idempotence : un refus non définitif (`DEBIT_AUTHORITY_*`) relâche la clé, sur toutes les routes | Acceptée, 23 octobre 2026 |
| ADR-125 | Secrets de l'API exigés par tous les processus : exposition acceptée jusqu'à la mission 13 | Acceptée, 23 octobre 2026 |
| ADR-126 | Idempotence : un PIN n'entre dans l'empreinte de la requête que sous un dérivé argon2 | Acceptée, 26 octobre 2026 |
| ADR-127 | Mission 5b : purge des essais de PIN et clé de session de vendeur reportées | Acceptée, 26 octobre 2026 |
| ADR-128 | Paiement en ligne (mission 5b, WP11) : solde rendu, époque dans le refus, corps non rangé, empreinte du contenu | Acceptée, 26 octobre 2026 |
| ADR-129 | Annulation au back-office (mission 5b, WP12) : `reversePayment` d'une personne crée la demande `SALE_REVERSAL` | Acceptée, 26 octobre 2026 |
| ADR-130 | Ouverture de session de vendeur : dimensionnement du pool du verrou d'essai non mesuré (OP-N80) | Acceptée, 26 octobre 2026 |
| ADR-131 | Mission 6 : adaptateurs PSP réels et coffre des secrets reportés (OP-N81) | Acceptée, 27 octobre 2026 |
| ADR-132 | Mission 6 : contrôle des caisses renforcé | Acceptée, 27 octobre 2026 |
| ADR-133 | Frais PSP par configuration ; compléments de la liste des anomalies et des actions | Acceptée, 27 octobre 2026 |
| ADR-134 | Mission 6 : le blocage par contestation ne lève jamais un blocage qui a une autre cause (OP-N83) | Acceptée, 29 octobre 2026 |
| ADR-135 | Mission 6 : compléments consignés à la fin de la mission (WP14) | Acceptée, 29 octobre 2026 |
| ADR-136 | Mission 6 : droits de `cashless_app` et garde des espèces consignés comme dette (OP-N86, OP-N87) | Acceptée, 29 octobre 2026 |
| ADR-137 | Mission 7 : décisions du plan du hors ligne | Acceptée, 30 octobre 2026 |
| ADR-138 | Mission 7 : snapshots signés par un faux KMS jusqu'à la mission 12b (OP-N89) | Acceptée, 30 octobre 2026 |
| ADR-139 | Mission 7 : trace `RETRY` pour le rejet réessayable d'un lot (OP-N90) | Acceptée, 30 octobre 2026 |
| ADR-140 | Mission 7 : droits ajoutés pour les snapshots et l'import de journal (OP-N91) | Acceptée, 30 octobre 2026 |
| ADR-141 | Mission 7 : INSERT direct sur `anomaly` gardé pour `cashless_app` (OP-N86) | Acceptée, 30 octobre 2026 |
| ADR-142 | Mission 7 : lectures de clés de signature accordées (OP-N92) | Acceptée, 30 octobre et 2 novembre 2026 |
| ADR-143 | Mission 7 : rotation de la clé de signature sans approbation à deux (OP-N92) | Acceptée, 30 octobre 2026 |
| ADR-144 | Mission 7 : limites des snapshots hors ligne consignées (OP-N93) | Acceptée, 4 novembre 2026 |
| ADR-145 | Mission 7 : traitement des lots, choix classés neutres (OP-N94) | Acceptée, 3 novembre 2026 |
| ADR-146 | Mission 7 : migration `0050` hors plan et `lock_device` ajoutés au contrat (OP-N94) | Acceptée, 3 novembre 2026 |
| ADR-147 | Mission 7 : limites de corps et de démarrage consignées (OP-N95) | Acceptée, 3 novembre 2026 |
| ADR-148 | Mission 7 : migration `0051` hors plan, enveloppe de lecture de la remontée des terminaux (OP-N96) | Acceptée, 4 novembre 2026 |
| ADR-149 | Mission 7 : levée de trou et import de journal, 404 neutre sans le rôle voulu (renforcement) | Acceptée, 4 novembre 2026 |
| ADR-150 | Mission 7 : garde des noms secrets de l'API publique, exemption étroite pour `pwd_pack_enc` (OP-N97) | Acceptée, 4 novembre 2026 |
| ADR-151 | Mission 7 : changement ordinaire visible en 60 s plus la boucle, écart consigné (OP-N98) | Acceptée, 4 novembre 2026 |
| ADR-152 | Mission 7 : migrations hors plan de performance de WP21 (0052, 0054 à 0057) | Acceptée, 4 novembre 2026 ; consignée par WP21 |
| ADR-153 | Documentation interactive de l'API : Swagger UI par CDN, hors production seulement | Acceptée, 5 novembre 2026 |
| ADR-154 | CORS ouvert à toutes les origines, hors production seulement | Acceptée, 5 novembre 2026 |
| ADR-155 | Mission 8 : clés de la passerelle simulées jusqu'à la mission 12b (OP-N100) | Acceptée, 5 novembre 2026 |
| ADR-156 | Mission 8 : jetons d'appareil signés par une clé propre à la passerelle (OP-N101) | Acceptée, 5 novembre 2026 |
| ADR-157 | Mission 8 : renouvellement du jeton d'appareil sans rotation sur la passerelle (OP-N102) | Acceptée, 5 novembre 2026 |
| ADR-158 | Mission 8 : jeton de personne expiré toléré au guichet de la passerelle (OP-N103) | Acceptée, 5 novembre 2026 |
| ADR-159 | Mission 8 : ventes `EDGE_ONLINE` sans signature du terminal, perte maximale (OP-N104) | Acceptée, 5 novembre 2026 |
| ADR-160 | Mission 8 : inscription d'une passerelle par une seule personne (OP-N105) | Acceptée, 5 novembre 2026 |
| ADR-161 | Mission 8 : purge des secrets du site, limite du mini-PC volé (OP-N106) | Acceptée, 5 novembre 2026 |
| ADR-162 | Mission 8 : passerelle perdue sans rejeu automatique (OP-N107) | Acceptée, 5 novembre 2026 |
| ADR-163 | Mission 8 : dépassement temporaire d'un plafond réglementaire au rejeu d'une recharge espèces (OP-N108) | Acceptée, 5 novembre 2026 |
| ADR-164 | Mission 8 : « même moteur » devient « mêmes modules » (OP-N109) | Acceptée, 5 novembre 2026 |
| ADR-165 | Mission 8 : `STALE` persisté seulement si confirmé ou plausible (OP-N110) | Acceptée, 5 novembre 2026 |
| ADR-166 | Mission 8 : rôle unique propriétaire de la base locale de la passerelle (OP-N111) | Acceptée, 9 novembre 2026 |
| ADR-167 | Mission 8 : détention des clés de site des ordres à deux personnes (OP-N112) | Acceptée, 9 novembre 2026 |
| ADR-168 | Mission 8 : clé TLS client de la passerelle en fichier jusqu'à la mission 12b (OP-N113) | Acceptée, 9 novembre 2026 |
| ADR-169 | Mission 8 : ordres locaux à deux personnes versés à l'audit du central | Acceptée, 9 novembre 2026 |
| ADR-170 | Mission 8 : abandon du retour de l'autorité par une seconde demande (OP-N114) | Acceptée, 9 novembre 2026 |
| ADR-171 | Mission 8 : `edge_base_url` et `authority_epoch` facultatifs au schéma `Problem` | Acceptée, 9 novembre 2026 |
| ADR-172 | Mission 8 : conditions de caution et d'activation répliquées vers la passerelle | Acceptée, 9 novembre 2026 |
| ADR-173 | Mission 8 : trace en base d'un rendu d'autorité bloqué | Acceptée, 9 novembre 2026 |
| ADR-174 | Mission 8 : droits du rôle `cashless_edge` pour la réception des lots (WP13) | Acceptée, 9 novembre 2026 |
| ADR-180 | Authentification des festivaliers par code, servie avant la mission 10a ; code rendu en en-tête par le faux envoyeur (OP-N120) | Acceptée, 10 novembre 2026 |
| ADR-181 | Secrets PSP de démo et simulation du paiement par le festivalier, hors production (OP-N121) | Acceptée, 10 novembre 2026 |
| ADR-182 | Mission 8 : preuve du bracelet au central, `edge_tap_proof` (WP13) | Acceptée, 10 novembre 2026 |
| ADR-183 | Mission 8 : lecture des bracelets à sceller pour le travailleur de colis (WP15) | Acceptée, 10 novembre 2026 |
| ADR-184 | Mission 8 : clé de contenu des colis de mots de passe dérivée, sans état (WP15) | Acceptée, 10 novembre 2026 |
| ADR-185 | Mission 8 : ordre de dépense répliqué vers la passerelle | Acceptée, 10 novembre 2026 |
| ADR-186 | Mission 8 : purge des secrets de la passerelle, effacement incomplet consigné (WP24) | Acceptée, 11 novembre 2026 |
| ADR-187 | Mission 8 : lot de la passerelle sans opération pour verser un ordre de purge | Acceptée, 11 novembre 2026 |
| ADR-188 | Mission 8 : `pack_verified` des ventes relayées cru par le central, sans preuve vérifiable | Acceptée, 12 novembre 2026 |
| ADR-189 | Mission 9a : contre-passation d'un `WALLET_REFUND` de source `BACKOFFICE` acceptée partout où `WALLET_REFUND` l'est ; renforcements de la mission | Acceptée (décision du porteur du 13/11/2026) |
| ADR-190 | Mission 9a : seuil de la seconde personne au guichet appliqué au cumul des espèces sorties | Acceptée (renforcement, décision du porteur du 16/11/2026) |
| ADR-191 | Mission 9a : `FAILED` refusé au proposant et à l'exécutant ; une seule personne habilitée recrédite (OP-N126) | Acceptée (décision du porteur du 16/11/2026) ; ouvert, levée proposée : 9b |
| ADR-192 | Mission 9a : code du titulaire consommé avant l'écriture de sa décision (OP-N124) | Acceptée (décision du porteur du 16/11/2026) ; ouvert, levée : mission 9b (confirmée le 16/11/2026) |
| ADR-193 | Mission 9a : quota de codes par numéro commun à tous les usages, alerte de `BLOCK` réduite à une ligne d'audit (OP-N125) | Acceptée (décision du porteur du 16/11/2026) ; ouvert, levée : mission 12b (confirmée le 16/11/2026) |
| ADR-194 | Mission 9a : contradiction C-001, FR-012 « sans titulaire vérifié » inatteignable par `/me` (OP-N127) | Acceptée (décision du porteur du 16/11/2026) ; OP-N127 clos |
| ADR-195 | Mission 9a : limites relevées en relecture du guichet enchaîné (OP-N128) | Acceptée (porteur, 16/11/2026) ; ouvert, levée : mission 9b |
| ADR-196 | Mission 9a : ordre des états d'une demande de remboursement gardé par l'API seule (OP-N130) | Acceptée (décision du porteur du 16/11/2026) ; ouvert, levée : mission 9b |
| ADR-197 | Mission 9b : copie externe des scellements simulée jusqu'à la 12b (OP-N131) | Acceptée |
| ADR-198 | Mission 9b : alertes d'exploitation sans envoi à une personne (OP-N132) | Acceptée |
| ADR-199 | Mission 9b : propriétaire des fonctions `ops_*` et `pg_read_all_stats` (OP-N133) | Acceptée |
| ADR-200 | Mission 9b : unicité des lignes de relevé par compte (renforcement) ; correction de `data-model.md` | Acceptée |
| ADR-201 | Mission 9b : renforcements de la phase 1 de base (WP02, WP03, WP04, WP05) | Acceptée |
| ADR-202 | Mission 9b : rapprochement automatique par signe et montant (renforcement) | Acceptée |
| ADR-203 | Mission 9b : recrédit d'un `FAILED` et rapprochement, verrou de `refund_request` (levée d'OP-N126) ; arbitrages de la route 15 | Acceptée |
| ADR-204 | Mission 9b : versements (rôle selon le bénéficiaire, droit net, export) ; résultat d'approbation `WALLET_REFUND` (OP-N137, OP-N147) | Acceptée ; Modifiée par ADR-295 et ADR-296 |
| ADR-205 | Mission 9b : étapes de clôture (régularisation `NET_OF_REFUNDS`, casse `OPERATOR`, verrous, portée) (OP-N141) | Modifiée par ADR-438 |
| ADR-206 | Mission 9b : réclamations tardives (charge revalidée, LEGAL refusé, CASH, remboursement sans frais) (OP-N138) | Acceptée |
| ADR-207 | Mission 9b : remboursement tardif en mobile money vers un autre numéro, sans code de vérification (OP-N139) | Acceptée |
| ADR-208 | Mission 9b : contradictions 2, 3 et 5 de `research.md` | Acceptée |
| ADR-209 | Mission 9b : relevés et export comptable (ventes internes, `closing_balance`, bornes UTC) (OP-N142, OP-N143) | Acceptée |
| ADR-210 | Mission 9b : levées d'OP-N82 (rapprochement), OP-N123, OP-N124, OP-N126, OP-N128, OP-N130 | Acceptée |
| ADR-211 | Mission 9b : masque du résultat des demandes d'approbation (levée d'OP-N147) | Acceptée |
| ADR-212 | Mission 9b : ligne de relevé importée après le recrédit d'un `FAILED` (reste d'OP-N126) | Acceptée |
| ADR-213 | Mission 9b : renommage des enums Dart générés | Acceptée |
| ADR-214 | Mission 9b : seconde personne pour `PAYOUT_FAILED` (amende FR-012) | Acceptée |
| ADR-215 | Mission 9b : ajouts du contrat admis par le contrôle de stabilité, descriptions réécrites épinglées | Acceptée |
| ADR-216 | Mission 11a : lots et statut des bracelets par fonctions (OP-N60, OP-N79) | Acceptée |
| ADR-217 | Mission 11a : processus `vendor-pin`, appel signé, anti-rejeu (OP-N76) | Acceptée |
| ADR-218 | Mission 11a : IBAN masqué et chiffré, clé dans l'API (OP-N140) | Acceptée |
| ADR-219 | Mission 11a : garde d'insertion des remboursements (OP-N145) | Acceptée |
| ADR-220 | Mission 11a : versements et plafond de régularisation (OP-N137, OP-N141) | Acceptée |
| ADR-221 | Mission 11a : grand livre rendu par l'inscription (OP-N116) | Acceptée |
| ADR-222 | Mission 11a : App Attest côté serveur, non branché (OP-N64) | Acceptée |
| ADR-223 | Mission 11a : décisions du porteur du 18/11/2026 et amendements de la spec | Acceptée |
| ADR-224 | Mission 11a : limites résiduelles relevées en relecture (OP-N154 à OP-N162) | Acceptée |
| ADR-225 | Mission 10a : contrat, colonne `printed_number`, deux motifs de ligne et réponse `422` de `revokeKycVerification` | Acceptée |
| ADR-226 | Mission 10a : fonctions d'identification au guichet par la base (FR-001 à FR-006) | Acceptée |
| ADR-227 | Mission 10a : règle de l'agent titulaire (C-005) et contradiction SPECIFICATION §6.3 point 5 | Acceptée |
| ADR-228 | Mission 10a : rotation immédiate du secret des codes de rattachement (OP-N47 levé) | Acceptée |
| ADR-229 | Mission 10a : chaîne d'envoi des codes, code en mémoire, trois faux refusés en production | Acceptée |
| ADR-230 | Mission 10a : `/me`, numéro imprimé et avis de solde provisoire par terminal et grand livre | Acceptée |
| ADR-231 | Mission 10a : décisions du porteur du 20/11/2026 et limites résiduelles (OP-N163 à OP-N169) | Acceptée |
| ADR-232 | Mission 10a : changement du secret des codes sans hausse de version, limite consignée (OP-N172) | Acceptée |
| ADR-233 | Mission 9c : rendu partiel en espèces au guichet, autorisé par le prestataire, activé par l'organisateur | Acceptée ; retirée par la mission B (ADR-307, ADR-309) |
| ADR-234 | Mission 9c : limites et écarts relevés (OP-N173 à OP-N184) | Acceptée ; retirée par la mission B (ADR-307, ADR-309) |
| ADR-235 | Mission 11b : routes serveur du back-office, décisions du porteur du 24/11/2026 | Acceptée |
| ADR-236 | Mission 11b : limites et écarts relevés (OP-N185 à OP-N198) | Acceptée |
| ADR-237 | Mission 12b-1 : adaptateurs des fournisseurs choisis, décisions du porteur du 26/11/2026 | Acceptée |
| ADR-238 | Mission 12b-1 : PayDunya, preuve d'origine fixe, carte non créditée, rapprochement manuel (OP-N199 à OP-N201) | Acceptée |
| ADR-239 | Mission 12b-1 : attestations Android (exception) et Apple (contrôles reportés), OP-N202 et OP-N203 | Acceptée |
| ADR-240 | Mission 12b-1 : limites et écarts relevés (OP-N204 à OP-N211) | Acceptée |
| ADR-241 | Mission 12b-2 : autorité des terminaux et signataire des jetons d'appareil sur AWS KMS, décisions du porteur du 30/11/2026 | Acceptée |
| ADR-242 | Mission 12b-2 : limites et écarts relevés (OP-N214 à OP-N217) | Acceptée |
| ADR-243 | App festivalier : une seule app, habillée selon l'événement | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-244 | App festivalier : prestataire retrouvé depuis le code imprimé, ou choisi dans la liste des événements | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-245 | App festivalier : code PIN de paiement vérifié par le serveur, sans biométrie en V1 | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-246 | App festivalier : messages par WhatsApp ou SMS, sans notifications de l'app en V1 | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-247 | App festivalier : page du PSP dans un onglet de navigateur par-dessus l'app, retour par lien du domaine | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-248 | App festivalier sans réseau : dernier état connu, déclaration de perte mise en file | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-249 | App festivalier en cinq langues : français, anglais, espagnol, italien, portugais | Acceptée, 17 novembre 2026 ; Modifiée par ADR-276 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-250 | App festivalier publiée par une société de la plateforme | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-251 | App festivalier : neuf modules, réalisés dans l'ordre, contre un serveur simulé | Acceptée, 17 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-252 | Borne de recharge en libre-service (`SELF_TOPUP_KIOSK`), sans espèces, toujours en ligne | Acceptée ; tri ADR-408 : **abandonnée** |
| ADR-253 | Borne : appareil dédié, bracelet identifié par lecture NFC seulement | Acceptée ; tri ADR-408 : **abandonnée** |
| ADR-254 | Borne : solde affiché, recharge suivie jusqu'à son état final, écran effacé | Acceptée ; Modifiée par ADR-278 ; tri ADR-408 : **abandonnée** |
| ADR-255 | Recharge PSP lancée avec une lecture (`tap_id`), une recharge par lecture | Acceptée ; Modifiée par ADR-292 ; tri ADR-408 : **abandonnée** |
| ADR-256 | Borne : limites contre les abus, côté serveur | Acceptée ; tri ADR-408 : **abandonnée** |
| ADR-257 | Borne : maintenance par code à usage unique signé | Acceptée ; tri ADR-408 : **abandonnée** |
| ADR-258 | App terminal : neuf modules | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-259 | App terminal : ordre de réalisation, simulateur de puce, faux serveur | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-260 | Générateur Dart maison du contrat | Abandonnée le 23/11/2026, remplacée par ADR-290 (K11) ; tri ADR-408 : **abandonnée** |
| ADR-261 | Client Dart sur un transport abstrait `ApiTransport` | Acceptée ; Modifiée par ADR-290 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-262 | Authentification par la pile réseau native et jeton lié | Acceptée ; Modifiée par ADR-290 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-263 | État de l'app : un Bloc par automate | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-264 | Connexion du personnel : vendeurs sur le terminal, caissiers et superviseurs en ligne | Acceptée ; Modifiée par ADR-290 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-265 | Jeton d'approbation sur place (`createApprovalToken`) | Acceptée ; Modifiée par ADR-290 ; tri ADR-408 : en vigueur |
| ADR-266 | Verrouillage : app propriétaire de l'appareil sur la borne, épinglage ailleurs | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-267 | Type d'appareil cohérent avec le mode, contrôlé par la base | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-268 | Reçus : affichés partout, imprimés au guichet en option | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-269 | Déclaration de perte au guichet | Acceptée ; Modifiée par ADR-290 ; tri ADR-408 : en vigueur |
| ADR-270 | Remise en stock d'un bracelet `POOL` au guichet | Acceptée ; Modifiée par ADR-290 ; tri ADR-408 : en vigueur |
| ADR-271 | Confiance dans le serveur : autorité de certification de la plateforme seule | Acceptée ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-272 | App terminal sur Android seulement en V1 | Remplacée par ADR-290 ; tri ADR-408 : **abandonnée** |
| ADR-273 | Langues : six langues, arabe compris | Acceptée ; Modifiée par ADR-276 ; tri ADR-408 : **abandonnée** |
| ADR-274 | Libellés du catalogue : français obligatoire, traductions facultatives | Acceptée ; Modifiée par ADR-276 ; tri ADR-408 : gardée pour les applications mobiles ; Remplacée par ADR-454 |
| ADR-275 | Unité affichée : UV pour le solde et les paiements, FCFA pour l'argent réel (« 1 UV = 1 FCFA ») | Acceptée, 18 novembre 2026, complétée les 22 et 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-276 | App terminal en cinq langues, sans arabe ; langue choisie à l'enrôlement, préférence de chaque personne | Acceptée, 22 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-277 | Vendeurs : habilitation par point de vente, PIN tiré ou choisi, code d'activation | Acceptée, 22 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-278 | Verrouillage par inactivité, et déverrouillage d'une session pendant une coupure | Acceptée, 22 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-279 | Déblocage d'un vendeur | Acceptée, 22 novembre 2026, adaptée le 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-280 | Superviseurs rattachés à l'organisateur, habilités par événement | Acceptée, 22 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-281 | Appel d'un superviseur depuis un stand ou un guichet | Acceptée, 22 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-282 | Historique et export des transactions sur le terminal | Acceptée, 22 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-283 | Écrans « Mon compte » et « État du terminal » | Acceptée, 22 novembre 2026 ; tri ADR-408 : gardée pour les applications mobiles |
| ADR-284 | Commerçants rattachés à l'organisateur | Acceptée, 22 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-285 | Code d'enrôlement des terminaux : 8 caractères, créé par l'organisateur | Acceptée, 22 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-286 | Caissiers : compte en ligne géré par l'organisateur | Acceptée, 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-287 | E-mails envoyés par le compte de messagerie du prestataire | Acceptée, 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-288 | SMS : compte de la plateforme ou du prestataire, facturation par lots | Acceptée, 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-289 | Un seul serveur d'identité, configuré par la plateforme | Acceptée, 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-290 | Réconciliation du 23/11/2026 : décisions K1 à K11 et M1 | Acceptée, 23 novembre 2026 ; tri ADR-408 : en vigueur |
| ADR-291 | SPEC 2.0, §0 à §4 : décisions du porteur des 24 et 25/11/2026 (Q1, Q2, Q4, Q5) | Acceptée, 24 et 25 novembre 2026 ; Modifiée par ADR-307, ADR-394 ; tri ADR-408 : en vigueur |
| ADR-292 | Achats d'UV : app et borne encaissées par le prestataire, guichet en « Espèces » ou « Autre » | Acceptée, 25 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-293 | Moyen « Autre » au guichet : seuil, preuve, plafond et comptage | Acceptée, 25 novembre 2026, valeurs confirmées le 26 novembre 2026 ; tri ADR-408 : en partie en vigueur (ce que la SPEC a repris) |
| ADR-294 | Deux détenteurs d'argent par événement, compensation entre prestataire et organisateur | Acceptée, 25 novembre 2026 ; **remplacée par ADR-313** (grands livres `PLATFORM`) ; tri ADR-408 : **abandonnée** |
| ADR-295 | Versements programmés : délais en cascade, départ, calendrier des jours ouvrés | Acceptée, 24 et 25 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-296 | Versements : validation, confirmation, échec et blocage | Acceptée, 24 et 25 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-297 | Contestation d'un versement vers le haut, selon la confiance | Acceptée, 25 novembre 2026, durée confirmée le 26 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-298 | Grand livre : comptes du moyen « Autre », type `TOPUP_OTHER`, compensation entre détenteurs | Acceptée, 26 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-299 | Caution payée à part (mode D) : espèces seulement, rendue en espèces | Acceptée, 26 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-300 | Configurations PSP du prestataire, moyens activés événement par événement | Acceptée, 27 novembre 2026 ; point 2 remplacé par ADR-303 ; tri ADR-408 : **abandonnée** |
| ADR-301 | Remboursement par virement bancaire payé par le prestataire | Acceptée, 27 novembre 2026 ; sans objet depuis ADR-302 ; tri ADR-408 : **abandonnée** |
| ADR-302 | Simplification : pas de borne, pas de remboursement, portefeuille de l'app permanent | Acceptée, 27 novembre 2026 ; tri ADR-408 : en partie en vigueur (ce que la SPEC a repris) |
| ADR-303 | Moyens de paiement de l'app réglés par le prestataire, sans choix par événement | Acceptée, 27 novembre 2026 ; tri ADR-408 : portée par une mission |
| ADR-304 | Simplifications des parcours et passerelle locale reportée en V2 | Acceptée, 30 novembre 2026 ; tri ADR-408 : en partie en vigueur (ce que la SPEC a repris) |
| ADR-305 | Revue de cohérence n° 5 : priorité de la SPEC, activation, caution, clôture, portefeuille de l'app | Acceptée, 30 novembre 2026 ; Modifiée par ADR-307, ADR-394 ; tri ADR-408 : en partie en vigueur (ce que la SPEC a repris) |
| ADR-306 | Questions restantes : usages de l'app selon le pays (P8), achat au guichet, délai et validation des versements, rappels | Acceptée, 30 novembre 2026 ; tri ADR-408 : en partie en vigueur (ce que la SPEC a repris) |
| ADR-307 | SPEC 2.0 : incorporée au fur et à mesure, cible séparée, numérotation continue, retraits du contrat autorisés, retrait de la 9c | Acceptée, 1er décembre 2026 ; Modifiée par ADR-394 |
| ADR-308 | Passerelle locale reportée en V2 : garde en base, interrupteur de test par prestataire, refus de démarrer, contrat, CI | Acceptée, 2 décembre 2026 (mission A) |
| ADR-309 | Retrait des remboursements de solde : garde sur l'historique, contestation tardive retirée, casse au guichet de retour | Acceptée, 2 décembre 2026 (mission B, implémentée et relue le 02/12/2026, acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main) |
| ADR-313 | Plateforme émettrice et détentrice des fonds, conversion explicite en UV, dette du guichet, versement unique au prestataire | Acceptée, 3 décembre 2026 (mission J, plan) ; remplace ADR-294 ; modifie ADR-70, ADR-298 ; Modifiée par ADR-407 |
| ADR-314 | `desk_debt_writeoff_open_at` en `SECURITY DEFINER` étroit (migration 0109) | Acceptée, 4 décembre 2026 (mission J, WP06, décision du porteur) ; complète ADR-313 |
| ADR-315 | Accès HTTP d'un `PLATFORM_ADMIN` aux prestataires : reporté, passage en créance prouvé par les services seulement | Acceptée, 4 décembre 2026 (mission J, décision du porteur) ; écart consigné (OP-N237) |
| ADR-316 | Couverture de l'émission conforme à la spec : aucun crédit de portefeuille payé hors achat d'UV, écart « converti − en circulation − dépensé − casse » (migration 0110) | Acceptée, 4 décembre 2026 (mission J, revue post-fusion, constats I1 et I2 ; correction demandée par le porteur) ; complète ADR-313 ; lève OP-N242 |
| ADR-317 | Back-office : sessions en base chiffrées, authentification récente, plafond par adresse, CSP à nonce | Acceptée, 4 décembre 2026 (mission 14b, décision du porteur) ; lève ADR-310 ; écarts consignés (OP-N246) |
| ADR-318 | Back-office : apparence des maquettes PC v2 (mission 14c) | Acceptée, 6 décembre 2026 (mission 14c, décisions du porteur) ; aucun écart de sécurité ; restes consignés (OP-N247 à OP-N255) |
| ADR-319 | Back-office : écrans du prestataire et de la plateforme (mission 14d), relais étendu de 22 opérations | Acceptée, 6 décembre 2026 (mission 14d) ; aucun écart de sécurité ; restes consignés (OP-N256 à OP-N261) |
| ADR-320 | Back-office : cycle de l'événement de l'organisateur (mission 14e), relais étendu de 14 opérations, libellé d'objet | Acceptée, 7 décembre 2026 (mission 14e) ; aucun écart qui affaiblit la sécurité ; restes consignés (OP-N263 à OP-N270) |
| ADR-336 | Back-office 14m : compte SMS réglé par la plateforme, secret scellé par l'anneau SMTP ; modifie ADR-288 | Acceptée, 10 décembre 2026 ; modifiée par ADR-434 |
| ADR-353 | Profil de l'utilisateur : la minimisation de §13.5 est élargie (mission K) | Acceptée, 12 décembre 2026 |
| ADR-354 | Photo du profil chiffrée en base, clé dans la configuration du processus (mission K) | Acceptée, 12 décembre 2026 ; écart de sécurité consigné : OP-N326 |
| ADR-355 | Lecture nominative du profil et statistiques d'audience (mission K) | Acceptée, 12 décembre 2026 |
| ADR-356 | Mission K : cinq routes du personnel hors de la garde d'idempotence RISK-2 | Acceptée, 13 décembre 2026 ; écart consigné : OP-N329 |
| ADR-357 | Mission K : fonctions DEFINER du numéro et du personnel, identité fournie par l'API (revue post-fusion) | Acceptée, 13 décembre 2026 ; écart consigné : OP-N330 |
| ADR-358 | Mission E : portée `EVENT` de `SUPERVISOR` et `CASHIER` imposée par l'API, contrainte en base inchangée | Acceptée, 13 décembre 2026 ; écart consigné : OP-N331 |
| ADR-359 | Mission E : compte de service Keycloak élargi à la désactivation, la réactivation et au PIN du personnel | Acceptée, 13 décembre 2026 ; écart consigné : OP-N332 |
| ADR-360 | Mission E : PIN des caissiers et superviseurs vérifié dans un royaume Keycloak dédié, par échange direct | Acceptée, 13 décembre 2026 ; écart consigné : OP-N333 |
| ADR-361 | Mission E : jeton du caissier lié au terminal en base, et non par certificat (RFC 8705) | Acceptée, 13 décembre 2026 ; écart consigné : OP-N334 |
| ADR-362 | Mission E : jeton d'approbation signé par Keycloak, liaison à l'action tenue en base | Acceptée, 13 décembre 2026 ; écart consigné : OP-N335 |
| ADR-363 | Mission E : déblocage d'un vendeur par tout `SUPERVISOR` d'un événement de l'organisateur | Acceptée, 14 décembre 2026 ; écart consigné : OP-N337 |
| ADR-364 | Mission E : `staff_mirror_mark_synced` ajoutée hors de la liste fermée E12 | Acceptée, 14 décembre 2026 ; consignée : OP-N338 |
| ADR-365 | Mission E : lecture du sujet Keycloak du miroir par l'API (`staff_mirror_subject`) | Acceptée, 14 décembre 2026 ; consignée : OP-N339 |
| ADR-366 | Mission E : code d'accès du caissier remis en personne seulement ; SMS et e-mail refusés en `409` | Acceptée, 14 décembre 2026 ; consignée : OP-N340 |
| ADR-367 | Mission E : déblocage depuis un terminal sans session (`unlockVendor`, `unlockCashier`) | Acceptée, 14 décembre 2026 ; consignée : OP-N341 |
| ADR-368 | Mission E : mode du PIN d'un vendeur quand son commerçant a plusieurs participations | Acceptée, 14 décembre 2026 ; consignée : OP-N342 |
| ADR-369 | Mission E : état de connexion du personnel lisible par l'API (`staff_login_state`) | Acceptée, 14 décembre 2026 ; consignée : OP-N343 |
| ADR-370 | Mission E : réductions de droits (renforcements) : l'`OPERATOR_ADMIN` perd `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, commerçants et vendeurs | Acceptée, 15 décembre 2026 ; renforcement, aucun OP |
| ADR-371 | Mission E : réactivation d'une personne par un `PLATFORM_ADMIN`, bornée aux `OPERATOR_ADMIN` | Acceptée, 15 décembre 2026 ; écart consigné : OP-N344 |
| ADR-372 | Mission E : contrainte `MERCHANT => parent_id` posée (migration `0131`) | Acceptée, 15 décembre 2026 ; renforcement, aucun OP |
| ADR-373 | Audit AU-1 : règlement, clôture et plafonds hors ligne à deux personnes (règle tenue par l'API) | Acceptée, 14 décembre 2026 ; écart consigné : OP-N345 |
| ADR-374 | Audit AU-3 : désactivation par l'organisateur, remplacée par celle de la mission E à la reprise de la PR #68 | Remplacée, 15 décembre 2026 ; OP-N346 sans objet |
| ADR-375 | Audit AU-3 : invitation par lien envoyée par e-mail, renvoi sans limite de fréquence | Acceptée, 15 décembre 2026 ; écart consigné : OP-N347 |
| ADR-376 | Audit AU-4 : `cash_refund_single_max` devient `deposit_cash_return_single_max` | Acceptée, 15 décembre 2026 ; aucun OP |
| ADR-377 | Mission AU : `listVendors` et `getVendor` ouverts à l'`ORGANIZER_ADMIN` pour les vendeurs des commerçants internes de son organisateur | Acceptée, 15 décembre 2026 ; écart consigné : OP-N348 |
| ADR-378 | Mission AU : recherche d'un compte par identifiant dans la liste fermée du compte de service `cashless-terminal`, `bruteForceStatus` retiré | Acceptée, 15 décembre 2026 ; écart consigné : OP-N349 |
| ADR-379 | Mission AU : `cashless_maint` enregistre un compte miroir retrouvé chez Keycloak (`staff_mirror_register_missing`) et la base journalise le rattrapage de la marque Keycloak | Acceptée, 16 décembre 2026 ; écart consigné : OP-N350 |
| ADR-380 | Mission AU : le `MERCHANT_ADMIN` invite, relance et retire les administrateurs de son commerçant par des opérations dédiées (MCH-08) | Acceptée, 16 décembre 2026 ; écart consigné : OP-N351 |
| ADR-381 | Mission AU : la marque « à synchroniser » (`kc_sync_pending`) est affichée dans la fiche de la personne, champ en lecture seule ajouté à `StaffUser` (question A8) | Acceptée, 16 décembre 2026 ; aucun écart de sécurité nouveau |
| ADR-382 | Mission AU : `grantRole` peut encore attribuer `MERCHANT_ADMIN` sur un commerçant interne (dette OP-N352 ; MCH-08 le refuse déjà) | Acceptée, 16 décembre 2026 ; écart de sécurité accepté (OP-N352) |
| ADR-383 | Revue spécification v3 : le profil de législation dépend du pays et n'est choisi par personne (révisée par l'ADR-388) | Acceptée, décision du porteur du 17/12/2026 |
| ADR-384 | Revue spécification v3 : contrat prestataire–organisateur négocié (proposé, accepté ou refusé), accepté par les deux parties avant `LIVE`, figé ensuite | Acceptée, décision du porteur du 17/12/2026 |
| ADR-385 | Revue spécification v3 : le détenteur des fonds est un élément du contrat prestataire–organisateur, recopié dans l'événement | Acceptée, décision du porteur du 17/12/2026 |
| ADR-386 | Revue spécification v3 : un contrat par événement ; modèles de contrat nommés par pays, créés par duplication puis édition | Acceptée, décision du porteur du 17/12/2026 |
| ADR-387 | Revue spécification v3 : l'organisateur publie l'événement ; le prestataire l'accepte ou le refuse (motif obligatoire) ; le retrait ou le refus supprime le contrat | Acceptée, décision du porteur du 17/12/2026 |
| ADR-388 | Revue spécification v3 : pays, devise et fuseau par défaut et modifiables avant publication ; le prestataire ne crée pas d'événement ; droits sur le contrat | Acceptée, décision du porteur du 17/12/2026 |
| ADR-389 | Revue spécification v3 : plafonds du profil en UV, date butoir des UV fixée par la plateforme, répartition profil de législation / contrat | Acceptée, décision du porteur du 17/12/2026 |
| ADR-390 | Revue spécification v3 : aucune écriture sur le grand livre d'un événement avant l'acceptation de son contrat | Acceptée, décision du porteur du 17/12/2026 |
| ADR-391 | Revue spécification v3 : `psp_fee_bearer` devient un élément du contrat prestataire–organisateur | Acceptée, décision du porteur du 17/12/2026 |
| ADR-392 | Revue spécification v3 : version du profil gardée par écriture, profil permanent, `valid_from` du contrat, API des contrats par événement | Proposée, 17 décembre 2026 |
| ADR-393 | Revue spécification v3 : hors ligne autorisé par le prestataire pour chaque événement, accepté par l'organisateur, plafonds rabaissés seulement | Acceptée, décision du porteur du 17/12/2026 |
| ADR-394 | Priorité des sources : un ADR accepté postérieur au schéma prime sur lui (audit, D-001) | Acceptée, décision du porteur du 17/12/2026 |
| ADR-395 | Contrôle automatique des failles connues des dépendances (alertes GitHub et CI) | Acceptée, décision du porteur du 18/12/2026 |
| ADR-396 | Robustesse de l'API : une seule fabrique de pools, coupure de PostgreSQL sans arrêt du processus, délais de connexion et HTTP | Acceptée, lot autorisé par le porteur le 18/12/2026 |
| ADR-397 | Résultat d'un versement à deux personnes, payé comme en échec ; modifie ADR-214 (audit, D-009) | Acceptée, décision du porteur du 18/12/2026 ; codée (missions RS et MU) |
| ADR-398 | Acceptation du contrat par un seul `ORGANIZER_ADMIN` réauthentifié ; avertissement si un seul administrateur (audit, D-011, D-012) | Acceptée, décision du porteur du 18/12/2026 ; à coder (mission v3) |
| ADR-399 | Événement annulé : soldes payés remboursés hors du système ; seule exception à ADR-302 (audit, D-022) | Acceptée, décision du porteur du 18/12/2026 ; modalités ouvertes (OP-N373), pas codée |
| ADR-400 | Le schéma réel est le résultat des migrations ; schéma consolidé produit et contrôlé par la CI ; modifie ADR-394 (audit, D-026) | Acceptée, décision du porteur du 18/12/2026 ; codée par la mission MU |
| ADR-401 | Le festivalier est informé du non-remboursement par les conditions générales seulement (audit, D-031) | Acceptée, décision du porteur du 18/12/2026, risque accepté |
| ADR-402 | Panne grave pendant `LIVE` : 5 minutes de données perdues au plus, reprise en 1 heure ; trois événements simultanés ; complète ADR-45 (audit, D-033, D-034) | Acceptée, décisions du porteur du 18/12/2026 ; à prouver |
| ADR-403 | Double authentification obligatoire des administrateurs (audit, D-036) | Acceptée, décision du porteur du 18/12/2026 ; à configurer (mission d'hébergement) |
| ADR-404 | Fermeture du compte et copie des données sur demande au support, sans écran dans l'app (audit, D-039) | Acceptée, décision du porteur du 18/12/2026, risque accepté ; Remplacée par ADR-453 |
| ADR-405 | Alertes critiques envoyées à une personne d'astreinte, seconde personne après 10 minutes ; modifie ADR-198 (audit, D-041) | Acceptée, décision du porteur du 18/12/2026 ; à coder |
| ADR-406 | Deux environnements, démo et production, sans recette (audit, D-042) | Acceptée, décision du porteur du 18/12/2026, risque accepté ; Remplacée par ADR-451 |
| ADR-407 | Modèle `LEGACY` retiré, scénario de référence réécrit en `PLATFORM`, production sur base neuve ; modifie ADR-313 (audit, D-043) | Acceptée, décision du porteur du 18/12/2026 ; codée par la mission MU |
| ADR-408 | Tri des ADR-243 à 306 et des missions restantes de la SPEC 2.0 ; fin de la réserve d'ADR-307 (audit, D-003, D-044, D-045) | Acceptée, décision du porteur du 18/12/2026 |
| ADR-409 | Graphes d'un événement au back-office : quatre lectures ; `MERCHANT_ADMIN` lit les deux premières pour ses propres ventes (mission 14o) | Acceptée, décision du porteur du 21/12/2026 |
| ADR-410 | Noms rendus avec chaque vente ; nom du vendeur lisible par tous ceux qui voient la vente (mission 14o, OP-N377) | Acceptée, décision du porteur du 21/12/2026 |
| ADR-411 | La SPEC passe au premier rang de la règle de priorité (R1 de la SPEC 2.0) ; tests, schéma et contrat alignés sur elle ; modifie ADR-307 et ADR-394 | Acceptée, décision du porteur du 21/12/2026, risque accepté |
| ADR-412 | Mission RS : restes de C, D, F et G de la SPEC 2.0 en une mission, avec le code, avant MU ; modifie l'ordre d'ADR-408 et de D-046 | Acceptée, décision du porteur du 21/12/2026, risque accepté |
| ADR-413 | Versement unique préparé par le système, validé par une personne de la plateforme ; la plateforme agit sur le versement, le prestataire le lit ; redevance liée à un versement `PLATFORM` (mission RS, OP-N378) | Acceptée, décision du porteur du 21/12/2026, risque accepté |
| ADR-414 | Rappels de clôture par e-mail et notification du back-office seulement ; SMS et WhatsApp retirés de ces rappels (mission RS) ; modifie ADR-335 | Acceptée, décision du porteur du 21/12/2026 |
| ADR-415 | Pas de restitution d'un bracelet dont la caution est de mode C (mission RS) | Acceptée, décision du porteur du 21/12/2026 |
| ADR-416 | Photo du reçu d'un achat « Autre » contre-passé gardée sans échéance, en attendant la durée maximale fixée avec le juriste (OP-N325) ; complète ADR-352 | Acceptée, décision du porteur du 22/12/2026 |
| ADR-417 | Photos (reçus « Autre », puis profil) dans un stockage S3 privé, chiffrées par l'API, au lieu de la base ; modifie ADR-352 et ADR-354 | Acceptée, décision du porteur du 22/12/2026 |
| ADR-418 | Modèle `PLATFORM` : redevance et casse légale versées sur demande à deux personnes ; résultat de versement refusable puis ressaisi ; complète ADR-413 | Acceptée, décision du porteur du 22/12/2026 |
| ADR-419 | Contre-passation partielle d'un achat « Autre » admise par la base tant qu'aucune route ne la permet (OP-N379) | Acceptée, décision du porteur du 22/12/2026 |
| ADR-420 | Décisions issues des relectures de WP09, WP10, WP15 et WP17 | Acceptée, décision du porteur du 22/12/2026 |
| ADR-421 | Pas de fermeture de caisse sur un comptage périmé | Acceptée, décision du porteur du 22/12/2026 |
| ADR-422 | Comptage au back-office quand le terminal de la caisse est révoqué | Acceptée, décision du porteur du 22/12/2026 |
| ADR-423 | Le plafond mensuel compte les achats « Autre » | Acceptée, décision du porteur du 22/12/2026 |
| ADR-424 | Connexion récente exigée pour exporter les versements | Acceptée, décision du porteur du 22/12/2026 |
| ADR-425 | Seuil d'essais d'enrôlement réglable de 3 à 10, et non de 3 à 20 ; modifie ADR-285 | Acceptée, décision du porteur du 21/12/2026 |
| ADR-426 | Une perte « Autre » ne charge jamais deux fois le payeur | Acceptée le 22/12/2026, sous l'autonomie donnée par le porteur (mission RS) |
| ADR-427 | Une perte « Autre » attend le rapprochement des autres achats d'une caisse en manque | Acceptée, décision du porteur du 23/12/2026 ; à coder (mission PE) |
| ADR-428 | `funds_model` quitte le contrat d'API avec le modèle `LEGACY` | Acceptée, décision du porteur du 24/12/2026 ; codée par la mission MU |
| ADR-429 | Virement d'un PSP vers la banque, enregistré à deux personnes de la plateforme | Acceptée, décision du porteur du 24/12/2026 ; codée par la mission MU |
| ADR-430 | La plateforme atteint une demande de virement PSP rattachée à un prestataire, pour cette seule action | Acceptée, décision du porteur du 24/12/2026 ; codée par la mission MU, relue par une personne |
| ADR-431 | Le justificatif d'un versement refait après un échec garde le détail par partie | Acceptée, décision du porteur du 24/12/2026 ; codée par la mission MU |
| ADR-432 | Suspension d'une configuration PSP de la plateforme : ouverte par la mission HE | Acceptée, décision du porteur du 24/12/2026 ; à coder (mission HE) |
| ADR-433 | Écritures manuelles sur anomalie : deux `OPERATOR_ADMIN`, trois types, bornes | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-434 | Compte SMS du prestataire si la plateforme l’autorise ; modifie ADR-336 | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-435 | Contenu des notifications refusées : 64 Ko, 30 jours, plafonné | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-436 | Coupure des transactions de plus de 60 s, rôles applicatifs seulement | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-437 | Pas de guichet de recharge sur iOS ; numéro de pièce complet hors de la mission AL | Acceptée, décision du porteur du 26/12/2026 |
| ADR-438 | Casse destinée au prestataire partagée selon le contrat ; modifie ADR-205 | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-439 | Destruction d’une clé programmée à 30 jours ; vues en `security_invoker` | Acceptée, décisions du porteur des 21 et 26/12/2026 ; codée (mission AL) |
| ADR-440 | Droit AWS `kms:DescribeKey` pour la seule administration des clés | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-441 | Frais d'activation prélevés sur le premier crédit payé (reprend ADR-305, point 3) | Acceptée, décision du porteur du 26/12/2026 (mission AL, codée par WP20) |
| ADR-442 | Une clé de bracelets du service de clés appartient à un seul prestataire | Acceptée, décision du porteur du 26/12/2026 ; codée (mission AL) |
| ADR-443 | Garde du profil de législation : le propriétaire des tables n'est pas visé | Acceptée, décision du porteur du 26/12/2026 (mission AL) |
| ADR-444 | Vente tardive ou indemnisation réglée après le versement unique : compensation à somme nulle | Acceptée, décision du porteur du 27/12/2026 ; codée (mission AL) |
| ADR-445 | Relevé par article : taxe extraite par ligne de vente | Acceptée, décision du porteur du 28/12/2026 ; codée (mission AL) |
| ADR-446 | Gros relevés : deux calculs à la fois, attente bornée, CSV par morceaux | Acceptée, décision du porteur du 28/12/2026 ; codée (mission AL) |
| ADR-447 | La base exige l'inverse exact, et une liste fermée, pour toute annulation | Acceptée, décision du porteur du 28/12/2026 ; codée (mission AL) ; modifiée par ADR-475 |
| ADR-448 | La base lie toute écriture de versement à son ordre | Acceptée, décision du porteur du 28/12/2026 ; codée (mission AL) |
| ADR-449 | Forme des autres écritures non contrôlée par la base : limite nommée, mission dédiée | Acceptée, décision du porteur du 28/12/2026 ; à coder (mission FE) |
| ADR-450 | Relevés : la commission rendue par une annulation reste classée « Commissions » | Acceptée, décision du porteur du 28/12/2026 ; codée (mission AL) |
| ADR-451 | Trois environnements : démo, recette et production | Acceptée, décision du porteur du 21/12/2026 ; à coder |
| ADR-452 | Accessibilité : WCAG 2.2 AA au back-office, règles propres aux terminaux | Acceptée, décision du porteur du 21/12/2026 ; à coder |
| ADR-453 | Droits des personnes : copie des données et fermeture du compte par l'API | Acceptée, décision du porteur du 21/12/2026 ; à coder |
| ADR-454 | Libellés du catalogue dans les cinq langues | Acceptée, décision du porteur du 21/12/2026 ; à coder |
| ADR-455 | Règles reprises de l'audit du 21/12/2026 | Acceptée, décision du porteur du 21/12/2026 ; à coder |
| ADR-456 | Annulation d'un événement | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-457 | Pays, devises et avis de non-remboursement | Acceptée, décision du porteur du 22/12/2026 ; à coder ; autre devise reportée après la V1 |
| ADR-458 | Règles du festivalier | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-459 | Voir son solde | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-460 | Versements et commerçants | Acceptée, décision du porteur du 22/12/2026 ; à coder ; modifiée par ADR-471 et ADR-472 |
| ADR-461 | Pourboires et bonus de recharge | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-462 | Espèces au guichet | Acceptée, décision du porteur du 22/12/2026 ; à coder ; à trancher avant le code (OP-N453) |
| ADR-463 | Clôture et crédits offerts | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-464 | Recharges et identification | Acceptée, décision du porteur du 22/12/2026 ; à coder ; numéro complet suspendu à l'avis du juriste (OP-N445) |
| ADR-465 | Terminaux | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-466 | Personnel, double validation et sécurité | Acceptée, décision du porteur du 22/12/2026 ; à coder ; en partie codée (mission AL) |
| ADR-467 | Prestataires, textes légaux et données | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-468 | Bracelets : fourniture et commandes | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-469 | Pilote | Acceptée, décision du porteur du 22/12/2026 ; à coder |
| ADR-470 | Fonds des festivaliers : compte de cantonnement | Acceptée, décision du porteur du 22/12/2026 ; à coder ; détail au juriste (OP-N442) |
| ADR-471 | Recharge en espèces saisie par erreur : annulation par le caissier et un superviseur | Acceptée, décision du porteur du 29/12/2026 ; à coder |
| ADR-472 | Versement quotidien dès le pilote | Acceptée, décision du porteur du 29/12/2026 ; à coder |
| ADR-473 | Règles d'argent du versement quotidien | Acceptée, décision du porteur du 29/12/2026 ; à coder |
| ADR-474 | Vocabulaire : « prestataire » devient « partenaire » | Acceptée, décision du porteur, reprise de la PR #86 le 29/12/2026 ; écrans et contrat à faire |
| ADR-475 | Correction ou annulation d'une recharge en espèces, à deux personnes ; modifie ADR-447, exécute ADR-471 | Acceptée, décision du porteur du 29/12/2026 ; codée (mission RE) |
| ADR-476 | Notification et alerte dans l'application du festivalier après une correction ; complète ADR-475 | Acceptée, décision du porteur du 29/12/2026 ; codée (mission RE) |

> Note du 23/11/2026 (réconciliation) : table complétée à partir des fiches (elle s'arrêtait à ADR-121, puis ADR-189 à 196). Les numéros 175 à 179 n'ont jamais été attribués. ADR-243 à 290 viennent de la réconciliation (`docs/adr_renumbering.yaml`). Pour les lignes ajoutées, le statut est repris du début de la fiche, qui fait foi.

---

## ADR-01 — Grand livre en partie double par pool de fonds, mono-devise

- **Statut** : Acceptée, septembre 2026.
- **Contexte.** Un système cashless encaisse l'argent des festivaliers avant qu'il ne soit dépensé. Cet argent appartient, à tout moment, à plusieurs parties : festivaliers, commerçants, organisateur, prestataire, plateforme. Il faut pouvoir dire à chaque instant qui a droit à quoi, et prouver que l'argent détenu couvre exactement ces droits.
- **Décision.** Un grand livre en partie double par « pool » (réserve d'argent réel dans une devise). Deux familles de comptes : argent et droits, plus un compte d'attente. Montants entiers signés (débit positif, crédit négatif). Une transaction ne traverse jamais deux grands livres ; les flux entre pools passent par un versement réel.
- **Conséquences.** L'invariant « somme des comptes = 0 » se vérifie par une requête. Les produits et charges de chaque partie sont des sous-comptes de ses droits : chaque entité reconstitue ensuite sa comptabilité légale par un export. Un support perdu ne touche pas la comptabilité.
- **Alternatives écartées.** Soldes stockés sans journal (impossible à auditer). Un grand livre unique multi-devises (conversions implicites, invariants plus faibles).
- **Références.** SPEC §5.1, §5.2.

## ADR-02 — Point d'écriture unique `post_transaction` en base

- **Statut** : Acceptée.
- **Contexte.** Le code sera écrit par un agent IA et évoluera vite. Une erreur de code applicatif ne doit pas pouvoir casser les invariants comptables.
- **Décision.** Une seule fonction SQL `SECURITY DEFINER` écrit dans le grand livre. Le rôle applicatif n'a ni `INSERT`, ni `UPDATE`, ni `DELETE` sur `journal_transaction`, `posting` et `account_balance`. La fonction valide l'équilibre, l'idempotence, l'état du grand livre, la période, l'autorité de débit, l'appartenance des comptes, le sens des soldes (agrégé par compte) et les plafonds. Un déclencheur différé revérifie l'équilibre au `COMMIT`. Les lignes sont en ajout seul.
- **Conséquences.** Les invariants tiennent même si NestJS a un bug. Les règles sont testables en pgTAP, sans l'application. Contrepartie : une partie de la logique est en PL/pgSQL, moins familière que TypeScript.
- **Alternatives écartées.** Contrôles uniquement dans NestJS (un seul oubli suffit à corrompre le grand livre). Contrôle ligne par ligne du découvert (refuse à tort une transaction valide dont un état intermédiaire est négatif).
- **Références.** SPEC §2.2, §5.4.

## ADR-03 — Idempotence par clé et empreinte du contenu

- **Statut** : Acceptée.
- **Contexte.** Terminaux, PSP et passerelle renvoient les mêmes opérations après une coupure. Un renvoi ne doit jamais débiter deux fois ; un bug qui réutilise une clé pour une autre opération ne doit pas passer inaperçu.
- **Décision.** Clé unique par grand livre, plus l'empreinte du contenu (`request_hash`). Même clé et même contenu : on renvoie la transaction existante. Même clé et contenu différent : refus et alerte. Insertion par `INSERT … ON CONFLICT DO NOTHING`, sûre en concurrence.
- **Conséquences.** Les renvois sont sans danger. Une réutilisation de clé est détectée au lieu d'être perdue en silence.
- **Alternatives écartées.** « SELECT puis INSERT » (course entre deux appels simultanés). Clé seule sans empreinte (un second webhook de montant différent serait ignoré sans alerte).
- **Références.** SPEC §5.1 (G5), §10.2.

## ADR-04 — Comptes chauds sans solde en cache

- **Statut** : Acceptée.
- **Contexte.** Les comptes de commission, de taxe et de PSP sont touchés par presque toutes les transactions. Verrouiller leur ligne de solde à chaque vente ferait attendre toutes les ventes de l'événement les unes après les autres.
- **Décision.** Ces comptes sont marqués `hot` : ni solde en cache ni verrou. Leur solde se calcule à la lecture et leur sens est contrôlé périodiquement. Un portefeuille ne peut jamais être chaud, car son découvert doit être refusé en temps réel.
- **Conséquences.** Pas de contention sur les comptes partagés. Le sens des comptes chauds n'est vérifié qu'a posteriori, ce qui est acceptable car ils ne sont jamais débités par les ventes.
- **Alternatives écartées.** Verrou sur chaque compte (goulot d'étranglement). Un compte par terminal pour tout (complexité des rapports ; gardé comme option pour les stands très actifs).
- **Références.** SPEC §5.2.

## ADR-05 — Cloisonnement par RLS et garde dans chaque fonction

- **Statut** : Acceptée.
- **Contexte.** Plusieurs prestataires partagent la même base. Une fonction `SECURITY DEFINER` contourne la Row Level Security : une revue a montré qu'un prestataire pouvait agir sur le bracelet d'un autre et lire son solde dans un message d'erreur.
- **Décision.** RLS forcée sur toutes les tables métier. Chaque fonction privilégiée appelle d'abord `assert_tenant` sur l'objet reçu. Un objet d'un autre prestataire donne la même erreur qu'un objet inexistant. Vues en `security_invoker`. Un test échoue si la garde est retirée.
- **Conséquences.** Isolation vérifiée par la base et par les tests. Chaque nouvelle fonction doit reprendre la garde.
- **Alternatives écartées.** Une base par prestataire (coût d'exploitation et de migration élevé pour un gain limité à ce stade).
- **Références.** SPEC §2.2, §13.1.

## ADR-06 — Stack : NestJS, PostgreSQL, KMS, Next.js, Flutter, monorepo

> Note du 1er octobre 2026 : version de PostgreSQL fixée à 17 au minimum par ADR-55.

- **Statut** : Acceptée.
- **Contexte.** Un seul développeur, assisté d'un agent IA, doit livrer une API, un back-office, deux apps mobiles et une passerelle.
- **Décision.** TypeScript et NestJS côté serveur (API et passerelle, même code), PostgreSQL sur AWS RDS, AWS KMS pour les clés, Next.js pour le back-office, Flutter pour le terminal et l'app festivalier, monorepo avec types générés depuis OpenAPI, interfaces en français et en anglais.
- **Conséquences.** Deux langages principaux (TypeScript, Dart), plus Kotlin pour le canal NFC natif. Les contrats partagés évitent les divergences entre clients et serveur.
- **Alternatives écartées.** Apps natives séparées Android et iOS (double coût). Serveur en Go ou Java (pas de partage de types avec le back-office).
- **Références.** SPEC §1.2, §2.1.

## ADR-07 — Liste fermée des types de transaction

- **Statut** : Acceptée, 28 septembre 2026.
> Note du 2 octobre 2026 : un 26ᵉ type, `BREAKAGE_REVERSAL`, est ajouté par ADR-67.
- **Contexte.** Les documents utilisaient des noms différents pour la même opération (par exemple `REFUND` et `WALLET_REFUND`, `PROMO_GRANT` et `PROMO_CREDIT`). Un agent IA qui code à partir de sources divergentes crée des types incohérents, et les rapports par type deviennent faux.
- **Décision.** Une liste fermée de types (25 au 30 septembre 2026), imposés par une contrainte `CHECK` sur `journal_transaction.type`, repris à l'identique dans OpenAPI, le scénario de référence et la spécification. Une contre-passation (`REVERSAL`) doit désigner l'original ; une correction manuelle (`ADJUSTMENT`) doit venir du back-office.
- **Conséquences.** Tout nouveau type exige une migration, un schéma d'écriture et des tests. Les rapports peuvent s'appuyer sur le type.
- **Alternatives écartées.** Texte libre documenté (dérive inévitable).
- **Références.** SPEC §5.3.

## ADR-08 — Codes d'erreur stables au format RFC 9457

- **Statut** : Acceptée.
- **Contexte.** Terminaux, apps et caisses tierces doivent réagir différemment à un solde insuffisant, un bracelet bloqué ou une bascule d'autorité. Les messages SQL bruts ne sont ni stables ni sûrs (ils peuvent révéler des données).
- **Décision.** Erreurs `application/problem+json` avec un code métier pris dans une énumération `ProblemCode`. Les codes ne changent jamais de sens ; on en ajoute. Chaque refus de la base a son propre SQLSTATE (classe `CL`), traduit un à un en `ProblemCode` : l'API ne lit jamais le texte d'un message SQL.
- **Conséquences.** Les clients codent contre des codes, pas contre des textes. Les messages SQL, en français et parfois porteurs de données, ne sortent jamais de l'API.
- **Alternatives écartées.** Codes HTTP seuls (trop pauvres). Messages libres.
- **Références.** SPEC §5.7, §10.1.

## ADR-09 — Calculs entiers, taxe extraite du TTC ligne par ligne

- **Statut** : Acceptée.
- **Contexte.** Les frais et commissions sont annoncés TTC aux clients. Il faut que la somme HT + taxe soit exactement égale au TTC, que chaque ligne soit explicable, et que l'implémentation TypeScript et le tableur donnent les mêmes chiffres.
- **Décision.** Montants entiers en unités mineures, taux en points de base. Arrondi au plus proche, la moitié s'éloignant de zéro (comme la fonction ARRONDI d'Excel). Chaque frais est arrondi une fois, sur sa propre base. Dans une transaction, les frais TTC de même bénéficiaire et de même taux sont additionnés, puis la taxe est extraite une fois de cette somme, et le HT se déduit par différence. Partage : première part arrondie, la seconde reçoit le reste. Annulation : lignes opposées, jamais recalculées.
- **Conséquences.** Aucun centime perdu ou créé. Une ligne de taxe par bénéficiaire et par transaction, ce qui garde le lien avec l'opération. La taxe d'une période peut différer de quelques unités d'une taxe calculée sur le total de la période : écart à faire accepter par l'expert-comptable.
- **Alternatives écartées.** Calcul en flottants. Taxe calculée sur les totaux de la période (impossible à relier aux ventes). Taxe ligne par ligne sur chaque frais élémentaire (multiplie les arrondis sans gain de traçabilité). Arrondi bancaire (différent du tableur de l'utilisateur).
- **Références.** SPEC §5.5 ; `moteur_ecritures_reference.py`.

## ADR-10 — Configuration en cascade, versionnée, bornée par la législation

- **Statut** : Acceptée.
- **Contexte.** La plateforme sert plusieurs pays et plusieurs types de clients (festivals, cinémas, hôtels, supermarchés). Chaque niveau veut régler ses paramètres ; la loi fixe des limites.
- **Décision.** Cascade plateforme → prestataire → organisateur → événement → participation, la valeur la plus précise l'emportant. Profil de législation par pays, versionné, qui borne la cascade. Chaque transaction garde la version de configuration utilisée.
- **Conséquences.** Tout calcul passé reste explicable. Une configuration illégale est refusée à l'enregistrement.
- **Alternatives écartées.** Paramètres globaux codés (ne couvre pas la diversité des clients).
- **Références.** SPEC §4.

## ADR-11 — Détenteur des fonds choisi à chaque événement

- **Statut** : Acceptée.
- **Contexte.** Le grand livre dit qui a droit à quoi, mais pas qui paiera. Si l'organisateur encaisse, les frais du prestataire et la redevance ne sont que des créances sur lui. Les montages varient d'un client à l'autre.
- **Décision.** Le détenteur des fonds (organisateur, prestataire, tiers) est un choix **obligatoire** à la création de chaque événement, sans valeur par défaut. Le modèle comptable ne change pas ; seuls changent le titulaire des comptes d'argent et qui peut initier un versement. Un versement ne dépasse jamais le droit net.
- **Conséquences.** Le prestataire peut exiger d'encaisser lui-même pour un organisateur inconnu. Les identifiants PSP sont rattachés au détenteur des fonds.
- **Alternatives écartées.** Un montage unique imposé (perte de clients, ou risque pour le prestataire).
- **Références.** SPEC §4.4.

## ADR-12 — Pertes, écarts de caisse, redevance et casse fixés par contrat

- **Statut** : Acceptée. Modifiée par ADR-58 (note du 2 octobre 2026).
- **Contexte.** Qui supporte une fraude hors ligne, un manque en caisse ? La redevance de la plateforme est-elle prélevée dans le pool ou facturée ? Qui garde les soldes non réclamés ? Les réponses varient selon les négociations.
- **Décision.** Ces règles sont des champs du contrat versionné : `offline_loss_bearer`, `cash_diff_bearer`, `platform_fee_mode` (`IN_POOL` ou `INVOICED`), `breakage_organizer_bps` (part de la casse revenant à l'organisateur, le reste au prestataire), sauf si la loi impose une autre destination.
- **Conséquences.** Les écritures `ANOMALY_RESOLUTION`, `CASH_CLOSE`, `PLATFORM_FEE` et `BREAKAGE` lisent le contrat. Le compte `L-OPE-CASSE` existe pour la part du prestataire.
- **Alternatives écartées.** Casse entièrement à l'organisateur ; pertes toujours à l'organisateur (ne correspond pas aux demandes métier).
- **Références.** SPEC §4.3, §5.3.
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-58 : la perte d'une opération hors ligne **non conforme** ne suit pas `offline_loss_bearer`, mais celui qui a fourni le terminal (`device.provided_by`). `offline_loss_bearer` reste la règle pour les manques des opérations conformes (`ANOMALY_RESOLUTION`). Le contrat porte aussi `operator_fee_basis` (ADR-68). La casse est réversible : `BREAKAGE_REVERSAL` débite les bénéficiaires dans les proportions de la casse initiale (ADR-67, ADR-71).

## ADR-13 — Versements en deux temps, manuels en V1

- **Statut** : Acceptée.
- **Contexte.** Un versement peut échouer (numéro invalide, compte fermé). Considérer l'argent comme sorti à l'ordre fausse le grand livre. Automatiser les paiements sortants demande des intégrations et des contrôles que la V1 ne justifie pas.
- **Décision.** `PAYOUT_INITIATED` gèle le droit dans un compte de transit ; `PAYOUT_CONFIRMED` fait sortir l'argent ; `PAYOUT_FAILED` recrédite le droit. En V1, le système calcule et exporte, deux personnes valident, le paiement est fait hors système, puis confirmé dans le back-office.
- **Conséquences.** Le grand livre reste juste même en cas d'échec. La V1 exige une intervention humaine pour chaque lot de versements.
- **Alternatives écartées.** Versement en une écriture. Versements automatiques dès la V1.
- **Références.** SPEC §11.4.

## ADR-14 — Plafonds réglementaires appliqués par la base

- **Statut** : Acceptée. Modifiée par ADR-54 (note du 2 octobre 2026).
- **Contexte.** La réglementation BCEAO sur la monnaie électronique fixe des plafonds de solde et de recharge qui dépendent de l'identification du client. Un contrôle limité à l'application pourrait être contourné par un chemin oublié (webhook, lot hors ligne, passerelle).
- **Décision.** Les plafonds sont des champs du profil de législation. `post_transaction` appelle `check_wallet_limits` après toute écriture qui crédite un portefeuille payé, selon `wallet.kyc_level`.
- **Conséquences.** Tous les chemins sont couverts. Les montants restent à confirmer par un juriste.
- **Alternatives écartées.** Contrôle dans l'app seulement.
- **Références.** SPEC §6.3.
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-54 : le niveau d'identification n'est plus stocké (`wallet.kyc_level` n'existe pas) ; `wallet_kyc_level` le calcule à la date de l'opération, à partir des identifications du client faites avant cette date et pas encore révoquées (ADR-71). Le plafond de solde ne s'applique qu'à `TOPUP`, `TOPUP_CASH` et `ADJUSTMENT` (SPEC §6.3). Une recharge en espèces hors ligne au-delà d'un plafond n'est plus rejetée : elle est découpée par la marge de recharge (`wallet_topup_headroom`, ADR-63).

## ADR-15 — Plusieurs devises : un portefeuille par devise sur un même bracelet

- **Statut** : Acceptée.
- **Contexte.** Un organisateur peut tenir des événements dans plusieurs pays et devises, avec les mêmes bracelets réutilisables.
- **Décision.** Multi-devises dès la V1, avec une devise par événement et un grand livre par devise. Un bracelet porte au plus un portefeuille ouvert par devise ; aucun échange de devises dans le système.
- **Conséquences.** Le grand livre reste mono-devise et ses invariants simples. La restitution d'un bracelet exige que tous ses portefeuilles soient soldés.
- **Alternatives écartées.** Conversion automatique (risque de change, régime réglementaire différent).
- **Références.** SPEC §6.4.

## ADR-16 — En ligne d'abord, hors ligne en secours et réglable

- **Statut** : Acceptée.
- **Contexte.** Les puces bon marché ne peuvent pas porter un solde de façon sûre. Les réseaux mobiles des sites sont saturés aux heures de pointe.
- **Décision.** Chaque vente est autorisée par le serveur quand c'est possible. Hors ligne, le terminal autorise sur un snapshot signé, dans des plafonds. Le hors ligne est **désactivé par défaut** ; l'organisateur l'active et le plafonne de manière générale, par événement ou par terminal, sous les plafonds du prestataire.
- **Conséquences.** Aucune puce à falsifier. Un risque de double dépense subsiste hors ligne, borné par les plafonds, et affiché à l'organisateur.
- **Alternatives écartées.** Porte-monnaie stocké sur la puce (falsifiable sur Ultralight EV1). Refus de toute vente sans réseau (inacceptable sur site).
- **Références.** SPEC §9.1, §9.3.

## ADR-17 — Commerçant garanti, compte d'attente pour les manques

- **Statut** : Acceptée. Modifiée par ADR-49 et ADR-58 (note du 2 octobre 2026).
- **Contexte.** Un commerçant qui a servi de bonne foi, avec un terminal conforme, ne doit pas perdre sa vente parce que le même bracelet a dépensé ailleurs ou a été copié. Le festivalier honnête ne doit pas payer un usage frauduleux.
- **Décision.** À la synchronisation, le commerçant est crédité du montant total ; le portefeuille est débité au plus de son solde, et au plus jusqu'au blocage du bracelet ; le reste va au compte d'attente avec une anomalie, soldée ensuite selon le contrat. Une vente faite par un terminal non conforme (hors plafonds, snapshot trop vieux) est rejetée et n'est pas garantie : le litige se règle entre le prestataire, responsable du logiciel, et le commerçant.
- **Conséquences.** Le compte d'attente doit être à zéro avant la phase de règlement. Les responsabilités sont prévisibles pour chaque partie.
- **Alternatives écartées.** Refuser la vente à la synchronisation (le commerçant perd). Mettre le portefeuille en négatif (le festivalier paie une fraude).
- **Références.** SPEC §9.6.
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-58 : la perte d'une opération non conforme est portée par celui qui a fourni le terminal (prestataire, organisateur ou commerçant), et non plus réglée « entre le prestataire et le commerçant ». Après le début du règlement, une vente synchronisée en retard n'est plus écrite automatiquement : anomalie `LATE_OFFLINE_SYNC` et écriture `ADJUSTMENT` à deux, le commerçant restant garanti (ADR-49).

## ADR-18 — Numérotation unique par terminal et registre serveur

- **Statut** : Acceptée.
- **Contexte.** Une opération peut partir en ligne, sans réponse, puis être autorisée hors ligne, puis renvoyée dans un lot, voire via la passerelle. Il faut qu'elle ne soit écrite qu'une fois et qu'aucune ne soit perdue.
- **Décision.** Un seul compteur par terminal, commun au mode en ligne et hors ligne ; clé d'opération `<serial>:<seq>`. Les lots sont continus, signés et chaînés, y compris les opérations déjà confirmées et les numéros abandonnés. Le serveur tient un registre des numéros consommés ; un trou ne se lève qu'à deux personnes.
- **Conséquences.** Unicité et exhaustivité vérifiables. Le registre est à ajouter au schéma.
- **Alternatives écartées.** Clés aléatoires par opération (impossible de détecter une perte). Compteurs séparés en ligne et hors ligne (même opération sous deux clés).
- **Références.** SPEC §9.5 ; `sync_protocol.md` §3, §6.
- **Note du 30 septembre 2026.** « Le registre est à ajouter au schéma » : c'est fait (`device_seq_registry`, S6), écrit et testé dans le schéma de référence (ADR-47).

## ADR-19 — Passerelle locale en option, une seule autorité de débit

- **Statut** : Acceptée.
- **Contexte.** Sur un festival, la panne la plus fréquente est la liaison internet, pas le Wi-Fi entre les stands. Sans passerelle, tous les terminaux passent hors ligne ensemble et le risque de double dépense apparaît.
- **Décision.** Un serveur local optionnel, activé par événement, qui devient la seule autorité de débit pendant une coupure. Pendant ce temps, le central n'accepte que des crédits. La bascule utilise un verrou exclusif en base (les écritures prennent le même verrou en partagé) et une époque d'autorité portée par chaque requête de débit. La reprise forcée exige deux personnes et un constat physique.
- **Conséquences.** Pas de double dépense pendant une coupure d'internet. La passerelle et le Wi-Fi du site deviennent des points à surveiller.
- **Alternatives écartées.** Hors ligne pur sur tous les terminaux. Deux autorités réconciliées après coup (double dépense possible).
- **Références.** SPEC §9.7 ; `sync_protocol.md` §9.

## ADR-20 — Bracelet Ultralight EV1 au format B

- **Statut** : Acceptée.
- **Contexte.** Il faut une puce bon marché, lisible par les téléphones Android, avec une identité non devinable et une disposition mémoire qui laisse évoluer le système.
- **Décision.** MIFARE Ultralight EV1 (MF0UL11). Format B : page 4 lisible (version et index de clé sur 2 octets), identité aléatoire de 16 octets, drapeaux et réservé, CRC-32 ; pages 5 à 10 protégées par mot de passe ; `AUTHLIM = 0`. La page 4 est gelée pour toutes les versions.
- **Conséquences.** Le terminal sait quelle clé utiliser avant de s'authentifier. 65 536 index de clé par prestataire permettent une clé par grand événement. Le champ de version permettra d'ajouter d'autres puces.
- **Alternatives écartées.** Identité séquentielle (devinable). Données NDEF lisibles par tous. Solde stocké sur la puce.
- **Références.** SPEC §7.2.

## ADR-21 — Mot de passe du bracelet dérivé dans KMS (SP 800-108)

- **Statut** : Acceptée.
- **Contexte.** Un mot de passe commun à tous les bracelets serait compromis dès la première interception. La clé maître ne doit exister sur aucun terminal. HKDF a été envisagé, mais il place la clé secrète dans le message HMAC, ce que AWS KMS ne sait pas calculer.
- **Décision.** KDF NIST SP 800-108 en mode compteur, HMAC-SHA256, calculée par un seul `GenerateMac` d'AWS KMS, avec l'UID, le prestataire et l'index de clé en contexte.
- **Conséquences.** Un mot de passe intercepté ne vaut que pour un bracelet ; un prestataire ne peut pas lire les bracelets d'un autre ; rotation par index sans rappel des bracelets.
- **Alternatives écartées.** Mot de passe unique par lot. HKDF (incompatible avec KMS). Clé maître sur les terminaux.
- **Références.** SPEC §7.3.

## ADR-22 — Mots de passe dérivés stockés chiffrés (enveloppe)

- **Statut** : Acceptée.
- **Contexte.** Recalculer les mots de passe dans KMS à chaque snapshot solliciterait KMS des dizaines de milliers de fois pendant l'exploitation, avec une limite de débit partagée par tout le compte AWS, et rendrait l'encaissement dépendant de KMS. La passerelle, coupée d'internet, ne peut pas joindre KMS.
- **Décision.** Dérivation une seule fois à la personnalisation, puis stockage chiffré en AES-256-GCM avec une clé de données enveloppée par une seconde clé KMS. AAD liant le chiffré au bracelet. Contrôle quotidien par échantillon.
- **Conséquences.** Plus de dépendance à KMS pendant l'événement. La base contient un secret de plus, inutilisable sans le droit `kms:Decrypt`, réservé à un rôle de service.
- **Alternatives écartées.** Recalcul à chaque snapshot.
- **Références.** SPEC §7.4.

## ADR-23 — Détection de copie par UID lié et compteur, pas de puce AES en V1

- **Statut** : Acceptée.
- **Contexte.** L'Ultralight EV1 n'a pas d'authentification cryptographique de la puce : une puce à UID réinscriptible peut copier un bracelet. Les puces qui empêchent la copie (Ultralight AES, NTAG 424 DNA) coûtent plus cher.
- **Décision.** En V1, on rend la copie difficile (mot de passe par bracelet, pages protégées) et on la détecte (UID lié côté serveur, compteur incrémenté à chaque passage : deux passages avec la même valeur signalent deux puces). La perte est bornée par les plafonds hors ligne. Les puces AES sont reportées à une V2 pour les événements à fort enjeu.
- **Conséquences.** Une copie ne peut être détectée que si l'original et la copie servent tous les deux. Risque accepté.
- **Alternatives écartées.** Puce AES dès la V1 (coût).
- **Références.** SPEC §7.6, §7.11.
- **Note du 30 septembre 2026.** Le renvoi « §7.11 » est à lire « §7.10 » (exigences de sécurité propres aux bracelets), après la renumérotation de la SPEC.

## ADR-24 — Lots de bracelets, validité par événement, clé dédiée en option

- **Statut** : Acceptée.
- **Contexte.** Un même organisateur commande des bracelets pour plusieurs éditions. Un carton volé avant l'événement ne doit pas pouvoir payer ; un bracelet de 2026 ne doit pas payer en 2027 ; la fuite d'une clé ne doit pas exposer tous les événements.
- **Décision.** Lots avec cycle de vie (commandé, personnalisé, livré, actif, suspendu, clos). Seul un lot actif paie. Un lot est réservé à un événement ou réutilisable chez son organisateur. Option de clé dédiée à un événement, retirée et détruite après.
- **Conséquences.** Stocks traçables et facturables (inventaire par lot). Une clé dédiée coûte environ 1 $ par mois ; recommandée au-delà de 10 000 bracelets ou pour les billets.
- **Alternatives écartées.** Bracelets valables partout (risque de vol et de mélange).
- **Références.** SPEC §7.7.
- **Note du 30 septembre 2026.** La mention des billets (« ou pour les billets ») est sans objet : les bracelets-billets sont abandonnés (ADR-41).

## ADR-25 — Réutilisation réglée par lot

- **Statut** : Acceptée.
- **Contexte.** Un bracelet tissu à fermoir sert une fois ; une carte de fidélité sert à une personne pendant des années ; un badge d'hôtel passe de client en client.
- **Décision.** Politique par lot : `SINGLE_USE` (défaut), `PERSONAL`, `POOL`. En `POOL`, l'identité est réécrite à chaque réattribution et l'ancienne est conservée : un passage avec elle signale une copie.
- **Conséquences.** Une copie faite par un ancien détenteur ne peut pas payer avec l'argent du nouveau. Les pages d'identité d'un lot `POOL` ne sont pas verrouillées.
- **Alternatives écartées.** Règle unique pour tous les lots.
- **Références.** SPEC §7.8.

## ADR-26 — Activation et bracelet perdu réglables par événement

- **Statut** : Acceptée.
- **Contexte.** Chaque organisateur organise son accueil différemment : guichet, autonomie dans l'app, activation à la première recharge, bracelet déjà lié au billet. Un bracelet perdu puis retrouvé a pu être copié entre-temps.
- **Décision.** Modes d'activation autorisés par événement (un ou plusieurs ; défaut : guichet). Politique du bracelet retrouvé par événement : fin de vie (défaut, plus sûr) ou remise en service.
- **Conséquences.** La base refuse un mode non autorisé et, en mode fin de vie, toute remise en service directe d'un bracelet suspendu.
- **Alternatives écartées.** Activation au guichet seulement.
- **Références.** SPEC §7.8.
- **Note du 30 septembre 2026.** Le « bracelet déjà lié au billet » et le mode d'activation correspondant sont sans objet : les bracelets-billets sont abandonnés (ADR-41). Modes restants : `DESK`, `SELF_APP`, `FIRST_TOPUP`.

## ADR-27 — Caution facultative, mode C ou D au choix

- **Statut** : Acceptée.
- **Contexte.** Certains organisateurs veulent récupérer les bracelets réutilisables. Les uns préfèrent prélever la caution sur le solde (pas d'espèces à l'entrée), les autres la faire payer à part (solde de dépense intact).
- **Décision.** Caution par lot, facultative. Mode C : prélevée sur le solde, due si le solde ne suffit pas encore. Mode D : payée à part. Comptes dédiés : cautions détenues (dette) et cautions acquises (produit). La restitution est refusée tant que la caution est détenue.
- **Conséquences.** L'ordre au guichet est imposé : caution, solde, restitution. Le traitement fiscal d'une caution acquise est à confirmer.
- **Alternatives écartées.** Un seul mode imposé. Caution traitée comme un frais (fausse la comptabilité).
- **Références.** SPEC §7.9.

## ADR-28 — Billet hors du pool, bracelet-billet à usage unique

- **Statut** : Remplacée par ADR-41 le 30 septembre 2026.
- **Contexte.** Un bracelet peut porter à la fois l'entrée et le portefeuille. Le prix du billet est encaissé par la billetterie, souvent un autre système.
- **Décision.** Le billet est suivi à part (table `ticket`, lié à la billetterie par une référence externe) ; son prix n'entre pas dans le pool. Un lot de billets est toujours à usage unique et lié à un événement. Changement de détenteur seulement avant la première entrée.
- **Conséquences.** Le grand livre ne contient que l'argent cashless. L'import des billets dépend de la billetterie choisie.
- **Alternatives écartées.** Encaisser les billets dans le pool (mélange de régimes et de délais).
- **Références.** SPEC §7.10.

## ADR-29 — NFC sur Android seulement, QR pour iOS, QR toujours en ligne

- **Statut** : Acceptée. Modifiée par ADR-64 (note du 2 octobre 2026).
- **Contexte.** iOS ne donne pas l'accès bas niveau aux commandes Ultralight nécessaire à l'authentification par mot de passe. Un QR n'a ni compteur ni protection contre la copie.
- **Décision.** Encaissement NFC sur Android uniquement (contrainte en base) ; iOS encaisse par QR. Deux sens de QR, choisis par l'organisateur ; jetons à usage unique de 60 s, seule leur empreinte est stockée ; un paiement QR est toujours en ligne.
- **Conséquences.** Les terminaux iOS sont possibles pour de petits points de vente, sans hors ligne.
- **Alternatives écartées.** QR hors ligne (copie triviale d'une capture d'écran).
- **Références.** SPEC §8.2, §8.3.
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-64 : les deux sens de QR sont toujours autorisés, sans choix de l'organisateur, et l'app ne précharge aucun jeton.

## ADR-30 — Quatre modes d'encaissement et caisses tierces par API

- **Statut** : Modifiée par ADR-43 le 30 septembre 2026 (TPE associé, intentions de paiement, webhooks sortants et SDK reportés en V2), puis par ADR-69 (pas de MDM, note du 2 octobre 2026).
- **Contexte.** Les clients vont du festival (caisse à catalogue) au cinéma ou à l'hôtel, qui ont déjà leur propre caisse.
- **Décision.** Modes caisse à catalogue, TPE clavier, recharge, TPE associé à une caisse tierce ; caisses tierces intégrées par intentions de paiement et webhooks signés ; SDK de lecture pour les grands comptes. Enrôlement des terminaux par MDM, vendeurs par code PIN, organisateur responsable des terminaux de son événement.
- **Conséquences.** Un même code d'app terminal couvre tous les cas. L'intégration à un MDM précis reste à choisir.
- **Alternatives écartées.** Une app par cas d'usage.
- **Références.** SPEC §8.
- **Note du 2 octobre 2026 (revue 2).** Modifiée aussi par ADR-69 : pas d'enrôlement par MDM ; enrôlement par code à usage unique affiché en QR, terminaux dédiés verrouillés par l'épinglage d'écran Android. « L'intégration à un MDM précis reste à choisir » est sans objet.

## ADR-31 — Identité du festivalier réglable par événement

- **Statut** : Acceptée. Modifiée par ADR-53 (note du 2 octobre 2026).
- **Contexte.** Un festival accepte des bracelets anonymes ; un lieu permanent veut des comptes. Les plafonds réglementaires dépendent de l'identification.
- **Décision.** Mode d'identité par événement : anonyme autorisé, ou compte obligatoire. Compte par numéro de téléphone vérifié par code à usage unique. App festivalier Flutter comme seule interface en V1. Remboursements vers Wave, Orange Money ou en espèces.
- **Conséquences.** Un festivalier anonyme ne laisse aucune donnée personnelle. Le fournisseur d'envoi des codes reste à choisir.
- **Alternatives écartées.** Compte toujours obligatoire (friction à l'entrée d'un festival). Portail web en V1.
- **Références.** SPEC §8.5.
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-53 : canaux de remboursement = Wave et Orange Money vers le numéro vérifié, virement bancaire au back-office, espèces au guichet (une seule personne jusqu'à `cash_refund_single_max`) ; pas de carte en V1. Le fournisseur d'envoi des codes est choisi par ADR-66 (WhatsApp, puis SMS). Un numéro de remboursement différent du numéro vérifié est la question Q5 (revue 2).

## ADR-32 — Tests exécutables et scénario de référence comme source de vérité

- **Statut** : Acceptée.
- **Contexte.** Un agent IA code à partir de documents ; un document en prose se contredit facilement. Le tableur de l'utilisateur est parlant mais ne s'exécute pas en CI.
- **Décision.** Les suites pgTAP, le scénario de référence rejoué par la base et par l'API, les cas du moteur et les vecteurs de bracelet font foi. Le tableur est une illustration. Les fichiers de tests sont générés par des scripts ; on modifie les scripts.
- **Conséquences.** Toute contradiction se tranche par un test. Toute évolution des règles passe par un test modifié explicitement.
- **Alternatives écartées.** Le tableur comme référence.
- **Références.** SPEC §0.2, §0.3, §16.

## ADR-33 — Région d'hébergement paramétrable

- **Statut** : Acceptée (le choix de la région lui-même est ouvert).
- **Contexte.** Le choix entre Paris, l'Irlande, Milan, Le Cap ou une autre région dépend de la latence mesurée depuis Dakar et de l'avis d'un juriste sur la localisation des données.
- **Décision.** La région est un paramètre de déploiement, par prestataire ; les sauvegardes sont copiées dans une seconde région.
- **Conséquences.** Le code ne dépend d'aucune région ; la décision peut être prise après la mesure sans refonte.
- **Alternatives écartées.** Région codée en dur.
- **Références.** SPEC §2.2 ; POINTS_OUVERTS OP-N11.
- **Note du 2 octobre 2026 (revue 2).** La parenthèse du statut (« le choix de la région lui-même est ouvert ») est dépassée : une région provisoire est retenue, Paris (`eu-west-3`), sous condition (ADR-65). La décision de cette fiche (région paramétrable) ne change pas.

## ADR-34 — Conservation des données fixée par le profil de législation

- **Statut** : Acceptée.
- **Contexte.** Les durées de conservation des historiques des festivaliers identifiés diffèrent selon les pays (CDP au Sénégal, RGPD en Europe), alors que les écritures comptables doivent être conservées plus longtemps.
- **Décision.** La durée est un paramètre du profil de législation. À l'échéance, les données personnelles sont anonymisées ; les écritures restent, sans lien nominatif.
- **Conséquences.** Une tâche planifiée d'anonymisation est nécessaire. Les valeurs restent à confirmer par un juriste.
- **Alternatives écartées.** Durée unique pour tous les pays.
- **Références.** SPEC §13.5.

## ADR-35 — Catalogue V1 : prix TTC fixe, taux de taxe par article

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N1).
- **Contexte.** La caisse à catalogue doit être simple à configurer pour un bar ou un food truck, mais un même point de vente peut vendre des produits soumis à des taux de taxe différents (boissons, marchandises).
- **Décision.** Catalogue par point de vente, avec catégories et articles à prix TTC fixe. Chaque article porte son taux de taxe. Le détail des ventes est enregistré par ligne, avec le prix et le taux copiés au moment de la vente. Ni variantes, ni remises, ni stock en V1.
- **Conséquences.** Relevés par article et par taux. Une migration n'est pas nécessaire pour gérer plusieurs taux. Les variantes et remises pourront s'ajouter après le premier festival, selon les retours.
- **Alternatives écartées.** Taux unique par point de vente (option A : impose une migration dès qu'un stand vend deux types de produits). Variantes et remises (option C) et stock (option D) dès la V1 (effort élevé, besoin non démontré ; un supermarché passera par sa propre caisse).
- **Références.** SPEC §8.1, §14 (S18).

## ADR-36 — Code de rattachement imprimé : QR et code en clair

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N4). Modifiée par ADR-56 et ADR-57 (note du 2 octobre 2026).
- **Contexte.** Un festivalier sur iPhone ne peut pas lire la puce du bracelet. Pour rattacher lui-même son bracelet dans l'app (`SELF_APP`), il lui faut une information imprimée, rapide à saisir et impossible à deviner.
- **Décision.** Chaque bracelet porte un QR code et, dessous, le même code de 10 caractères en clair (alphabet sans caractères ambigus). Le code est aléatoire, indépendant de l'identité de la puce, à usage unique ; seule son empreinte est stockée ; les essais sont limités.
- **Conséquences.** Impression variable par bracelet, donc un surcoût à confirmer auprès du fournisseur. Pour un lot `POOL`, le code ne sert qu'au premier rattachement.
- **Alternatives écartées.** Code en clair seul (plus lent à saisir). Numéro de série et code envoyé par un autre canal (deux informations à croiser). Pas de code (utilisateurs d'iPhone renvoyés au guichet).
- **Références.** SPEC §7.8, §14 (S19).
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-56 et ADR-57. Seuls les lots `PUBLIC` portent le code, quels que soient les modes d'activation ; le code est généré à la commande du lot, pas à la personnalisation (ADR-56). Le code n'est consommé qu'au rattachement effectif : pour un bracelet dont le portefeuille a un solde, seulement à la confirmation au guichet (ADR-57). Avant d'être consommé, il sert aussi à la consultation anonyme du solde (ADR-42).

## ADR-37 — Caisses tierces : capture automatique seulement en V1

- **Statut** : Modifiée par ADR-43, 30 septembre 2026 (tranche le point ouvert OP-N5 ; la fonction visée, les intentions de paiement des caisses tierces, est reportée en V2 par ADR-43).
- **Contexte.** Un hôtel ou un loueur voudrait réserver un montant à l'arrivée et débiter le montant réel au départ. Cela suppose un solde réservé, qui doit être respecté partout où le solde est contrôlé : ventes en ligne, snapshot hors ligne, passerelle, remboursement, restitution.
- **Décision.** En V1, une intention de paiement est toujours capturée immédiatement. Le mode `MANUAL` du contrat d'API est refusé. Si un client le demande, la réservation sera faite **dans le grand livre** (compte de fonds réservés par portefeuille, types de transaction dédiés), et non dans une table à part.
- **Conséquences.** Aucune modification du grand livre en V1. Les hôtels et loueurs débitent à la fin, sans garantie du solde. L'ajout ultérieur ne casse pas les intégrations, car le contrat d'API prévoit déjà le mode.
- **Alternatives écartées.** Réservation dans une table hors grand livre (le solde disponible serait calculé à plusieurs endroits). Réservation dès la V1 (besoin absent du marché de départ).
- **Références.** SPEC §8.4 ; `openapi.yaml` (intentions de paiement).

## ADR-38 — Identification des festivaliers : au guichet en V1, en ligne plus tard

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N8).
- **Contexte.** Les plafonds réglementaires dépendent du niveau d'identification du portefeuille. Rien ne disait comment un portefeuille devient identifié. Sur un festival, peu de clients en ont besoin ; sur un lieu permanent, les clients réguliers peuvent atteindre les plafonds.
- **Décision.** En V1, un agent contrôle une pièce d'identité au guichet et enregistre le minimum (type, pays, 4 derniers caractères, expiration). L'identification est portée par le client, journalisée, révocable, et interdite sur son propre portefeuille. Le modèle de données prévoit une méthode de vérification en ligne, à ajouter plus tard par un fournisseur spécialisé.
- **Conséquences.** Aucun fournisseur externe en V1. Données personnelles réduites au minimum. Le stockage exact exigé par la loi reste à confirmer par le juriste (paramètre du profil de législation).
- **Alternatives écartées.** Vérification en ligne dès la V1 (coût et intégration sans besoin immédiat). Pas d'identification (bloque les lieux permanents et les gros montants).
- **Références.** SPEC §6.3, §14 (S24).

## ADR-39 — Validation terrain NFC : téléphones disponibles, deux niveaux, dès maintenant

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N10).
- **Contexte.** La lecture des bracelets n'a été testée que sur un simulateur. Il faut vérifier la puce réelle, mesurer la vitesse et la fiabilité par téléphone, et mesurer la latence réseau pour choisir la région d'hébergement.
- **Décision.** Téléphones : ceux déjà disponibles chez le porteur du projet et ses premiers clients, classés selon les profils du protocole. Critères : deux niveaux, « recommandé » (p95 ≤ 300 ms, échecs au premier essai ≤ 2 %) et « toléré » (≤ 500 ms, ≤ 5 %). Calendrier : validation de la puce et campagne dès maintenant, par le porteur du projet, avant que l'agent ne code l'app terminal.
- **Conséquences.** Coût matériel nul ; mais la couverture des profils n'est pas garantie : les profils absents sont signalés dans le rapport. Les commerçants peuvent travailler avec un téléphone « toléré ». Le back-office tient la liste des modèles et leur niveau. Le code de lecture NFC de l'app terminal attend le résultat de la validation de la puce.
- **Alternatives écartées.** Achat d'un téléphone par profil (coût). Critère unique strict (exclurait beaucoup de téléphones d'entrée de gamme) ou assoupli (pas de liste de référence). Mesures seulement avant le pilote (une erreur sur la puce serait découverte trop tard).
- **Références.** SPEC §15 ; `tools/nfc-bench/PROTOCOLE_TERRAIN.md` §3.1 et §8.

## ADR-40 — Droit de place : mode par commerçant, déduction avec reste dû par défaut

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N14).
- **Contexte.** Le droit de place d'un commerçant externe est déduit de ses ventes à la clôture. Si ses ventes sont inférieures, il reste une dette que le pool ne peut pas prélever, et le grand livre ne peut pas se clôturer tant que le compte du commerçant est négatif.
- **Décision.** L'organisateur choisit un mode pour chaque participation : déduction avec reste dû (défaut), paiement d'avance hors système, ou déduction plafonnée aux ventes. Dans le mode par défaut, une écriture `MERCHANT_DEBT_TRANSFER` transfère la dette du commerçant à l'organisateur (compte `L-ORG-CREANCES`), qui la recouvre hors système ; le versement final de l'organisateur en est réduit d'autant.
- **Conséquences.** Nouveau type de transaction, nouveau compte, nouvelle colonne `pitch_fee_mode`. Le pool se clôture toujours à zéro. Le risque d'impayé reste à l'organisateur, qui peut l'éviter avec le paiement d'avance.
- **Alternatives écartées.** Une règle unique pour tous les commerçants (ne s'adapte pas à la confiance dans chaque relation).
- **Références.** SPEC §5.2, §5.3, §12.1.

## ADR-41 — Bracelets exclusivement cashless : abandon des bracelets-billets

- **Statut** : Acceptée, 30 septembre 2026. Remplace ADR-28 ; rend sans objet le point ouvert OP-N15.
- **Contexte.** Le modèle prévoyait des bracelets-billets portant à la fois le droit d'entrée et le portefeuille, avec contrôle d'accès et import depuis une billetterie. Cela ajoutait un cycle de vie, un type de lot, un mode d'activation, deux opérations d'API et une dépendance aux billetteries.
- **Décision.** Les bracelets servent exclusivement au paiement cashless. Pas de bracelet-billet, pas de contrôle d'accès, pas d'import de billets. Le type de lot `TICKET`, le mode d'activation `TICKET`, la table `ticket` et ses fonctions sont retirés du schéma ; les deux opérations de billets sont retirées du contrat d'API.
- **Conséquences.** Périmètre V1 plus simple ; aucune intégration de billetterie. Un organisateur qui veut contrôler les entrées utilise un système séparé. Les clés dédiées restent possibles pour les grands événements.
- **Alternatives écartées.** Garder les bracelets-billets (complexité sans demande confirmée).
- **Références.** SPEC §1.3, §7.7, §7.8.

## ADR-42 — App festivalier : compte par téléphone, perte avec relais QR, consultation anonyme par code

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N16). Modifiée par ADR-57 et ADR-64 (notes du 1er et du 2 octobre 2026).
- **Contexte.** L'app est la seule interface du festivalier. Il fallait fixer la connexion, la déclaration de perte et ce qu'un festivalier sans compte peut faire.
- **Décision.**
  - Compte uniquement par numéro de téléphone vérifié par code à usage unique.
  - Perte déclarée dans l'app : suspension immédiate, puis paiement par QR proposé en attendant le nouveau bracelet si l'événement l'autorise. *(Note du 1er octobre 2026 : le QR est toujours autorisé, sous réserve de réseau sur le téléphone — ADR-64.)*
  - Sans compte : consultation du solde en lecture seule par le code imprimé, tant que le bracelet n'est pas rattaché à un compte.
  - L'app festivalier ne lit jamais la puce : rattachement et consultation passent par le code imprimé, sur Android comme sur iPhone.
- **Conséquences.** Nouvelle opération publique `POST /public/balance-lookups`, limitée en débit. Le rattachement par lecture NFC dans l'app, prévu auparavant sur Android, est retiré : pour lire la puce, l'app aurait dû recevoir le mot de passe du bracelet à partir de son seul UID, ce qui aurait permis à n'importe qui de copier un bracelet approché. La création de compte dépend du fournisseur d'envoi des codes (OP-B2).
- **Alternatives écartées.** Connexion Google ou Apple (peu utile au Sénégal ; le numéro reste nécessaire pour les remboursements). Déclaration de perte au guichet seulement (le solde reste exposé pendant le trajet). Aucune fonction sans compte (file d'attente au guichet pour une simple consultation).
- **Références.** SPEC §7.8, §8.5 ; `openapi.yaml` (`lookupBalanceByClaimCode`, `claimMedia`).
- **Note du 2 octobre 2026 (revue 2).** Modifiée aussi par ADR-57 : le rattachement par code d'un bracelet dont le portefeuille a un solde n'est pas immédiat ; il crée une demande confirmée au guichet. La dépendance à OP-B2 est levée : les codes partent par WhatsApp puis SMS (ADR-66).

> Note du 23/11/2026 (réconciliation) : Précisée par ADR-243 à ADR-251 (app festivalier, anciennement ADR-78 à 86 du registre du projet). La déclaration de perte peut aussi être faite sans réseau et envoyée au retour du réseau (ADR-248) ; le paiement par QR se confirme par un code PIN, sans biométrie en V1 (ADR-245).

## ADR-43 — Caisses tierces reportées en V2

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N17 ; modifie ADR-30).
- **Contexte.** Le contrat d'API des caisses tierces (intentions de paiement, TPE associé, webhooks sortants) et le SDK de lecture visaient les cinémas, hôtels et supermarchés. Aucun partenaire pilote n'est identifié, et le premier marché est le festival, où les commerçants utilisent les terminaux du système.
- **Décision.** Les caisses tierces sont reportées après la V1 : pas d'intentions de paiement, pas de mode `PAIRED_TPE`, pas de webhooks sortants, pas de SDK. Le contrat d'API est conservé dans `openapi.yaml`, marqué `x-release: V2`, comme base pour le premier partenaire.
- **Conséquences.** V1 plus légère : 8 opérations d'API, 4 webhooks sortants et un composant en moins. L'enrôlement d'un terminal en mode `PAIRED_TPE` est refusé en V1. Le contrat V2 sera revu avec le premier partenaire.
- **Alternatives écartées.** Coder l'intégration sans client réel (risque de la refaire). Choisir un partenaire maintenant (aucun n'est identifié).
- **Références.** SPEC §1.3, §8.1, §8.4.

## ADR-44 — Audit de sécurité : revue de conception maintenant, test d'intrusion avant le pilote

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N18).
- **Contexte.** Les risques propres au système (copie de bracelets, double dépense hors ligne, fuite entre prestataires, gestion des clés) sont des risques de conception, qu'un test d'intrusion classique ne détecte pas toujours et qu'il coûte cher de corriger après le code.
- **Décision.** Audit externe en deux temps : revue de conception dès maintenant sur les documents, puis test d'intrusion du système complet avant le premier événement pilote. Pas d'outils de sécurité imposés dans la CI pour l'instant.
- **Conséquences.** La spécification peut évoluer après la revue de conception. Aucun argent réel n'est encaissé avant la correction des failles critiques ou élevées. Les outils de CI (dépendances, analyse statique, secrets) restent à décider ; le test de cloisonnement sur toutes les routes reste un critère d'acceptation.
- **Alternatives écartées.** Test d'intrusion seul (ne couvre pas la conception). Outils automatiques seuls (pas de regard expert). Audit après le pilote (argent réel exposé avant revue).
- **Références.** SPEC §13.6, §16.

## ADR-45 — Cible de charge V1 : festivals moyens à grands, démontrée à deux fois

- **Statut** : Acceptée, 30 septembre 2026 (tranche la première partie du point ouvert OP-N19).
- **Contexte.** La charge visée décide de l'architecture, du coût d'hébergement et du test de charge. Les chiffres initiaux étaient des hypothèses.
- **Décision.** Cible V1 : 200 terminaux par événement, 50 ventes par seconde sur le site, 20 par seconde sur un même stand, soit des festivals de 5 000 à 30 000 personnes. Le test de charge démontre deux fois cette cible pendant 30 minutes.
- **Conséquences.** Les comptes chauds et le verrouillage par compte suffisent à ce niveau. Au-delà (très grands festivals, plusieurs événements simultanés), une nouvelle mesure sera nécessaire. La taille réelle du plus grand événement visé reste à confirmer par le porteur du projet.
- **Alternatives écartées.** Cible réduite aux petits événements (limiterait le marché). Cible très grands festivals dès la V1 (coût et complexité sans besoin confirmé).
- **Références.** SPEC §15, §16.

## ADR-46 — Scellement périodique du journal plutôt que chaînage par transaction

- **Statut** : Acceptée, 30 septembre 2026 (tranche la seconde partie du point ouvert OP-N19).
- **Contexte.** Le journal est protégé par la base (ajout seul), mais un administrateur ou un attaquant ayant ses droits pourrait l'altérer. Il faut pouvoir prouver qu'il ne l'a pas été, sans ralentir les ventes.
- **Décision.** Toutes les 5 minutes, chaque grand livre actif est scellé : une empreinte des transactions de la période, chaînée à la précédente, est enregistrée et copiée hors de la base dans un stockage en écriture unique, sous un compte AWS distinct. Une vérification quotidienne compare les empreintes.
- **Conséquences.** Toute altération postérieure à un scellement est détectable. Aucun effet sur les performances. Une altération dans les 5 minutes précédant le scellement n'est pas couverte par ce mécanisme (elle reste bornée par les autres contrôles : ajout seul, rapprochements, invariants).
- **Alternatives écartées.** Chaînage à chaque transaction (sérialise les écritures d'un grand livre, incompatible avec la charge visée). Pas de chaînage (aucune preuve d'inaltérabilité à présenter).
- **Références.** SPEC §13.7, §14 (S25).

## ADR-47 — Éléments de schéma critiques écrits et testés avant la remise à l'agent

- **Statut** : Acceptée, 30 septembre 2026 (tranche le point ouvert OP-N20). Modifiée par ADR-54 (note du 2 octobre 2026).
- **Contexte.** La spécification listait 25 compléments de schéma à faire par l'agent. Certains portent directement les invariants de l'argent en situation dégradée : aucune opération perdue ni écrite deux fois, une seule autorité de débit, preuve d'inaltérabilité du journal. Une erreur subtile dans ces éléments (course, trou non détecté, bascule incomplète) passerait les tests ordinaires et se paierait en argent réel.
- **Décision.** Les éléments critiques sont écrits maintenant dans le schéma de référence (section 18), avec la RLS forcée, les gardes de cloisonnement et des tests pgTAP : registre des numéros de séquence et levée des trous à deux (S6), lots hors ligne et chaînage (S7), snapshots signés et clés (S8), contenu du snapshot par devise (S9), historique des politiques et configurations servies (S10), bascule vers la passerelle et reprise forcée (S12), registre de la passerelle (S13), scellement du journal (S25), et les colonnes associées du terminal (S4 en partie). Les éléments courants (utilisateurs, audit, PSP, catalogue, KYC, etc.) restent conçus par l'agent. Les nouveaux refus ont les SQLSTATE `CL010` à `CL017`. Chaque opération hors ligne porte le `config_id` de la configuration détenue.
- **Conséquences.** 99 assertions pgTAP de plus (245 au total pour la suite du schéma). L'agent appelle ces fonctions au lieu de les concevoir ; il ne doit pas appeler `set_debit_authority` directement. Le scellement impose une durée maximale de 60 s par transaction SQL et un délai de 5 minutes avant scellement. Ces éléments restent à valider par l'audit de conception (ADR-44).
- **Alternatives écartées.** Tout laisser à l'agent (risque sur les invariants les plus difficiles à tester après coup). Tout écrire maintenant (retarde la remise sans bénéfice pour les éléments courants, que l'agent conçoit bien).
- **Références.** SPEC §5.7, §9.5, §13.7, §14.1 ; sync_protocol « Éléments de schéma utilisés par ce protocole ».
- **Note du 2 octobre 2026 (revue 2).** Modifiée par ADR-54 : `kyc_verification` (S24) est écrite dans le schéma de référence, et non laissée à l'agent. Comptages à jour : la suite du schéma compte 361 assertions et le scénario de référence 64 (il va jusqu'à `CLOSED` et `LOCKED`). Codes ajoutés depuis : `CL018` et `CL019` (ADR-51), `CL020` à `CL022` (ADR-71). Fonctions ajoutées au schéma depuis : `set_event_status`, `ledger_unsettled`, `lock_settled_ledger`, `consume_tap`, `refund_cash_due`, `forfeit_batch_deposits`.

## ADR-48 — Régime visé : instrument à usage limité (réseau limité), sous réserve d'un avis juridique

- **Statut** : Acceptée sous condition, 30 septembre 2026 (tranche le point ouvert OP-N2). Condition : avis écrit d'un juriste avant le premier événement réel.
- **Contexte.** Selon le régime applicable, le projet doit soit obtenir un agrément (ou s'adosser à un établissement agréé), soit rester dans un périmètre d'usage limité. L'instruction BCEAO n° 001-01-2024 relative aux services de paiement, en vigueur depuis le 23 janvier 2024, abroge les dispositions contraires antérieures. La BCEAO a fixé la fin de la période transitoire au 31 janvier 2025 et exige que toute structure non agréée cesse d'offrir des services de paiement à partir du 1er mai 2025. Les sources consultées le 30 septembre 2026 ne mentionnent pas d'exclusion pour réseau limité : son existence dans le texte en vigueur n'est pas établie.
- **Décision.** Le système vise le régime de l'instrument à usage limité : crédits utilisables seulement dans le réseau d'un organisateur, sans transfert entre festivaliers, sans retrait autre que le remboursement du solde, sans rémunération (SPEC §6.5). Les plafonds restent paramétrables ; les valeurs de 2015 sont provisoires.
- **Conséquences.** Les règles de §6.5 deviennent des exigences du code. Le juriste doit confirmer l'exclusion et ses conditions. S'il conclut qu'elle ne s'applique pas, on bascule vers l'adossement à un établissement agréé (option A d'OP-N2), rendu possible par le choix du détenteur des fonds (ADR-11), sans refonte du grand livre.
- **Alternatives écartées.** Demander l'agrément dès maintenant (long et coûteux, sans certitude qu'il soit nécessaire). Ne rien décider (laisse le code sans règles de périmètre).
- **Références.** SPEC §4.4, §6.3, §6.5, §17 ; ADR-11, ADR-14.

## ADR-49 — Fin d'événement : synchronisations tardives, expiration et contestations en clôture, clôture avec soldes restants

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N21).
- **Contexte.** La revue de cohérence a montré trois blocages de la clôture : une vente hors ligne synchronisée tard était refusée sans règle (contraire à la garantie du commerçant) ; la restitution d'un bracelet avec des crédits offerts et les contestations carte étaient impossibles pendant la clôture ; la clôture exigeait des soldes nuls, impossibles si la casse est `NONE` ou `LEGAL_ACCOUNT`.
- **Décision.**
  1. Les synchronisations hors ligne et de la passerelle sont écrites automatiquement jusqu'à la fin de `RECONCILING` ; le passage à `SETTLING` attend la remontée des terminaux ou la date limite. Après, elles sont rejetées (`SYNC_DEADLINE_PASSED`), ouvrent une anomalie `LATE_OFFLINE_SYNC`, et le back-office écrit la vente par `ADJUSTMENT` validée à deux puis complète le versement (option C).
  2. `PROMO_EXPIRY` et `CHARGEBACK` sont acceptés dans tous les statuts de clôture, jusqu'à `CLOSED` (option A).
  3. Avec une casse `NONE` ou `LEGAL_ACCOUNT`, l'événement peut être clos en laissant ces soldes dus, listés dans un relevé ; le grand livre reste en `CLOSING` (seuls les remboursements et le versement au compte légal, en back-office), puis passe en `LOCKED` quand ils sont nuls. `PAYOUT_INITIATED` peut partir de `L-LEGAL-CASSE` (option A).
- **Conséquences.** Le commerçant reste garanti dans tous les cas ; les versements ne sont calculés qu'après les ventes tardives connues. Le scellement final n'intervient qu'au passage en `LOCKED`. Un nouveau type d'anomalie (`LATE_OFFLINE_SYNC`) et une nouvelle raison de rejet (`SYNC_DEADLINE_PASSED`).
- **Alternatives écartées.** Accepter les synchronisations jusqu'au verrouillage (versements à recalculer après coup) ; les refuser dès `CLOSING` (traitement manuel fréquent). Garder le refus de `PROMO_EXPIRY` et `CHARGEBACK` (restitutions et contestations bloquées). Transférer les soldes restants vers un grand livre durable (plus complexe, moins lisible).
- **Références.** SPEC §5.3, §12.1, §12.2 ; sync_protocol §7.2, §11 cas 17.

> Note du 2 octobre 2026 (revue 2) : le rejet après `SETTLING` ne vise que les ventes et leurs annulations. Une recharge ou une caution en espèces synchronisée tard est écrite avec l'anomalie `LATE_OFFLINE_SYNC`, car l'argent est déjà dans la caisse (SPEC §12.1, sync_protocol §7.5).

> Note du 2 octobre 2026 : la date limite de synchronisation est définie par ADR-73 (fin de l'événement + 72 h par défaut, contrôlée par la base au passage à `SETTLING`).

> Note du 2 octobre 2026 : les contestations reçues après le verrouillage sont écrites dans le grand livre verrouillé (ADR-77), et non plus réglées hors du grand livre.

## ADR-50 — Renvoi réseau d'une lecture de bracelet reconnu par le serveur, délai réglable

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N24).
- **Contexte.** Quand la réponse à `POST /taps` se perd, le terminal renvoie la même lecture, avec le même compteur. Le serveur y voyait une copie et mettait le bracelet d'un client honnête en liste noire, cas fréquent sur un réseau de festival.
- **Décision.** Le serveur reconnaît lui-même un renvoi : même terminal, même bracelet, même compteur, même UID, première lecture reçue depuis moins de `event.tap_replay_window_seconds` (défaut 120 s, réglable de 0 à 600 s, 0 désactive) → même résultat, sans anomalie (option B). Hors de ces conditions, le même compteur reste une copie suspectée.
- **Conséquences.** Rien à changer côté terminal. Un renvoi malveillant ne permet pas de payer deux fois (`tap_id` à usage unique). `media_tap.received_at` mesure le délai à l'heure du serveur, pas à celle du terminal.
- **Alternatives écartées.** Clé d'envoi fournie par le terminal (plus de travail côté terminal pour le même résultat). Relecture du bracelet avant tout renvoi (le client n'est plus forcément devant le terminal).
- **Précision du 1er octobre 2026.** Une opération de lot hors ligne peut citer la lecture déjà enregistrée en ligne (`online_tap_id`). Le serveur la réutilise si elle vient du même terminal, avec le même bracelet, compteur et UID, et n'a servi à aucune écriture, quel que soit le délai (option A). Sinon, le même compteur reste une copie suspectée.
- **Références.** SPEC §4.2, §7.6, §9.8 ; sync_protocol §11 cas 12, §12 ; openapi `POST /taps`.
- **Note du 2 octobre 2026 (revue 2).** Complétée par ADR-71 : une même lecture (même terminal, compteur et UID) qui n'a encore servi à aucune écriture est réutilisée **quel que soit le délai**, même sans `online_tap_id` ; le délai `tap_replay_window_seconds` ne vaut plus que pour une lecture déjà utilisée. Le `tap_id` est rendu par `register_tap` et consommé une seule fois par `consume_tap` (`CL022 TAP_UNUSABLE` sinon).

## ADR-51 — Une fonction SQL unique pour le statut de l'événement et de ses grands livres

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N26).
- **Contexte.** La base refuse les écritures selon le statut du grand livre, mais rien ne le faisait suivre le statut de l'événement : un événement pouvait passer en clôture avec un grand livre encore ouvert, et les refus prévus ne se déclenchaient jamais.
- **Décision.** `set_event_status` est le seul moyen de changer le statut d'un événement (un déclencheur refuse tout autre changement). Dans la même transaction, elle contrôle le passage, prend le verrou exclusif des grands livres de l'événement, vérifie les conditions de clôture calculables (compte d'attente, droits nets des commerçants, du prestataire et de la plateforme, versements en cours, soldes restants autorisés), met à jour le statut des grands livres, pose le scellement final au verrouillage et enregistre l'historique (option A). `lock_settled_ledger` verrouille plus tard un grand livre clos avec soldes restants, quand ils sont nuls. Codes `CL018` et `CL019`.
- **Conséquences.** Les conditions qui portent sur l'argent sont garanties par la base ; le back-office contrôle les autres avant l'appel. Les grands livres de portée `ORGANIZER` ne changent pas de statut avec un événement (§12.1).
- **Alternatives écartées.** Déclencheur qui met à jour le grand livre (logique cachée, sans contrôle des conditions). Double mise à jour par l'application (facile à oublier ou à faire à moitié).
- **Références.** SPEC §5.7, §12.1 ; schéma section 19.
- **Note du 2 octobre 2026 (revue 2).** Complétée par ADR-71 : à `CLOSED`, la condition « soldes restants autorisés » se contrôle par partie (droit net) et compte par compte pour les comptes sans titulaire (`ledger_unsettled`) ; à partir de `RECONCILING`, l'autorité de débit doit être `CENTRAL` ; `lock_settled_ledger` est idempotente et exige un événement `CLOSED` ; le garde du statut exige le rôle propriétaire de la table.

## ADR-52 — Passerelle intermédiaire : activation et caution en espèces servies pendant une coupure

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N27).
- **Contexte.** Le contrat d'API disait l'activation et la caution servies par la passerelle ; le protocole les disait indisponibles pendant `EDGE`.
- **Décision.** Pendant `EDGE`, la passerelle sert les ventes, annulations et recharges en espèces, et au guichet l'activation d'un bracelet sans frais prélevés sur le solde et la caution payée en espèces. Elle refuse tout prélèvement sur le solde autre qu'une vente (caution sur solde, frais d'activation sur solde), le remboursement et la restitution (option B). Les activations et cautions en espèces sont transmises au central dans la file `EDGE_SYNC` (types `ACTIVATION`, `DEPOSIT_CASH`), qui les rejoue par `activate_media` et `take_deposit`.
- **Conséquences.** Les entrées et les guichets fonctionnent pendant une coupure ; la logique reproduite sur la passerelle reste limitée (pas de calcul de frais ni de caution sur solde). La restitution attend le retour du central.
- **Alternatives écartées.** Passerelle limitée aux ventes (guichets bloqués pendant la coupure). Passerelle complète (toutes les règles de prélèvement à reproduire, risque d'écart avec le central).
- **Références.** SPEC §9.7 ; sync_protocol §9.5, §9.6 ; openapi `activateMedia`, `takeDeposit`, `OfflineOperationType`, `EdgeSyncOperation`.

## ADR-53 — Remboursements : canaux, espèces au guichet sous plafond, bracelets anonymes

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N22).
- **Contexte.** Le contrat d'API, la spécification et le scénario de référence ne donnaient pas les mêmes canaux ; exiger deux personnes pour chaque remboursement en espèces bloquait le guichet ; le sort des bracelets anonymes n'était pas dit.
- **Décision.**
  1. Canaux : Wave et Orange Money vers le numéro vérifié du titulaire, virement bancaire réservé au back-office, espèces au guichet ; pas de carte en V1 (option B).
  2. Espèces au guichet : une seule personne jusqu'à `event.cash_refund_single_max` (50 000 XOF par défaut, réglable par événement), une seconde personne au-delà (option B).
  3. Un bracelet anonyme peut être remboursé en espèces au guichet, sur présentation du bracelet lu par le terminal (option A).
- **Conséquences.** Le guichet reste fluide ; le risque est borné par le plafond et par le contrôle de la caisse à sa fermeture. Le remboursement par carte pourra être ajouté avec le choix du PSP carte (OP-B1). Le bracelet sert de preuve pour un anonyme : sa perte rend le solde irrécupérable au guichet.
- **Alternatives écartées.** Carte dès la V1 (dépend d'un PSP non choisi). Toujours deux personnes (bloque le guichet) ou toujours une (aucune limite au risque). Compte exigé pour les anonymes (exclut le cas le plus courant).
- **Références.** SPEC §4.2, §6.5, §8.5, §14 (S16) ; openapi `RefundRequestCreate`.

> Note du 2 octobre 2026 : un remboursement mobile vers un autre numéro que le numéro vérifié est permis aux conditions d'ADR-76.

## ADR-54 — Niveau d'identification porté par le client et calculé à chaque usage

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N23).
- **Contexte.** La spécification stockait le niveau sur le portefeuille tout en le disant porté par le client et limité par l'expiration de la pièce, que rien ne gérait. Ce niveau décide des plafonds réglementaires (ADR-14).
- **Décision.** Le niveau n'est plus stocké : `wallet_kyc_level` le calcule à partir des identifications du client (non révoquées, pièce non expirée à la date de l'opération) ; un portefeuille anonyme est `NONE`. La table `kyc_verification` (S24) est écrite dans le schéma de référence, en ajout seul (seule la révocation, avec auteur et motif), avec les 4 derniers caractères de la pièce seulement (option A).
- **Conséquences.** Les plafonds restent exacts sans tâche planifiée ; une révocation ou une expiration s'applique dès l'opération suivante, sur tous les portefeuilles du client. La règle « un agent n'identifie pas son propre portefeuille » reste contrôlée par l'API, faute de lien entre utilisateurs et clients dans le schéma (S1).
- **Alternatives écartées.** Niveau stocké par portefeuille ou par client et mis à jour par une tâche quotidienne (risque de décalage, plafonds faussés si la tâche échoue).
- **Références.** SPEC §6.3, §14.1 (S24) ; schéma section 16b.

## ADR-55 — PostgreSQL 17 pour borner la durée des transactions, avec surveillance en filet

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N25). Complète ADR-06 (version de PostgreSQL).
- **Contexte.** Le scellement du journal (ADR-46) suppose qu'aucune transaction SQL ne dure plus de 60 s. PostgreSQL 16 ne borne que chaque requête, pas la durée totale d'une transaction.
- **Décision.** La cible devient PostgreSQL 17 au minimum, avec `transaction_timeout = 60s`, `statement_timeout = 30s` et `idle_in_transaction_session_timeout = 10s` sur le rôle applicatif. Une tâche de surveillance coupe toutes les 10 s les transactions du rôle applicatif ouvertes depuis plus de 60 s et alerte (option A, avec le filet de l'option B). La CI passe à PostgreSQL 17.
- **Conséquences.** La garantie vient de la base. À vérifier : disponibilité de PostgreSQL 17 sur AWS RDS dans la région retenue (OP-N11). Le schéma et les tests sont écrits en SQL standard de PostgreSQL et n'utilisent rien de propre à la version 16 ; ils ont été exécutés sous 16 dans cet environnement, la CI les exécute sous 17.
- **Alternatives écartées.** Rester en version 16 avec une borne applicative seule (dépend d'une tâche qui peut tomber). Allonger le délai de scellement (pas de garantie, preuve moins fraîche).
- **Références.** SPEC §2, §13.7 ; schéma section 6 (réglages du rôle) ; CI `ledger-tests.yml`.

## ADR-56 — Code imprimé sur tous les lots publics, généré à la commande

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N28). Précise ADR-36.
- **Contexte.** Le code n'était imprimé que si l'événement autorisait le rattachement dans l'app, ce qui n'est pas le défaut : sans action de l'organisateur, aucun festivalier n'aurait eu accès à l'app (rattachement, consultation anonyme du solde). La spécification le disait aussi généré à la personnalisation, alors que le fournisseur imprime avant, d'après le fichier de commande.
- **Décision.** Tous les bracelets des lots `PUBLIC` portent le code imprimé (QR et code en clair), quels que soient les modes d'activation ; les lots `STAFF` et `VIP` n'en portent pas (option A). Le code est généré à la commande du lot, envoyé au fournisseur, puis seule son empreinte est conservée ; il est associé à la puce à la personnalisation par scan du QR, ou par le fichier de correspondance du fournisseur (option A).
- **Conséquences.** Tout festivalier peut utiliser l'app. Le surcoût d'impression d'un QR unique par bracelet s'applique à tous les bracelets publics (devis : action 4 des points ouverts). Le code étant visible sur le bracelet, le risque de rattachement par un tiers d'un bracelet anonyme déjà approvisionné est traité à part (point ouvert suivant).
- **Alternatives écartées.** Code lié au rattachement dans l'app (aucun code par défaut). Réglage par lot (plus de paramètres, peu de gain attendu). Génération à la personnalisation (imprimante sur chaque poste, incompatible avec une impression industrielle).
- **Références.** SPEC §7.8, §8.5, §14 (S19).

## ADR-57 — Rattachement d'un bracelet approvisionné confirmé au guichet

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N38).
- **Contexte.** Le code imprimé est visible sur le bracelet (ADR-56). Un tiers qui le photographie pouvait rattacher à son compte un bracelet anonyme déjà approvisionné, puis demander le remboursement vers son propre numéro ou bloquer la victime par une déclaration de perte.
- **Décision.** Un bracelet à solde nul se rattache librement dans l'app. Si le portefeuille anonyme a un solde disponible non nul, l'app crée une demande en attente (24 h, 3 au plus par bracelet, code de confirmation à 6 chiffres) ; elle est confirmée au guichet par la lecture du bracelet et la saisie du code (option A). Le code imprimé n'est consommé qu'à la confirmation. La consultation anonyme du solde par un tiers qui a vu le code est un risque accepté.
- **Conséquences.** Détourner l'argent d'un bracelet exige de l'avoir en main. Le parcours courant (rattachement juste après l'activation, solde nul) n'est pas ralenti ; un festivalier qui rattache après avoir rechargé passe une fois au guichet. Une demande en attente d'un tiers ne bloque pas le vrai titulaire (plusieurs demandes peuvent coexister, celle confirmée au guichet l'emporte). Nouvelle opération `confirmMediaClaim` (63 opérations).
- **Alternatives écartées.** Délai de sécurité après rattachement (le tiers peut encore bloquer la victime). Code masqué physiquement (surcoût, protection dépendante du festivalier, consultation moins pratique).
- **Références.** SPEC §7.8, §8.5, §14 (S19) ; openapi `claimMedia`, `confirmMediaClaim`.

## ADR-58 — Perte d'une opération non conforme portée par qui a fourni le terminal

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N29).
- **Contexte.** Une vente hors ligne rejetée pour non-conformité du terminal n'est pas garantie. La spécification désignait à la fois le prestataire (responsable du logiciel) et l'organisateur (responsable des terminaux de l'événement).
- **Décision.** La perte est portée selon `device.provided_by` (désormais obligatoire, `OPERATOR` par défaut) : terminal de la plateforme ou du prestataire → prestataire ; de l'organisateur → organisateur ; du commerçant → commerçant, sauf défaut du logiciel établi, alors prestataire (option B). L'indemnisation du commerçant passe par une écriture `ADJUSTMENT` validée à deux au débit du compte de pertes de la partie désignée.
- **Conséquences.** Chacun est incité à tenir à jour les terminaux qu'il fournit. Le prestataire garde la charge des défauts de son logiciel, ce qui suppose une enquête (journaux du terminal, version de l'app) avant d'imputer la perte à un commerçant.
- **Alternatives écartées.** Toujours le prestataire (paie pour des terminaux qu'il ne contrôle pas). Partie fixée par contrat (une règle de plus à négocier pour chaque événement). Toujours le commerçant (contraire à l'idée de garantie).
- **Références.** SPEC §8.2, §9.6 ; sync_protocol §7.2.

## ADR-59 — Signature d'originalité lue et contrôlée à chaque paiement

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N30).
- **Contexte.** Le chemin de paiement (SPEC §7.6) ne lisait pas la signature d'originalité NXP, contrôlée seulement à la personnalisation ; le banc de mesure lisait `GET_VERSION` et `READ_SIG` à chaque tap.
- **Décision.** `READ_SIG` est lu à chaque passage (option B). Le terminal vérifie la signature pour l'UID (clé publique NXP) et, hors ligne, compare son empreinte à celle du snapshot. Le serveur compare la signature reçue à celle enregistrée à la personnalisation (`media.originality_sig_sha256`) : différente → `SIGNATURE_MISMATCH`, liste noire, anomalie. `GET_VERSION` n'est pas utilisé au paiement. Les seuils d'ADR-39 s'appliquent à cette séquence de paiement.
- **Conséquences.** Les copies grossières (puces non NXP, puces NXP d'un autre UID) sont arrêtées à chaque passage, et une puce authentique différente qui reprendrait l'identité d'un bracelet est détectée. Un émulateur qui rejoue la signature d'origine reste arrêté par le mot de passe propre au bracelet et par le compteur. Coût : une commande NFC de plus par paiement (environ 5 à 15 ms), à mesurer par le banc.
- **Alternatives écartées.** Pas de `READ_SIG` au paiement (plus rapide, contrôle d'authenticité limité à la personnalisation). Lecture par sondage (logique plus complexe pour un gain partiel).
- **Références.** SPEC §7.5, §7.6, §12.2 ; sync_protocol §5.2 ; openapi `TapInput`, `TapResultCode`, `SnapshotEntry` ; banc NFC (`analyse_mesures.py`, PROTOCOLE_TERRAIN §1, §8).
- **Note du 2 octobre 2026 (revue 2).** Complétée par ADR-71 : une signature absente pour une puce qui en a une enregistrée donne, en ligne, `SIGNATURE_MISSING` (le terminal relit, sans liste noire) ; hors ligne, l'opération est gardée avec une anomalie `SIGNATURE_MISMATCH`.

## ADR-60 — Objectif de latence découpé en trois tranches

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N31).
- **Contexte.** Le contrat d'API, la spécification et le protocole de terrain donnaient trois objectifs différents, sans dire ce qui était mesuré. L'objectif sert au choix de la région, au dimensionnement et au test de charge.
- **Décision.** Du bracelet présenté au succès affiché : de bout en bout p95 ≤ 1,2 s et p99 ≤ 2 s ; dont NFC p95 ≤ 300 ms (ADR-39) ; réseau + serveur p95 ≤ 800 ms et p99 ≤ 1,5 s, en un seul aller-retour ; serveur seul p95 ≤ 200 ms et p99 ≤ 500 ms, y compris pendant le test de charge (option A).
- **Conséquences.** Le test de charge juge la tranche « serveur seul » ; la mesure terrain juge les tranches NFC et réseau, et le choix de région (OP-N11) retient une région dont l'aller-retour depuis Dakar tient dans le budget sur les trois opérateurs. Le parcours nominal en ligne embarque la lecture dans le paiement. Le chiffre de bout en bout sera confirmé par la mesure depuis Dakar.
- **Alternatives écartées.** Objectif plus exigeant (p95 ≤ 800 ms de bout en bout, difficile à tenir sur réseau mobile vers l'Europe). Objectif serveur seul (aucune garantie au stand).
- **Références.** SPEC §15 ; openapi `createPayment` ; PROTOCOLE_TERRAIN §11.

## ADR-61 — Réglages de fonctionnement des terminaux par événement, dans des bornes

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N32).
- **Contexte.** Le protocole disait « réglables » les délais, le battement de cœur, les synchronisations, la fenêtre d'annulation et la conservation locale, mais la configuration envoyée au terminal n'en portait aucun : ils auraient été figés dans l'application.
- **Décision.** Ces réglages sont des colonnes de `event`, bornées par la base (par exemple délai total 2 à 6 s, fenêtre d'annulation 0 à 60 min, conservation locale 7 à 30 jours), réglés par le prestataire pour chaque événement, sauf la fenêtre d'annulation (organisateur). Ils partent dans `DeviceConfig.terminal_settings` ; une modification produit une nouvelle configuration servie (option A).
- **Conséquences.** Les réglages s'adaptent au réseau de chaque site sans nouvelle version de l'application. Les bornes empêchent une valeur dangereuse (délai trop court qui bascule hors ligne sans raison, conservation trop courte pour l'audit).
- **Alternatives écartées.** Valeurs fixes (chaque ajustement exige une mise à jour de l'app). Réglage au seul niveau de la plateforme (pas d'adaptation par site).
- **Références.** SPEC §9.8 ; sync_protocol §12 ; openapi `DeviceConfig.terminal_settings` ; schéma `event`, `record_config_served`.

## ADR-62 — Comptes commerçants chauds par défaut

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N33).
- **Contexte.** Chaque vente touche le compte du commerçant. Tenu « froid » (solde en cache, ligne verrouillée), il fait attendre les ventes simultanées d'un même stand ; la spécification disait « chaud selon volume », sans critère. La cible est de 20 ventes par seconde sur un stand, 40 au test de charge.
- **Décision.** Tout compte `MERCHANT` est créé chaud (déclencheur `account_merchant_hot`) : pas de solde en cache ni de verrou, solde calculé à la lecture (option A). Un compte peut être repassé froid ensuite, par décision explicite.
- **Conséquences.** Aucune attente entre ventes d'un même stand. Rien n'est perdu en contrôle : un compte commerçant est déjà autorisé à passer en négatif (droit de place), donc le contrôle de côté ne s'appliquait pas. La lecture d'un solde commerçant additionne ses lignes (index sur `posting (account_id, id)`), ce qui reste rapide pour les relevés et la clôture.
- **Alternatives écartées.** Chaud au-delà d'un seuil de volume (estimation par stand à l'avance). Toujours froid (risque d'empilement en cas de ralentissement de la base).
- **Références.** SPEC §5.2 (plan de comptes), §15 ; schéma `account_merchant_hot`.

## ADR-63 — Recharge espèces hors ligne au-delà d'un plafond : marge au portefeuille, reste dû au client

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N34).
- **Contexte.** Une recharge en espèces acceptée hors ligne peut dépasser un plafond réglementaire. Rejetée à la synchronisation, elle laissait de l'argent en caisse sans écriture, et le festivalier payé sans être crédité.
- **Décision.** À la synchronisation, la recharge est écrite en deux parts : le portefeuille est crédité de la marge restante (`wallet_topup_headroom` : plafond de solde et plafond mensuel), le reste sur `L-ESP-A-RENDRE` (`CUSTOMER_CASH_DUE`), avec une anomalie `CASH_TOPUP_OVER_LIMIT` qui porte le bracelet et le montant dû (option B). Le reste est rendu en espèces au guichet sur présentation du bracelet (même règle de seconde personne qu'ADR-53) ; non réclamé, il suit la règle de la casse à la clôture.
- **Conséquences.** La caisse est juste à tout moment ; aucun plafond n'est dépassé ; le festivalier reçoit tout ce qui est permis. Un usage de compte, un type d'anomalie et une fonction de marge sont ajoutés ; à la clôture, le montant dû peut rester parmi les soldes restants si la casse est `NONE` (ADR-49).
- **Alternatives écartées.** Rejet et remboursement hors grand livre (caisse fausse jusqu'au passage du client). Acceptation au-delà du plafond (infraction réglementaire).
- **Références.** SPEC §5.2, §5.3, §8.5, §12.2 ; sync_protocol §5, §11 cas 22 ; schéma `wallet_topup_headroom`.
- **Note du 2 octobre 2026 (revue 2).** Complétée par ADR-71 : le rendu au guichet passe par `refund_cash_due`, en espèces seulement, pour le montant des anomalies ouvertes du bracelet ; l'anomalie doit porter `media_id` et `amount` ; la restitution du bracelet est refusée tant qu'une anomalie est ouverte ; `wallet_topup_headroom` verrouille le solde du portefeuille et exige la date de l'opération.

## ADR-64 — Paiement par QR : deux sens toujours autorisés, pas de jeton préchargé

- **Statut** : Acceptée, 1er octobre 2026 (tranche le point ouvert OP-N35).
- **Contexte.** La spécification laissait l'organisateur choisir les sens du paiement par QR sans prévoir de réglage, et permettait à l'app de précharger des jetons de QR client, inutiles avec une durée de vie de 60 s et assimilables à de l'argent au porteur.
- **Décision.** Les deux sens (QR commerçant, QR client) sont toujours autorisés, sans réglage (option C). L'app ne précharge aucun jeton : le QR client exige du réseau sur le téléphone et sur le terminal (option A). Le festivalier qui ne peut pas payer par l'app paie avec son bracelet.
- **Conséquences.** Aucun jeton au porteur ne circule hors ligne ; un réglage de moins. Le relais par QR après une perte (ADR-42) suppose que le téléphone ait du réseau ; sinon, le festivalier va au guichet pour un nouveau bracelet. Un organisateur ne peut pas désactiver un sens.
- **Alternatives écartées.** Réglage par événement des sens autorisés (complexité sans besoin exprimé). Jetons préchargés, encadrés ou non (risque de vol d'un jeton, logique supplémentaire dans l'app).
- **Références.** SPEC §8.3, §8.5 ; openapi `createCustomerQrToken` ; ADR-42.

## ADR-65 — Région d'hébergement provisoire : Paris (eu-west-3)

- **Statut** : Acceptée sous condition, 1er octobre 2026 (point ouvert OP-N11, décision provisoire). Conditions : mesure de latence depuis Dakar sur Orange, Free et Expresso (budget réseau d'ADR-60), avis écrit du juriste sur l'hébergement hors du Sénégal (loi 2008-12, CDP, exigences éventuelles de la BCEAO), disponibilité de PostgreSQL 17 sur RDS (ADR-55).
- **Contexte.** Le choix de la région conditionne la latence de chaque paiement en ligne, le cadre juridique des données et le coût. Les candidates étaient Paris, Irlande, Milan et Le Cap ; aucune mesure ni avis juridique n'est encore disponible.
- **Décision.** Le développement, les environnements de test et le pilote se préparent dans la région Paris (`eu-west-3`). La région reste un paramètre de déploiement par prestataire (SPEC §2) : le code ne suppose aucune région particulière.
- **Conséquences.** L'agent peut écrire l'infrastructure (scripts de déploiement, KMS, RDS, S3 Object Lock) pour une région concrète. Si la mesure ou le juriste écartent Paris, la région change par paramètre, avec une migration des données des environnements existants. La seconde région des sauvegardes et le compte AWS distinct des copies de scellement (ADR-46) restent à fixer.
- **Alternatives écartées pour l'instant.** Irlande, Milan, Le Cap : à réexaminer si Paris ne tient pas le budget réseau ou n'est pas admise par le juriste. Hébergement au Sénégal : seulement si le juriste l'impose.
- **Références.** SPEC §2, §13.5, §15, §17 ; POINTS_OUVERTS OP-N11.

## ADR-66 — Codes à usage unique : WhatsApp d'abord, SMS en repli avec deux fournisseurs

- **Statut** : Acceptée, 2 octobre 2026 (tranche le point ouvert OP-B2, options C et D combinées).
- **Contexte.** Les codes vérifient le numéro du festivalier (création de compte, nouveau téléphone, numéro de remboursement). Le volume est faible (un ou deux codes par festivalier) ; le critère principal est la fiabilité à l'entrée d'un festival, où l'Internet mobile est souvent saturé alors que les SMS passent encore.
- **Décision.** Chaîne d'envoi par défaut : WhatsApp (modèle d'authentification, fournisseur agréé par Meta) ; si la livraison n'est pas confirmée en 10 s ou si le numéro n'a pas WhatsApp, le même code part par SMS via un fournisseur principal local couvrant Orange, Free et Expresso ; si la livraison SMS n'est pas confirmée en 20 s, par un second fournisseur SMS. L'app propose toujours « Recevoir par SMS ». Délais réglables par la plateforme. Un seul code valide par défi.
- **Conséquences.** Coût minimal quand WhatsApp passe, et un SMS garanti quand le réseau de données est saturé ; aucune dépendance à un seul fournisseur. Trois intégrations (WhatsApp, deux SMS) derrière le port `OtpSender`, qui gère la chaîne et les accusés de livraison. À lancer sans attendre : validation du nom d'expéditeur SMS (5 à 10 jours, RCCM) et du modèle WhatsApp. Fournisseurs à choisir sur devis : SMS principal (API SMS d'Orange Sénégal si elle livre les trois opérateurs, sinon un agrégateur local), SMS de repli (fournisseur international), fournisseur WhatsApp. Les limites d'essais (S17) s'appliquent par défi, pas par canal.
- **Alternatives écartées.** SMS seul avec un fournisseur (dépendance unique). WhatsApp seul (inutilisable sans Internet).
- **Références.** SPEC §8.5, §17 ; openapi `channel` (`AUTO`, `SMS`, `WHATSAPP`) ; POINTS_OUVERTS §7.

## ADR-67 — Casse réversible pendant 5 ans

- **Statut** : Acceptée, 2 octobre 2026 (tranche la partie « casse » du point ouvert OP-N3, option C ; le reste d'OP-N3 attend l'expert-comptable).
- **Contexte.** La casse devenait définitive à la date limite de remboursement. Or l'acte uniforme OHADA sur le droit commercial général fixe une prescription de 5 ans pour les obligations entre commerçants et non-commerçants : la dette envers un festivalier pourrait exister au-delà de la date limite.
- **Décision.** La casse reste enregistrée et partagée à la date limite, mais un festivalier peut être remboursé pendant `late_claim_years` ans après le verrouillage (5 par défaut, réglable par profil de législation, 0 = casse définitive). Le grand livre verrouillé accepte alors, en back-office et à deux personnes, jusqu'à `ledger.late_claims_until` : `BREAKAGE_REVERSAL` (nouveau type), `ADJUSTMENT` et `WALLET_REFUND`. Les comptes de casse peuvent passer en négatif.
- **Conséquences.** L'argent de la casse n'est pas immobilisé ; le festivalier garde son droit si la prescription s'applique. Règle unique pour une réclamation tardive : `BREAKAGE_REVERSAL` débite chaque bénéficiaire de la casse en proportion de sa part de la casse initiale ; le détenteur des fonds paie le remboursement au festivalier (`WALLET_REFUND`) ; chaque bénéficiaire rapporte ensuite sa part (`ADJUSTMENT`). Si l'expert-comptable et le juriste confirment que la date limite suffit, `late_claim_years = 0` rend la casse définitive.
- **Alternatives écartées.** Casse définitive à la date limite (risque juridique). Casse seulement après 5 ans (argent immobilisé longtemps).
- **Références.** SPEC §4.2, §5.3, §5.7, §12.1 ; schéma `jurisdiction_profile.late_claim_years`, `ledger.late_claims_until`, `post_transaction`.
- **Note du 2 octobre 2026 (revue 2).** La fiche disait à la fois « débit des bénéficiaires » (Décision) et « le bénéficiaire avance le remboursement » (Conséquences). Ces deux phrases sont remplacées par la règle unique ci-dessus (ADR-71). Les bornes des réclamations tardives (comptes, montant, statut du grand livre) restent la question Q4 (revue 2).

> Note du 2 octobre 2026 : les bornes de ces écritures sont fixées par ADR-75 et contrôlées par la base (`check_late_claim`).

## ADR-68 — Assiette des frais du prestataire choisie dans chaque contrat

- **Statut** : Acceptée, 2 octobre 2026 (tranche le point ouvert OP-N6, option C).
- **Contexte.** Les frais du prestataire assis sur les recharges pouvaient porter sur les recharges brutes ou nettes des remboursements ; le net est plus juste pour l'organisateur quand beaucoup de festivaliers se font rembourser.
- **Décision.** Chaque contrat prestataire–organisateur choisit : `contract.operator_fee_basis` = `GROSS` (défaut, recharges payées) ou `NET_OF_REFUNDS` (recharges payées moins les `WALLET_REFUND` de la période).
- **Conséquences.** Le moteur de frais lit l'assiette du contrat en vigueur ; le scénario de référence reste en brut.
- **Références.** SPEC §5.5 ; schéma `contract.operator_fee_basis`.
- **Note du 2 octobre 2026 (revue 2).** Avec `NET_OF_REFUNDS`, les frais sont d'abord calculés au règlement (`SETTLING`) sur les remboursements connus. À la fin de la fenêtre de remboursement, avant `CLOSED`, une régularisation est écrite (`OPERATOR_FEE` de sens inverse) ; le contrôle par partie de `CLOSED` oblige à la solder. Le paramètre `topup_basis`, doublon de ce champ, est supprimé des textes. La règle est en SPEC §5.6 (et non §5.5).

## ADR-69 — Pas d'outil de gestion de flotte (MDM)

- **Statut** : Acceptée, 2 octobre 2026 (tranche le point ouvert OP-N7).
- **Décision.** Le système n'utilise pas de MDM. L'app s'installe depuis le magasin d'applications ou par distribution privée ; l'enrôlement se fait par un code à usage unique affiché en QR dans le back-office ; les terminaux dédiés sont verrouillés sur l'app par l'épinglage d'écran d'Android. Un téléphone personnel n'a jamais le hors ligne (`device.personal_phone`, déjà imposé par la base), ni recharge, ni remboursement, ni caution.
- **Conséquences.** Pas de coût ni d'intégration MDM. Sans effacement à distance, un terminal perdu ou volé est révoqué : sa clé n'est plus acceptée, il ne reçoit plus de snapshot ni de clé de contenu, et son stockage local est chiffré. Les mises à jour de l'app passent par le magasin ; la configuration vient du serveur (`DeviceConfig`). Le champ `mdm_device_id` est retiré.
- **Alternatives écartées.** Un MDM du marché (coût, intégration, dépendance), réservé à une version ultérieure si le parc de terminaux dédiés grandit.
- **Références.** SPEC §8.2 ; openapi enrôlement ; sync_protocol §8.

## ADR-70 — Paiements : comptes au détenteur des fonds, mobile money en direct, carte configurée par organisateur

- **Statut** : Acceptée, 2 octobre 2026 (tranche le point ouvert OP-B1).
- **Contexte.** Il fallait décider à qui appartiennent les comptes marchands, par quels prestataires passe le mobile money et comment encaisser la carte. Wave porterait environ 60 % des paiements mobiles au Sénégal avec des frais d'environ 1 % ; Orange Money environ 25 % ; les agrégateurs locaux agréés par la BCEAO (PayDunya, InTouch, CinetPay) couvrent carte et mobile money ; peu de festivaliers ont une carte internationale.
- **Décision.**
  1. Les comptes marchands appartiennent au détenteur des fonds de l'événement (option A) ; leurs identifiants sont rattachés à lui dans Secrets Manager.
  2. Wave et Orange Money sont intégrés en direct, sans agrégateur (option M3).
  3. La carte est configurée par le prestataire pour chaque organisateur : aucun PSP carte, un agrégateur local (adaptateur V1 : PayDunya) ou un PSP international (adaptateur V1 : Stripe). Configuration versionnée (`psp_configuration`, S26).
- **Conséquences.** Frais mobile money les plus bas ; quatre adaptateurs en V1 (Wave, Orange Money, PayDunya, Stripe) derrière le même port, d'autres s'ajoutent sans toucher au reste. Le détenteur des fonds doit ouvrir ses comptes Wave Business et Orange Money (la validation Orange Money prend plusieurs semaines). Avant d'activer un PSP carte, le prestataire vérifie qu'il peut servir un marchand établi au Sénégal (agrément BCEAO, ouverture de compte et versement en XOF pour un PSP international). Dès qu'un organisateur active la carte, les contestations de paiement (OP-N9) deviennent réelles.
- **Alternatives écartées.** Comptes toujours au prestataire (encaissement pour autrui, risqué face au réseau limité et à l'agrément BCEAO). Tout par un agrégateur (frais plus élevés sur Wave). Carte reportée à la V2 (exclut les visiteurs étrangers).
- **Références.** SPEC §4.4, §8.5, §11.1, §14.2 (S26), §17 ; openapi `PspProvider`, `receivePspWebhook`.

> Note du 2 octobre 2026 : le rattachement est précisé par ADR-72 (configurations de l'organisateur, choix par événement).

> Note du 2 octobre 2026 : la protection contre les contestations carte (3-D Secure, plafond par carte et par jour, alerte multi-cartes) est fixée par ADR-77.

> Note du 26/11/2026 : modifiée par ADR-292 et ADR-294. L'argent des achats d'UV dans l'app festivalier et à la borne est encaissé sur le compte PSP du prestataire, quel que soit le détenteur des fonds ; le détenteur des fonds de l'événement ne détient plus que l'argent du guichet, et une compensation équilibre les deux.

## ADR-71 — Corrections de la revue de cohérence n° 2

- **Statut** : Acceptée, 2 octobre 2026. Complète ADR-50, ADR-51, ADR-59, ADR-63, ADR-67 et ADR-68. Ne tranche aucune des questions Q1 à Q6 de la revue (POINTS_OUVERTS §9).
- **Contexte.** La revue de cohérence n° 2 (`REVUE_COHERENCE_2.md`) a trouvé trois défauts bloquants dans la base. Le plus grave : aucun événement réel ne pouvait atteindre `CLOSED`, car la clôture exigeait que chaque compte soit à zéro, alors que les comptes d'une même partie se compensent (dans le scénario de référence, `L-ORG-COM` finit à −4 745 et `L-ORG-VERS` à +39 225). Les tests passaient parce qu'ils clôturaient des grands livres vides. Les deux autres : une caution perdue au remplacement d'un bracelet, et des numéros de séquence sans borne.
- **Décision.** Choix techniques appliqués au schéma (normatif) et aux documents :
  1. **Clôture par partie.** `CLOSED` exige des positions soldées : droit net nul pour chaque partie titulaire, solde nul compte par compte pour les comptes sans titulaire (attente, versements en cours, portefeuilles, espèces à rendre, compte légal). Fonction interne `ledger_unsettled`. Soldes tolérés : `LEGAL_BREAKAGE`, plus `WALLET_PAID` et `CUSTOMER_CASH_DUE` si la casse est `NONE`. `lock_settled_ledger` est idempotente, prend le verrou d'autorité, exige un grand livre `CLOSING` et un événement `CLOSED`. À partir de `RECONCILING`, l'autorité de débit doit être `CENTRAL`. Le garde du statut d'événement exige le rôle propriétaire de la table. Ordre de verrouillage unique : verrous consultatifs, puis lignes.
  2. **La caution suit le bracelet.** `replace_media` transfère une caution `HELD` ou `DUE` au nouveau bracelet, qui doit être neuf et, pour une caution `HELD`, venir d'un lot de même mode de caution. L'ancien doit être `ACTIVE` ou `SUSPENDED`. Refus : `CL020`.
  3. **Borne de séquence.** Un numéro ou un lot au-delà de `contiguous_acked_seq + max_seq_jump()` (10 000) est refusé (`CL021`), sans anomalie de masse. Un lot `PROCESSING` depuis plus de 15 min est abandonné à l'ouverture du suivant. `waive_seq_gap` est refusé si un lot en cours couvre le numéro.
  4. **Consommation unique des passages.** `register_tap` renvoie `tap_id` ; `consume_tap` rattache un passage à une seule écriture (`CL022` sinon, ou si une écriture en ligne arrive après `tap_replay_window_seconds`). Une même lecture jamais utilisée est réutilisée quel que soit le délai : un lot hors ligne en retard ne met plus le bracelet en liste noire. Signature absente : `SIGNATURE_MISSING` en ligne, anomalie hors ligne. Le terminal doit appartenir au même prestataire.
  5. **Rendu des espèces dues.** `refund_cash_due` rend au guichet, en espèces seulement, la somme des anomalies `CASH_TOPUP_OVER_LIMIT` ouvertes du bracelet, jamais un montant libre ; seconde personne au-delà de `cash_refund_single_max`. `release_media` est refusée tant qu'une de ces anomalies est ouverte.
  6. **Autres.** Comptes de casse autorisés en négatif (annulation tardive, ADR-67) ; compte commerçant chaud et autorisé en négatif dès sa création ; changement chaud/froid qui recalcule ou supprime le cache. `wallet_topup_headroom` verrouille le solde et exige la date. Scellement étendu aux champs de `journal_transaction` (source, auteur, valideur, métadonnées…) et vue `ledgers_to_seal`, `LOCKED` compris. Préchargement et cautions acquises par tranches de 500. `request_hash` en SHA-256. Rejeu `EDGE_SYNC` avec `origin_key`, `origin_occurred_at`, `origin_mode`. Nouveau code `CL020` pour les états de bracelet, de lot et de caution.
  7. **Rédaction.** Règle unique d'ADR-67 (débit proportionnel des bénéficiaires, remboursement par le détenteur des fonds, puis apport de chaque bénéficiaire). Régularisation `NET_OF_REFUNDS` avant `CLOSED` (ADR-68) ; `topup_basis` supprimé. Instantané non requis pour un terminal sans droit au hors ligne.
- **Conséquences.** Le scénario de référence va maintenant jusqu'à `CLOSED` et `LOCKED` ; les tests passent à 434 assertions (370 pour le schéma, 64 pour le scénario). La SPEC passe en version 1.2. Trois nouveaux codes d'erreur (`CL020` à `CL022`). Restent ouverts : date limite de synchronisation (Q2), double validation par l'API (Q3), bornes des réclamations tardives (Q4), numéro de remboursement mobile (Q5), contestations carte (Q6, OP-N9).
- **Alternatives écartées.** Garder « chaque compte à zéro » en ajoutant des écritures de compensation entre comptes d'une même partie (écritures sans réalité économique). Laisser la caution sur l'ancien bracelet (elle ne pouvait plus être rendue ni acquise). Une anomalie `SEQ_GAP` par numéro sans borne (un seul message forgé pouvait bloquer la base).
- **Références.** SPEC §3.2, §5.2, §5.3, §5.6, §5.7, §7.6, §7.8, §8.5, §9.5, §12.1, §12.2, §13.7, §17 ; `REVUE_COHERENCE_2.md` (A1, A3) ; schéma `ledger_unsettled`, `lock_settled_ledger`, `set_event_status`, `replace_media`, `max_seq_jump`, `register_tap`, `consume_tap`, `refund_cash_due`, `release_media`, `ledgers_to_seal`.

> Note du 2 octobre 2026 : Q2 est tranchée par ADR-73 et Q3 (double validation par l'API) par ADR-74.

## ADR-72 — Configuration PSP : de l'organisateur, choisie par événement

- **Statut** : Acceptée, 2 octobre 2026 (tranche la question Q1 de la revue 2, option C).
- **Contexte.** ADR-70 fait configurer les PSP par le prestataire pour chaque organisateur. Le détenteur des fonds, lui, se choisit par événement (§4.4). Un organisateur qui détient les fonds d'un événement et laisse le prestataire les détenir pour un autre doit encaisser sur deux comptes différents ; une seule configuration par organisateur ne le permet pas.
- **Décision.** Les configurations PSP (S26) appartiennent à l'organisateur ; il peut en avoir plusieurs par moyen, dont une par défaut. Chaque événement retient, pour chaque moyen, l'une d'elles (S26b, `event_psp_selection`) ; sans choix, il prend la configuration par défaut. Le titulaire de la configuration retenue DOIT être le détenteur des fonds de l'événement : la base refuse sinon.
- **Conséquences.** Pas de ressaisie à chaque événement ; impossible d'encaisser sur le compte d'une autre partie. Une table de plus (S26b). Un changement en cours d'événement ne vaut que pour les recharges suivantes, chacune gardant sa configuration (`psp_topup`).
- **Alternatives écartées.** A : un seul détenteur des fonds pour tous les événements d'un organisateur (perte de souplesse). B : configuration par événement (ressaisie, risque d'erreur).
- **Références.** SPEC §11.1, §14.2 (S26, S26b) ; ADR-70 ; openapi `receivePspWebhook`.

> Note du 26/11/2026 : modifiée par ADR-292. Les configurations PSP de l'app et de la borne sont celles du prestataire ; la règle « titulaire de la configuration = détenteur des fonds » ne vaut plus que pour ce que le détenteur encaisse lui-même.

## ADR-73 — Date limite de synchronisation : 72 h après la fin, contrôlée en base

- **Statut** : Acceptée, 2 octobre 2026 (tranche la question Q2 de la revue 2, option B).
- **Contexte.** Le passage au règlement (`SETTLING`) devait attendre la remontée des terminaux « ou la date limite de synchronisation », mais cette date n'était définie nulle part et la base ne contrôlait rien. Un terminal perdu ne doit pas bloquer la clôture ; un passage trop tôt fait rejeter des ventes qui auraient pu être écrites automatiquement.
- **Décision.** Chaque événement a `sync_deadline_hours` (72 par défaut, de 1 à 720, réglé par le prestataire). Date limite = fin de l'événement (`ends_at`, à défaut l'heure du passage en `CLOSING`) + ce délai. Avant cette date, `set_event_status(SETTLING)` exige que chaque terminal de l'événement soit à jour (`event_device_sync_status` : manifesté depuis `CLOSING`, sans trou, sans lot en cours, sans anomalie `SEQ_GAP` ouverte ; terminaux révoqués et téléphones personnels exclus), sinon `CL019`. Après, le passage est permis ; ce qui arrive ensuite suit les synchronisations tardives (ADR-49).
- **Conséquences.** Clôture rapide quand tout est remonté ; un terminal perdu bloque au plus 72 h. Les terminaux DOIVENT remonter leurs opérations et envoyer un signal de vie dès le passage en `CLOSING`. Nouvelle opération back-office `getEventDeviceSyncStatus`.
- **Alternatives écartées.** A : attendre tous les terminaux sans limite (un terminal perdu bloque la clôture). C : décision du back-office seule (risque de clôture trop tôt).
- **Références.** SPEC §4.2, §12.1, §17 ; sync_protocol §7.5 ; schéma `event.sync_deadline_hours`, `event_sync_deadline`, `event_device_sync_status`, `set_event_status`.

## ADR-74 — Validation à deux personnes : jeton sur place au guichet, demande et approbation au back-office

- **Statut** : Acceptée, 2 octobre 2026 (tranche la question Q3 de la revue 2, option C).
- **Contexte.** Les opérations « à deux personnes » recevaient la seconde personne dans le corps de la requête (`approved_by`). La base vérifiait seulement que ce champ était différent de l'auteur : une seule personne connectée pouvait donc envoyer l'identifiant d'un collègue et se valider elle-même (API-B1). Les deux lieux n'ont pas les mêmes besoins : au guichet, les deux personnes sont là et le festivalier attend ; au back-office, la seconde personne n'est souvent pas dans la même pièce.
- **Décision.** Le valideur vient toujours d'une authentification de la seconde personne, jamais du corps de la requête : l'API ignore tout `approved_by` reçu.
  1. **Au guichet (immédiat).** La seconde personne saisit son code personnel sur le même terminal. Le serveur d'identité (OIDC, authentification renforcée) délivre un jeton d'approbation de 5 min, à usage unique (`jti` mémorisé), lié à l'action précise : `sub` = valideur, `act` = nom de l'opération, `act_hash` = SHA-256 de la requête canonique (méthode, chemin, corps JCS sans le jeton). Il est envoyé dans l'en-tête `X-Approval-Token`. Le serveur vérifie la signature, l'expiration, le `jti`, `act` et `act_hash`, `sub` ≠ appelant et le rôle du valideur ; le valideur transmis à la base est le `sub` du jeton. Jeton absent quand il est requis : `403 APPROVAL_REQUIRED` ; jeton invalide, expiré, déjà utilisé, d'une autre action ou de la même personne : `403 APPROVAL_INVALID`. Concerne les remboursements en espèces au guichet au-delà de `cash_refund_single_max` (`refundCashDue`, `releaseMedia` avec solde rendu en espèces) et la sortie de liste noire faite sur place.
  2. **Au back-office (asynchrone).** L'appel d'une opération à deux personnes crée une demande (`approval_request` : action, objet visé, paramètres figés, auteur, expiration 24 h) et renvoie `202` avec la demande `PENDING`. Une seconde personne connectée, qui a le rôle exigé par l'action, l'approuve (`approveApprovalRequest`) ou la refuse (`rejectApprovalRequest`, note obligatoire). À l'approbation, le serveur appelle `decide_approval_request` avec l'identité de SA session, puis exécute l'action une seule fois avec ce valideur ; la demande passe `EXECUTED` (avec le résultat) ou `FAILED` (avec la raison). Demande expirée, déjà décidée ou décidée par son auteur : `CL023`, `409 APPROVAL_INVALID`. Actions : réclamation tardive, écriture manuelle (`ADJUSTMENT`, `ANOMALY_RESOLUTION`), levée d'un trou de séquence, reprise forcée de l'autorité de débit, sortie de liste noire, versement, import du journal d'un terminal révoqué, révocation d'une identification, configuration PSP et choix par événement, remboursement (`WALLET_REFUND`).
  3. La base garde ses contrôles : valideur ≠ auteur (contraintes existantes et `approval_request`).
- **Conséquences.** Plus de validation par soi-même. Règle des statuts : `403` quand la preuve jointe à la requête (le jeton) manque ou ne vaut rien, `409` quand une demande enregistrée n'est plus dans un état qui permet la décision. Les opérations back-office concernées répondent `202` au lieu de `200` ou `201`. Le terminal du guichet doit savoir obtenir un jeton d'approbation auprès du serveur d'identité. Nouvelle table `approval_request` (schéma, section 18h), nouvelle fonction `decide_approval_request`, nouveau code `CL023`, quatre nouvelles opérations (`/approval-requests`).
- **Alternatives écartées.** A seul (demande puis approbation partout, recommandation de la revue) : trop lent au guichet, où le festivalier attend pendant qu'une seconde personne valide depuis le back-office. B seul (jeton d'approbation sur place partout) : exige la présence physique de la seconde personne au back-office, au même moment que l'auteur.
- **Références.** SPEC §3.2, §5.7, §8.5, §14.1 ; openapi `ApprovalToken`, `ApprovalRequest`, `listApprovalRequests`, `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest` ; schéma `approval_request`, `decide_approval_request` ; `REVUE_COHERENCE_2.md` (API-B1, Q3).

> Note du 23/11/2026 (réconciliation) : Le jeton d'approbation sur place s'obtient par `createApprovalToken`, qui passe par l'API ; le serveur d'identité reste le seul à le signer, la vérification ci-dessus ne change pas. La fermeture de caisse s'ajoute aux actions (ADR-265, ADR-286, ADR-290 K4).

## ADR-75 — Bornes des réclamations tardives contrôlées par la base

- **Statut** : Acceptée, 2 octobre 2026 (tranche la question Q4 de la revue 2, option A).
- **Contexte.** Pendant 5 ans après le verrouillage (ADR-67), le grand livre accepte trois écritures de back-office. Seules la source et la double validation étaient contrôlées : un ajustement pouvait déplacer n'importe quel montant entre n'importe quels comptes, et l'annulation de casse était acceptée même pendant l'événement.
- **Décision.** `post_transaction` appelle `check_late_claim` (refus `CL024 LATE_CLAIM_INVALID`) :
  1. `BREAKAGE_REVERSAL`, dans tout statut : un seul portefeuille crédité, seulement des comptes de casse débités, une casse antérieure sur ce portefeuille, total annulé ≤ casse prise sur ce portefeuille, chaque compte de casse débité au prorata de la casse d'origine à 1 unité près ;
  2. `ADJUSTMENT` sur un grand livre verrouillé : seulement l'apport d'un bénéficiaire (débit d'un compte d'argent, crédit de son compte de casse), au plus ce qui a été annulé sur ce compte ;
  3. `WALLET_REFUND` sur un grand livre verrouillé : seulement d'un portefeuille vers un compte d'argent, dans la limite de son solde.
  La double validation passe par une demande d'approbation `LATE_CLAIM` (ADR-74).
- **Conséquences.** On rend au festivalier exactement ce qui lui a été pris, réparti comme la casse d'origine, et rien d'autre ne peut toucher un grand livre définitif. Le remboursement suppose que les bénéficiaires aient rapporté leur part, ou que le détenteur des fonds avance l'argent sur un compte d'argent approvisionné.
- **Alternatives écartées.** B : borne du montant seul (comptes libres). C : procédure écrite sans contrôle de la base.
- **Références.** SPEC §3.2, §5.3, §5.7, §12.1 ; openapi `postLateClaim` ; schéma `check_late_claim`, `post_transaction`.

## ADR-76 — Remboursement mobile vers un autre numéro que le numéro vérifié

- **Statut** : Acceptée, 2 octobre 2026 (tranche la question Q5 de la revue 2, option C).
- **Contexte.** Le remboursement Wave ou Orange Money ne partait que vers le numéro vérifié du titulaire. Puce changée, téléphone perdu, recharge faite avec le téléphone d'un ami ou bracelet anonyme laissaient le festivalier sans recours hors du guichet, et le solde finissait en casse.
- **Décision.** Un autre numéro est permis : (1) un code à usage unique envoyé au nouveau numéro est joint à la demande ; (2) si le titulaire a un numéro vérifié, un code lui est aussi envoyé : il confirme ou bloque ; sans réponse, la demande part en traitement après `event.refund_new_number_hold_hours` (48 h par défaut), délai pendant lequel il peut la bloquer ; un bracelet anonyme n'a que l'étape (1) ; (3) au-delà de `event.refund_new_number_max` (50 000 par défaut), une vérification d'identité au guichet ou par le back-office est exigée avant l'approbation. Le circuit habituel suit : approbation à deux, paiement, confirmation.
- **Conséquences.** Les cas courants sont réglés sans guichet. Le vol d'un bracelet suivi d'une demande vers un autre numéro est signalé au titulaire, qui dispose de 48 h pour bloquer. Nouveaux statuts de demande `AWAITING_HOLDER` et `BLOCKED`, opération `decideRefundRequestAsHolder`.
- **Alternatives écartées.** A : numéro vérifié seulement (soldes perdus). B : code au nouveau numéro seulement (aucune protection du titulaire).
- **Références.** SPEC §4.2, §8.5 ; ADR-53, ADR-66 (codes) ; openapi `createMyRefundRequest`, `decideRefundRequestAsHolder`, `RefundRequestStatus` ; schéma `event.refund_new_number_max`, `event.refund_new_number_hold_hours`.

## ADR-77 — Contestations carte : payeur fixé par contrat, contestation tardive dans le grand livre verrouillé

- **Statut** : Acceptée, 2 octobre 2026 (tranche OP-N9 = question Q6 de la revue 2 : partie 1 option C, partie 2 option B).
- **Contexte.** Un festivalier peut contester une recharge par carte après l'avoir dépensée ; le PSP reprend l'argent au détenteur des fonds, parfois jusqu'à 120 jours après le paiement, donc souvent après le verrouillage du grand livre.
- **Décision.**
  1. **Payeur** : chaque contrat prestataire–organisateur désigne la partie qui supporte la part non couverte par le solde du portefeuille (`contract.chargeback_bearer`, `ORGANIZER` par défaut, ou `OPERATOR`). L'écriture `CHARGEBACK` crédite le compte PSP, débite le portefeuille jusqu'à son solde (puis le bloque) et le compte de pertes de cette partie pour le reste.
  2. **Prévention** : 3-D Secure obligatoire ; plafond de recharge par carte et par jour (`event.card_topup_daily_max_per_card`, 100 000 par défaut) ; anomalie `CARD_VELOCITY` à partir de `event.card_alert_cards_per_wallet` cartes (3 par défaut) sur un même portefeuille.
  3. **Contestation tardive** : reçue après le verrouillage, elle ouvre une anomalie `LATE_CHARGEBACK` et une demande d'approbation (`LATE_CHARGEBACK`, ADR-74). Approuvée, elle est écrite dans le grand livre verrouillé jusqu'à `late_claims_until`. La partie qui la supporte rapporte l'argent par un `ADJUSTMENT`, au plus ce qui a été débité sur son compte de pertes depuis le verrouillage. Bornes contrôlées par la base (`check_late_claim`, `CL024`).
- **Conséquences.** Le grand livre reste complet : la sortie d'argent chez le PSP y figure et se rapproche sans écart. Le compte PSP peut devenir négatif tant que le payeur n'a pas rapporté l'argent (compte chaud, sans contrôle de sens).
- **Alternatives écartées.** Payeur fixe (organisateur seul ou prestataire seul) : pas assez souple. Part au commerçant : inapplicable, une recharge se dépense chez plusieurs. Règlement hors du grand livre : écart permanent sur le compte PSP.
- **Références.** SPEC §4.2, §4.3, §5.3, §11.1, §12.1, §12.2 ; openapi `receivePspWebhook` ; schéma `contract.chargeback_bearer`, `event.card_topup_daily_max_per_card`, `event.card_alert_cards_per_wallet`, `check_late_claim`, `post_transaction`.

## ADR-78 — Pile logicielle : l'existant prime sur le document du porteur

- **Statut** : Acceptée, 9 octobre 2026 (tranche OP-N39, décision du porteur : « priorise l'existant »).
- **Contexte.** Le porteur a transmis un document « Pile logicielle » (versions et choix d'implémentation). Confronté aux sources normatives et au code des missions 1 et 2, il divergeait sur dix-neuf points (D1-D19), dont six contredisaient la SPEC ou `openapi.yaml`.
- **Décision.** L'existant est retenu partout où il y avait divergence : PostgreSQL 17, erreurs RFC 9457, pagination par curseur, idempotence en base (clé du terminal = clé du grand livre), aucun ORM, Express, `jose` 6.2.12, TypeScript 5.9.3, clé SQLCipher enveloppée par l'Android Keystore. Le reste du document est repris comme cible : versions du back-office (Next.js 15, React 19, Tailwind 4) et des apps Flutter (3.32 / Dart 3.8), TLS, HSTS (posé devant l'application, sans Nginx), HTTP/2 public (webhooks PSP acceptés en HTTP/1.1), WAF et `@nestjs/throttler` avec `429` + `Retry-After`, observabilité (pino, OpenTelemetry, CloudWatch). Écartés : Redis, Prisma, Fastify, `@nestjs/jwt`, `@nestjs/passport`, limitation par clé API, Nginx. Référence : `docs/08-pile-logicielle.md`.
- **Conséquences.** Aucun changement du code livré ni du contrat. Les missions à venir introduisent les dépendances cibles à la version indiquée, après la vérification de provenance habituelle. Une seule couche SQLCipher à choisir au plan de la mission 12.
- **Alternatives écartées.** Adopter le document tel quel : réécriture du contrat (erreurs, pagination), du filtre d'erreurs, de l'idempotence et de l'accès aux données ; perte de `transaction_timeout` (PostgreSQL 16) ; journal hors ligne lié au PIN d'un vendeur.
- **Références.** `docs/08-pile-logicielle.md` ; SPEC §1.2, §2.2, §8.2, §13.7 ; ADR-55 ; `openapi.yaml` (conventions, `Problem`, `Cursor`, `IdempotencyKey`, `TooManyRequests`).

## ADR-79 — Clés d'idempotence conservées 30 jours

- **Statut** : Acceptée, 9 octobre 2026 (tranche OP-N40, décision du porteur : « garde les 30 jours »).
- **Contexte.** `openapi.yaml` (paramètre `IdempotencyKey`) annonce une conservation d'au moins 30 jours ; la mission 1 avait codé 24 h par défaut pour les clés applicatives. Contradiction relevée lors de l'examen de la pile logicielle (ADR-78, D19).
- **Décision.** Durée de vie par défaut d'une clé applicative : 30 jours (`IDEMPOTENCY_TTL_HOURS` = 720 par défaut, toujours paramétrable). Les clés des terminaux restent la clé du grand livre, conservées pour toujours. Le contrat est inchangé.
- **Conséquences.** Table `api_idempotency` plus volumineuse (une ligne par écriture du back-office et des apps sur 30 jours) ; la purge planifiée future supprimera les lignes expirées.
- **Références.** `openapi.yaml` (`IdempotencyKey`) ; `apps/api/src/idempotency/idempotency.repository.ts` ; mission 1 (spec, research R-05, `contracts/idempotency.md` : 24 h, remplacé).

## ADR-80 — Rôle de base distinct pour les écritures de plateforme

- **Statut** : Acceptée, 12 octobre 2026 (mission « Configuration, parties et événements » ; tranche la contradiction X-2 ; limite acceptée par le porteur le même jour).
- **Contexte.** SPEC §2.2 demande que les écritures de niveau plateforme (prestataires, profils de législation, contrat et redevances de plateforme, configuration de niveau plateforme) passent par un rôle de base distinct de celui de l'application. La mission 2 avait servi son seul besoin de plateforme (`create_platform_admin`) par une fonction `SECURITY DEFINER` appelée par le rôle applicatif.
- **Décision.**
  1. Un second rôle PostgreSQL, `cashless_platform` (connexion seule, ni superutilisateur ni `BYPASSRLS`), créé par `post-roles.sql`. L'API l'atteint par un second pool (`DATABASE_URL_PLATFORM`, obligatoire en production) et une transaction dédiée (`PlatformTx`) qui ne pose jamais `app.operator_id`. Un test d'architecture limite son usage aux services de plateforme.
  2. Ses droits sont accordés un à un, après une remise à zéro à chaque rejeu : lecture et insertion sur les tables de plateforme, modification de colonnes nommées seulement, aucun droit sur les événements, le grand livre et leurs objets. Par table, une politique permissive ouvre sa portée et une politique **restrictive** la borne, pour qu'il ne puisse pas l'élargir en posant lui-même un prestataire de session.
  3. Le rôle applicatif perd les écritures de plateforme : `INSERT`, `UPDATE` sur `jurisdiction_profile` et `currency_exponent` (contradiction X-3 : `roles.sql` les accordait), et, par politiques restrictives, le contrat `PLATFORM_OPERATOR`, les règles `PLATFORM_CONTRACT` et les versions de configuration `PLATFORM`, même rattachés à son propre prestataire.
  4. Idempotence et demandes d'approbation acceptent une ligne sans prestataire (niveau plateforme). La décision d'une demande de plateforme exige une session ouverte par `cashless_platform` (`platform_session()`, nom de rôle fixe : un réglage de session serait modifiable par le rôle applicatif).
  5. `create_platform_admin` (mission 2) reste une fonction `SECURITY DEFINER` appelée par le rôle applicatif : les deux méthodes coexistent ; sa migration vers le rôle de plateforme est hors périmètre.
- **Limite acceptée.** Le schéma de référence laisse `EXECUTE` à `PUBLIC` sur ses fonctions d'API (`post_transaction`, `set_event_status`…), et sa suite de tests l'exige (« fonctions de bascule exposées »). Un droit hérité de `PUBLIC` ne se retire pas à un seul rôle : `cashless_platform` peut donc appeler ces fonctions, bien qu'il n'ait aucun droit sur les tables du grand livre. Chacune commence par `assert_tenant`, et le pool de plateforme ne pose jamais de prestataire. Retirer `EXECUTE` à `PUBLIC` demanderait de modifier le générateur de la suite de référence : non retenu.
- **Conséquences.** Deux chaînes de connexion et deux mots de passe à gérer (`CASHLESS_PLATFORM_PASSWORD` en local et en CI). Une route de plateforme exige `PLATFORM_ADMIN` et une clé d'idempotence de portée `plt:`. Les routes `/approval-requests` servent les deux niveaux : une personne de la plateforme n'y voit et n'y décide que les demandes de plateforme.
- **Alternatives écartées.** Fonctions `SECURITY DEFINER` pour toutes les écritures de plateforme (contraire à la lettre de §2.2, surface de fonctions privilégiées en hausse) ; `BYPASSRLS` pour le rôle de plateforme (supprime tout cloisonnement).
- **Références.** SPEC §2.2 ; `packages/ledger-sql/post-roles.sql`, `migrations/0009_platform_scope.sql`, `tests/tests_platform_scope.sql` ; `apps/api/src/db/platform-tx.ts` ; mission 3 (research R-01, R-02, X-2, X-3 ; contrat `platform-access`).

## ADR-81 — Profils de législation gérés par la plateforme ; colonnes de configuration ajoutées au schéma

- **Statut** : Acceptée, 12 octobre 2026 (mission « Configuration, parties et événements » ; tranche les contradictions X-1, X-4 et X-5, décision du porteur pour X-1).
- **Contexte.** SPEC §3.2 confiait les profils de législation à l'`OPERATOR_ADMIN`, alors que §2.2 et le schéma (`jurisdiction_profile` sans `operator_id`) en font une donnée de plateforme (X-1). SPEC §4.2 fait de l'émetteur et du tiers détenteur des fonds des paramètres de l'événement, et §3.1 et §12.1 font porter le droit de place par la participation, sans colonne correspondante dans le schéma de référence (X-4, X-5).
- **Décision.**
  1. Les profils de législation sont écrits par le `PLATFORM_ADMIN` seul (rôle de base de la plateforme, ADR-80) et lus par les prestataires. Un profil ne se modifie jamais : chaque changement est une nouvelle version du même pays ; une version qui change un plafond réglementaire exige deux personnes (`JURISDICTION_LIMITS_CHANGE`).
  2. Les valeurs provisoires de SPEC §17.2 (plafonds du Sénégal, TVA 18 %, date limite de remboursement à fin + 30 jours, destination de la casse) sont codées, paramétrables et rendues avec la personne qui doit les confirmer (`provisional_fields`, `refund_deadline_source`). Aucune n'est présentée comme validée.
  3. La migration `0007` ajoute `event.issuer`, `event.funds_holder_party_id`, `merchant_participation.pitch_fee`, `merchant_participation.pitch_fee_reference` et la table `currency_exponent`. Le schéma de référence n'est pas modifié.
- **Conséquences.** Un prestataire qui a besoin d'un profil pour un nouveau pays le demande à la plateforme. Les contrats, versions de configuration et profils sont immuables en base, pour tout rôle.
- **Alternatives écartées.** Profils par prestataire (colonne `operator_id` : chaque prestataire fixerait ses propres bornes légales) ; émetteur et droit de place dans `config_version.settings` (les fonctions de la base lisent des colonnes).
- **Références.** SPEC §2.2, §3.1, §3.2, §4.1, §4.2, §12.1, §17.2 ; `migrations/0007_configuration.sql` ; `apps/api/src/configuration/jurisdiction.service.ts`, `provisional-defaults.ts` ; mission 3 (research X-1, X-4, X-5, R-07).

## ADR-82 — Configuration : rôle strict par réglage, règle de frais portée par les lignes, dates d'effet par défaut

- **Statut** : Acceptée, 12 octobre 2026 (décisions d'implémentation de la mission « Configuration, parties et événements », confirmées par le porteur).
- **Contexte.** Plusieurs points n'étaient pas tranchés par les sources, ou reposaient sur une hypothèse fausse du plan.
- **Décision.**
  1. **Qui règle quoi.** Un réglage n'est modifiable que par le rôle qui le règle (catalogue des réglages) ; un rôle englobant ne s'y substitue pas : un `OPERATOR_ADMIN` reçoit `403` sur un réglage de l'organisateur, et réciproquement. Une requête qui mêle des réglages de deux rôles est refusée (`422`).
  2. **Règle de frais sur les lignes.** Le moteur d'écritures ne transmettait pas `fee_rule_id` à la base. Une règle de frais porte désormais son identifiant, les constructeurs le reportent sur les lignes qu'elle produit et `post_transaction` l'enregistre. Exceptions : les lignes de crédit de `OPERATOR_FEE` (somme de plusieurs règles), les droits de place (montant de la participation, pas une règle) et les cautions (écrites par les fonctions de la base, sans version de configuration).
  3. **Frais d'un canal de paiement.** En attendant la mission « Recharges, caisses et PSP », ils sont une règle de portée `EVENT` dont le bénéficiaire est `PSP:<canal>`. Convention provisoire.
  4. **Dates d'effet.** Sans date demandée, une version de configuration ou une règle de remplacement prend effet « maintenant » à l'horloge de la base, jamais avant celle qu'elle suit. La perdante de deux écritures simultanées d'un même niveau reçoit `409 CONFLICT_STATE`. Une opération datée d'avant la première version de configuration d'un événement prend cette première version.
  5. **Après la mise en service.** Pendant `LIVE`, réglages, participations et règles de frais d'un événement passent par deux personnes ; au-delà de `LIVE`, ils ne se modifient plus (`409`). Deux demandes en attente sur le même événement : la seconde échoue une fois la première exécutée.
- **Conséquences.** Le rejeu du scénario de référence sur une configuration construite par l'API donne les lignes et les soldes de `scenario_reference.json`, chaque ligne de frais citant sa règle.
- **Références.** SPEC §4.1, §4.2, §5.6, §9.8, §12.1 ; `apps/api/src/configuration/settings-catalog.ts`, `sql-config-resolver.ts`, `cascade.service.ts` ; `apps/api/test/scenario/api-config-replay.spec.ts`.

> Note du 26/11/2026 : modifiée par ADR-291 (Q2). Exception nommée au point 1 : `vendor_pin_mode` est réglé par l'`ORGANIZER_ADMIN` au niveau de l'événement et par le `MERCHANT_ADMIN` au niveau de sa participation, sans seconde personne même pendant `LIVE`.

## ADR-83 — Quatre processus à droits séparés sur les clés, et une commande d'administration

- **Statut** : Acceptée, 13 octobre 2026 (décisions du porteur, mission « Bracelets NFC »).
- **Contexte.** SPEC §3.2 sépare les droits sur le service de clés : l'API publique ne doit ni calculer un mot de passe de bracelet ni déchiffrer une clé de données. Un seul processus portant tous les droits rendrait cette séparation théorique.
- **Décision.** Un seul code, quatre processus, chacun avec son point d'entrée, ses seuls modules et ses seuls ports de clés : API publique (aucun port), clés de bracelet (`decrypt`), personnalisation (`mac`, `dataKey`), contrôle quotidien (`mac`, `decrypt`). La création et la désactivation d'une clé du KMS passent par une commande d'administration séparée (`keyAdmin`), lancée à la demande, hors des quatre processus. Chaque opération du contrat porte `x-process`.
- **Conséquences.** Une faille de l'API publique n'atteint aucune opération de clé : elle n'en charge aucun port (`test/unit/architecture.spec.ts`). L'aiguillage d'une route vers son processus relève de l'exploitation (OP-N45).
- **Complément du 16/10/2026 (ADR-102, constat SEC-1 de la revue post-fusion).** La séparation des
  ports ne suffisait pas : la connexion de l'API écrivait librement la file `tag_key_job`, que les
  processus des clés exécutaient sans relire la demande d'approbation. Depuis la migration 0020, un
  travail ne naît que d'une demande approuvée à deux concordante (base) et chaque exécutant la
  revérifie avant tout appel au KMS. La phrase « une faille de l'API publique n'atteint aucune
  opération de clé » vaut sous la limite d'OP-N56 : une session compromise peut encore faire décider
  une demande au nom d'un second administrateur réel.
- **Références.** SPEC §3.2, §7.3, §7.4 ; `apps/api/src/processes/` ;
  `apps/api/src/kms/kms.ports.ts` ; OP-N45 ; ADR-102.

## ADR-84 — Rôles de base distincts : seuls les processus des clés lisent les chiffrés

- **Statut** : Acceptée, 13 octobre 2026 (décision du porteur). Limite acceptée : voir n° 9 ci-dessous.
- **Contexte.** Les droits sur le KMS ne suffisent pas : une base lisible par l'API publique exposerait les mots de passe chiffrés et les clés de données chiffrées.
- **Décision.** Quatre rôles de base (`cashless_tagkeys`, `cashless_perso`, `cashless_tagcheck`, `cashless_keyadmin`) reçoivent des droits colonne par colonne (`post-roles.sql`). `cashless_app` perd la lecture de `media.pwd_pack_enc`, `media.pwd_pack_dek_id` et `tag_data_key.encrypted_dek`. **Décision n° 9 (13/10/2026)** : ces rôles héritent de `PUBLIC` le droit d'exécuter les fonctions d'API du schéma de référence, comme `cashless_platform` (ADR-80), parce que la suite de référence l'exige.
- **Conséquences.** Deux barrières indépendantes (KMS et base) protègent les mots de passe. La limite d'exécution est une dette (OP-N44), levée quand le générateur de la suite de référence n'exigera plus `EXECUTE` pour `PUBLIC`.
- **Levée d'OP-N44 (21/10/2026, mission 5a, WP07).** `post-roles.sql` retire `EXECUTE` à `PUBLIC` et l'accorde rôle
  par rôle ; `gen_tests.py` ne l'exige plus pour `PUBLIC`. Test : `tests/tests_execute_grants.sql` (listes figées par
  rôle, refus à l'appel). Limite résiduelle : OP-N68 (ADR-111).
- **Références.** SPEC §3.2, §7.4 ; `packages/ledger-sql/post-roles.sql` ; `tests/tests_media_roles.sql` ; ADR-80 ; OP-N44.

## ADR-85 — Rôle `PERSONALIZER` dédié

- **Statut** : Acceptée, 13 octobre 2026 (décision du porteur).
- **Contexte.** La personnalisation fait calculer le mot de passe de chaque bracelet ; aucun rôle existant ne devait gagner ce droit.
- **Décision.** Nouveau rôle `PERSONALIZER`, de portée prestataire, sans aucun autre droit ; seul à appeler `registerPersonalizedMedia` et `associateClaimCode` (migration 0011).
- **Conséquences.** Toute personnalisation est tracée avec son auteur. La signature d'originalité NXP est vérifiée par le poste, pas par le serveur (OP-N46).
- **Références.** SPEC §3.2, §7.5 ; `migrations/0011_personalizer_role.sql` ; OP-N46.

## ADR-86 — Mot de passe de bracelet jamais en clair hors du processus qui le calcule

- **Statut** : Acceptée, 13 octobre 2026 (décisions du porteur).
- **Contexte.** Le poste de personnalisation et le terminal ont besoin du mot de passe d'une puce ; le transmettre en clair, ou le garder en mémoire, l'exposerait.
- **Décision.**
  1. **Transport** : le mot de passe est chiffré pour une clé publique à usage unique fournie par le poste (ECDH P-256), comme pour les terminaux ; il n'est jamais conservé par le registre d'idempotence.
  2. **Cache** : une clé de données déchiffrée reste en mémoire 5 minutes au plus (réglable), effacée à l'expiration et à l'arrêt.
  3. **Décision n° 7** : la personnalisation n'a pas le droit `decrypt` ; elle scelle les mots de passe sous une clé de données de session, générée par `GenerateDataKey` et valable tant que sa version est `ACTIVE`.
  4. Tout tampon en clair est mis à zéro après usage.
- **Conséquences.** Aucun secret au repos ni dans les journaux (`media-secrets.spec.ts`). Le contrôle quotidien recalcule un échantillon et compare en temps constant (`daily-check.service.ts`).
- **Références.** SPEC §7.3, §7.4, §7.5, §7.6 ; NFR-002, NFR-003 ; `apps/api/src/media/keys/dek-cache.ts`, `session-data-key.ts`, `src/kms/zeroize.ts`.

## ADR-87 — Codes imprimés : empreinte à clé, consultation anonyme par une fonction dédiée

- **Mise à jour du 20/11/2026 (mission 10a).** Chaque empreinte porte désormais la version du secret (`CLAIM_CODE_HMAC_KEY_VERSION`, colonnes `claim_key_version` et `key_version`, fonctions versionnées de `0097`) ; une empreinte d'une autre version compte comme absente. La rotation du secret est outillée : OP-N47 levé, ADR-228.
- **Statut** : Acceptée, 13 octobre 2026 (plan de la mission ; décision du porteur n° 8 pour la consultation).
- **Contexte.** Un code imprimé fait 50 bits : une empreinte simple se retrouverait par essais si la base fuyait. La consultation anonyme se fait sans compte, donc sans prestataire de session.
- **Décision.** Empreinte `HMAC-SHA256(CLAIM_CODE_HMAC_KEY, …)` du code et du code de confirmation ; le secret vit hors de la base, obligatoire en production (32 octets au moins). **Décision n° 8** : `public_balance_lookup` est `SECURITY DEFINER`, retirée à `PUBLIC` et accordée au seul rôle de l'API ; elle contrôle elle-même ses limites.
- **Conséquences.** Changer le secret invalide toutes les empreintes : aucune procédure de rotation
  (OP-N47 ; mission de levée proposée le 16/10/2026 : mission 10, ADR-104, à confirmer par le
  porteur).
- **Références.** SPEC §7.8, §8.5 ; ADR-36, ADR-56 ; `apps/api/src/kms/claim-hash.ts` ; `migrations/0010_media_claims.sql` ; OP-N47.

## ADR-88 — Ports et faux pour le KMS, l'identité du terminal et celle du festivalier

- **Statut** : Acceptée, 13 octobre 2026 (décisions du porteur).
- **Contexte.** L'adaptateur AWS KMS dépend de la région et des comptes (OP-N11) ; l'enrôlement des terminaux vient en mission 5, les comptes festivaliers en mission 10.
- **Décision.** La mission livre les services derrière des ports (`MacPort`, `DataKeyPort`, `DecryptPort`, `KeyAdminPort`, `DeviceIdentityPort`, `CustomerIdentityPort`) avec des faux pour les tests. Aucun faux en production : chacun refuse de se construire, et la garde de démarrage refuse un processus qui en porte un (`production-guard.spec.ts`). Le changement d'implémentation d'un port ne touche pas les contrôleurs : `media-port-swap.spec.ts` remplace l'identité du terminal (lecture `POST /v1/taps`) et celle du festivalier (rattachement `POST /v1/me/media`) par des jetons signés. La bibliothèque de format est livrée en TypeScript et en Dart, prouvée en CI.
- **Conséquences.** Trois dettes nommées par cette décision : OP-N41 (KMS), OP-N42 (terminal, mission 5), OP-N43 (festivalier, mission 10). Le prompt du lot 20 en annonçait quatre : la quatrième, OP-N44 (`EXECUTE` hérité de `PUBLIC` par les rôles de base des processus des clés), relève des rôles de base distincts et est rattachée à l'ADR-84, pas à celle-ci.
- **Levée d'OP-N42 par la mission 5a (21/10/2026).** `DeviceIdentityPort` a son implémentation réelle (jeton lié,
  mTLS et signature de chaque requête, ADR-107) ; le faux n'est câblé que sous `DEVICE_IDENTITY_FAKE=1` et refusé en
  production. Tests : `test/integration/end-to-end/device-auth-matrix.spec.ts`, `test/unit/production-guard.spec.ts`,
  `device-latency.spec.ts` (un test de garde par faux). OP-N41 et OP-N43 restent ouverts (missions 7 et 10). Les
  ports de l'autorité des terminaux et du signataire des jetons n'ont que des faux : OP-N73 (ADR-119).
- **Références.** SPEC §3.2, §7.3 ; NFR-010 ; `apps/api/src/kms/`, `device-identity/`, `customer-identity/` ; OP-N41 à OP-N43.

## ADR-89 — Pas de compte de caisse avant la mission des caisses

- **Statut** : Acceptée, 13 octobre 2026 (décision du porteur n° 10).
- **Contexte.** Une caution payée à part en espèces et le rendu des espèces dues s'écrivent sur le compte de caisse du terminal ; les caisses et leurs sessions viennent avec la mission « Recharges, caisses et PSP ».
- **Décision.** La mission des bracelets ne crée aucun compte de caisse. Sans caisse ouverte pour le terminal, ces opérations répondent `409`. `cash_session_id` est facultatif tant qu'aucune session n'est servie ; cité, il est refusé (`409`).
- **Conséquences.** Aucun argent liquide n'entre sans session de caisse. À la charge de la mission 6 : créer le compte à l'ouverture d'une session, ou adapter `counter-access.ts`.
- **Références.** SPEC §7.9, §11.1 ; OP-N49 ; `apps/api/src/media/lifecycle/deposit.service.ts`, `cash-due.service.ts`.

## ADR-90 — Rattachement par code : consultation réduite, lecture consommée par la demande, activation depuis l'app

- **Statut** : Acceptée, 14 octobre 2026 (décisions du porteur n° 11, 12, 13).
- **Contexte.** Trois points du lot « rattachement par code » n'étaient pas tenables tels quels : le contrat demandait plus que la base ne rend ; `consume_tap` exige une écriture comptable ; l'activation depuis l'app figurait au contrat mais dans aucune exigence.
- **Décision.**
  1. **n° 11** : `lookupBalanceByClaimCode` est réduite à ce que rend `public_balance_lookup` (devise, solde disponible, statut, et date, type, montant des 10 derniers mouvements) ; le contrat est corrigé.
  2. **n° 12** : migration 0016, `consume_tap_for_claim` : une lecture récente du bracelet de la demande, jamais consommée par une écriture, ne confirme qu'une demande.
  3. **n° 13** : un code valide d'un bracelet jamais activé l'active sur un portefeuille du festivalier si l'événement autorise `SELF_APP`, que le lot sert un seul événement et qu'il n'a pas de caution payée à part.
  4. Pas d'énumération : un code inconnu et un code utilisé suivent le même chemin et reçoivent la même réponse ; écart des médianes de 0,1 à 0,2 ms selon les passages sur 200 + 200 essais, seuil 20 ms (`claims-timing.spec.ts` ; 0,2 ms à la répétition de CI consignée dans `.github/CI.md`).
- **Conséquences.** Limite du n° 12 : `consume_tap` ignore le lien ; une lecture qui a confirmé une demande peut encore servir à une écriture du même bracelet pendant la fenêtre de l'événement (OP-N50, `tests_media_claim_tap.sql`).
- **Levée de la limite du n° 12 (OP-N50) par la mission 5a (21/10/2026, WP05).** Migrations 0024 et 0026 :
  `consume_tap` refuse une lecture liée à une demande de rattachement ; la lecture d'une demande ne s'écrit plus
  directement. Tests : `tests/tests_consume_tap_claim.sql`, `test/integration/media/tap-claim-race.spec.ts` (course à
  deux connexions, verrou `media-tap-use:`).
- **Références.** SPEC §7.8, §8.5 ; ADR-57 ; FR-030 à FR-033, NFR-007 ; `apps/api/src/media/claims/` ; `migrations/0016_media_claim_tap.sql` ; OP-N50.

## ADR-91 — Guichet de retour : enchaînement des étapes servi par la mission 9

- **Statut** : Acceptée, 15 octobre 2026, décision du porteur (proposée le 14 octobre 2026).
- **Contexte.** `openapi.yaml` (`releaseMedia`, `settle_balance`, `refund_deposit_by`) décrit un enchaînement complet par le serveur : rendu de la caution, expiration des crédits offerts, remboursement du solde payé, restitution. Le contrat de la mission (`contracts/media-lifecycle.md`) et la consigne du lot 16 renvoyaient les étapes 2 et 3 à la mission 9. `openapi.yaml` prime sur le plan (SPEC §0.3).
- **Décision.**
  1. **La mission 9 sert l'enchaînement** des étapes du guichet de retour. Le contrat `openapi.yaml` reste juste et n'est pas réduit.
  2. D'ici là, la mission des bracelets sert la restitution sans enchaînement : `settle_balance` et `refund_deposit_by` sont refusés (`422`, règle `release.no_chaining`). Ce refus est **provisoire** et disparaît avec la mission 9 ; les refus de `release_media` nomment ce qui reste à faire.
  3. Jeton d'approbation sur place : exigé seulement au-delà de `cash_refund_single_max` (option `optional` de la garde ; la base refuse de toute façon sans valideur distinct au-delà du seuil). C'est la règle de SPEC §3.2 et §8.5 et d'ADR-53 (une seule personne jusqu'au plafond, une seconde au-delà) : **ce n'est pas un écart**.
- **Conséquences.** OP-N51 est rattaché à la mission 9 (encore ouvert, non bloquant pour la mission des bracelets). Le report figure dans `PROMPTS-A-ENVOYER.md` et `PRD.md` pour la mission 9.
- **Références.** SPEC §3.2, §7.9, §8.5 ; ADR-53 ; `apps/api/src/media/lifecycle/release.service.ts` ; `apps/api/src/approval/onsite/onsite-approval.ts` ; OP-N51.
- **Mise à jour du 13/11/2026 : levée par la mission 9a** (constatée le 16/11/2026 à la clôture du lot de preuves). `settle_balance` et `refund_deposit_by` sont servis en une transaction (caution, expiration des crédits offerts, solde payé, espèces dues, `release_media`) ; le refus `release.no_chaining` a disparu. Preuves : `apps/api/test/integration/media/release-chaining.spec.ts` (SC-004, FR-015 à FR-017), `apps/api/test/integration/refunds/journey.spec.ts` (SC-004 de bout en bout). Le seuil de la seconde personne porte sur le cumul (ADR-190).

## ADR-92 — Contrôle quotidien des mots de passe : alerte d'audit, pas d'anomalie

- **Statut** : Acceptée, 13 octobre 2026 (choix proposé au porteur et consigné dans la spécification de la mission).
- **Contexte.** La liste des sortes d'anomalie est fermée (SPEC §12.2) ; aucune ne correspond à un écart entre le mot de passe stocké et son recalcul.
- **Décision.** Un écart donne un compte rendu `MISMATCH` et une ligne d'audit par bracelet (identifiant seulement) ; une panne du service de clés donne `ERROR` et un nouvel essai au passage suivant. Un passage par prestataire et par 24 h ; `--once` rend le code de sortie 2 sur écart, pour l'ordonnanceur.
- **Conséquences.** Aucune sorte d'anomalie n'est détournée. L'alerte passe par le journal d'audit et le code de sortie.
- **Références.** SPEC §7.4, §12.2 ; FR-010 ; `apps/api/src/media/daily-check/`.

## ADR-93 — Remise en stock d'un bracelet rendu : route `reassignPoolMedia` distincte de la restitution

- **Statut** : Acceptée, 15 octobre 2026 (consigne a posteriori, décision du porteur ; route ajoutée au lot 16, commit `f0715fe`).
- **Contexte.** `contracts/media-lifecycle.md` plaçait la remise en stock d'un bracelet d'un lot réattribuable (`reassign_pool_media`) dans `releaseMedia`. La remise en stock demande une nouvelle identité écrite dans la puce, que le guichet ne connaît qu'après la restitution ; `releaseMedia` n'a pas de champ pour son empreinte.
- **Décision.** Route à part `POST /media/{media_id}/reassignment` (`reassignPoolMedia`, `x-process: public`, `openapi.yaml`) : lot `POOL` et bracelet `RELEASED` seulement (`409` sinon) ; l'empreinte `new_token_hash` (32 octets) ne doit être ni celle d'un bracelet, ni une identité passée (`409`) ; `reassign_pool_media` range l'ancienne identité dans l'historique (toute lecture qui la présente ensuite est une copie). Droits : route de guichet, rôle `CASHIER` ou `SUPERVISOR` et terminal du guichet (`counter-access.ts`), clé d'idempotence obligatoire. Audit : `MEDIA_REASSIGNED` (avant `RELEASED`, après `ISSUED`), auteur et motif `REASSIGNED` dans l'historique des statuts.
- **Conséquences.** `contracts/media-lifecycle.md` est en retard sur `openapi.yaml` pour ce point ; `openapi.yaml` prime (SPEC §0.3). Aucun changement de code.
- **Références.** SPEC §7.8 ; `apps/api/src/media/lifecycle/release.controller.ts`, `release.service.ts` ; `openapi.yaml` (`reassignPoolMedia`).

> Note du 23/11/2026 (réconciliation) : La route est gardée (ADR-290 K6) : le terminal enregistre l'identité dans son journal avant d'écrire la puce, et un renvoi avec la même identité est accepté sans erreur (ADR-270).

## ADR-94 — Sortie de liste noire vérifiée par la base (demande approuvée concordante)

- **Statut** : Acceptée, 15 octobre 2026, décision du porteur (lève OP-N52).
- **Contexte.** `reinstate_media` croyait le valideur qu'on lui passait ; `check_media_transition` comparait deux réglages de session posés par l'appelant. Avec la connexion de l'API, une seule personne pouvait sortir un bracelet de liste noire en inventant un valideur.
- **Décision.** Migration `0017_media_reinstate_approval.sql` (aucun fichier généré modifié) : hors de la session du propriétaire du schéma, `BLACKLISTED → ACTIVE` n'a lieu que dans `reinstate_media`, avec une `approval_request` `REINSTATE_MEDIA` APPROVED du même prestataire, pour ce bracelet et l'épisode de liste noire en cours, dont l'auteur et le valideur sont ceux de l'appel, distincts, personnes actives du prestataire, le valideur avec une attribution `SUPERVISOR` non révoquée. Une demande d'approbation naît `PENDING`, sans décision. Le droit `UPDATE (status)` de `cashless_app` sur `media` est gardé (blocage, perte) : le déclencheur ferme ce chemin pour la sortie de liste noire.
- **Complément du 15/10/2026 (lot 20, cycle 4, relecture du cycle 3 ; renforcement, `post-roles.sql`).** La règle « demande liée à l'épisode en cours » se lit dans `media_status_history`, que `cashless_app` pouvait modifier (`GRANT INSERT, UPDATE ON ALL TABLES` de `roles.sql`) : en masquant la dernière mise en liste noire, une session de l'API rendait « concordante » la demande APPROVED d'un épisode passé. Et `media_transition`, sans RLS, lui était ouverte en écriture : ajouter `BLACKLISTED → ISSUED` puis passer `ISSUED → ACTIVE` sortait un bracelet de liste noire sans aucune demande, chez tous les prestataires. Retirés à `cashless_app` : `UPDATE` (et `DELETE`, `TRUNCATE`, déjà retirés par `roles.sql`, redits) sur `media_status_history`, `media_batch_status_history`, `media_identity_history` ; `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE` sur les règles de passage `media_transition`, `media_batch_transition`, `event_status_transition`, `handover_transition` ; `UPDATE` sur `claim_code` et `media_claim` réduit aux colonnes que changent les fonctions de la migration 0010. `INSERT` retiré aussi sur `media_identity_history` (écrite par `reassign_pool_media`, SECURITY DEFINER, seule). `INSERT` sur `media_status_history` et `media_batch_status_history` était encore gardé à ce cycle : corrigé au cycle 5 (complément suivant). Aucun code de l'API ni aucune fonction à droits de l'appelant ne modifie ces tables. Tests : `tests/tests_media_reinstate.sql` (UPDATE et DELETE refusés, réutilisation d'une demande d'un épisode passé refusée après la tentative de masquer l'historique, détour par un autre état refusé, liste exacte des droits) ; contrôle du contrôle : le `GRANT` rétabli, la suite échoue (bracelet repassé `ACTIVE`).
- **Complément du 15/10/2026 (lot 20, cycle 5, relecture du cycle 4 ; option A retenue par l'orchestrateur ; renforcement).** L'`INSERT` gardé sur `media_status_history` rouvrait la réutilisation : une session de l'API plantait une fausse ligne `ACTIVE → BLACKLISTED` d'identifiant très grand (`bigserial`, valeur explicite acceptée) ; `media_reinstatement_approved` prenant le `max(id)` pour épisode en cours, la demande APPROVED calculée sur cette ligne restait concordante après une nouvelle mise en liste noire, et le bracelet ressortait sans nouvelle demande ni décision. Migration `0018_status_history_definer.sql` : `log_media_status` et `log_batch_status` passent en `SECURITY DEFINER SET search_path = public` (`ALTER FUNCTION`, aucun fichier généré modifié). `post-roles.sql` retire alors à `cashless_app` `INSERT` sur `media_status_history` et `media_batch_status_history`, et à `cashless_perso` `INSERT` sur `media_status_history` (et l'usage de sa séquence). Même défaut, même traitement, sur deux autres tables où la base lit « le dernier état » et où l'API pouvait écrire : `media_assignment` (écrite par `log_media_status` et des fonctions SECURITY DEFINER ; son nombre de lignes forme les clés d'idempotence `preload:`, `deposit:`, `deposit-refund:`, et sa ligne ouverte désigne le portefeuille débité par `media_wallet`) : `INSERT` et `UPDATE` retirés ; `device_config_served` (écrite par `record_config_served`, SECURITY DEFINER ; dernière ligne relue comme configuration en cours, plafonds lus par `policy_in_force`) : `INSERT` retiré. `migrate.ts` applique désormais `roles.sql`, `post-roles.sql` et les mots de passe dans une seule transaction : plus d'intervalle où `cashless_app` retrouve `INSERT` et `UPDATE` sur tout. Tests (`tests/tests_media_reinstate.sql`) : fonctions SECURITY DEFINER avec `search_path` ; `INSERT` direct dans les deux historiques refusé (42501) ; scénario de la relecture rejoué (ligne plantée refusée, demande de l'épisode 2 exécutée, nouvel épisode, réutilisation refusée, bracelet `BLACKLISTED`) ; passages normaux depuis `cashless_app` : historiques des bracelets et des lots toujours écrits ; `INSERT`/`UPDATE` sur `media_assignment` refusés ; liste exacte des droits d'écriture de tous les rôles de l'application sur ces quatre tables. Contrôle du contrôle : `INSERT` rendu sur `media_status_history`, la suite échoue (épisode figé à 9 000 000 000 000 000, bracelet repassé `ACTIVE`) ; idem avec `INSERT` sur `media_batch_status_history` ou `media_assignment`, `INSERT` sur `device_config_served`, ou `log_media_status` remise en SECURITY INVOKER. Relevés sans être modifiés, faiblesses du kit antérieures à la mission : `offline_snapshot` et `offline_policy_history`, consignés au cycle 6 en **OP-N57** et **OP-N58** (complément suivant).
- **Complément du 15/10/2026 (lot 20, cycle 6, relecture du cycle 5 ; décision de l'orchestrateur ; renforcement, `post-roles.sql`).** Constat 1 de la relecture : le passage de `log_media_status` en SECURITY DEFINER élargissait les droits de `cashless_perso`. Ce rôle gardait `INSERT` sur toutes les colonnes de `media`, `wallet_id` et `status` compris ; avant 0018, un bracelet inséré avec un portefeuille échouait (`permission denied for table media_assignment`) ; après 0018, le déclencheur ouvrait le rattachement avec les droits du propriétaire. Le processus de personnalisation pouvait donc créer un bracelet `ACTIVE`, d'identité choisie (`token_hash`, `nfc_uid`), rattaché au portefeuille existant d'un festivalier (d'un autre prestataire sur le poste local, où le propriétaire est superutilisateur), sans passer par `activate_media`. Cet élargissement n'avait été ni soumis ni consigné au cycle 5 (règle 1 de `CLAUDE.md`) : il est fermé ici. Correction : (1) `INSERT` de `cashless_perso` sur `media` réduit aux treize colonnes que fixe `register_personalized_media` (0013) : `id`, `operator_id`, `kind`, `token_hash`, `nfc_uid`, `key_index`, `signature_ok`, `originality_sig_sha256`, `batch_id`, `status`, `personalized_at`, `pwd_pack_enc`, `pwd_pack_dek_id` ; les autres prennent leur défaut (portefeuille absent, caution `NONE`, aucun code) ; (2) politique restrictive nommée `perso_media_insert` (`FOR INSERT TO cashless_perso`) : `status = 'PERSONALIZED'`, `wallet_id IS NULL`, `kind = 'NFC_TAG'`, `signature_ok IS TRUE`, lot, date de personnalisation et chiffré présents, et toutes les autres colonnes à leur valeur initiale. Le chemin légitime est inchangé. **Rectification du cycle 7** (relecture du cycle 6, constat 1) : cette borne ne portait que sur le statut et les valeurs initiales, **pas** sur le lot ni la clé de données ; l'`INSERT` direct restant contournait tous les contrôles de `register_personalized_media` (lot actif, lot ou clé de données d'un autre prestataire, lot plein). L'affirmation « la personnalisation n'insère que des bracelets neufs de son lot en préparation » était donc plus forte que la réalité jusqu'au cycle 7 ; voir le complément suivant. **Relevé des autres rôles** (catalogue, base de test après `reset-db`) : les deux déclencheurs passés en SECURITY DEFINER portent sur `media` (`AFTER INSERT OR UPDATE OF status`) et `media_batch` (même forme). Écrivains de ces tables : `cashless_app` a `UPDATE (status, claim_code_hash, claim_code_used_at, claim_attempts)` sur `media` (un `UPDATE` n'ouvre aucun rattachement, et il avait `INSERT` sur `media_status_history` avant 0018 : rien de nouveau) et `INSERT`, `UPDATE` sur `media_batch` (il avait `INSERT` sur `media_batch_status_history` avant 0018 : rien de nouveau) ; `cashless_tagkeys` a `UPDATE (pwd_pack_enc, pwd_pack_dek_id)` et `cashless_perso` `UPDATE (claim_code_hash)` sur `media`, qui ne déclenchent pas `UPDATE OF status` ; `cashless_tagcheck`, `cashless_keyadmin` et `cashless_platform` n'écrivent ni `media` ni `media_batch`. Seul `cashless_perso` tirait donc de 0018 une écriture qu'il n'avait pas. Les autres fonctions de déclencheur SECURITY DEFINER de la base l'étaient avant la mission ; leur liste est figée par un test. Tests : `tests/tests_definer_trigger_writers.sql`, joué depuis `cashless_perso` : scénario de la relecture (bracelet `ACTIVE` sur le portefeuille d'un autre prestataire) refusé, et de même `ACTIVE` ou `ISSUED` sur un portefeuille du même prestataire, bracelet en stock avec portefeuille, `ISSUED` sans portefeuille, signature invalide, caution posée ; aucune ligne `media` ni `media_assignment` créée ; `register_personalized_media` passe, avec son historique et sans rattachement ; forme exacte de la politique et des droits par colonne ; liste exacte des droits d'écriture des rôles `cashless_*` sur `media` et `media_batch` ; liste exacte des fonctions de déclencheur SECURITY DEFINER. Contrôle du contrôle : politique retirée → tests 5, 6, 9, 14, 15 en échec ; `INSERT` rendu sur toute la table → tests 16, 18 en échec ; les deux → 13 tests en échec, dont le scénario de la relecture (1) et l'absence de rattachement (10) ; `log_media_status` remise en SECURITY INVOKER → le chemin légitime échoue (8, 11, 12). Remarque 1 de la relecture (consignée sans changement de comportement, les tables appartenant à la mission 7) : **OP-N57** (`offline_snapshot`, version plantée, déni de service hors ligne) et **OP-N58** (`offline_policy_history`, trace falsifiable) ; même fichier de tests : droits d'écriture actuels des rôles `cashless_*` sur ces deux tables figés (`INSERT` et `UPDATE` de `cashless_app` seulement, aucune suppression) ; contrôle du contrôle : `INSERT` rendu à `cashless_perso` sur `offline_snapshot` → test 20 en échec ; `DELETE` rendu à `cashless_app` sur `offline_policy_history` → test 21 en échec. Remarque 2 : attribution de l'historique (`actor_id`, `approved_by`, `reason` lus dans des réglages de session fixés par l'appelant) ajoutée à OP-N56.
- **Complément du 15/10/2026 (lot 20, cycle 7, relecture du cycle 6 ; décision du porteur, option B ; renforcement, migration `0019_personalization_definer.sql`, `post-roles.sql`).** Constat 1 de la relecture : l'`INSERT` direct de `cashless_perso` dans `media`, même borné au cycle 6, ne vérifiait ni le lot ni la clé de données (variantes V1 à V4 : lot `ACTIVE`, lot d'un autre prestataire, clé de données d'un autre prestataire, lot plein, toutes acceptées en direct). Correction : `register_personalized_media` passe en SECURITY DEFINER ; tous ses contrôles nomment le prestataire de la session (`app.operator_id`) et aucun ne dépend de la RLS, qui ne s'applique pas dans la fonction avec un propriétaire superutilisateur : lot du prestataire, statut `ORDERED`/`PERSONALIZED`, verrouillé `FOR SHARE` jusqu'à la fin de la transaction (renforcement : un passage concurrent du lot attend), quantité comptée sur tous les bracelets du lot sous le verrou consultatif, clé du lot `ACTIVE`, clé de données du prestataire, même index, `ACTIVE`. `EXECUTE` retiré à `PUBLIC` et à `cashless_app` (que `roles.sql` réaccorde sur toutes les fonctions), accordé à `cashless_perso` seul ; `cashless_perso` perd tout droit d'écriture sur `media` ; la politique `perso_media_insert` et l'`INSERT` par colonne du cycle 6 sont retirés (plus de droit à borner). **Autres fonctions traitées** (même défaut, recherche demandée par le porteur) : `associate_claim_code` (0010) contrôlait l'association d'un code (code du prestataire, même lot que le bracelet, ni invalidé ni déjà associé, bracelet sans code) que `cashless_perso` (`UPDATE (claim_code_hash)` sur `media`, `UPDATE (media_id, associated_at)` sur `claim_code`) et `cashless_app` (mêmes colonnes) pouvaient faire en direct ; elle passe en SECURITY DEFINER, `EXECUTE` retiré à `PUBLIC` et accordé à ses deux appelants légitimes, `cashless_perso` (poste de personnalisation) et `cashless_app` (import du fichier de l'imprimeur, `claim-codes.service.ts`), et ces quatre droits par colonne sont retirés (`cashless_app` garde `UPDATE (invalidated_at)` pour `invalidate_unassociated_codes`). Le processus de personnalisation (`apps/api/src/media/personalization/**`) n'appelle que les deux fonctions, jamais d'`INSERT` ni d'`UPDATE` direct sur `media` ou `claim_code` ; sa lecture préalable du code perd son `FOR UPDATE` (qui exigeait un droit `UPDATE`) : la fonction verrouille et refait les contrôles, et un refus concurrent est rendu comme motif (point de sauvegarde, comme l'import de l'imprimeur). Fonctions examinées sans changement : `claim_tag_key_job`, `finish_tag_key_job`, `retry_tag_key_job` (un processus qui peut contourner leurs contrôles par `UPDATE` direct ne touche que les travaux de ses propres sortes, bornés par politique, qu'il exécute lui-même) ; écritures directes par conception des processus (`tag_data_key` par la personnalisation, rechiffrement par `cashless_tagkeys`, `tag_key` par la commande d'administration), sans fonction de contrôle. **Signalés au porteur, non corrigés** : OP-N59 (tables masquées par une table temporaire dans les fonctions SECURITY DEFINER) et OP-N60 (écritures directes de `cashless_app` sur `media_batch` et le statut de `media`). **Écart au texte de la décision, plus strict** : `search_path = public, pg_temp` au lieu de `public` (sans `pg_temp` en dernier, une table temporaire de l'appelant masquait `media_batch` ou `tag_data_key` et faisait passer tous les contrôles) ; appliqué aussi à `log_media_status` et `log_batch_status` (0018). Tests : `tests/tests_personalization_definer.sql` (depuis `cashless_perso` : V1 à V4 refusées en direct, 42501, et par la fonction, avec leur code d'erreur ; chemin légitime ; session sans prestataire ou d'un autre prestataire ; tables temporaires ignorées ; association : refus directs, chemin légitime, code déjà associé, invalidé, d'un autre lot ; depuis `cashless_app` : fonctions et écritures directes refusées ; forme exacte : SECURITY DEFINER, `search_path`, `EXECUTE` par rôle, aucun droit d'écriture de `cashless_perso`), `tests_definer_trigger_writers.sql`, `tests_media_api.sql`, `tests_media_claims.sql`, `tests_media_roles.sql`, `tests_media_reinstate.sql` mis à jour. Contrôle du contrôle (`tests_personalization_definer.sql`, base remise à zéro avant chaque essai) : droits directs rendus (`INSERT` sur `media`, `UPDATE` sur `claim_code` et `claim_code_hash`) → tests 3-5, 7, 16-19, 24-29, 33, 35 en échec ; `search_path = public` → 1, 2 (tables temporaires) et 31 ; contrôle du prestataire de la clé de données retiré → 2, 10, 28 ; contrôle du prestataire du lot retiré → 9, 13, 28 ; `EXECUTE` à `cashless_app` → 23, 28, 32 ; contrôle de quantité retiré → 11, 28 ; contrôle du statut du lot retiré → 1, 8, 28 ; fonction remise en SECURITY INVOKER → chemin légitime en échec (suite interrompue) ; base propre → `ok`.
- **Complément du 15/10/2026 (lot 20, cycle 8, relecture du cycle 7 ; correction d'un défaut du cycle 7, sans changement de droit).** Constat 1 : quand `associate_claim_code` refusait après un contrôle préalable passé (écriture concurrente, par exemple une invalidation à la clôture), le motif inscrit à l'audit était toujours `CLAIM_CODE_ALREADY_ASSOCIATED`. Après le retour au point de sauvegarde, le motif est désormais relu (`refusal()`, READ COMMITTED : la nouvelle lecture voit l'écriture validée), `CLAIM_CODE_ALREADY_ASSOCIATED` restant le dernier recours ; même correction dans l'import du fichier de l'imprimeur (`claim-codes.service.ts`, correspondance fixe héritée du WP12). Tests : `personalization.spec.ts` et `claim-code-order.spec.ts` (code invalidé dans une transaction concurrente validée pendant que la fonction attend son verrou : motif `CLAIM_CODE_INVALIDATED`) ; `tests_personalization_definer.sql` (code d'un autre prestataire : `CLAIM_CODE_UNKNOWN`, ce qui détecte le retrait du filtre de prestataire sur `claim_code`). OP-N59 et OP-N60 tranchés par le porteur : ADR-96 et ADR-97.
- **Conséquences.** La session du propriétaire garde la seule règle du schéma de référence (suites du kit inchangées ; l'API ne se connecte jamais sous ce rôle). Limite restante, consignée en **OP-N56** : la base n'authentifie pas une personne ; une session de l'API compromise peut encore faire décider une demande au nom d'un vrai superviseur du prestataire (`decide_approval_request` croit le valideur qu'on lui passe). Levée par la mission 11 avec le serveur d'identité réel (preuve de décision signée, vérifiée hors de la session de l'API). Tests : `tests/tests_media_reinstate.sql`, `blacklist.spec.ts`.
- **Références.** SPEC §7.8 ; FR-035 ; OP-N52 ; OP-N56 ; OP-N57 ; OP-N58 ; OP-N59 ; OP-N60 ; ADR-74 ; `apps/api/src/media/blacklist/blacklist-approval-actions.ts` ; `packages/ledger-sql/post-roles.sql`.

## ADR-95 — Adresse du client : `trust proxy` borné par `TRUST_PROXY_HOPS`, obligatoire en production

- **Statut** : Acceptée, 15 octobre 2026, décision du porteur (lève OP-N53).
- **Contexte.** La limite de la consultation anonyme (60 par adresse et par heure) et l'origine de l'audit reposent sur `req.ip`, sans réglage `trust proxy` : derrière un répartiteur, tous les clients ont la même adresse ; sans borne, `X-Forwarded-For` est falsifiable.
- **Décision.** `TRUST_PROXY_HOPS`, entier de 0 à 5, lu par `loadConfig` et posé par `applyTrustProxy` au démarrage de chaque processus HTTP (`trust proxy` = nombre de sauts ; 0 = aucun). En production, une valeur absente fait refuser le démarrage, sans défaut ; hors production, 0 par défaut.
- **Conséquences.** L'exploitation doit fixer la valeur exacte du déploiement (`.github/CI.md`). Tests : `claims-address-limit.spec.ts` (61ᵉ consultation → 429, deux adresses comptées à part, `X-Forwarded-For` falsifié sans effet), `config.spec.ts`, `processes.spec.ts` (refus de démarrer).
- **Références.** OP-N53 ; contrat `lookupBalanceByClaimCode` ; `apps/api/src/config/config.ts` ; `apps/api/src/processes/bootstrap.ts`.

## ADR-96 — Fonctions SECURITY DEFINER sans `pg_temp` : limite acceptée jusqu'à la mission 5 (OP-N59)

- **Statut** : Acceptée, 15 octobre 2026, décision du porteur (relecture du lot 20, cycle 7, constat 2). Dette nommée
  (règle 3 de `CLAUDE.md`) ; **bloque la production**.
- **Contexte.** 77 fonctions SECURITY DEFINER du schéma `public` (81 au total ; 4 corrigées par la migration 0019) fixent
  `search_path = public` sans `pg_temp`. PostgreSQL cherche alors d'abord dans le schéma temporaire de la session, et
  tous les rôles `cashless_*` peuvent créer des tables temporaires (droit `TEMP` de `PUBLIC`). Parmi elles,
  `tenant_of_ledger`, `tenant_of_media`, `tenant_of_wallet`, `tenant_of_batch`, `tenant_of_event`, `tenant_of_device` et
  `tenant_of_gateway` lisent une table pour trouver le prestataire d'un objet et alimentent `assert_tenant` (SECURITY
  INVOKER) dans les fonctions qui déplacent de l'argent ou changent un bracelet (`post_transaction` :
  `assert_tenant(tenant_of_ledger(p_ledger))`).
- **Risque.** Contournement probable du cloisonnement entre prestataires par une session compromise (table temporaire
  qui fait rendre le prestataire de la session pour l'objet d'un autre). Non démontré de bout en bout ; démontré pour
  l'historique des statuts avant 0019 (OP-N59).
- **Décision.** Limite consignée, non corrigée dans la mission 4 (antérieure à la mission, la correction touche le
  schéma de référence au-delà du lot 20). **Mission qui la lève : mission 5** (prochaine mission qui touche la base) :
  retirer `TEMPORARY` aux rôles applicatifs, ou passer toutes ces fonctions à `search_path = public, pg_temp`, ou les
  deux. **Condition de levée** : test pgTAP montrant qu'une table temporaire de l'appelant est sans effet sur un
  `tenant_of_*`, ou que la création de table temporaire est refusée à chaque rôle `cashless_*`.
- **Conséquences.** Test qui fige la limite : `tests/tests_definer_trigger_writers.sql`, section 4 (au plus 77
  fonctions SECURITY DEFINER sans `pg_temp` ; une nouvelle fonction fixe `search_path = public, pg_temp`). Contrôle du
  contrôle : une fonction SECURITY DEFINER de plus avec `search_path = public` fait échouer le test. Report dans
  `PROMPTS-A-ENVOYER.md` (mission 5) et `PRD.md` (héritages de la mission 4).
- **Levée par la mission 5a (21/10/2026, WP02 et WP07 ; options A et B).** Migration 0021 (`search_path = public,
  pg_temp` sur toute fonction SECURITY DEFINER du schéma `public`) et `TEMPORARY` retiré à `PUBLIC` et aux rôles
  `cashless_*`. Tests : `tests/tests_definer_search_path.sql`, `tests/tests_device_rights.sql` §5,
  `tests/tests_definer_trigger_writers.sql` §4 (égalité à 0). OP-N59 tranché.
- **Références.** OP-N59 ; ADR-94 (complément du cycle 7) ; `packages/ledger-sql/migrations/0019_personalization_definer.sql`.

## ADR-97 — Écritures directes de `cashless_app` sur `media_batch` : limite acceptée jusqu'à la mission 11 (OP-N60)

**Mise à jour du 19/11/2026 (mission 11a)** : OP-N60 est levé par la mission 11a : lots et statut
des bracelets par fonctions, `INSERT`/`UPDATE` directs retirés à `cashless_app` ; voir ADR-216. Le
texte ci-dessous reste l'historique.

- **Statut** : Acceptée, 15 octobre 2026, décision du porteur (relecture du lot 20, cycle 7, constat 2). Dette nommée
  (règle 3 de `CLAUDE.md`) ; **bloque la production**.
- **Contexte.** `roles.sql` accorde `INSERT` et `UPDATE` sur toutes les tables à `cashless_app`, et `post-roles.sql` ne
  les borne pas sur `media_batch` (toutes les colonnes). L'API crée un lot par `INSERT` direct
  (`apps/api/src/media/batches/batches.service.ts:68`) et change son statut par `set_media_batch_status` et `close_batch`.
- **Risque.** Une session de l'API compromise peut insérer un lot directement au statut `ACTIVE` ou `CLOSED` (vérifié :
  `INSERT 0 1`), passer un lot à `CLOSED` sans `close_batch` (sans acquérir les cautions ni retirer les bracelets),
  changer sa quantité, son index de clé, son organisateur ou son événement, et changer le statut d'un bracelet sans
  motif (`UPDATE (status)` de `media`). La RLS borne tout cela au prestataire de la session.
- **Décision.** Limite consignée, non corrigée dans la mission 4 (la correction change la création des lots et des
  routes de l'API hors du lot 20 ; aucun droit de la base n'est changé dans ce cycle). **Mission qui la lève :
  mission 11** (back-office), qui reprend la gestion des lots. **Condition de levée** : création par une fonction qui
  impose `ORDERED` (ou politique restrictive), `UPDATE` de `media_batch` borné, `media_set_status` seul chemin du
  statut d'un bracelet ; test pgTAP depuis `cashless_app` : lot inséré en `ACTIVE` ou `CLOSED`, clôture directe,
  changement de quantité et statut de bracelet sans motif refusés.
- **Conséquences.** Test qui fige la limite : `tests/tests_definer_trigger_writers.sql`, section 4 (droits de
  `cashless_app` sur `media_batch` colonne par colonne : `INSERT`, `SELECT`, `UPDATE` ; aucune suppression). Contrôle
  du contrôle : un droit `DELETE`, ou une colonne ajoutée avec un droit, fait échouer le test. Report dans
  `PROMPTS-A-ENVOYER.md` (mission 11) et `PRD.md` (héritages de la mission 4).
- **Références.** OP-N60 ; ADR-94 (complément du cycle 7) ; `packages/ledger-sql/post-roles.sql`.

## ADR-98 — Traitements par tranches : preuve sur 5 000 bracelets reportée à la mission 13 (OP-N61)

- **Statut** : Acceptée, 15 octobre 2026, décision du porteur (vérification d'acceptation de la mission 4, NFR-008 en
  échec). Dette nommée (règle 3 de `CLAUDE.md`) ; **bloque la production**.
- **Contexte.** NFR-008 demande que la clôture d'un lot, le rattrapage du préchargement et le rechiffrement traitent au
  plus 500 bracelets par tranche, soient relançables sans double effet et aillent au bout sur un lot de 5 000
  bracelets. Prouvé : clôture sur 600 cautions avec deux relances (`batches.spec.ts`), rechiffrement de 1 200
  bracelets en 3 tranches avec reprise (`data-keys.spec.ts`). Non prouvé : le lot de 5 000, et le rattrapage du
  préchargement au-delà de 3 bracelets (`PRELOAD_SLICE` jamais atteint).
- **Risque.** Un traitement qui n'irait pas au bout sur un gros lot en exploitation (durée, `transaction_timeout`,
  verrous) : lot bloqué à mi-chemin, cautions non acquises, bracelets restés sous l'ancienne clé de données.
- **Décision.** Écart consigné, sans test supplémentaire dans la mission 4. **Mission qui le lève : mission 13**
  (recette V1), sur l'environnement de charge. **Condition de levée** : les trois traitements vont au bout sur un lot
  de 5 000 bracelets, le rattrapage du préchargement sur plus d'une tranche, avec au moins une relance sans double
  effet ; durées consignées dans le rapport de recette.
- **Conséquences.** Pas de test qui fige la limite : c'est un manque de preuve, pas un droit ni un contrôle qui
  pourrait s'élargir ; `batches.spec.ts` et `data-keys.spec.ts` échouent déjà si le découpage ou la reprise
  régressent. Report dans `PROMPTS-A-ENVOYER.md` (mission 13) et `PRD.md` (héritages de la mission 4).
- **Références.** OP-N61 ; NFR-008 (`kitty-specs/bracelets-nfc-01M4TD3W/spec.md`) ; `acceptance-matrix.json` ;
  `apps/api/src/media/batches/batches.service.ts` (`FORFEIT_SLICE`, `PRELOAD_SLICE`).

## ADR-99 — Empreinte de requête sans clé au registre d'idempotence : limite acceptée jusqu'à la mission 5 (OP-N54)

- **Statut** : Acceptée. Limite consignée le 14/10/2026 (constat des relectures indépendantes, sans
  changement de code) ; mission de levée (mission 5) **confirmée par le porteur le 15/10/2026**.
  Dette nommée.
- **Contexte.** Le registre d'idempotence (`api_idempotency`) garde `request_hash`, empreinte SHA-256 sans clé de la
  requête. Pour le rattachement par code, la requête contient le code imprimé (50 bits).
- **Risque.** Une fuite de la base permet de retrouver un code par essais hors ligne (calcul lourd mais faisable), puis
  de rattacher ou de consulter le bracelet correspondant.
- **En place.** Le code lui-même n'est jamais conservé ; les codes de confirmation ne sont plus conservés (route
  `transient`) ; l'empreinte des codes en base est à clé (ADR-87).
- **Décision.** Limite conservée dans la mission 4 (le registre est un mécanisme transverse de la mission 1).
  **Mission qui la lève : mission 5**, prochaine mission de paiement, qui ajoute des routes au registre.
  **Condition de levée** : `request_hash` à clé (HMAC, secret hors de la base), ou champs secrets exclus de
  l'empreinte des routes qui les portent ; test : l'empreinte ne se recalcule pas à partir du code seul.
- **Conséquences.** Test qui échoue si la limite s'élargit (code conservé en clair, en hexadécimal ou en base64) :
  `apps/api/test/integration/end-to-end/media-secrets.spec.ts`. Report dans `PROMPTS-A-ENVOYER.md` (mission 5) et
  `PRD.md` (héritages de la mission 4).
- **Levée par la mission 5a (21/10/2026, WP13 et WP18).** `request_hash` et l'empreinte de personnalisation sont des
  HMAC sous `IDEMPOTENCY_HMAC_KEY`. Tests : `test/unit/idempotency/request-hash.spec.ts`,
  `test/unit/media/personalization-hash.spec.ts`, `test/integration/media/personalization.spec.ts` (« registre
  d'idempotence : empreinte à clé… (OP-N54) »). Consigne de déploiement (décision du porteur du 21/10/2026) : purge
  des lignes `api_idempotency` antérieures par le propriétaire à T + `IDEMPOTENCY_TTL_HOURS` (720 h), compte nul
  vérifié ensuite (`POINTS_OUVERTS.md`, OP-N54). OP-N54 tranché.
- **Références.** OP-N54 ; ADR-79 ; ADR-87 ; `apps/api/src/idempotency/`.

## ADR-100 — Espèces dues d'un bracelet remplacé : limite acceptée jusqu'à la mission 9 (OP-N55)

- **Statut** : Acceptée, 15 octobre 2026 (limite consignée le 14/10/2026 ; mission 9 déjà nommée dans la fiche et
  reportée au checkout principal). Dette nommée.
- **Contexte.** `replace_media` fait suivre la caution au bracelet neuf, mais pas les espèces dues (anomalies
  `CASH_TOPUP_OVER_LIMIT`) de l'ancien ; le rendu des espèces dues est refusé sur un bracelet `REPLACED`.
- **Risque.** Un festivalier dont le bracelet a été remplacé ne peut plus se faire rendre ses espèces dues au guichet.
  Aucune perte comptable : la dette reste au grand livre (`L-ESP-A-RENDRE`).
- **Décision.** Limite conservée dans la mission 4. **Mission qui la lève : mission 9** (remboursements, guichet de
  retour). **Condition de levée** : anomalies reportées au bracelet neuf par `replace_media` (migration), ou rendu au
  back-office sur décision de deux personnes ; test : espèces dues d'un bracelet remplacé rendues une fois, et une
  seule.
- **Conséquences.** Aucun test ne fige ce manque : c'est une opération absente, pas un droit qui peut s'élargir ; la
  dette est tenue par le grand livre. Report dans `PROMPTS-A-ENVOYER.md` (mission 9) et `PRD.md` (héritages de la
  mission 4).
- **Références.** OP-N55 ; ADR-63 ; `apps/api/test/integration/media/cash-due.spec.ts`, `replace.spec.ts`.
- **Mise à jour du 13/11/2026 : levée par la mission 9a** (constatée le 16/11/2026). `replace_media` fait suivre les anomalies `CASH_TOPUP_OVER_LIMIT` ouvertes au bracelet neuf (migration `0082_replace_media_cash_due.sql`) ; les espèces dues d'un bracelet remplacé se rendent une fois. Preuves : `packages/ledger-sql/tests/tests_replace_cash_due.sql` (39 assertions), `apps/api/test/integration/media/cash-due-after-replace.spec.ts`, `release-chaining.spec.ts`.

## ADR-101 — Missions de levée d'OP-N41, OP-N44, OP-N45, OP-N46 et OP-N50

- **Statut** : Acceptée, 15 octobre 2026 : missions proposées par l'agent (lot 20, cycle 9), confirmées par le porteur le même jour.
- **Contexte.** Règle 3 de `CLAUDE.md` : chaque écart accepté nomme la mission du découpage qui le lève. Ces cinq
  points nommaient le porteur ou l'exploitation. Les décisions de fond restent celles d'ADR-83, ADR-84, ADR-85,
  ADR-88 et ADR-90 ; seule la mission de levée est fixée ici.
- **Décision** (proposée par l'agent, confirmée par le porteur le 15/10/2026).
  - OP-N41 (KMS factice, ADR-88) → **mission 7** : première mission qui a besoin d'un vrai KMS hors bracelets
    (signature des snapshots, OP-N13) ; adaptateur AWS des ports `MacPort`, `DataKeyPort`, `DecryptPort`,
    `KeyAdminPort` écrit avec celui de la signature, après OP-N11.
  - OP-N44 (`EXECUTE` hérité de `PUBLIC`, ADR-84) → **mission 5** : même correction de droits sur les fonctions du
    schéma de référence qu'OP-N59 (ADR-96), dans `post-roles.sql` et le générateur `gen_tests.py`.
  - OP-N45 (aiguillage des routes, ADR-83) → **mission 13** : relève du déploiement ; la recette V1 monte
    l'environnement proche de la production et y passe le cloisonnement sur toutes les routes.
  - OP-N46 (signature NXP vérifiée par le poste, ADR-85) → **mission 12** : lancée après la validation de la puce sur
    de vrais bracelets, qui fournit la clé publique NXP et des signatures réelles ; décision avec l'auditeur sécurité
    (ADR-44).
  - OP-N50 (lecture d'une demande encore utilisable par `consume_tap`, ADR-90) → **mission 5** : elle sert le
    paiement par `consume_tap`.
- **Conséquences.** Les conditions de levée et les tests qui bornent les limites restent ceux d'OP-N41 à OP-N50.
  Reports dans `PROMPTS-A-ENVOYER.md` (missions 5, 7, 12, 13) et `PRD.md` (héritages de la
  mission 4).
- **Suites (21/10/2026).** OP-N44 et OP-N50 levés par la mission 5a (ADR-84, ADR-90 ; `tests_execute_grants.sql`,
  `tests_consume_tap_claim.sql`, `tap-claim-race.spec.ts`). OP-N41, OP-N45 et OP-N46 restent confiés aux missions 7,
  13 et 12.
- **Références.** OP-N41, OP-N44, OP-N45, OP-N46, OP-N50 ; ADR-83 à ADR-85, ADR-88, ADR-90, ADR-96.

## ADR-102 — Travaux de clé : demande approuvée à deux exigée par la base et par les exécutants

- **Statut** : Acceptée, 16 octobre 2026 (décision du porteur sur le constat SEC-1 de la revue
  post-fusion de la mission 4 : corriger à la fois dans la base et dans les programmes qui exécutent
  les travaux). Correctif post-fusion n° 1
  (`kitty-specs/bracelets-nfc-01M4TD3W/post-merge-fix-1.md`).
- **Contexte.** ADR-83 et SC-007 : aucune création, rotation ni aucun retrait de clé sans deux
  personnes. La règle n'était tenue que par l'API publique : `cashless_app` gardait `INSERT` sur
  `tag_key_job` (`post-roles.sql` ne bornait que `UPDATE`), `cashless_perso` y insérait librement,
  et ni `KeyAdminWorker` ni `DekWorker` ni `ReencryptWorker` ne relisaient la demande. La revue a
  démontré qu'un `DISABLE_KMS_KEY` inséré par `cashless_app` sur la clé partagée ACTIVE était pris
  par la commande d'administration. `retire_dedicated_key` (schéma de référence, SECURITY DEFINER)
  restait de plus exécutable par l'API (EXECUTE hérité de `PUBLIC`).
- **Cycle de vie vérifié** (code et SPEC §3.2). Une demande naît `PENDING` ;
  `decide_approval_request` la passe `APPROVED` (valideur ≠ auteur) ; l'API exécute l'action dans la
  même transaction, puis passe la demande `EXECUTED` avec son résultat (le travail, `job_id` et
  `key_index`), ou `FAILED`. Correspondance : `TAG_KEY_CREATE` → `CREATE_KEY`, `TAG_DEK_ROTATE` →
  `ROTATE_DEK`, `TAG_KEY_RETIRE` → `RETIRE_KEY`. Les travaux internes (`REENCRYPT` après
  `ROTATE_DEK`, `DISABLE_KMS_KEY` après `RETIRE_KEY`) sont inscrits par la personnalisation pendant
  l'exécution du travail parent, sous la même demande ; aucun autre travail n'existe (pas de travail
  sans demande dans le code).
- **Décision.**
  1. Base (migration `0020_tag_key_job_approval.sql`, `post-roles.sql`) : plus aucun `INSERT` direct
     sur `tag_key_job` pour un rôle applicatif ou un processus. `enqueue_tag_key_job(demande)` (API,
     demande `APPROVED`) et `enqueue_tag_key_child_job(parent, clé cible)` (personnalisation, parent
     `RUNNING`, demande `EXECUTED` dont le résultat désigne ce parent) fixent elles-mêmes la sorte,
     l'index, la charge utile, l'auteur et le valideur ; contrôles : prestataire de la session,
     action et objet concordants, auteur ≠ valideur, tous deux `OPERATOR_ADMIN` actifs du
     prestataire, demande jamais consommée (index uniques), désactivation d'une clé `RETIRED`
     seulement. SECURITY DEFINER, `search_path = public, pg_temp`, `REVOKE ALL FROM PUBLIC`,
     `EXECUTE` aux seuls appelants légitimes, contrôles de prestataire explicites (aucun appui sur
     la RLS). `retire_dedicated_key` : `EXECUTE` retiré à `PUBLIC` et à l'API, accordé à la
     personnalisation.
  2. Programmes : les trois exécutants appellent `tag_key_job_refusal(travail)` (`TagKeyJobGate`)
     juste après la prise et avant tout appel au KMS : demande `EXECUTED` dont le résultat désigne
     ce travail (ou son parent), même action, même objet, mêmes paramètres et mêmes personnes,
     parent terminé, clé `RETIRED` pour une désactivation. Un travail refusé passe `FAILED` avec son
     motif, une ligne d'audit `TAG_KEY_JOB_REFUSED` est écrite, et le processus lève son code
     d'alerte (4). `disableKey` refuse aussi lui-même une clé qui n'est pas `RETIRED`.
- **Conséquences.** Une session de l'API compromise ne peut plus inscrire un travail sans demande,
  ni avec une demande d'une autre action, d'un autre objet, d'un autre prestataire, refusée ou déjà
  consommée, ni retirer une clé dédiée directement. Limites restantes : OP-N56 (la base
  n'authentifie pas qui décide une demande ; une session compromise peut faire décider au nom d'un
  second `OPERATOR_ADMIN` réel), OP-N62 (la personnalisation peut appeler `retire_dedicated_key`
  sans travail en cours). Tests : `tests/tests_tag_key_job_approval.sql` (pgTAP depuis
  `cashless_app` et `cashless_perso`), `keys.spec.ts` et `data-keys.spec.ts` (travaux plantés par le
  propriétaire : refusés, aucun appel au KMS). Les suites qui plantaient des travaux passent par une
  demande approuvée (`test/support/key-jobs.ts`). Fichiers à faire relire par une personne :
  migration 0020, `post-roles.sql`, `job-gate.ts` et les trois exécutants.
- **Autres files examinées.** `tag_key_job` est la seule file de travaux de la mission. Le contrôle
  quotidien ne lit que `tag_key` et `tag_key_check_run`, que l'API n'écrit pas. Entrées écrites par
  l'API et lues par un processus des clés : `media_batch` (OP-N60, mission 11), `claim_code`
  (association contrôlée par `associate_claim_code`, 0019), `device.agreement_public_key` (signalé :
  OP-N63).
- **Complément du 16/10/2026 (décision du porteur) : délai d'une demande approuvée.**
  `enqueue_tag_key_job` ne refuse pas une demande `APPROVED` dont `expires_at` est dépassé
  (`decide_approval_request` ne contrôle le délai qu'à la décision) : une demande approuvée mais
  jamais exécutée peut servir plus tard, une seule fois (index uniques sur la demande). Risque :
  une approbation ancienne reste une autorisation valable ; il faut une session de l'API et un
  second `OPERATOR_ADMIN` ayant déjà approuvé. Limite acceptée, rattachée à OP-N62, levée par la
  mission 5 : l'inscription refuse une demande `APPROVED` périmée (code `CL023`). Test qui
  documente le comportement actuel : `tests/tests_tag_key_job_approval.sql`, section 6, à inverser
  par la mission 5. Report dans `PROMPTS-A-ENVOYER.md` (mission 5).
- **Levée d'OP-N62 par la mission 5a (21/10/2026, WP06 puis WP07).** Migration 0025 : le retrait d'une clé dédiée
  exige le travail `RETIRE_KEY` `RUNNING` de la même clé ; une demande approuvée périmée est refusée (`CL023`). Test :
  `tests/tests_tag_key_retire_guard.sql`.
- **Références.** SPEC §3.2, §7.3, §7.4, §7.7 ; ADR-83, ADR-84, ADR-94 ; OP-N56, OP-N62, OP-N63 ;
  `contracts/key-services.md` ; `mission-review-report.md` (SEC-1).

## ADR-103 — `activateMedia` et `replaceMedia` : lecture du bracelet embarquée dans la requête

- **Statut** : Acceptée, 16 octobre 2026 (consignée après coup : constat DRIFT-2 de la revue
  post-fusion de la mission 4 ; le changement date du lot 15 et 16).
- **Contexte.** FR-036 : les routes déjà décrites au contrat sont servies telles quelles. Le contrat
  de départ faisait porter à `activateMedia` un `tap_id` et à `replaceMedia` un `new_media_tap_id`,
  identifiants d'une lecture enregistrée au préalable par `register_tap`. Or le schéma de référence,
  qui prime (SPEC §0.3), n'enregistre aucune lecture d'un bracelet jamais activé : `register_tap`
  répond `NOT_ACTIVATED` sans écrire de ligne. Un bracelet neuf n'a donc jamais de `tap_id` : les
  deux routes étaient inutilisables telles que décrites. Contradiction contrat / schéma, résolue
  sans être consignée.
- **Décision.** La lecture du bracelet est embarquée dans la requête : `tap` (`TapInput`)
  obligatoire pour `activateMedia`, `new_media_tap` obligatoire pour `replaceMedia`. Le serveur
  vérifie la lecture dans la transaction (UID et signature d'originalité comparés à ceux de la
  personnalisation). `tap_id` et `new_media_tap_id` restent au contrat, marqués `deprecated` ; une
  requête qui ne porte qu'eux est refusée (`422`). `replaceMedia` gagne aussi les réponses `403`,
  `422` et sa `security`.
- **Conséquences.** Rupture de contrat pour l'app terminal : **mission 12** envoie la lecture
  complète (`TapInput` : `nfc_uid`, `token_hash`, `counter`, `key_index`, `pack_verified`,
  signature, `occurred_at`) au lieu d'un identifiant de lecture, pour l'activation au guichet et
  pour le bracelet neuf d'un remplacement. Aucun client n'existait : pas de migration de clients. La
  sécurité n'est pas affaiblie (la lecture est vérifiée dans la transaction). Report dans
  `PROMPTS-A-ENVOYER.md` (mission 12).
- **Références.** SPEC §0.3, §7.6, §7.8 ; FR-036 ; `packages/contracts/openapi.yaml`
  (`activateMedia`, `replaceMedia`, `TapInput`) ; `activation.spec.ts`, `replace.spec.ts` ;
  `mission-review-report.md` (DRIFT-2).

## ADR-104 — Mission de levée d'OP-N47 (rotation de `CLAIM_CODE_HMAC_KEY`)

- **Mise à jour du 20/11/2026 (mission 10a).** Mission de levée **effective : la mission 10a** (`serveur-app-festivalier-01M7WB69`), sur décision du porteur : rotation **immédiate**, sans période de double empreinte ; la « condition de levée » ci-dessous (double empreinte pendant une période) est écartée. Voir ADR-228 ; OP-N47 est levé.
- **Statut** : **Proposée par l'agent le 16/10/2026, à confirmer par le porteur** (constat NOTE-1 de
  la revue post-fusion de la mission 4 : OP-N47 nommait « Exploitation », qui n'est pas une mission
  du découpage).
- **Contexte.** ADR-87 : les codes imprimés et les codes de confirmation sont conservés en empreinte
  `HMAC-SHA256(CLAIM_CODE_HMAC_KEY, …)`. Changer le secret invalide toutes les empreintes ; aucune
  procédure de rotation n'existe (OP-N47). Une fuite du secret ne se répare qu'en réimprimant les
  codes.
- **Décision proposée.** Mission de levée : **mission 10** (app festivalier). C'est la mission qui
  reprend les flux qui lisent ces empreintes (rattachement par code depuis l'app, demande en attente
  et code de confirmation, consultation anonyme par code) et leurs comptes ; la double empreinte
  d'une période de rotation se teste sur ces chemins. Alternative écartée : mission 7 (premier vrai
  KMS), qui stockera le secret mais ne touche pas aux flux des codes ; elle reste le lieu du
  stockage du secret si le porteur le préfère.
- **Condition de levée.** Une procédure de rotation est écrite et testée : nouveau secret actif,
  ancien accepté en lecture pendant une période bornée (double empreinte, avec la version du
  secret), recalcul ou extinction des anciennes empreintes, puis retrait de l'ancien secret ; test :
  un code émis sous l'ancien secret se rattache pendant la période et plus après, aucun code n'est
  conservé en clair.
- **Conséquences.** Reports dans `PROMPTS-A-ENVOYER.md` (mission 10) et `PRD.md` (héritages de la
  mission 4). Si le porteur choisit une autre mission, déplacer les reports. Pas de test qui fige la
  limite : c'est une procédure absente, pas un droit qui peut s'élargir (le secret reste obligatoire
  en production, `config.spec.ts`).
- **Références.** ADR-87 ; OP-N47 ; `apps/api/src/kms/claim-hash.ts` ; `mission-review-report.md`
  (NOTE-1).

## ADR-105 — Clé d'accord d'un terminal réécrivable par l'API : limite acceptée jusqu'à la mission 5

- **Statut** : Acceptée, 16 octobre 2026 (décision du porteur, OP-N63).
- **Contexte.** `roles.sql` (kit) accorde à `cashless_app` `UPDATE (agreement_public_key)` sur
  `device`. Le processus des clés de bracelet (`POST /media/auth-keys`) chiffre le mot de passe d'un
  bracelet pour cette clé (ECDH-ES P-256). Une session de l'API compromise peut y mettre sa propre
  clé et lire la réponse suivante pour ce terminal si elle l'intercepte. L'identité du terminal est
  aujourd'hui un faux qui croit des en-têtes (OP-N42).
- **Décision.** Limite acceptée, classée **bloque la production : oui**. Levée par la **mission 5**
  (enrôlement réel des terminaux). Aucun faux ne passe en production : OP-N42 reste bloquant.
- **Condition de levée.** La clé d'accord est écrite à l'enrôlement seulement, par une fonction qui
  vérifie le code d'enrôlement ; `UPDATE (agreement_public_key)` est retiré à `cashless_app`
  (`post-roles.sql`) ; test : réécriture directe refusée.
- **Conséquences.** Test pgTAP qui fige les droits de `cashless_app` sur `device`, colonne par
  colonne (`tests/tests_tag_key_job_approval.sql`, section 7) : il échoue si un droit s'élargit ;
  à mettre à jour à la levée. Reports dans `PROMPTS-A-ENVOYER.md` (mission 5) et `PRD.md`
  (héritages de la mission 4). Fichiers à faire relire par une personne : `post-roles.sql`.
- **Levée par la mission 5a (21/10/2026, WP03 et WP07).** Clé d'accord écrite à l'enrôlement seulement, par la
  fonction qui consomme le code ; `UPDATE (agreement_public_key)` et `INSERT` sur `device` retirés à `cashless_app`.
  Tests : `tests/tests_device_rights.sql` §1 et §2. OP-N63 tranché ; colonnes restantes : OP-N69 (ADR-112).
- **Limite restante (revue post-fusion de la mission 5a, SEC-2, 21/10/2026).** `enroll_device` accepte les clés,
  l'empreinte du certificat et le type d'attestation tels que l'API les donne, et croit l'auteur : la base ne prouve ni
  l'attestation ni l'auteur (même limite qu'OP-N56). La barrière est l'autorité des terminaux et le signataire des
  jetons, hors de la base (OP-N73). Renforcement décidé par le porteur : la lecture de
  `device_enrollment_code.code_hash` est retirée à `cashless_app` (correctif post-fusion de la mission 5a).
  **Fait le 22/10/2026** (`814710c`) : `SELECT` accordé colonne par colonne, sans `code_hash`, sur
  `device_enrollment_code` et aussi sur `device_enrollment_attempt` (renforcement en plus : un essai refusé d'un code
  valide en garde l'empreinte). L'API ne lisait la colonne nulle part ; test `tests/tests_device_rights.sql` §1 bis
  (liste exacte des colonnes lisibles, refus de `code_hash`). La limite sur l'auteur et les preuves reste (OP-N56).
- **Références.** ADR-102 ; OP-N42, OP-N63 ; `packages/ledger-sql/roles.sql`.

## ADR-106 — Terminal iOS : clé de signature non attestée, liée à l'instance App Attest

**Mise à jour du 19/11/2026 (mission 11a)** : OP-N64 est « côté serveur prêt, non levé » : clé App
Attest gardée à l'enrôlement, vérificateur d'assertions non branché, borne iOS gardée, vecteur réel
d'Apple exigé avant la mission 12 ; voir ADR-222. Le texte ci-dessous reste l'historique.

- **Statut** : Acceptée, 19 octobre 2026 (décision du porteur au plan de la mission 5a, OP-N64).
- **Contexte.** La mission 5a vérifie l'attestation à l'enrôlement sur Android (Key Attestation) et sur iOS (App
  Attest). Sur iOS, App Attest atteste sa propre clé (Secure Enclave) et l'intégrité de l'app, pas la clé de signature
  ECDSA P-256 que le terminal utilise pour ses requêtes, son CSR et son certificat mTLS. La spécification de la mission
  (FR-006) supposait la clé de signature prouvée dans la Secure Enclave.
- **Décision.** Limite acceptée, classée **bloque la production : non**. Le défi d'enrôlement couvre le code, le
  `serial` et les deux clés publiques : un tiers ne peut pas substituer ses clés à celles de l'instance attestée. La
  non-exportabilité de la clé de signature iOS n'est pas prouvée. Risque borné : un terminal iOS encaisse en QR
  seulement (`nfc_enabled = false`, contrainte de `device`) et ne reçoit jamais le mot de passe d'un bracelet.
- **Mission qui la réexamine.** Mission 12 (app terminal).
- **Condition de levée.** Requêtes iOS signées par assertion App Attest (ou preuve équivalente que la clé qui signe
  est dans la Secure Enclave).
- **Conséquences.** Test qui échoue si la borne s'élargit : `POST /media/auth-keys` refuse un terminal iOS. Reports
  dans `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 12).
- **Vérifiée contre le code livré (21/10/2026, WP18).** Bornes « borne iOS (OP-N64) » de
  `device-auth-matrix.spec.ts` et `media-port-swap.spec.ts`. Pour la mission 12 : `keyId` App Attest (credentialId)
  renvoyé par le port et stocké ; `iosClientDataHash` passé tel quel à `attestKey`.
- **Références.** `kitty-specs/identite-enrolement-terminaux-01M52R6H/research.md` R-06 ; décision
  `DM-01M59SD0YNWKK8R4EKT2T7THJK` ; OP-N64.

> Note du 23/11/2026 (réconciliation) : Les terminaux et les apps des utilisateurs fonctionnent sur iOS et Android ; sur iOS, pas de fonction qui exige la NFC, et pas d'enrôlement en `TOPUP_DESK` ni en `SELF_TOPUP_KIOSK` (ADR-290 K5, ADR-272 remplacée).

## ADR-107 — Terminaux : trois preuves exigées ensemble

- **Statut** : Acceptée, 19 octobre 2026 (décision du porteur au specify de la mission 5a).
- **Contexte.** SPECIFICATION §10.3 (« jeton d'appareil lié à la clé du Keystore, ou mTLS ») et `openapi.yaml` (« un
  terminal utilise l'un OU l'autre ») permettent une seule preuve. La condition de levée d'OP-N42 (ADR-88) exige le
  jeton, le mTLS et la signature de chaque requête. Contradiction signalée (§0.3).
- **Décision.** Les trois preuves sont exigées ensemble, liées au même terminal, sur toute route de terminal. Le mTLS
  est vérifié dans les processus Node, sans en-tête de répartiteur (décision du porteur au plan). Le contrat est mis
  à jour dans ce sens ; §10.3 est à aligner à la prochaine révision de la spécification.
- **Conséquences.** Renforcement de sécurité. Matrice de tests qui retire une preuve à la fois.
- **Vérifiée contre le code livré (21/10/2026, WP18).** `device-auth-matrix.spec.ts` : chaque route de terminal du
  contrat refusée pour chaque preuve absente, fausse, expirée, d'un autre terminal, rejouée ou d'une autre autorité.
- **Références.** OP-N42 ; ADR-88 ; décisions `DM-01M52R88ZPZEA0NXVSDY9PBXW5`, `DM-01M59SAEYDXFK29HMMFBTJ96KS`.

> Note du 23/11/2026 (réconciliation) : Les trois preuves sont confirmées (ADR-290 K10). Côté app : la clé de signature des requêtes peut rester dans le stockage matériel ordinaire si StrongBox est trop lente ; le banc NFC mesure ce coût (ADR-262).

## ADR-108 — Rafraîchissement d'un jeton d'appareil : grâce de 60 s pour le même terminal

- **Statut** : Acceptée, 19 octobre 2026 (décision du porteur au plan de la mission 5a, OP-N65).
- **Contexte.** Le jeton de rafraîchissement est à usage unique ; une réutilisation révoque toute la famille (vol
  présumé). Sur un réseau de festival, une réponse de rafraîchissement perdue fait réessayer le terminal avec le jeton
  déjà consommé : en mode strict, il perd sa famille et doit être ré-enrôlé en plein événement.
- **Décision.** Limite acceptée, classée **bloque la production : non**. Une seule représentation du jeton consommé,
  dans les 60 s, par le même terminal (même certificat client, preuve de possession valide) donne une nouvelle paire et
  révoque la paire émise et jamais utilisée. Tout autre cas révoque la famille. Un voleur aurait besoin du jeton, de la
  clé de signature et du certificat du terminal. La paire remplacée est celle dont le jeton de rafraîchissement n'a
  jamais été échangé ; son jeton d'appareil, s'il a déjà servi, reste valable jusqu'à son expiration (15 min)
  (précision du porteur du 21/10/2026, relecture de WP15).
- **Mission qui la réexamine.** Mission 13 (recette V1), selon les pertes réseau observées.
- **Condition de levée.** Retour au mode strict si la recette montre que la grâce ne sert pas.
- **Conséquences.** Test de borne : seconde représentation, plus de 60 s ou autre certificat → famille révoquée.
- **Vérifiée contre le code livré (21/10/2026, WP18).** « borne d'OP-N65 » (trois tests) de
  `test/integration/devices/refresh.spec.ts` ; `tests/tests_device_tokens.sql` §2.
- **Références.** `research.md` R-07 de la mission 5a ; décision `DM-01M59WNZSSTN4YP1W38GPTHMMP` ; OP-N65.

## ADR-109 — `serial` d'un terminal unique par prestataire

- **Statut** : Acceptée, 19 octobre 2026 (décision du porteur au plan de la mission 5a).
- **Contexte.** L'index `device_serial_active (serial)` du schéma de référence rend le `serial` unique entre tous les
  prestataires. Le `serial` est déclaré par le terminal, non attesté : un prestataire apprend qu'un `serial` existe
  chez un autre (refus) et peut l'occuper pour bloquer l'enrôlement d'autrui ; le calcul de `next_seq` lirait le
  compteur d'un terminal d'un autre prestataire.
- **Décision.** La migration `0022` remplace l'index par `(operator_id, serial) WHERE status <> 'REVOKED'` ;
  `next_seq` est calculé dans le prestataire. Écart au schéma de référence signalé (§0.3) ; renforcement du
  cloisonnement. Le test de référence (même prestataire) reste vert.
- **Conséquences.** Test à deux prestataires (même `serial`, deux terminaux, aucune fuite). Les clés d'opération
  `<serial>:<seq>` restent rangées par prestataire (registre d'idempotence à `operator_id`).
- **Vérifiée contre le code livré (21/10/2026, WP18).** `device-isolation.spec.ts` (« même serial chez deux
  prestataires : deux terminaux, chacun chez lui », « next_seq calculé dans son prestataire ») ; ré-enrôlement du
  même `serial` après révocation : `device-journey.spec.ts` (étape 8).
- **Références.** `sync_protocol.md` §3.1 ; `research.md` R-11 de la mission 5a ; décision
  `DM-01M59WP3HZ99VBEM3SPTQDYJSQ`.

## ADR-110 — Attestation Android : `attestationApplicationId` lu dans la liste logicielle

- **Statut** : Acceptée, 19 octobre 2026 (décision du porteur pendant l'implémentation de WP10, mission 5a, OP-N67).
- **Contexte.** R-05 lisait tous les contrôles de Key Attestation dans la liste matérielle. Le service Keystore
  d'Android écrit `attestationApplicationId` dans `softwareEnforced` : la règle stricte rendait Android inutilisable.
- **Décision.** Écart qui affaiblit le plan, accepté et borné : seul `attestationApplicationId` est lu dans
  `softwareEnforced` (la valeur matérielle prime si elle existe, et doit concorder). Tous les autres contrôles restent
  lus dans la liste matérielle. Classé **bloque la production : non**.
- **Mission qui la réexamine.** Mission 13 (recette V1), sur les appareils cibles.
- **Condition de levée.** Champ présent dans la liste matérielle des appareils cibles, ou preuve d'intégrité de l'app
  complémentaire.
- **Conséquences.** Tests de borne dans `android.spec.ts` : analyse du source (aucun autre champ lu dans
  `softwareEnforced`) ; un autre contrôle lu seulement en logiciel → refus ; valeurs différentes entre les listes →
  refus ; champ absent des deux listes → refus ; paquet ou empreinte faux → refus.
- **Références.** `research.md` R-05 de la mission 5a ; OP-N67.

## ADR-111 — Fonctions nouvelles : droits rejoués dans la transaction des migrations, droit par défaut reporté

- **Statut** : Acceptée, 20 octobre 2026 (décision du porteur pendant l'implémentation de WP07, mission 5a, OP-N68).
- **Contexte.** Le plan de WP07 retirait à `PUBLIC` le droit par défaut d'exécuter les fonctions futures. La forme par
  schéma est sans effet dans PostgreSQL ; la forme globale casse les suites pgTAP (pgTAP et fonctions `pg_temp`).
- **Décision.** `migrate.ts` applique la série de migrations et le rejeu de `roles.sql` puis `post-roles.sql` dans une
  seule transaction ; un échec du rejeu annule toute la série. Le droit par défaut global est reporté. Écart au plan
  (contrôle non tenu) accepté et borné.
- **Mission qui la lève.** Mission 7 (hors ligne), qui revoit déjà les droits de la base (OP-N57, OP-N58).
  **Levée le 04/11/2026 (WP08, constatée par WP21)** : `post-roles.sql` §8a pose le droit par
  défaut global ; `tests_execute_grants.sql` §4 est inversé (fonction créée à la main non
  exécutable par `PUBLIC`).
- **Condition de levée.** Droit par défaut global posé pour le propriétaire, suites pgTAP adaptées.
- **Conséquences.** Une fonction créée à la main hors de `migrate.ts` reste exécutable par `PUBLIC` jusqu'au rejeu :
  règle d'exploitation « aucune fonction hors migration ». Tests de borne : `tests_execute_grants.sql` §4 et
  `migrate-rights.spec.ts`.
- **Références.** OP-N68 ; WP07 de la mission 5a (`kitty-specs/identite-enrolement-terminaux-01M52R6H/`).

## ADR-112 — Colonnes d'exploitation de `device` encore écrites par l'API : levée en mission 7

- **Statut** : Acceptée, 20 octobre 2026 (décision du porteur après la relecture de WP07, mission 5a, OP-N69).
- **Contexte.** WP07 retire à `cashless_app` l'insertion dans `device` et l'écriture du statut, des clés et de
  l'empreinte du certificat. Neuf colonnes restent modifiables, dont `next_seq_floor`, `last_seen_at`, `event_id` et
  `pos_id` : défaut antérieur à la mission, que le plan de WP07 ne couvrait pas.
- **Décision.** Limite consignée, sans changement dans la mission 5a ; liste exacte des colonnes figée par un test.
- **Mission qui la lève.** Mission 7 (hors ligne), qui revoit la numérotation des terminaux dont dépend
  `next_seq_floor`.
- **Condition de levée.** Écritures par des fonctions de la base qui contrôlent la transition ; `UPDATE` directs
  retirés.
- **Conséquences.** Test de borne : `tests_device_rights.sql` §1 (liste exacte des colonnes modifiables).
  **Levée le 04/11/2026 (WP07 et WP08, constatée par WP21)** : la liste est VIDE, les écritures
  passent par `record_device_heartbeat`, `ack_offline_snapshot`, `set_device_station_name`.
- **Références.** OP-N69 ; WP07 de la mission 5a.

## ADR-113 — Routes de guichet : jeton de la personne dans `X-Staff-Authorization`

- **Statut** : Acceptée, 20 octobre 2026 (décision du porteur pendant l'implémentation de WP12, mission 5a).
- **Contexte.** Une route de guichet exige le terminal ET la personne. Le contrat déclarait `deviceToken` et
  `humanBearer` comme deux jetons Bearer : tous deux dans `Authorization`, ce qu'une requête HTTP ne peut porter. Avec
  l'identité réelle, ces routes étaient toutes refusées (401, échec fermé).
- **Décision.** Sur les seules routes de guichet, le jeton de la personne passe dans l'en-tête dédié
  `X-Staff-Authorization: Bearer <JWT>`, avec les mêmes vérifications que `humanBearer` ; le jeton d'appareil reste dans
  `Authorization`, comme sur toutes les routes de terminal. Aucune preuve n'est retirée. Schéma `staffBearer` dans
  `openapi.yaml` sur les 9 routes `@CounterAuth()` ; l'en-tête est refusé (401) sur toute autre route. Il n'est pas
  couvert par la signature R-04 : le jeton de la personne reste rejouable par un tiers qui verrait la requête, comme
  tout Bearer des routes humaines (pas de régression).
- **Alternatives écartées.** Jeton d'appareil dans un en-tête dédié partout (toutes les routes de terminal changent) ;
  routes de guichet sans jeton d'appareil (une preuve retirée).
- **Renforcement de WP12 (20/10/2026), consigné le 21/10/2026.** `DEVICE_REQUEST_AUTHORITIES` : liste des autorités
  (`host[:port]`) auxquelles un terminal adresse une requête signée ; `@authority` est signé, une requête signée pour
  une autre autorité (passerelle locale, autre déploiement) est refusée. Obligatoire en production (démarrage refusé
  sinon), port joker `host:*` refusé en production. Tests : `test/unit/config-device-authorities.spec.ts`
  (« production : obligatoire… », « production : port joker refusé »). Valeur à fixer au déploiement (mission 13).
- **Levée d'OP-N70 (21/10/2026, WP18).** `device-auth-matrix.spec.ts` sert chaque route de terminal en HTTPS réel
  et échoue si une route de terminal n'a pas de cas.
- **Références.** WP01 et WP12 de la mission 5a ; ADR-107 (trois preuves).
- **Suites (même date).** OP-N70 : les suites de la mission 4 servies en clair restent sous le faux d'identité du
  terminal ; WP18 les étend à l'identité réelle (une route par contrôleur en HTTPS, test de couverture). Borne iOS de
  `POST /media/auth-keys` : `422 DEVICE_MODE_NOT_ALLOWED` (statut de `openapi.yaml`), `device-lifecycle.md` corrigé.

> Note du 23/11/2026 (réconciliation) : Le jeton de la personne au guichet est obtenu par `createStaffSession`, qui passe par l'API ; le serveur d'identité reste le seul émetteur, lié au certificat du terminal (RFC 8705) ; cet en-tête et ses contrôles ne changent pas (ADR-286, ADR-289, ADR-290 K3).

## ADR-114 — Purges des nonces et des essais d'enrôlement exécutées par l'API publique

- **Statut** : Acceptée, 20 octobre 2026 (décision du porteur après la relecture de WP12, mission 5a).
- **Contexte.** `purge_device_request_nonces` et `purge_device_enrollment_attempts` (SECURITY DEFINER) n'étaient
  accordées à aucun rôle après WP07. Le travailleur `device-purge` qui les planifie tourne dans l'API publique ; les
  relectures de WP03 et WP07 préféraient que `cashless_app` ne les exécute pas.
- **Décision.** `EXECUTE` accordé à `cashless_app` (`post-roles.sql`, section 4a). Droit plus large pour l'API,
  accepté : chaque purge ne retire que des lignes hors de leur fenêtre, à l'heure de la base (nonces expirés depuis plus
  de la tolérance de 300 s, essais de plus de 24 h pour une limite calculée sur 1 h). `cashless_tagkeys` est refusé.
- **Alternative écartée.** Rôle et connexion de maintenance dédiés (un rôle et un réglage de déploiement de plus).
- **Conséquences.** Test de borne confié à WP18 : il échoue si une purge peut retirer une ligne encore dans sa fenêtre
  (nonce non expiré, essai de moins de 24 h). Listes figées de `tests_execute_grants.sql`.
- **Test de borne (21/10/2026, WP18).** `tests/tests_device_purge_window.sql` : sous `cashless_app` et sans
  prestataire, aucune purge ne retire un nonce encore dans sa fenêtre ni un essai de moins de 24 h. Droit plus large
  accepté, listé dans la revue des écarts de sécurité.
- **Mission de levée (21/10/2026, décision du porteur après la revue post-fusion de la mission 5a, SEC-1).** Mission 7 :
  rôle et connexion de maintenance dédiés, `EXECUTE` retiré à `cashless_app` ; fiche OP-N75.
- **Levée le 04/11/2026 (WP08 et WP10, constatée par WP21).** Rôle `cashless_maint`, processus
  `maintenance`, `EXECUTE` retiré à `cashless_app` ; `tests_device_purge_window.sql` s'exécute
  sous `cashless_maint`.
- **Références.** WP07 et WP12 de la mission 5a ; ADR-113.

## ADR-115 — Terminal révoqué : `403 DEVICE_REVOKED` à la requête suivante

- **Statut** : Acceptée, 20 octobre 2026 (décision du porteur pendant l'implémentation de WP16, mission 5a).
- **Contexte.** FR-016 et la story 5 attendent `403 DEVICE_REVOKED` à la requête suivante d'un terminal révoqué. La
  révocation révoque aussi ses familles de jetons, et `device-authentication.md` contrôlait la famille (étape 3, `401`)
  avant le statut (étape 8) : la garde de WP12 rendait `401 UNAUTHENTICATED`. Contradiction signalée par WP16.
- **Décision.** La spécification est gardée. Pour un terminal `REVOKED`, la famille n'est pas opposée à l'étape 3 ; si
  le certificat, le jeton et la signature sont valides (étapes 4 à 6), la garde rend `403 DEVICE_REVOKED` sans consommer
  de nonce ni rien écrire. Toute autre famille révoquée reste `401`.
- **Pourquoi.** L'app du terminal doit distinguer « révoqué, s'arrêter » d'une erreur d'authentification ; seul le
  détenteur des clés du terminal l'apprend. Le refus reste total dans les deux cas.
- **Conséquences.** `real-device-identity.ts` (WP12) modifié dans WP16, avec ses tests ; `media-port-swap.spec.ts`
  attend `403`. Contrat `device-authentication.md` mis à jour (étape 6 bis).
- **Références.** FR-016 ; WP12 et WP16 de la mission 5a ; ADR-107.

## ADR-116 — Idempotence : chemin concret et personne dans la clé

- **Statut** : Acceptée, 21 octobre 2026 (décision du porteur après la relecture de WP16, mission 5a). Mise en œuvre
  par WP18 de la mission 5a ; OP-N71 levé à sa fusion.
- **Contexte.** `contracts/idempotency.md` (mission 1, règle 3) calcule l'empreinte sur le **modèle** de route
  (`/v1/devices/:device_id/revoke`) et range la clé sous (prestataire, portée, clé). Même clé et même corps sur un autre
  `:id` rejouent la réponse de la première ressource : le second terminal n'est pas révoqué alors que le client croit
  l'avoir fait. Un collègue du même prestataire qui connaît la clé reçoit la réponse enregistrée, même hors de sa portée.
  Défaut antérieur à la mission 5a, présent sur toutes les routes `/:id` idempotentes ; SPECIFICATION §10.2 attend
  `IDEMPOTENCY_KEY_REUSED` pour « même clé, contenu différent ». Contradiction entre le contrat et SPECIFICATION
  signalée par la relecture de WP16.
- **Décision.** L'empreinte porte sur le chemin concret (paramètres de chemin compris, sans la chaîne de requête) au
  lieu du modèle de route : même clé sur un autre `:id` → `409 IDEMPOTENCY_KEY_REUSED` (statut de `openapi.yaml` et
  du code ; « 422 » corrigé, décision du porteur du 21/10/2026). La clé est liée à la personne
  authentifiée (ou au terminal, ou au processus) qui l'a créée : un autre appelant ne rejoue jamais une réponse qu'il
  n'a pas obtenue lui-même. La règle 3 du contrat est mise à jour dans le même lot.
- **Pourquoi.** Renforcement : supprime le rejeu sur une autre ressource et la fuite d'une réponse hors portée.
  SPECIFICATION §10.2 l'emporte sur le contrat (§0.3).
- **Conséquences.** Les lignes `api_idempotency` antérieures ne rejouent plus après le déploiement (empreinte
  différente : `IDEMPOTENCY_KEY_REUSED` sur un rejeu en vol) ; consigne de déploiement à écrire avec celle d'OP-N54.
  Tests : même clé sur deux `:id` → 409 ; même clé par deux personnes → aucune réponse de l'autre ; rejeu légitime
  inchangé.
- **Mise en œuvre (21/10/2026, WP18).** `request-hash.ts` et `idempotency.interceptor.ts` ; règle 3 du contrat de la
  mission 1 mise à jour. Tests : `admin.spec.ts` (deux tests « ADR-116 »), `transverse/idempotency.spec.ts` (chaîne de
  requête hors de l'empreinte), `unit/idempotency/request-hash.spec.ts`, `media/personalization.spec.ts`. Effet : sur
  une route de guichet, une autre personne qui reprend la même clé reçoit `409`. Consigne de déploiement commune avec
  ADR-99 (purge à T + 720 h). OP-N71 tranché.
- **Références.** SPECIFICATION §10.2 ; `contracts/idempotency.md` (mission 1) ; WP16 et WP18 de la mission 5a ;
  OP-N71 ; ADR-99 (OP-N54).

## ADR-117 — Enrôlement : audit de tous les refus, limites sans oracle

- **Statut** : Acceptée, 21 octobre 2026 (décisions du porteur après la relecture de WP14, mission 5a).
- **Contexte.** La relecture de WP14 a trouvé : (B1) l'audit `DEVICE_ENROLLMENT_REFUSED` n'était écrit qu'après un
  contrôle de code réussi, donc ni pour un code expiré, utilisé, de mauvais mode, ni pour une erreur de validation ou
  un `429` (contrat `enrollment.md` et FR-025) ; (B2) la limite par code ne valait que pour un code existant (essai
  d'un code inconnu enregistré sans empreinte) : le 11e essai rend `429` pour un code existant et `422` pour un code
  inconnu, ce qui révèle l'existence d'un code ; (N5) la limite par adresse comptait les réussites et bloquerait un
  parc de plus de 30 terminaux derrière une même adresse ; (N3) les écritures d'une route sans compte n'étaient pas
  bornées une fois la limite atteinte.
- **Décision.** (1) Un audit pour chaque refus : dans la chaîne du prestataire si le code est connu en base (même
  expiré ou utilisé), sinon dans la chaîne de la plateforme (`operator_id` NULL). (2) L'essai garde l'empreinte HMAC
  de tout code bien formé, connu ou non ; la limite de 10 par code et par heure vaut pour tous. (3) La limite de 30 par
  adresse et par heure ne compte que les refus. (4) Au-delà d'une limite, un seul essai et un seul audit
  `RATE_LIMITED` par adresse (ou par code) et par fenêtre ; les `429` suivants n'écrivent rien (décision de
  l'orchestrateur, qui borne l'amplification sans perdre la trace du franchissement).
- **Pourquoi.** (1), (2), (4) renforcent la sécurité ou la traçabilité. (3) ne l'affaiblit pas : un enrôlement réussi
  consomme un code valide émis par un administrateur ; les essais de codes restent bornés par les refus.
- **Conséquences.** Nouvelle migration (fonctions d'essai et d'audit, contrainte `known_code` retirée) avec
  `post-roles.sql` et `tests_execute_grants.sql` dans le même commit ; contrat `enrollment.md`, `data-model.md` et
  R-16 mis à jour. Tests : audit de chaque refus (connu, inconnu, validation, limite) ; 11e essai d'un code inconnu →
  `429` ; 31 enrôlements réussis depuis une adresse → aucun `429` ; une seule ligne au-delà de la limite.
- **Mise en œuvre (WP14, cycle 2).** Migration 0027 (`record_enrollment_refusal`). Limites lues avant l'étape 1 (un
  corps invalide au-delà de la limite n'écrit plus rien) ; les réussites ne comptent pas non plus dans la limite par
  code (sinon l'oracle de B2 renaîtrait). Limite non atomique (contrôle puis écriture dans deux transactions) : des
  requêtes simultanées passent toutes le contrôle ; sans effet pratique avec 60 bits d'entropie par code. Chaque refus
  d'un code inconnu prend le verrou de la chaîne d'audit de la plateforme : une limite en amont (répartiteur) reste
  utile. Non-atomicité, autre effet (relecture du cycle 2) : avec un code fuité, une rafale de K requêtes simultanées
  écrit K lignes dans la chaîne d'audit du prestataire avant que la limite ne se voie ; suite confiée à WP18.
  `cashless_app` écrit désormais dans la chaîne d'audit de la plateforme, par cette seule fonction
  (`DEVICE_ENROLLMENT_REFUSED`, sans acteur, champs bornés) : à connaître pour la vérification de cette chaîne.
- **Suites (21/10/2026, WP18, migration 0030).** (N-b) Verrous de l'adresse puis du code pris avant le contrôle,
  dans la même transaction : limites atomiques. Une rafale garde ses codes HTTP d'origine (décision du porteur) ; les
  écritures sont bornées à 10 refus et une trace, `429` dès la requête suivante. (N-c) Clé d'adresse agrégée par /64
  en IPv6 (IPv4 encapsulée ramenée à IPv4). (N-a) La trace `RATE_LIMITED` nomme la limite (`limit: code|address`).
  Tests : `tests/tests_enrollment_limits.sql`, `test/integration/devices/enrollment-limits.spec.ts` ; attentes de
  `tests_enrollment_refusal.sql` adaptées. Limite résiduelle (chaîne d'audit de la plateforme, absence de limite en
  amont) : OP-N72, mission 13 (confirmée par le porteur le 21/10/2026). Revue des écarts : `cashless_app` écrit dans la
  chaîne d'audit de la plateforme (migration 0027).
- **Références.** FR-025 ; R-16 ; WP03 et WP14 de la mission 5a ; ADR-114.

> Note du 23/11/2026 (réconciliation) : Le code d'enrôlement passe à 8 caractères (40 bits) et seul l'`ORGANIZER_ADMIN` le crée ; ces limites restent, avec deux réglages de plus (ADR-285, ADR-290 K8).

## ADR-118 — Relectures de WP15 et WP17 : configuration servie durcie en base, deux contradictions tranchées

- **Statut** : Acceptée, 21 octobre 2026 (décisions du porteur après les relectures de WP15 et WP17, mission 5a).
- **Contexte.** (1) WP17 accorde `EXECUTE` de `record_config_served(uuid, uuid)` à `cashless_app`. La fonction ne
  refuse pas un terminal `REVOKED` et ne vérifie pas que `p_config_version` appartient au prestataire du terminal
  (clé étrangère seule). Sans effet aujourd'hui (la route relit le statut sous verrou et ne passe pas ce paramètre),
  mais un `cashless_app` compromis pourrait enregistrer une configuration pour un terminal révoqué ou citer la
  `config_version` d'un autre prestataire. (2) Le DTO du rafraîchissement borne `nonce` (16-64, `[A-Za-z0-9+/=_-]`) et
  `refresh_token` (16-128, base64url) plus strictement que `openapi.yaml` (`minLength: 16` seul). (3) Le prompt T079
  et `contracts/device-lifecycle.md` (« ETag = `config_id` ») contredisent `openapi.yaml` (`config_id` = id de ligne de
  `device_config_served`).
- **Décision.** (1) Corrigé dans la mission, pas reporté : WP18 ajoute la migration `0029` (`record_config_served`
  refuse un terminal `REVOKED` et applique `assert_tenant` au prestataire de la `config_version`) et un test pgTAP
  hors de la suite de référence, `tests/tests_config_served_guard.sql` (décision du porteur du 21/10/2026 : la suite de
  `gen_tests.py` vérifie le schéma du kit seul) : terminal d'un autre prestataire, terminal révoqué, `config_version`
  d'un autre prestataire → refus, aucune ligne. (2) `openapi.yaml` s'aligne sur le DTO (`pattern`, `maxLength`) ; le code ne change pas.
  (3) `openapi.yaml` et le code font foi (§0.3) : `config_id` = `device_config_served.id` ; ETag = SHA-256 du contenu
  canonique (JCS) hors `server_time`, qui change avec le statut du terminal (un `304` ne masque pas une suspension).
  `device-lifecycle.md` est corrigé.
- **Pourquoi.** (1) et (2) renforcent la sécurité ; (3) garde le choix le plus sûr.
- **Conséquences.** Aucun point ouvert ni dette : la limite (1) est levée avant la fusion de la mission.
- **Mise en œuvre (21/10/2026, WP18).** Migration 0029 (`REVOKED` → `42501` ; `config_version` inconnue, d'un autre
  prestataire ou de niveau `PLATFORM` → `P0002` ; `FOR SHARE` ; signature inchangée). Une version `PLATFORM` est donc
  refusée : choix gardé par le porteur, à rouvrir si une mission doit servir une version plateforme. (2) fait dans
  `openapi.yaml` (avec `TAP_UNUSABLE`/`CL022` et `409 CONFLICT_STATE` déclaré pour la configuration et le battement,
  atteignable).
- **Références.** FR-018, FR-019 ; R-10, R-14 ; relectures WP15 et WP17 (cycle 1) de la mission 5a ; ADR-108, ADR-115.

## ADR-119 — Autorité des terminaux et signataire des jetons d'appareil : faux seulement jusqu'à la mission 7

**Mise à jour du 30/11/2026 (ADR-241) : levé côté code par la mission 12b-2, en attente de l'essai
réel.** Le texte ci-dessous est conservé tel quel ; la dette n'est retirée qu'après les essais
`device-ca` et `device-token-signer` et la PR relue qui ajoute ces deux services à
`PRODUCTION_ENABLED_SERVICES`.

- **Statut** : Acceptée, 21 octobre 2026 (décision du porteur après la relecture de WP18, mission 5a, OP-N73). Dette
  nommée (règle 3 de `CLAUDE.md`) ; **bloque la production**.
- **Contexte.** La mission 5a place l'autorité des terminaux (`DeviceCaPort`) et le signataire des jetons d'appareil
  (`TokenSignerPort`) derrière des ports, avec des faux refusés en production (contrainte C-004 : pas d'adaptateur AWS
  avant la région, OP-N11). La levée d'OP-N42 ne couvre que la vérification des trois preuves : les clés qui émettent
  certificats et jetons ne sont pas encore réelles.
- **Décision.** Dette consignée, levée par la **mission 7** (hors ligne), avec OP-N41 : premier vrai KMS, adaptateurs
  écrits ensemble une fois la région arrêtée.
- **Condition de levée.** Adaptateurs réels des deux ports, clés hors du code et de l'environnement (SPEC §13.2) ;
  garde de production levée pour ces deux ports seulement.
- **Conséquences.** Tests qui échouent si la limite s'élargit : `device-latency.spec.ts` (démarrage refusé avec le
  faux de l'autorité seul, puis du signataire seul), `production-guard.spec.ts`. Reports dans `PROMPTS-A-ENVOYER.md`
  et `PRD.md` (mission 7).
- **Références.** OP-N73 ; OP-N41, OP-N42 ; ADR-88, ADR-107 ; C-004 de la mission 5a.

## ADR-120 — Enrôlement sur un événement clos : écart consigné jusqu'à la mission 5b

- **Statut** : **Levée le 26 octobre 2026 par la mission 5b** (migration `0035_enrollment_event_state.sql`, lot WP06 ;
  `tests_enrollment_event_state.sql` ; vérifiée par le lot WP14). Acceptée, 21 octobre 2026 (décision du porteur après la revue post-fusion de la mission 5a, DRIFT-1,
  OP-N74). Dette nommée (règle 3 de `CLAUDE.md`).
- **Contexte.** La spécification de la mission 5a exige le refus d'un enrôlement dont le code vise un événement clos ou
  annulé, ou un point de vente supprimé depuis l'émission. Les fonctions de la migration 0022 ne lisent pas ces états ;
  aucun lot ni test ne portait ce cas.
- **Décision.** Écart consigné, non corrigé dans la mission 5a ; classé **bloque la production : non** (le terminal
  n'encaisse rien avant la mission 5b). **Mission qui le lève : mission 5b** (paiement en ligne), qui fixe aussi quels
  états de clôture bloquent l'enrôlement (`event_status` n'a pas d'état « annulé »).
- **Condition de levée.** Refus dans `create_device_enrollment_code` et `enroll_device` ; test pgTAP par refus, aucune
  ligne écrite.
- **Conséquences.** Aucun test ne fige ce manque (contrôle absent). Reports dans `PROMPTS-A-ENVOYER.md` et `PRD.md`
  (mission 5b).
- **Références.** OP-N74 ; spécification de la mission 5a (cas limites) ; `packages/ledger-sql/migrations/0022_device_enrollment.sql`.

## ADR-121 — PIN des vendeurs : vérification dans l'API, limite acceptée jusqu'à la mission 11

**Mise à jour du 19/11/2026 (mission 11a)** : OP-N76 est levé par la mission 11a : processus
`vendor-pin` séparé, seul détenteur de `VENDOR_PIN_SECRET` ; reste le PIN en transit (OP-N151) ;
voir ADR-217. Le texte ci-dessous reste l'historique.

- **Statut** : Acceptée, 22 octobre 2026 (décision du porteur au plan de la mission 5b,
  `DM-01M5HRNFEFWDG47YEGE5N3C3GN`, passe contradictoire A15). Dette nommée (règle 3 de `CLAUDE.md`).
- **Contexte.** S2 impose argon2id ; PostgreSQL ne le calcule pas. Le PIN est vérifié dans l'API (décision du porteur
  du 22/10/2026 : serveur, jamais le terminal), avec un secret hors base (`VENDOR_PIN_SECRET`).
- **Décision.** « Compter d'abord » : la base compte l'essai et rend l'empreinte (`begin_vendor_pin_check`), l'API
  vérifie, la base ouvre la session (`open_vendor_session`) en revérifiant l'éligibilité. La base croit l'API sur le
  résultat de la vérification. **Bloque la production : non** (même classe qu'OP-N56 : une connexion de l'API
  compromise écrit déjà des ventes). **Mission qui la lève : mission 11**, avec OP-N56.
- **Condition de levée.** Processus séparé, seul détenteur du secret et d'un rôle de base qui seul exécute ces deux
  fonctions ; ou preuve infalsifiable par l'API.
- **Conséquences.** Tests de borne : liste figée des droits, aucune session sans essai compté, audit de chaque
  ouverture. Reports dans `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 11).
- **Précision (revue post-fusion, 27/10/2026).** « Compter d'abord » compte l'essai avant de connaître son
  résultat : au 5e essai, le vendeur est bloqué même si ce 5e PIN est juste (4 PIN faux puis le bon bloquent). C'est
  plus strict que la lettre de FR-004 (« bloqué après 5 PIN faux ») ; renforcement voulu, qui ne laisse aucune
  fenêtre entre la vérification et le comptage. Coût : disponibilité (déblocage par le commerçant). Preuves :
  `0031_vendors.sql` (`begin_vendor_pin_check`), `tests_vendors.sql`, `contracts/vendors.md`.
- **Références.** OP-N76, OP-N56 ; `kitty-specs/terminaux-paiement-en-ligne-01M52QB9/contracts/vendors.md`.

> Note du 23/11/2026 (réconciliation) : La session de vendeur reste ouverte en ligne par le serveur (ADR-290 K1). S'y ajoutent : déverrouillage hors ligne d'une session déjà ouverte par empreinte de session (ADR-278), déblocage sans changer le PIN (`unlockVendor`, ADR-279), PIN tiré ou choisi et habilitation par point de vente (ADR-277).

## ADR-122 — Annulation au back-office : `SALE_REVERSAL` demandable par un `SUPERVISOR` ou un `ORGANIZER_ADMIN`

- **Statut** : Acceptée, 22 octobre 2026 (décision du porteur aux tâches de la mission 5b, constat I6 de
  `analysis-report.md`). Écart à la spécification qui élargit un droit, accepté (règle 3 de `CLAUDE.md`).
- **Contexte.** FR-017 réserve l'annulation hors fenêtre, ou d'une vente d'un autre vendeur, au `SUPERVISOR` de
  l'événement. Le contrat (`openapi.yaml`, action `SALE_REVERSAL`) permet aussi à un `ORGANIZER_ADMIN` de la demander.
  Le contrat prime (SPECIFICATION §0.3), mais il donne un droit plus large que la spécification.
- **Décision.** On suit le contrat : la demande peut venir d'un `SUPERVISOR` ou d'un `ORGANIZER_ADMIN` de l'événement
  de la vente ; elle n'est exécutée qu'à l'approbation d'une seconde personne distincte (source `BACKOFFICE`).
  L'annulation au terminal par jeton sur place reste réservée au `SUPERVISOR`. **Bloque la production : non.**
- **Condition de bornage.** Test (WP12) qui échoue si un autre rôle peut demander `SALE_REVERSAL`, si la portée sort
  de l'événement de la vente, ou si une seule personne suffit.
- **Conséquences.** `requiredRole` du registre des actions devient une liste (retouche d'une ligne dans
  `approval.service.ts`). FR-017 est à compléter dans `spec.md` à la clôture de la mission.
- **Références.** FR-017 ; `kitty-specs/terminaux-paiement-en-ligne-01M52QB9/tasks/WP12-annulation.md`.

## ADR-123 — Codes de refus de l'annulation et du QR client : le contrat existant est gardé

- **Statut** : Acceptée, 23 octobre 2026 (décision du porteur pendant la mission 5b, contradictions §0.3 signalées par
  WP01). Sans effet de sécurité : le refus a lieu dans tous les cas.
- **Contexte.** Le contrat avait déjà `REVERSAL_NOT_ALLOWED` en 422, `REVERSAL_WINDOW_EXPIRED` en 409 et
  `QR_TOKEN_INVALID` en 422 pour le QR client. Le plan de la 5b (data-model, `contracts/payments.md`,
  `contracts/qr-payments.md`) disait `CL036` → 403 pour tout refus d'annulation, fenêtre comprise, et
  `409 PAYMENT_REQUEST_NOT_PENDING` pour un QR client refusé.
- **Décision.** Annulation : `CL036` → `422 REVERSAL_NOT_ALLOWED` (autre vendeur, autre terminal, vente non
  `PURCHASE`…) ; nouveau `CL040` → `409 REVERSAL_WINDOW_EXPIRED`, levé **seulement après** les contrôles du terminal et
  du vendeur, pour qu'un autre vendeur n'apprenne pas l'âge d'une vente. QR client présenté par `POST /payments` :
  tout refus de `lock_customer_qr_token` (`CL037` en base) est traduit en `422 QR_TOKEN_INVALID`, réponse unique pour
  inconnu, expiré, déjà utilisé, autre événement ou portefeuille non actif. Les demandes de QR commerçant gardent
  `409 PAYMENT_REQUEST_NOT_PENDING`.
- **Conditions de bornage.** Tests de WP04 (ordre : autre vendeur hors fenêtre → `CL036`, jamais `CL040`), WP12
  (statuts HTTP) et WP13 (réponse unique `422` du QR client, aucun corps différent selon la cause).
- **Références.** `kitty-specs/terminaux-paiement-en-ligne-01M52QB9/tasks/WP04-…`, `WP08-…`, `WP12-…`, `WP13-…`.

## ADR-124 — Idempotence : un refus non définitif (`DEBIT_AUTHORITY_*`) relâche la clé, sur toutes les routes

- **Statut** : Acceptée, 23 octobre 2026 (décision du porteur après la relecture de WP08 de la mission 5b, constat 1).
  Sans effet de sécurité : rien n'est écrit lors de ces refus.
- **Contexte.** La passe contradictoire du plan de la 5b (A14, `research.md`) a décidé de ne plus enregistrer les 409
  non définitifs. WP08 l'applique dans l'intercepteur commun : la décision vaut donc aussi pour les routes existantes
  (activation, caution, libération, confirmation au guichet), où SPECIFICATION §10.2 prévoyait jusque-là d'enregistrer
  le refus et de le rejouer à l'identique.
- **Décision.** `DEBIT_AUTHORITY_EDGE` et `DEBIT_AUTHORITY_MOVING` sont des refus transitoires : la clé est relâchée,
  rien n'est enregistré, et un nouvel essai avec la même clé s'exécute (il peut réussir quand l'autorité est revenue au
  central). Liste fermée. Tout autre refus 4xx reste enregistré et rejoué. SPECIFICATION §10.2 est mise à jour.
- **Conditions de bornage.** `apps/api/test/unit/device-route/device-key.spec.ts` (la liste `NON_FINAL_CODES` est
  exactement ces deux codes ; un ajout fait échouer le test). Ces refus sont levés dans la transaction métier, annulée.
- **Références.** `apps/api/src/idempotency/idempotency.interceptor.ts`, `device-key.ts` ;
  `kitty-specs/terminaux-paiement-en-ligne-01M52QB9/tasks/WP08-…/review-cycle-1.md`.

## ADR-125 — Secrets de l'API exigés par tous les processus : exposition acceptée jusqu'à la mission 13

- **Statut** : Acceptée, 23 octobre 2026 (décision du porteur après la relecture de WP08 de la mission 5b, constat 2 ;
  défaut antérieur à la mission). Affaiblissement résiduel consigné : OP-N77.
- **Contexte.** `loadConfig` est commun à tous les processus (`bootstrap.ts`). En production, `IDEMPOTENCY_HMAC_KEY`,
  `ENROLLMENT_CODE_HMAC_KEY` et, depuis WP08, `VENDOR_PIN_SECRET` sont obligatoires aussi dans l'environnement des
  processus des clés, d'administration des clés et de personnalisation, qui ne s'en servent pas.
- **Décision.** On garde ce schéma dans la mission 5b ; lecture des secrets par processus (chacun n'exige et ne reçoit
  que les siens) dans la mission 13 (recette V1), proposée par l'agent.
- **Conditions de bornage.** `apps/api/test/unit/config.spec.ts` (liste des secrets obligatoires en production, secrets
  distincts deux à deux, démarrage refusé sans eux) ; aucun nouveau secret ne s'ajoute à `loadConfig` sans entrée ici.
- **Secrets ajoutés depuis.** `VENDOR_PIN_IDEMPOTENCY_SECRET` (26/10/2026, ADR-126, WP09 cycle 3) : même schéma,
  même levée à la mission 13.
- **Références.** `apps/api/src/config/config.ts` ; OP-N77.

## ADR-126 — Idempotence : un PIN n'entre dans l'empreinte de la requête que sous un dérivé argon2

- **Statut** : Acceptée, 26 octobre 2026 (décision du porteur après la relecture de WP09 de la mission 5b, question 2).
  Renforcement : aucun point ouvert.
- **Contexte.** L'empreinte `api_idempotency.request_hash` (HMAC-SHA256 du corps, clé `IDEMPOTENCY_HMAC_KEY`) est
  gardée 30 jours. Les corps qui portent un PIN de vendeur (ouverture de session au terminal, création et changement
  de PIN au back-office) y entraient en clair : avec la base et la clé HMAC volées, un PIN à 6 chiffres se retrouve en
  10^6 calculs HMAC, contre 10^6 calculs argon2 pour `vendor.pin_hash`. Retirer le PIN de l'empreinte ne convient pas :
  la même clé avec un autre PIN rejouerait la réponse d'un succès.
- **Décision.** Avant le calcul de l'empreinte, le PIN est remplacé par un dérivé argon2 déterministe (même socle et
  mêmes paramètres que WP08, sel tiré de la clé d'idempotence et de la portée) : le rejeu reste lié au PIN, la force
  brute hors ligne redevient aussi coûteuse que sur `pin_hash`.
- **Conditions de bornage.** Test qui échoue si un corps portant un PIN produit une empreinte calculable sans argon2
  (empreinte différente du HMAC du corps en clair) ; test qu'une même clé avec un autre PIN est refusée (`409`), jamais
  rejouée.
- **Complément du 26/10/2026** (décision du porteur après la relecture de WP09 cycle 2, constats 1 à 3 ; renforcements) :
  - **Secret distinct.** Le dérivé se calcule sous un secret propre, `VENDOR_PIN_IDEMPOTENCY_SECRET` (mêmes règles
    que `VENDOR_PIN_SECRET` : 32 octets au moins, exigé en production, secret de test refusé, distinct de tous les
    autres secrets), et non sous `VENDOR_PIN_SECRET`. Sa rotation invalide seulement les empreintes d'idempotence en
    vol (une requête rejouée avec la même clé reçoit `409 IDEMPOTENCY_KEY_REUSED`) ; celle de `VENDOR_PIN_SECRET`
    n'y touche plus. Ajouté à la liste d'ADR-125 (OP-N77).
  - **Verrou avant le dérivé.** À l'ouverture de session, le verrou « un essai de PIN à la fois par terminal » est
    pris avant tout calcul argon2 (dérivé compris) et tenu jusqu'à la fin de la requête : un essai concurrent reçoit
    `429` sans payer d'argon2.
  - **Bornage ajouté.** Le test « empreinte ≠ HMAC du corps en clair » couvre les trois routes (création de vendeur
    comprise) et compare l'empreinte stockée au HMAC du corps dérivé (égalité) ; un test prouve qu'un essai refusé
    en `429` ne calcule aucun argon2 ; un test prouve que le dérivé ne dépend pas de `VENDOR_PIN_SECRET`.
- **Références.** WP09 cycles 2 et 3 (`apps/api/src/vendors/`, `apps/api/src/idempotency/`,
  `apps/api/src/vendor-pin/`, `apps/api/src/config/config.ts`) ; relectures WP09 cycles 1 et 2.

## ADR-127 — Mission 5b : purge des essais de PIN et clé de session de vendeur reportées

**Mise à jour du 18/11/2026 (mission 11a)** : OP-N79 est levé par la mission 11a (clé étrangère
`sale_attribution_session_vendor_fk`, ADR-216) ; la clé de session et la purge des essais restent
décrites ci-dessous ; l'ouverture de session passe par le processus `vendor-pin` (ADR-217).

- **Statut** : Acceptée, 26 octobre 2026 (décisions du porteur sur deux questions de la relecture de WP07 de la
  mission 5b). Points ouverts : OP-N78, OP-N79.
- **Contexte.** La relecture des droits de la base (WP07) a relevé deux suites possibles : `vendor_pin_check` n'a pas
  de purge ; `vendor_id` pourrait entrer dans la clé composite de `vendor_session` pour qu'une vente ne puisse être
  attribuée qu'au vendeur de sa session.
- **Décision.** Purge : point ouvert, levée à la mission 13 (recette V1). Clé composite : durcissement reporté (point
  ouvert, levée proposée à la mission 11 avec OP-N76) ; la migration 0033 n'est pas retouchée dans la mission 5b.
- **Conditions de bornage.** OP-N79 : `tests_payment_rights.sql` (aucun `INSERT`/`UPDATE` de `cashless_app` sur
  `sale_attribution`), seule barrière d'ici la levée. OP-N78 : aucune donnée secrète dans `vendor_pin_check`.
- **Références.** `packages/ledger-sql/migrations/0031_vendors.sql`, `0033_payments.sql` ; relecture WP07
  (`docs/passation-5b/rapports/WP07-review-cycle-1.md`).

## ADR-128 — Paiement en ligne (mission 5b, WP11) : solde rendu, époque dans le refus, corps non rangé, empreinte du contenu

- **Statut** : Acceptée, 26 octobre 2026 (décisions du porteur sur les points soumis par l'implémenteur de WP11).
  Sans affaiblissement de sécurité ; aucun point ouvert.
- **Décisions.**
  - **Solde rendu au terminal pour un paiement par QR client** : le contrat est gardé (`wallet_id`, `balance_after`
    dans la réponse ; `available_balance` dans `INSUFFICIENT_FUNDS`). Le festivalier présente lui-même son QR et
    paie en présence du commerçant, comme avec un bracelet.
  - **`409 STALE_AUTHORITY_EPOCH`** : l'extension `authority_epoch` (époque courante, entier) est ajoutée au contrat
    (`openapi.yaml`, types régénérés), au lieu d'un champ hors contrat.
  - **Corps de paiement qui n'est pas un objet JSON** : `400`, rien au registre des numéros du terminal (aucun
    contenu calculable) ; le numéro reste un trou, vu par le contrôle des trous de la mission 7.
  - **`content_sha256` du registre des numéros** : SHA-256 de la forme canonique RFC 8785 de `{seq (nombre),
    type: "PURCHASE", occurred_at (chaîne reçue), amount, currency, tap (objet reçu), lines (tableau reçu)}`, champs
    absents omis ; jamais `tap_id`, `customer_qr_token`, `vendor_session_id` ni un champ d'état. Limite : un `seq`
    au-delà de 2^53 n'est pas exact en nombre JSON. Forme à reprendre telle quelle par la mission 7 (lots hors ligne).
- **Conditions de bornage.** Vecteurs fixes de `apps/api/test/unit/payments/device-seq-registry.spec.ts` (calculés
  hors du code) ; réponses contrôlées contre `openapi.yaml` (`contractViolations`).
- **Références.** WP11 (`apps/api/src/payments/`), compte rendu `docs/passation-5b/rapports/WP11-implementation.md`.

## ADR-129 — Annulation au back-office (mission 5b, WP12) : `reversePayment` d'une personne crée la demande `SALE_REVERSAL`

- **Statut** : Acceptée, 26 octobre 2026 (décision du porteur sur la contradiction signalée par l'implémenteur de
  WP12). Sans affaiblissement de sécurité (deux personnes distinctes restent exigées) ; aucun point ouvert.
- **Contexte.** L'arbitrage de l'orchestrateur du 22/10 (prompt WP12) voulait `403 APPROVAL_REQUIRED` pour un appelant
  personne sur `reversePayment`, le back-office passant par une route générique `createApprovalRequest` qui n'existe
  pas. Le contrat (`openapi.yaml`, prioritaire selon SPECIFICATION §0.3) annonce `202` avec création de la demande.
- **Décision.** Le contrat est suivi : un `SUPERVISOR` ou un `ORGANIZER_ADMIN` de l'événement de la vente (ADR-122)
  appelle `reversePayment` ; l'API crée la demande `SALE_REVERSAL` (source `BACKOFFICE`) et répond `202`, sans écriture
  au grand livre ; une seconde personne distincte l'approuve (`approveApprovalRequest`), ce qui exécute l'annulation.
  L'arbitrage du 22/10 (403) est retiré.
- **Conditions de bornage.** Tests de WP12 : aucun autre rôle, portée de l'événement de la vente, demandeur ≠
  approbateur, aucune ligne de grand livre avant l'approbation, réponse `202` conforme au contrat.
- **Références.** `apps/api/src/reversals/`, compte rendu `docs/passation-5b/rapports/WP12-implementation.md`.

## ADR-130 — Ouverture de session de vendeur : dimensionnement du pool du verrou d'essai non mesuré (OP-N80)

- **Statut** : Acceptée, 26 octobre 2026 (décision du porteur sur la proposition du lot WP14 de la mission 5b, report de
  la relecture WP09 cycle 3). Dette nommée (règle 3 de `CLAUDE.md`) ; sans affaiblissement de sécurité (disponibilité).
- **Contexte.** `SessionLock` tient une connexion de son pool dédié pendant toute l'ouverture de session, vérification
  argon2 comprise. Au-delà de `poolSize` ouvertures simultanées, `pool.connect` attend 10 s puis la requête échoue en `500`.
- **Décision.** Pas de changement de code dans la mission 5b : le comportement n'a pas été mesuré en charge. **Mission qui
  le lève : mission 13** (recette V1).
- **Condition de levée.** Mesure en charge (tous les terminaux d'un événement ouvrent ensemble), puis taille du pool
  ajustée ou refus `429` immédiat à la saturation, avec un test qui échoue si la saturation rend un `500`.
- **Conséquences.** Aucun droit élargi ; aucune écriture partielle (rien n'est consommé avant le verrou). Report dans
  `PROMPTS-A-ENVOYER.md` (mission 13) et `PRD.md`.
- **Références.** OP-N80 ; `apps/api/src/vendor-pin/` (`SessionLock`) ; `kitty-specs/terminaux-paiement-en-ligne-01M52QB9/`.

## ADR-131 — Mission 6 : adaptateurs PSP réels et coffre des secrets reportés (OP-N81)

- **Statut** : Acceptée, 27 octobre 2026 (décision du porteur à la spécification de la mission 6,
  `recharges-caisses-psp-01M5YEBA`). Faux gardés plus longtemps que prévu (règles 1 et 3 de `CLAUDE.md`).
- **Contexte.** ADR-70 prévoit quatre adaptateurs PSP derrière un même port et des secrets dans AWS Secrets Manager.
  Aucun accès de test n'existe (action 11) ; écrire des adaptateurs non éprouvés expose la vérification de signature,
  seule preuve d'un crédit.
- **Décision.** La mission 6 livre les ports `PspAdapter` et `PspSecretStore`, un faux par fournisseur et un faux
  coffre, tous refusés au démarrage en production. Adaptateurs réels et coffre AWS : mission dédiée, dès les accès de
  test obtenus. **Bloque la production : oui pour les recharges en ligne** (non servies) ; espèces non concernées.
- **Condition de levée.** OP-N81. **Mise à jour du 27/11/2026 (mission 12b-1, ADR-237) :** Wave, PayDunya, Stripe et le coffre AWS des secrets des PSP sont écrits (« 12b-1 »), en attente de l'essai réel ; Orange Money et les fournisseurs non décidés restent à la mission 12b.
- **Conséquences.** Test de borne : `production-guard.spec.ts`. Reports dans `PROMPTS-A-ENVOYER.md` (mission
  « Adaptateurs PSP réels ») et `PRD.md`.
- **Références.** OP-N81, ADR-70, ADR-125 ; `kitty-specs/recharges-caisses-psp-01M5YEBA/research.md` R-08, R-09, R-17.

## ADR-132 — Mission 6 : contrôle des caisses renforcé

- **Statut** : Acceptée, 27 octobre 2026 (plan de la mission 6). Renforcements faits puis consignés (règle 1).
- **Décision.** (1) Une caisse par terminal `TOPUP_DESK` (`A-CAISSE-<série>`), créée par la base à la première session ;
  le `cash_account_id` du contrat devient facultatif. (2) La base refuse toute écriture sur un compte `CASH_DESK`
  sans session ouverte (déclencheur). (3) Comptage à l'aveugle ; fermeture par un `SUPERVISOR` autre que l'auteur du
  dernier comptage. (4) Ouverture et comptage exigent l'identité du terminal et le jeton de la personne (le contrat
  ne demandait que le jeton de la personne). (5) Recharge espèces en ligne refusée au-delà du plafond ; découpage
  vers `L-ESP-A-RENDRE` réservé au hors ligne, avec son anomalie (correction d'un défaut du moteur).
- **Références.** OP-N49 (levé), ADR-63, ADR-89, ADR-113 ; research R-01 à R-05.

## ADR-133 — Frais PSP par configuration ; compléments de la liste des anomalies et des actions

- **Statut** : Acceptée, 27 octobre 2026 (plan de la mission 6).
- **Décision.** (1) Les taux PSP sont des `fee_rule` de portée `PSP_CONFIGURATION` (§11.1) ; la convention provisoire
  d'ADR-82 §3 (`EVENT` + `PSP:<canal>`) est retirée. (2) Nouveau type d'anomalie `PSP_TOPUP_NOT_CREDITED` (paiement
  réussi non crédité hors plafond : 3-D Secure, grand livre fermé). Un succès notifié après une annulation confirmée
  est crédité s'il est recevable (R-20 ; décision du porteur du 29/10/2026). (3) Nouvelles actions
  d'approbation `WALLET_UNBLOCK` (déblocage après contestation) et `CASH_DEPOSIT` (dépôt en banque), à deux.
  (4) `A-PSP-*` négatif permis, conformément à ADR-77 (contradiction avec SPECIFICATION §5.2 signalée).
- **Références.** ADR-77, ADR-82 ; research R-11, R-13 à R-15.

## ADR-134 — Mission 6 : le blocage par contestation ne lève jamais un blocage qui a une autre cause (OP-N83)

- **Statut** : Acceptée, 29 octobre 2026. Renforcement fait puis consigné (règle 1). Correction du texte du
  29/10/2026 (cycle 1) qui attribuait au porteur une limite qu'il n'avait pas validée : le porteur a décidé de la
  corriger (cycle 2).
- **Contexte.** `block_wallet_after_chargeback` (0038) posait le marqueur `psp_chargeback.wallet_blocked` sur un
  portefeuille déjà `BLOCKED` pour une autre cause ; `unblock_wallet` (deux `ORGANIZER_ADMIN`) pouvait alors le
  remettre `ACTIVE`. Relevé par la relecture de WP13.
- **Décision.** (1) `0039` : marqueur posé seulement si le portefeuille était `ACTIVE` ou déjà bloqué par une autre
  contestation non levée (cas « autre cause PUIS contestation »). (2) `0042` : `wallet.other_block`, tenu par le
  déclencheur `wallet_block_cause_guard` (toute écriture de `BLOCKED` sans l'origine « contestation » le pose, le retour
  à `ACTIVE` l'efface) ; `unblock_wallet` refuse (CL029) si `other_block` ; la contestation ne marque pas un
  portefeuille ainsi bloqué. Couvre « contestation PUIS perte » sans que les futurs chemins de blocage changent.
  Une migration nouvelle à chaque fois : `ops.schema_migrations` vérifie la somme de contrôle de chaque migration.
- **Risque restant.** Un futur chemin de blocage qui annoncerait l'origine « contestation » (variable locale
  `app.wallet_block_origin`) ou qui écrirait `ACTIVE` lèverait la cause ; seule `block_wallet_after_chargeback` doit
  annoncer l'origine. `cashless_app` n'écrit pas `other_block`.
- **Tests.** `tests_psp_topups.sql` (perte puis contestation ; contestation puis perte ; cause tierce puis deux
  contestations ; mutation du déclencheur : 4 échecs), `wallet-unblock.spec.ts`, `chargeback.spec.ts`. **À faire relire
  par une personne** : `block_wallet_after_chargeback`, `unblock_wallet`, `wallet_block_cause_guard` (0038, 0039, 0042).
- **Références.** OP-N83, ADR-133 ; `docs/passation-6/REPRISE.md`.

## ADR-135 — Mission 6 : compléments consignés à la fin de la mission (WP14)

- **Statut** : Acceptée, 29 octobre 2026 (vérification de la consignation, T073).
- **Décisions du porteur déjà prises, portées ici.** (1) 27/10/2026 : les comptes `A-PSP-*` sont créés par
  `open_psp_accounts` (`SECURITY DEFINER`, comptes PSP seulement, jamais exécutable par `cashless_app`) ;
  `open_event_ledger` est inchangée ; `0037` est à faire relire par une personne. (2) 29/10/2026 : garde d'idempotence
  (RISK-2) **sans exception** : `initiatePspTopup` et `cancelPspTopup` enchaînent leurs temps courts et l'appel au PSP
  hors de l'`IdempotentTx` (jamais d'appel réseau sous transaction) et la DERNIÈRE transaction (référence du PSP, ou
  annulation) est l'`IdempotentTx` de la route ; le contrôleur n'injecte plus `TenantTx`
  (`test/unit/idempotency-guard.spec.ts`). (3) 29/10/2026 : `LATE_CHARGEBACK` demandée par `ORGANIZER_ADMIN` ou
  `OPERATOR_ADMIN` (confirmé) ; `WALLET_UNBLOCK` par `ORGANIZER_ADMIN` seul.
- **Renforcements faits puis consignés.** La vue `CASHIER` d'une session masque `cash_diff_anomaly_id` (l'existence
  d'une anomalie d'écart révélerait le théorique, comptage à l'aveugle, ADR-132) ; `counted_at` du corps de comptage
  est validé mais non retenu (l'heure écrite est celle de la base). Une contestation introuvable après 24 h ouvre
  `PSP_MISMATCH` (clé d'audit `psp_dispute:<configuration>:<contestation>`, comme WP13).
- **Écart levé en cycle 2 (décision du porteur du 29/10/2026).** OP-N84 : `take_deposit`, `refund_deposit` et
  `refund_cash_due` ne sont plus accordées à `cashless_app` (`post-roles.sql`) ; le moteur passe par les variantes de
  session et par `take_deposit_from_balance` / `refund_deposit_from_balance` (0041, sans paramètre de compte) ; le moteur
  refuse un compte désigné par la commande ; test `[A8-DETTE]` inversé. Interblocage fermeture / recharges espèces
  (NFR-008) : `0040`, `begin_cash_close` verrouille le terminal (FOR NO KEY UPDATE) avant la session et le solde.
- **Écart gardé, soumis au porteur.** OP-N85 (reprise de la caution due après un arrêt entre COMMIT et `afterCommit`).
- **Contradiction signalée (§0.3).** `WALLET_BLOCKED` reste `422` (`CL039`, tests exécutables) alors que
  `contracts/psp.md` écrit `409` ; non corrigé (le test prime sur le contrat).
- **Références.** OP-N84, OP-N85, ADR-131 à ADR-134 ; `kitty-specs/recharges-caisses-psp-01M5YEBA/`.

## ADR-136 — Mission 6 : droits de `cashless_app` et garde des espèces consignés comme dette (OP-N86, OP-N87)

- **Statut** : Acceptée, 29 octobre 2026 (décision du porteur après la revue post-fusion de la mission 6).
- **Contexte.** La revue a relevé (1) que `psp_poll_candidates(int)` et `psp_events_to_retry(int)` (0038) voient les
  recharges et notifications de tous les prestataires et sont exécutables par `cashless_app` (donc par le processus
  public), que le `psp-poller` tourne sous `cashless_app` sans rôle dédié et que `cashless_app` garde un INSERT direct
  sur `anomaly` (5 sites de la mission 6) ; (2) que `posting_cash_desk_guard` (0036) ne vaut que si le propriétaire de
  la fonction contourne la RLS forcée de `cash_desk` (sinon `IF NOT FOUND THEN RETURN NEW` laisse passer sans bruit).
- **Décision du porteur (29/10/2026).** Consigner les deux comme dette, sans changer le code applicatif ni les
  migrations.
- **Risque.** (1) Une connexion `cashless_app` compromise lit les données de tous les prestataires et écrit des
  anomalies arbitraires. (2) Écriture en espèces sans session si le propriétaire de la fonction est soumis à la RLS.
- **Mission de levée.** Mission 13.
- **Condition de levée.** (1) Rôle dédié au `psp-poller`, retrait des deux fonctions et de l'INSERT sur `anomaly` à
  `cashless_app` au profit d'une fonction de la base. (2) Rôle propriétaire vérifié au déploiement, ou garde qui refuse
  si la recherche est impossible.
- **Tests de borne** (`tests_cash_psp_rights.sql`, écrit à la main) : liste exacte des rôles `cashless_*` qui exécutent
  les deux fonctions ; liste exacte de ceux qui ont INSERT sur `anomaly` ; le propriétaire de
  `posting_cash_desk_guard()` est `rolsuper` ou `rolbypassrls`. Le rôle du module `psp-poller` n'a pas de test
  propre (aucun test existant, non obligatoire) : le test de la liste EXECUTE borne l'exposition.
- **Références.** OP-N86, OP-N87 ; constats 1 et 2 de `docs/passation-6/rapports/mission-review-6.md` ; ADR-131,
  ADR-135. Fichiers à faire relire par une personne : `0036`, `0038`, `post-roles.sql`.

## ADR-137 — Mission 7 : décisions du plan du hors ligne

- **Statut** : Acceptée, 30 octobre 2026 (plan de la mission `hors-ligne-snapshots-lots-01M645RN` ; décisions du
  porteur des 29 et 30/10/2026 ; propositions de l'agent égales ou plus strictes que les sources).
- **Recharge espèces hors ligne retirée (porteur, DM `01M663D0XP43K575Q78DSSQ1MB`).** `cash_topup_offline` interdit en
  base ; un `TOPUP_CASH` porté par un lot est rejeté seul (`OFFLINE_NOT_ALLOWED`, `NON_COMPLIANT_OPERATION` portant le
  montant) ; garde de caisse (ADR-132) inchangée. Contredit `sync_protocol.md` §5.4, §7.5, §8, §11 cas 22 et 39 et
  SPECIFICATION §9, à mettre en accord. Remplace les décisions du 29/10 sur la session couvrante.
- **Exposition (porteur, DM `01M66316M7AK30QY27GQ67P7ME`).** Ventes du terminal non acquittées, un acquittement de
  moins de 120 s compté ; heures de référence bornées par le serveur (`received_at` du lot, `completed_at`).
- **Snapshots.** Deux processus et rôles (porteur, DM `01M664RXTFR2Q90H3M0A190C20`) : `snapshot-content`
  (`DecryptPort` + `DataKeyPort`) prépare un brouillon non signé, `snapshot-signer` (`SignPort` seul) vérifie, signe et
  publie ; l'API publique n'a aucun port de clé. Une version signée par pas (`FULL` ou `DELTA` de la version
  précédente, contrainte `UNIQUE (ledger_id, version)` du schéma), version calculée par la base (lève OP-N57) ;
  dernier `FULL` servi au-delà de 5 pas ; version de maintien à `valid_until/3`. Clé de contenu par version enveloppée
  par terminal `ACTIVE` (construction `sealForRecipient` du kit, `A256GCM` au lieu de `A256KW` au contrat) ;
  `pwd_pack_sha256` dans le contenu signé (renforcement du §4.1-3).
- **Lots.** Empreintes et chaîne recalculées par le serveur ; `CONFIRMED` exempté seulement si la transaction en ligne
  existe ; `config_id` et snapshot cités datés et non périmés ; numéros au-delà de 2^53−1 refusés sur tous les chemins ;
  résultat de chaque opération écrit dans sa transaction ; reprise sous verrou de session sur un pool dédié.
- **Droits.** Toute table nouvelle cloisonnée et fermée à `cashless_app` ; anomalies hors ligne
  écrites par fonction (`open_offline_anomaly`) ; **correction du 04/11/2026 (WP21) : l'INSERT
  direct sur `anomaly` n'est PAS retiré à `cashless_app`**, décision du porteur du 30/10/2026
  (ADR-141), OP-N86 reste ouvert ; clés de signature par `rotate_snapshot_signing_key`, deux au
  plus par signataire ; OP-N57, OP-N58, OP-N68, OP-N69, OP-N75 levés comme prévu (constat de
  WP21, 04/11/2026).
- **Références.** `kitty-specs/hors-ligne-snapshots-lots-01M645RN/research.md` (R-01 à R-30),
  `research-adversarial.md` (33 constats) ; ADR-138, ADR-139.

## ADR-138 — Mission 7 : snapshots signés par un faux KMS jusqu'à la mission 12b (OP-N89)

- **Statut** : Acceptée, 30 octobre 2026 (décision du porteur du 29/10/2026, DM `01M645SWY4PETSJE3PJ7YXKYTP`).
- **Risque.** Faux snapshots signés par une clé dérivée du code si le faux atteignait la production.
- **Raison.** Aucun accès AWS avant la mission 12b.
- **Mission de levée.** 12b (**12b-1 le 27/11/2026, ADR-237 : levé côté code, en attente de l'essai réel**). **Condition.** Adaptateur AWS de `SignPort`, `DataKeyPort`, `DecryptPort`, rôle IAM par
  processus.
- **Test de borne.** Démarrage refusé en production pour `snapshot-content` et `snapshot-signer` ; `403
  OFFLINE_NOT_ALLOWED` sans clé `ACTIVE`. Report : PROMPTS-A-ENVOYER et PRD (mission 12b).

## ADR-139 — Mission 7 : trace `RETRY` pour le rejet réessayable d'un lot (OP-N90)

- **Statut** : Acceptée, 30 octobre 2026 (décision du porteur, DM `01M664S4Y4FW6W6TMP76BQGWV7`).
- **Contexte.** Protocole §7.1-9 (rien au registre au quatrième `CL007`) contre `complete_offline_batch` (invariant
  I2 : chaque numéro du lot a un résultat final).
- **Décision.** Trace `offline_batch_retry` écrite par la base dans la transaction de l'opération ; seule admise à la
  clôture ; close au résultat final ; alerte à 24 h. Option écartée : rejet définitif (commerçant non garanti).
- **Risque.** Numéro jamais renvoyé, sans `SEQ_GAP` avant le lot suivant. **Test de borne** : clôture refusée sans
  ligne ni trace ; trace écrite par la seule fonction. Fichier à faire relire par une personne : migration 0045.

## ADR-140 — Mission 7 : droits ajoutés pour les snapshots et l'import de journal (OP-N91)

- **Statut** : Acceptée, 30 octobre 2026 (décisions du porteur, DM `01M667XBV66NBKA5DEFFXY15HM`,
  `01M667Y1J4DT3HY96ZBCXXMXBT`).
- **Contexte.** Aux tâches, `database-rights.md` contredisait `interfaces.md` (rejet d'un brouillon, alerte unique
  des `RETRY`, audit de publication, liste des imports en cours).
- **Décision.** Signataire : `discard_offline_snapshot_draft`, `mark_offline_retry_alerted` (colonne
  `offline_batch_retry.alerted_at`) ; aucun droit d'audit, `publish_offline_snapshot` écrit `SNAPSHOT_PUBLISHED`.
  Contenu : `append_…_entries`, `seal_…`, `discard_…`. API : `device_journal_imports_processing()` DEFINER,
  `(import_id, operator_id)` seulement, traitement sous RLS. Options écartées : brouillon faux laissé `READY` et
  alerte en mémoire (alerte répétée à chaque redémarrage) ; travailleur d'import dans `maintenance` (lui donnerait
  l'écriture du grand livre).
- **Risque.** Voir OP-N91. **Test de borne** : listes figées de `tests_execute_grants.sql`. Fichier à faire relire
  par une personne : `post-roles.sql`.

## ADR-141 — Mission 7 : INSERT direct sur `anomaly` gardé pour `cashless_app` (OP-N86)

- **Statut** : Acceptée, 30 octobre 2026 (décision du porteur, WP08) ; consignée le 04/11/2026 par
  WP21.
- **Contexte.** Le plan retirait l'`INSERT` direct sur `anomaly` à `cashless_app`, croyant
  `payments.service.ts` seul appelant. Il reste sept appelants de la mission 6
  (`psp-payment-processor.ts` ×2, `event-dispatcher.ts` ×2, `chargeback.service.ts`,
  `reversal.service.ts`). **Écart au plan : un contrôle retiré est reporté.**
- **Décision.** Statu quo d'OP-N86 et d'ADR-136 : l'`INSERT` est gardé. La mission 7 ajoute
  `open_offline_anomaly` pour les anomalies hors ligne et retire seulement l'insertion de
  `CLOCK_SKEW` de `payments.service.ts`. Correction d'ADR-137, qui annonçait le retrait.
- **Risque.** Une connexion `cashless_app` compromise écrit des anomalies arbitraires de son
  prestataire.
- **Mission de levée.** Mission 13. **Condition.** Les sept appelants passent par une fonction de la
  base ; `INSERT` retiré ; test de borne inversé.
- **Test de borne.** `tests_cash_psp_rights.sql` : liste exacte des rôles `cashless_*` qui ont
  `INSERT` sur `anomaly` (PASS le 04/11/2026). Report : PROMPTS-A-ENVOYER et PRD (mission 13,
  OP-N86).

## ADR-142 — Mission 7 : lectures de clés de signature accordées (OP-N92)

- **Statut** : Acceptée, 30 octobre et 2 novembre 2026 (décisions du porteur, WP09 et WP13) ;
  consignée par WP21.
- **Contexte.** Le signataire doit vérifier sa signature avant de publier ; le travailleur de
  rotation doit retrouver les références KMS de ses clés.
- **Décision.** (1) `cashless_keyadmin` : `SELECT` sur cinq colonnes de `snapshot_signing_key`
  (`key_id`, `kms_key_ref`, `operator_id`, `owner`, `status`), sans `public_key`. (2)
  `cashless_snapsign` : `EXECUTE` de `snapshot_public_keys(uuid)` (lecture de clés publiques), aucun
  droit de table. (3) `KeyAdminPort.publicKey(ref)` en lecture seule ; `key-admin` ne reçoit pas
  `sign`. **Droits élargis par rapport au plan, acceptés.**
- **Risque.** Un rôle compromis apprend des références KMS ou des clés publiques ; aucune clé
  privée, aucune écriture. **Mission de levée.** Aucune : limite acceptée, revue en mission 13.
- **Test de borne.** `tests_offline_rights.sql` (colonnes lisibles de `cashless_keyadmin`, liste
  exacte ; `cashless_snapsign` sans droit de table, `snapshot_public_keys` exécutable) ;
  `tests_execute_grants.sql` (listes figées). Fichiers à faire relire par une personne :
  `post-roles.sql`, `apps/api/src/kms/`.

## ADR-143 — Mission 7 : rotation de la clé de signature sans approbation à deux (OP-N92)

- **Statut** : Acceptée, 30 octobre 2026 (décision du porteur, WP09) ; consignée par WP21.
- **Décision.** La rotation est un passage explicite `--once` avec
  `SNAPSHOT_KEY_ROTATE_ACTOR=<uuid>`, sinon rien. Pas d'approbation à deux personnes ; l'acteur est
  un uuid valide, non vérifié comme personne existante (aucune table de personnes) ; l'audit est
  écrit par l'API. Reprise sans seconde clé par une ligne d'audit `SNAPSHOT_SIGNING_KEY_CREATED`
  posée avant la rotation. **Contrôle reporté : écart au plan accepté.**
- **Risque.** Qui lance la commande peut la faire sous un acteur arbitraire et retirer la plus
  ancienne clé ; un arrêt entre la création KMS et l'audit laisse une clé orpheline.
- **Renforcements faits.** Écrivain unique des actions `SNAPSHOT_SIGNING_KEY_*` (politique
  RESTRICTIVE de `0049`) ; deux clés valides au plus (`CL054`) ; clé publique validée P-256 SPKI.
- **Mission de levée.** Mission 13 (avec OP-N56). **Condition.** Demande approuvée à deux, acteur
  contrôlé.
- **Test de borne.** `snapshot-keys/rotation.spec.ts` (troisième clé : `CL054` ; acteur réel audité)
  ; `tests_offline_rights.sql` (aucune écriture directe). Report : PROMPTS-A-ENVOYER et PRD (mission
  13).

## ADR-144 — Mission 7 : limites des snapshots hors ligne consignées (OP-N93)

- **Statut** : Acceptée, 4 novembre 2026 (relectures de WP04, WP11, WP12 et WP13) ; consignée par
  WP21.
- **Décisions et limites.** (a) `snapshot_public_keys` rend les clés du prestataire s'il a une clé
  `CENTRAL` `ACTIVE`, sinon celles de la plateforme (anciens snapshots plateforme non vérifiables
  ensuite). (b) Une entrée dont le mot de passe ne s'ouvre pas est publiée sans mot de passe : échec
  FERMÉ (le terminal la refuse, `sync_protocol.md` §6 contrôle 3), au prix de la disponibilité. (c)
  `content_key_wrapped` sans référence de la clé d'emballage ; famine au-delà de 500 enveloppes si
  une clé d'accord invalide est en tête ; `DekCache` borné par `tagDekCacheSeconds`. (d) Verrou
  consultatif par grand livre (`advisory-session.ts`) et orphelin jeté après 600 s (la configuration
  refuse 300 s ou moins) ; au démarrage, le balayage peut jeter un brouillon `READY` tout juste
  scellé, régénéré ensuite (`DRAFT_NOT_READY` côté signataire). (e) Une `SNAPSHOT_SIGNING_KEY_REF`
  erronée fait jeter chaque brouillon `READY` (alarme 3).
- **Risque.** Disponibilité du hors ligne et vérification d'anciens snapshots ; aucun droit élargi,
  aucun faux accepté. **Mission de levée.** Mission 13 ; (a) : clés par prestataire, 12b (confirmé par le
  porteur le 04/11/2026).
- **Test de borne.** `orphan-config.spec.ts`, `crypto-encryptor.spec.ts`, `key-missing.spec.ts`,
  `draft-tamper.spec.ts`, `cadence.spec.ts` ; WP21 part E (`offline-bounds.spec.ts`) : « OP-N93(a) » et « OP-N93(c) :
  famine au-delà de 500 enveloppes ». Fichiers à faire
  relire par une personne : `snapshot-draft.repository.ts`, `advisory-session.ts`,
  `snapshot-content.worker.ts`, `snapshots-content/crypto/`.

## ADR-145 — Mission 7 : traitement des lots, choix classés neutres (OP-N94)

- **Statut** : Acceptée, 3 novembre 2026 (décisions du porteur, relectures de WP19 et WP20) ;
  consignée par WP21.
- **Décisions.** (1) Vente hors catalogue (`CL034`) écrite sans lignes (`CATALOG_MISMATCH`). (2)
  `config_id` inconnu : `OFFLINE_NOT_ALLOWED`, `POLICY_LIMIT_EXCEEDED` en détail (`sync_protocol.md`
  §7.2 à mettre en accord). (3) Annulation du back-office sans `reduce_offline_shortfall` : perte
  surestimée. (4) Annulation hors ligne sans tap re-présenté, devise du grand livre, même terminal
  (contrat, seq 88). (5) Inversions de dates : anomalie `CLOCK_SKEW` (`BatchContext.inversions`),
  pas de dette. (6) `vendor_session_id` exigé par le processeur : le porteur a décidé d'ajouter le
  champ à `OfflineOperation` de `openapi.yaml` (contradiction signalée).
- **Risque.** Écarts comptables ou de perte, jamais de montant sous-estimé ; la base ne contrôle pas
  l'appartenance de `p_actor` et `p_approver` au prestataire (l'API le fait : `assertApprover`).
- **Mission de levée.** Mission 13 pour (3) et le contrôle en base. **Test de borne.**
  `processing.spec.ts` (configuration inconnue), `journal-import-cycle2.spec.ts` (`assertApprover`,
  403) ; WP21 part E (`offline-bounds.spec.ts`) : « OP-N94(1) » et « OP-N94(3) ». Fichiers à faire relire par une personne :
  `ledger-engine.service.ts`, `money/spend.ts`, `purchase.ts`, `offline-sale.writer.ts`,
  `shortfall-reduction.ts`.

## ADR-146 — Mission 7 : migration `0050` hors plan et `lock_device` ajoutés au contrat (OP-N94)

- **Statut** : Acceptée, 3 novembre 2026 (décision du porteur, relecture de WP20) ; consignée par
  WP21.
- **Contexte.** Une demande d'import rejetée ou expirée laissait l'import `PENDING` et l'index
  d'unicité bloquait tout nouvel import du terminal. Le plan ne prévoyait que `0043` à `0049`.
- **Décision.** `0050_device_journal_import_cancel.sql` : `cancel_device_journal_import(p_import,
  p_actor, p_reason)` (DEFINER, idempotente, `assert_tenant`), `PENDING` vers `REJECTED` (et non
  `FAILED` : garde de `0046` et contrainte `device_journal_import_approved`, écart au libellé du
  porteur), refusée tant que la demande est valable (`CL001`) ou hors `PENDING` (`CL053`) ;
  `EXECUTE` à `cashless_app` (droit ajouté, accepté). Appelée au rejet, à l'expiration et à l'échec
  avant `begin_`. `0049` ajoute `lock_device(uuid, text)` (DEFINER, verrou de terminal, renforce).
- **Risque.** API compromise : annule un import `PENDING` de son prestataire (déni borné). **Mission
  de levée.** Aucune pour `0050` (permanente, revue en mission 13). **À reporter au contrat**
  (`interfaces.md`) : `0050`, `lock_device`, `discard_open_offline_snapshot_drafts`,
  `offline_snapshot_targets` (plafond `max_snapshot_age`).
- **Test de borne.** `tests_device_journal_import_cancel.sql` et listes figées de
  `tests_execute_grants.sql` (PASS le 04/11/2026). Fichiers à faire relire par une personne :
  `0050`, `post-roles.sql`.

## ADR-147 — Mission 7 : limites de corps et de démarrage consignées (OP-N95)

- **Statut** : Acceptée, 3 novembre 2026 (relectures de WP10, WP18 et WP20) ; consignée par WP21.
- **Constats.** (1) Au-delà de 100 ko, hors lots et import, la réponse est `500` au lieu de `413`
  (défaut antérieur). (2) Le corps de l'import est lu jusqu'à 21 037 056 octets, après vérification
  du jeton et du rôle (`body-gate.ts`). (3) LEVÉ le 04/11/2026 (décision du porteur, renforcement) : en
  production, `DATABASE_URL_MAINT` vers le propriétaire, un superutilisateur ou un rôle hors
  `cashless_maint` est refusé au démarrage (`maintenance-role-guard.ts`). (4) `gatedBody` lit sans filtre si l'identité n'a pas
  de `preAuthenticate`.
- **Risque.** (1) et (2) : mémoire, `500` trompeur ; (3) droit élargi sans alarme par mauvaise
  configuration. **Mission de levée.** Mission 13 pour (1), (2), (4). **Condition.** `413` sur la limite
  globale ; filtre d'identité exigé au démarrage.
- **Test de borne.** (2) `journal-import-cycle2.spec.ts`, `batches-intake.spec.ts`. WP21 part E
  (`offline-bounds.spec.ts`) : « OP-N95(1) », « OP-N95(3) » (production + propriétaire : refus ;
  production + `cashless_maint` : démarre), « OP-N95(4) ». Fichiers à faire relire par une
  personne : `body-gate.ts`, `authentication.guard.ts`, `device-identity/`.

## ADR-148 — Mission 7 : migration `0051` hors plan, enveloppe de lecture de la remontée des terminaux (OP-N96)

- **Statut** : Acceptée, 4 novembre 2026 (décision du porteur, option (a) ; WP21 partie D) ; consignée par WP21.
- **Contexte.** Le contrat sert `GET /events/{event_id}/device-sync-status` (`getEventDeviceSyncStatus`, ADR-73). Les
  fonctions de base `event_device_sync_status` et `event_sync_deadline` sont fermées à `cashless_app` (R-30.12) ; la
  route était donc non servie (404). Le plan ne prévoyait que `0043` à `0049`.
- **Décision.** `0051_event_device_sync_status_api.sql` : `event_device_sync_status_api(p_event uuid) RETURNS TABLE
  (sync_deadline timestamptz, device_id uuid, serial text, caught_up boolean, reason text)`, `STABLE`, `SECURITY
  DEFINER`, `search_path = public, pg_temp`, lecture seule. `assert_tenant(tenant_of_event(p_event))` d'abord :
  événement inexistant, d'un autre prestataire ou appel sans prestataire de session lèvent la même erreur
  `P0002` (404 neutre). Elle appelle les deux fonctions existantes (le calcul n'est pas recopié) et ne rend que les
  colonnes de la réponse du contrat. `REVOKE ALL FROM PUBLIC` ; `EXECUTE` à `cashless_app` sur elle SEULE
  (`post-roles.sql` 8d, droit ajouté accepté). `event_device_sync_status` et `event_sync_deadline` restent refusées à
  `cashless_app`. Côté API : rôles de `getEventOfflineRisk` (`ORGANIZER_ADMIN` de l'organisateur de l'événement,
  `OPERATOR_ADMIN`) ; aucun rôle : 403 ; autre prestataire ou autre organisateur : 404.
- **Risque.** API compromise : lit, pour un événement de SON prestataire (déjà lisible par RLS : `event`, `device`),
  la date limite de synchronisation et l'état « à jour » des terminaux, y compris l'existence d'anomalies `SEQ_GAP`
  ouvertes et de lots en cours (agrégés en une raison). Aucune écriture, aucune donnée d'un autre prestataire
  (`assert_tenant`). Fonction DEFINER : une faute dans son corps élargirait la lecture (d'où la liste de colonnes
  figée par test). **Mission de levée.** Aucune (droit permanent), relue en mission 13 (recette V1).
- **Test de borne.** `tests_offline_rights.sql` (section 6 quater : prestataire courant, autre prestataire, sans
  prestataire, événement inexistant, colonnes exactes, `EXECUTE` à `cashless_app` seul, fonctions sous-jacentes
  toujours refusées, DEFINER/STABLE/`search_path`) et la liste exacte de `tests_execute_grants.sql` : ils échouent si le
  droit s'élargit. Côté API : `offline-sync-status.spec.ts` (nominal, 401, 403, 404). PASS le 04/11/2026. Fichiers à
  faire relire par une personne : `0051`, `post-roles.sql`.
- **À reporter au contrat** (`interfaces.md`) : `0051` et la signature ci-dessus.

## ADR-149 — Mission 7 : levée de trou et import de journal, 404 neutre sans le rôle voulu (renforcement)

- **Statut** : Acceptée, 4 novembre 2026 (décision du porteur ; WP21 partie E) ; consignée par WP21.
- **Contexte.** `waiveSeqGap` et `importDeviceJournal` (demande) répondaient 404 pour un terminal inconnu ou d'un autre
  prestataire, mais 403 `FORBIDDEN` à une personne du MÊME prestataire sans `SUPERVISOR` sur l'événement du terminal :
  la différence révélait l'existence d'un terminal (oracle d'existence intra-prestataire).
- **Décision.** Sans rôle sur l'événement du terminal, ou terminal sans événement, la réponse est celle d'un terminal
  inconnu : 404 `NOT_FOUND`, même corps. Le contrôle de rôle reste, avant tout indice sur le trou ou l'import ; seul
  le statut change. Le 403 ne subsiste que pour une personne qui ne tient le rôle nulle part (identique, que
  l'objet existe ou non). La lecture d'un import (`getDeviceJournalImport`) répondait déjà 404.
- **Risque.** Aucun droit élargi ; renforce. `openapi.yaml` déclare encore `403` à côté de `404` sur ces deux routes
  (compatible, à rapprocher de la règle « jamais 403 » à la prochaine révision du contrat).
- **Test de borne.** `offline-bounds.spec.ts` (« SUPERVISOR d'un autre organisateur du MÊME prestataire : terminal
  existant et inconnu, même 404 »), `journal-import-cycle2.spec.ts` (« 404 neutre (04/11/2026), rien créé »). Fichiers
  à faire relire par une personne : `seq-gap.service.ts`, `journal-import.service.ts`.

## ADR-150 — Mission 7 : garde des noms secrets de l'API publique, exemption étroite pour `pwd_pack_enc` (OP-N97)

- **Statut** : Acceptée, 4 novembre 2026 (décision du porteur ; WP21 partie E) ; consignée par WP21.
- **Contexte.** `architecture.spec.ts` interdit à tout fichier atteignable depuis l'API publique de nommer
  `pwd_pack_enc`, `pwd_pack_dek_id`, `encrypted_dek`, `offline_snapshot_rows` ou de faire `SELECT * FROM media`.
  `offline/snapshots/offline-snapshots.service.ts` (WP15) met en forme l'enveloppe `pwd_pack_enc` des entrées du
  snapshot (nonce, chiffré, tag) que le contrat sert au terminal, et nomme donc ce champ.
- **Décision.** Exemption étroite : `pwd_pack_enc` seul, dans ce fichier seul (liste constante dans le test).
  `pwd_pack_dek_id`, `encrypted_dek`, `offline_snapshot_rows` et `SELECT * FROM media` restent interdits partout, y
  compris dans ce fichier.
- **Risque.** Affaiblit la garde : un autre usage du champ `pwd_pack_enc` dans ce fichier ne serait plus vu. Le champ
  est un blob chiffré sous K_v (clé de contenu du snapshot, enveloppée par terminal), jamais le mot de passe en
  clair ; l'API ne détient pas K_v. **Mission qui le relit.** Mission 13 (recette V1). **Condition de levée.**
  Servir l'entrée sans que le service nomme la colonne (mise en forme déplacée dans le traitement de contenu).
- **Test de borne.** `architecture.spec.ts` : « exemption des noms secrets : liste figée » (échoue si la liste
  grandit) et « exemption des noms secrets (contrôle) » (le même nom ailleurs, ou un autre nom, est attrapé).
  Fichier à faire relire par une personne : `offline-snapshots.service.ts`.

## ADR-151 — Mission 7 : changement ordinaire visible en 60 s plus la boucle, écart consigné (OP-N98)

- **Statut** : Acceptée, 4 novembre 2026 (décision du porteur ; WP21 partie G) ; consignée par WP21.
- **Contexte.** NFR-005 : un changement non bloquant visible en 60 s au plus. La cadence (R-30.5) attend 60 s après
  la dernière version avant un DELTA ordinaire ; production, signature et publication s'ajoutent. WP21 (partie A) a
  mesuré 60,9 à 62,2 s.
- **Décision.** Garder `DELTA_AFTER_MS` = 60 s. Écart accepté : au plus 2,5 s au-delà de 60 s, pour les changements non
  bloquants seulement. Les changements bloquants tiennent 5 s (corrigé dans la même partie).
- **Risque.** Un changement ordinaire arrive 1 à 2 s en retard sur la cible ; pas d'effet sur la sécurité.
  **Mission qui le lève.** Mission 13 (recette V1). **Condition de levée.** `DELTA_AFTER_MS` à 55 s au plus, ou
  NFR-005 reformulée par le porteur.
- **Test de borne.** `cadence-bounds.spec.ts` (`DELTA_AFTER_MS` ≤ 60 000) ; `snapshot-latency.spec.ts` (échec au-delà
  de 62,5 s ; cas strict `it.failing`, qui échoue dès que l'écart disparaît).
- **Même partie, correction du blocage (renforce, ne change aucun droit).** Cause de NFR-005 (blocage en 5 s) : (1)
  construction et vérification de 50 000 entrées d'un seul tenant dans la boucle d'événements (arrêts de 1,6 à 3,8 s),
  maintenant découpées en tranches de 500 lignes (`processes/cooperative.ts`) ; (2) `offline_snapshot_source_rows`
  matérialisait toute la vue (3 s par passage et par grand livre), maintenant `AS NOT MATERIALIZED` (migration `0053`,
  même fonction, mêmes droits, seul le plan change ; `source-plan.spec.ts` échoue si elle est perdue). Empreinte,
  canonicalisation, chaînage et signature inchangés (`cooperative-equivalence.spec.ts` égale les deux calculs).

## ADR-152 — Mission 7 : migrations hors plan de performance de WP21 (0052, 0054 à 0057)

- **Statut** : Acceptée, 4 novembre 2026 ; consignée par WP21 (relecture, cycle 2). Complète ADR-151 (migration
  `0053`) ; même démarche qu'ADR-146 (`0050`) et ADR-148 (`0051`).
- **Contexte.** NFR-003 : un lot de 500 ventes doit être traité en 60 s ; la mesure a montré que
  `offline_device_exposure` coûtait de plus en plus cher avec l'historique du terminal (lots de 60,4 s, 72,8 s puis
  73,8 s). NFR-005 : un blocage doit être visible en 5 s ; `offline_snapshot_source_rows` coûtait 0,65 s au repos sur
  50 000 bracelets, et plus de 30 s (coupée par `statement_timeout`) juste après un chargement massif, avant que les
  statistiques ne soient à jour. Aucune de ces migrations n'était au plan.
- **Décision.** Chaque migration est une réécriture de plan : même résultat, mêmes droits (`CREATE OR REPLACE`
  conserve propriétaire et ACL, aucun `GRANT`), `assert_tenant` toujours en premier, un test d'équivalence.
  - `0052` : `offline_device_exposure` désigne d'abord les ventes non acquittées (trois parties exclusives), puis
    calcule le montant une seule fois par vente ; `tests_offline_exposure_bounded.sql` compare au résultat de 0048/0049.
  - `0054` : DELTA de `offline_snapshot_source_rows` lu à partir de candidats trouvés par les historiques, avec les
    cinq conditions d'origine gardées en filtre ; le FULL garde la requête de `0053`.
  - `0055` : détection des retraits en `EXCEPT` (FULL et DELTA), sans boucle imbriquée, sans dépendre des statistiques ;
    `tests_offline_snapshot_source_no_stats.sql`.
  - `0056` : trois index ordinaires, sur `media_status_history (media_id, at)`, `media_batch_status_history
    (batch_id, at)` et `media_assignment (media_id, wallet_id)`.
  - `0057` : lecture de la vue des bracelets par jointure `LATERAL` avec `OFFSET 0`, insensible aux estimations ;
    `tests_offline_snapshot_source_candidates.sql` recopie `0053` et compare ligne à ligne sur 11 scénarios.
- **Risque et conséquences.** Aucun droit, colonne ni format ne change. Coût : un index de plus à chaque insertion
  d'historique de statut, d'historique de statut de lot et de rattachement (coût d'écriture). Un plan qui dérive reste
  possible : `source-plan.spec.ts` et les tests « sans statistiques » échouent s'il perd sa forme. Ce ne sont pas des
  écarts de sécurité (aucun contrôle retiré). **Fichiers à faire relire par une personne** : migrations `0052`, `0054`,
  `0055`, `0057` (fonctions `SECURITY DEFINER`), `0056` (index).
- **Complément (05/11/2026, revue post-fusion) : mémoire de référence d'un lot (partie J, `6a9f18f2`).** NFR-003 :
  `ReferenceMemo`, limitée à l'exécution d'un lot, garde le contrat et le profil de législation (immuables par
  déclencheur, `contract_immutable`, `jurisdiction_profile_immutable`) et la partie plateforme titulaire du compte
  `PLT_REDEV`. Cette dernière n'est protégée par aucun déclencheur : aucun code ne la modifie et aucun refus n'en
  dépend (elle n'oriente que l'attribution d'une écriture). Aucun statut, configuration datée, entrée de conformité ni
  solde n'est mémorisé ; test `test/unit/offline/batch-reference.spec.ts`. À relire : `sql-config-resolver.ts`.

## ADR-153 — Documentation interactive de l'API : Swagger UI par CDN, hors production seulement

- **Statut** : Acceptée, 5 novembre 2026 (décision du porteur).
- **Contexte.** Les équipes clientes et l'équipe serveur veulent parcourir et essayer les routes sans outil externe.
  Le contrat `packages/contracts/openapi.yaml`, écrit à la main, fait foi : aucun contrat ne doit être généré depuis le
  code. `@nestjs/swagger` génère le contrat depuis le code, et `swagger-ui-dist` (qui servirait la page) dépend de
  `@scarf/scarf`, dont le script d'installation envoie des statistiques : les deux sont écartés.
- **Décision.** L'API publique sert, hors production seulement, `GET /docs` (page HTML), `GET /docs/init.js` (script
  d'initialisation, aucun script en ligne dans la page) et `GET /docs/openapi.yaml` (le fichier du contrat, octets
  identiques). Swagger UI 5.34.0 est chargé depuis jsDelivr, version épinglée, avec intégrité SRI (sha384) et
  `crossorigin="anonymous"`. Les routes sont hors contrat comme `GET /v1/health` (C-009) et hors du préfixe `/v1`. Elles
  sont posées sur l'application express au démarrage, avant le routeur de Nest : sans garde d'authentification. En
  production elles ne sont pas montées (404 comme toute route inconnue) ; les autres processus (clés, snapshots,
  maintenance, interrogation PSP…) ne les montent jamais. Une CSP propre aux routes `/docs` n'autorise que
  `script-src 'self' https://cdn.jsdelivr.net`, `style-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'` (styles en
  ligne de Swagger UI, styles seulement), `img-src 'self' data:`, `connect-src 'self'`. Aucune dépendance npm ajoutée.
- **Conséquences.** La carte des routes et des schémas est visible sans jeton hors production (environnements locaux et
  d'intégration) : ne pas ouvrir `/docs` sur un environnement qui tient des données réelles, et le démarrer en
  `NODE_ENV=production` sinon. L'affichage dépend du CDN (le contrat reste lisible en `/docs/openapi.yaml`) ; l'intégrité
  SRI protège contre un fichier altéré. La version de Swagger UI se monte à la main : changer l'URL et les deux
  empreintes ensemble (`apps/api/src/docs/api-docs.ts`), le test `api-docs.spec.ts` fige les valeurs. Aucun écart de
  sécurité : rien n'est affaibli en production.
- **Test de borne.** `test/integration/docs/api-docs.spec.ts` : 404 des trois routes en configuration de production,
  absence de CSP posée sur les autres routes, `main.ts` seul point d'entrée qui monte la documentation.

## ADR-154 — CORS ouvert à toutes les origines, hors production seulement

- **Statut** : Acceptée, 5 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Décision du porteur (05/11/2026).** Pour partager un serveur de développement (tunnel ngrok) avec des clients web,
  `CORS_ALLOW_ALL=1` pose `Access-Control-Allow-Origin: *`. Sans le réglage, aucun en-tête CORS.
- **Risque.** N'importe quel site peut appeler ce serveur depuis un navigateur. Pas d'envoi de cookies (`credentials`
  non activé) ; l'API s'authentifie par en-têtes. Le serveur concerné ne porte que des données de test.
- **Sécurité.** Aucun affaiblissement en production : le démarrage y est refusé si le réglage est posé. La politique
  CORS de production reste à décider (origines du back-office, mission 11 ou 13).
- **Test de borne.** `test/unit/process-startup.spec.ts` : aucun en-tête sans le réglage, refus en production.

## ADR-155 — Mission 8 : clés de la passerelle simulées jusqu'à la mission 12b (OP-N100)

- **Statut** : Acceptée, 5 novembre 2026 (décision du porteur ; contrainte C-007 de la mission 8).
- **Contexte.** La passerelle signe les lots de sa file, les snapshots et ses jetons, et déchiffre les mots de passe des bracelets avec une clé
  d'accord. Ces clés doivent vivre dans un module matériel non exportable ; aucun matériel n'est choisi avant la mission 12b.
- **Décision.** Un port `HARDWARE_KEYSTORE` (`sign`, `agree`, `publicKey`, jamais d'export) et un port `EDGE_CA` (autorité des certificats de passerelles)
  existent, avec un **faux de développement** (clés en fichier ou en mémoire) refusé au démarrage en production. Adaptateurs réels en mission 12b.
- **Risque.** Clé de signature et clé d'accord lisibles par quiconque lit le disque ou la mémoire du faux. La passerelle n'est pas utilisable en
  production avant la 12b.
- **Mission qui le lève.** 12b. **Condition de levée.** Adaptateurs réels essayés contre le matériel ; faux retirés des processus de production ;
  preuves NFR-009 refaites avec les adaptateurs réels.
- **Test de borne.** Un test de démarrage réel (`NestFactory`) par faux : `NODE_ENV=production` avec `HARDWARE_KEYSTORE=fake` ou `EDGE_CA` factice refuse de démarrer.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 12b) et `PRD.md` §2.6.

## ADR-156 — Mission 8 : jetons d'appareil signés par une clé propre à la passerelle (OP-N101)

- **Statut** : Acceptée, 5 novembre 2026 (décision 2 du porteur).
- **Contexte.** Pendant `EDGE`, le central n'est plus joint ; les terminaux ont besoin d'un jeton d'appareil de 15 minutes au plus pour appeler la passerelle.
- **Décision.** La passerelle signe ses jetons (ES256, `kid` `edge:<gateway_id>:<n>`, `aud` `cashless-edge/<gateway_id>`) avec une clé propre, générée dans le
  port de stockage matériel. Ils ne valent que sur elle et sont refusés au central. Elle ne vérifie que ses propres `kid` ; les clés du central ne sont pas
  répliquées.
- **Risque.** Secret de signature de jetons sur un mini-PC de site, hors du KMS central, jusqu'à la 12b.
- **Mission qui le lève.** 12b. **Condition de levée.** Clé dans le module matériel non exportable, rotation de `kid` éprouvée.
- **Test de borne.** Un jeton signé par la clé de la passerelle est refusé par le vérificateur central (`kid`, puis audience) ; un jeton forgé avec le `kid` du
  central est refusé par signature, puis par audience ; la clé ne signe jamais une audience du central. Le vérificateur central n'est pas modifié.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md` §2.6.

## ADR-157 — Mission 8 : renouvellement du jeton d'appareil sans rotation sur la passerelle (OP-N102)

- **Statut** : Acceptée, 5 novembre 2026 (décision 11 du porteur, passe contradictoire A01).
- **Contexte.** Sans renouvellement, le site s'arrête 15 minutes après la coupure. Le central fait tourner le jeton de rafraîchissement (usage unique,
  détection de réutilisation) ; une rotation locale donnerait au retour un jeton inconnu du central, et aucun champ du contrat ne permet de le reverser.
- **Décision.** La passerelle reçoit l'empreinte SHA-256 courante du jeton de rafraîchissement de chaque terminal et son certificat (champ facultatif sous
  `/edge/*`), vérifie le certificat, la preuve de possession et l'empreinte, émet un jeton d'accès court valable sur elle seule, et **ne fait pas tourner** le
  jeton de rafraîchissement. Le central marque les familles exposées et force la rotation au retour ; la détection de réutilisation est alors retrouvée.
- **Risque.** Pendant `EDGE`, un jeton de rafraîchissement volé n'est pas détecté ; des empreintes de jetons de rafraîchissement sont stockées sur le site
  (un secret dérivé de plus). Hors décision : rétablir la rotation demande un champ de contrat de retour.
- **Mission qui le lève.** À fixer par le porteur (12b pour le matériel ; la rotation demande une décision de contrat). **Condition de levée.** Renouvellement avec
  rotation et canal d'inscription du nouveau jeton au central.
- **Test de borne.** Empreinte différente de l'empreinte courante : refus ; la passerelle ne rend jamais de nouveau jeton de rafraîchissement ; l'empreinte n'est
  servie qu'à la passerelle `PRIMARY` ; après le rendu, rotation forcée au central et réutilisation d'un jeton copié : famille révoquée.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md` §2.6.

## ADR-158 — Mission 8 : jeton de personne expiré toléré au guichet de la passerelle (OP-N103)

- **Statut** : Acceptée, 5 novembre 2026 (décision 3 du porteur, renforcée par la passe contradictoire A15 ; audit versé au central, décision 18).
- **Contexte.** Le serveur d'identité n'est pas joint pendant la coupure ; les guichets s'arrêteraient à l'expiration des jetons de personne.
- **Décision.** Un jeton expiré est toléré sur la passerelle seulement, aux conditions toutes exigées : bien signé (copie des clés d'identité) ; personne qui a
  ouvert la session de caisse ; même terminal ; session `OPEN` et utilisable sur la passerelle ; émis avant la bascule ; **encore valable à la bascule
  (`exp >= activated_at`, renforcement A15)** ; 12 h au plus après la bascule ; personne habilitée dans l'état répliqué ; chaque usage audité et versé au central.
- **Risque.** Un compte révoqué ou désactivé pendant la coupure continue d'agir au guichet jusqu'à 12 h. Une horloge système reculée pendant un arrêt de la machine
  fait perdre la durée de l'arrêt (plafond d'heure persisté, limite consignée).
- **Mission qui le lève.** À fixer par le porteur (proposition : mission d'exploitation de la 12b). **Condition de levée.** Jeton de coupure délivré par le central à
  l'ouverture de session.
- **Test de borne.** Refus à 12 h + 1 s, `exp` antérieur à la bascule, autre personne, autre terminal, session fermée ou ouverte après la bascule ; redémarrage avec
  horloge reculée de 2 h et de 13 h.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-159 — Mission 8 : ventes `EDGE_ONLINE` sans signature du terminal, perte maximale (OP-N104)

Valeurs fixées par le porteur le 05/11/2026 : 50 000 XOF par vente, 500 000 XOF par terminal et par heure, réglables côté plateforme, proposition à revoir en recette.

- **Statut** : Acceptée, 5 novembre 2026 (décision 13 du porteur, passe contradictoire A07).
- **Contexte.** Pour une vente décidée par la passerelle (`EDGE_ONLINE`), le contrat ne relaie aucune signature du terminal. La passerelle ne détient aucune clé
  de bracelet.
- **Décision.** Pas de changement de contrat. Au rejeu, l'enveloppe SQL exige la preuve du bracelet (compteur strictement croissant, UID, signature de passage
  vérifiée par le processus des clés, portefeuille désigné), applique un plafond par vente et par terminal et par heure (part au-delà en compte d'attente, alerte) et
  rogne `charged_to_wallet` au solde central sous verrou.
- **Risque.** Une passerelle compromise ne peut qu'utiliser des passages réels. Perte maximale par cycle `EDGE` :
  `min(somme des soldes de l'événement ; T × H × plafond_terminal_heure ; N_passages_réels × plafond_vente)`. Les **valeurs des plafonds sont à soumettre au porteur**.
- **Mission qui le lève.** Mission 13 (recette V1), ou plus tôt si le porteur décide de relayer la signature du terminal (changement de contrat).
  **Condition de levée.** Signature du terminal relayée et vérifiée, ou plafonds validés par le porteur et mesurés.
- **Test de borne.** Vente au rejeu sans `tap` valide, à compteur non croissant, ou au-delà du plafond horaire : refusée ou rognée avec alerte ; scénario de passerelle
  hostile (2 000 ventes fictives) dont la perte reste sous la formule.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-160 — Mission 8 : inscription d'une passerelle par une seule personne (OP-N105)

Délai fixé par le porteur le 05/11/2026 : `EDGE_PACK_DELAY` = 30 minutes.

- **Statut** : Acceptée, 5 novembre 2026 (décision 16 du porteur, **contre la recommandation** de la passe contradictoire A16, qui préconisait deux personnes).
- **Contexte.** Une passerelle inscrite reçoit les mots de passe de tous les bracelets de l'événement.
- **Décision.** Une personne inscrit par l'outil d'administration hors API publique. Compensations : alerte immédiate à l'inscription et à tout changement de rôle ;
  délai avant l'envoi des mots de passe (durée à soumettre au porteur, proposition 30 minutes) ; rien n'est servi à une passerelle `STANDBY` non promue ; échange de
  rôles atomique.
- **Risque.** Une personne disposant du rôle de l'outil inscrit une passerelle à sa clé d'accord et obtient les mots de passe après le délai si l'alerte n'est pas traitée.
- **Mission qui le lève.** 12b ou 13 (approbation à deux à l'inscription). **Condition de levée.** Demande d'approbation par une seconde personne.
- **Test de borne.** Inscription par une personne : alerte levée, aucun colis avant le délai, aucun colis à une `STANDBY`, aucun colis sans rôle `PRIMARY`.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-161 — Mission 8 : purge des secrets du site, limite du mini-PC volé (OP-N106)

- **Statut** : Acceptée, 5 novembre 2026 (décision 17 du porteur, passe contradictoire A21).
- **Contexte.** La passerelle garde sur disque les colis de mots de passe, la clé d'accord, la clé de jetons et des empreintes de jetons de rafraîchissement.
- **Décision.** Purge automatique à la clôture de l'événement (statut `CLOSED` répliqué, file acquittée) et purge manuelle sur ordre de deux personnes distinctes :
  destruction des clés dans le port matériel (effacement cryptographique), suppression des colis, des empreintes et des tables répliquées ; la clé de signature des
  lots est détruite après le dernier lot.
- **Risque.** Un mini-PC volé avant la purge garde ses secrets : la révocation à distance ne joint pas une machine débranchée.
- **Mission qui le lève.** Mission d'exploitation (chiffrement des tables avec une clé du module matériel dès la 12b). **Condition de levée.** Données au repos chiffrées
  sous une clé matérielle détruite à la révocation.
- **Test de borne.** Après la purge, aucune occurrence du canari sous toutes ses représentations et aucune clé utilisable ; une purge manuelle est refusée si la file
  n'est pas acquittée.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md` §2.6.

## ADR-162 — Mission 8 : passerelle perdue sans rejeu automatique (OP-N107)

- **Statut** : Acceptée, 5 novembre 2026 (décision 4 du porteur).
- **Contexte.** Le contrat interdit `ACTIVATION` et `DEPOSIT_CASH` dans un lot de terminal ; après une reprise forcée, le journal d'un terminal ne peut pas les rejouer.
- **Décision.** Pas de changement de contrat. Une `ONLINE_REF` à une opération inconnue du central ouvre `EDGE_REPLAY_FAILED` ; un `TOPUP_CASH` suit le refus existant,
  avec une anomalie portant le montant. Les opérations déjà rejouées sont reconnues par la clé du terminal et n'ouvrent aucune anomalie.
- **Risque.** Activations et cautions non reversées, rétablissement manuel ; aucune perte silencieuse.
- **Mission qui le lève.** Mission 13 (recette V1). **Condition de levée.** Procédure de rétablissement éprouvée en recette.
- **Test de borne.** Reprise forcée avec journal : anomalies pour les seules opérations non rejouées, résolution à deux.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-163 — Mission 8 : dépassement temporaire d'un plafond réglementaire au rejeu d'une recharge espèces (OP-N108)

- **Statut** : Acceptée, 5 novembre 2026 (décision 14 du porteur, passe contradictoire A09). **À signaler au juriste.**
- **Contexte.** La passerelle crédite localement une recharge espèces sur les données répliquées ; au rejeu, l'état central peut avoir changé (autres recharges, palier
  d'identification).
- **Décision.** Une recharge espèces n'est jamais rejetée pour un plafond au rejeu : écrite en deux parts (portefeuille jusqu'à la marge, reste en `L-ESP-A-RENDRE`),
  anomalie `CASH_TOPUP_OVER_LIMIT` résolue à deux (protocole §8).
- **Risque.** Entre la recharge locale et le rejeu, le solde du portefeuille sur la passerelle peut dépasser un plafond réglementaire. Le solde local peut dépasser le solde
  central de la somme des recharges non rejouées ; la borne de `charged_to_wallet` au solde central protège le central.
- **Mission qui le lève.** Mission 13 (recette V1), après avis du juriste. **Condition de levée.** Avis écrit du juriste sur le dépassement temporaire.
- **Test de borne.** Recharge dépassant la marge au rejeu : jamais `REJECTED`, deux parts, anomalie avec `media_id` et montant ; ventes dépendantes en manque.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-164 — Mission 8 : « même moteur » devient « mêmes modules » (OP-N109)

- **Statut** : Acceptée, 5 novembre 2026 (décision 1 du porteur).
- **Contexte.** `SPECIFICATION.md` §9 dit que la passerelle utilise le même moteur d'écritures. Le flux du contrat ne porte que des soldes ; `post_transaction` refuse les
  débits de portefeuille hors `EDGE_SYNC` sous `EDGE` ; les services de l'API dépendent de tables sans objet sur un site.
- **Décision.** La passerelle tient une base PostgreSQL locale au schéma réduit (série de migrations propre) ; les règles pures sont partagées en TypeScript
  (`@cashless/shared-rules`) et prouvées par les mêmes scénarios de référence ; le central seul tient la comptabilité.
- **Risque.** Deux implémentations de calcul si le paquet partagé est contourné ; texte de `SPECIFICATION.md` en retard.
- **Mission qui le lève.** Mission 13 (reporter l'écart dans `SPECIFICATION.md`). **Condition de levée.** Texte de §9 aligné.
- **Test de borne.** Test d'architecture de `packages/shared-rules` (aucun import de Nest, `pg`, système de fichiers, réseau, `apps/`) ; scénarios de référence lus par les
  tests de la passerelle.
- **Report.** `PRD.md` §2.6.

## ADR-165 — Mission 8 : `STALE` persisté seulement si confirmé ou plausible (OP-N110)

Ordres locaux à deux personnes (levée de `STALE`, purge manuelle) : deux clés nominatives de responsables du site, ordre valable 10 minutes, usage unique, audité (porteur, 05/11/2026). Risque : une clé perdue bloque ces deux actions jusqu'à son remplacement, qui demande le lien avec le central.

- **Statut** : Acceptée, 5 novembre 2026 (décision 15 du porteur, passe contradictoire A12).
- **Contexte.** L'en-tête `X-Authority-Epoch` d'un terminal ne peut pas être vérifié hors du central ; un terminal défectueux ou volé pouvait arrêter tout le site avec une époque
  forgée.
- **Décision.** Une époque supérieure vue dans une requête de terminal ne fait persister `STALE` que si elle est confirmée par le canal de contrôle du central ou plausible
  (au plus l'époque détenue + 2) ; sinon `409 STALE_AUTHORITY_EPOCH` pour cette requête, sans arrêt, avec alerte. Levée locale de `STALE` à deux personnes si le lien est coupé.
- **Risque.** Une époque forgée à `epoch + 1` ou `epoch + 2` provoque encore un arrêt des débits jusqu'à la levée locale (disponibilité, pas argent).
- **Mission qui le lève.** Mission 13 (recette V1). **Condition de levée.** Époque signée par le central dans la requête, ou canal de contrôle toujours disponible.
- **Test de borne.** En-tête forgé à 9999 : aucun arrêt ; à `epoch + 1` : arrêt, levée à deux personnes distinctes, audit `LOCAL_UNSTALE`, refus de la levée si le central a confirmé.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-166 — Mission 8 : rôle unique propriétaire de la base locale de la passerelle (OP-N111)

- **Statut** : Acceptée, 9 novembre 2026 (décision 19 du porteur, relectures de WP16 et WP17).
- **Contexte.** Le plan prévoit un rôle unique `edge_app` pour la base locale. Propriétaire des tables, il peut couper les déclencheurs, vider ou supprimer `edge_op`,
  `edge_audit`, `edge_authority` ; un `TRUNCATE` puis `INSERT` remettait l'époque d'autorité à 0.
- **Décision.** Déclencheur `BEFORE TRUNCATE` sur les trois tables (correction, WP20). Le rôle unique est gardé ; la possibilité de `DISABLE TRIGGER`/`DROP` est consignée.
- **Risque.** Un code compromis ou un accès au rôle sur le mini-PC efface l'audit local ou fausse l'époque sans trace locale ; le central garde son propre audit et sa propre
  époque.
- **Mission qui le lève.** Mission 13 (recette V1). **Condition de levée.** Propriétaire des migrations distinct du rôle d'exécution, sans droit DDL ni `TRIGGER`.
- **Test de borne.** `TRUNCATE` refusé sur les trois tables ; liste des rôles à droits DDL figée.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

## ADR-167 — Mission 8 : détention des clés de site des ordres à deux personnes (OP-N112)

- **Statut** : Acceptée, 9 novembre 2026 (décision 27 du porteur, relecture de WP17).
- **Contexte.** Les ordres locaux à deux personnes (levée de `STALE`, purge manuelle) exigent deux signatures de clés de site ; la plateforme ne voit pas qui détient
  physiquement une clé.
- **Décision.** L'outil d'enrôlement exige deux titulaires nominatifs distincts et deux clés distinctes ; une procédure d'exploitation interdit à une personne de détenir les
  deux. La limite résiduelle est consignée.
- **Risque.** Une personne qui obtient les deux clés agit seule.
- **Mission qui le lève.** Hors mission 8 (porteur). **Condition de levée.** Supports personnels avec identification forte, ou procédure vérifiée en recette.
- **Test de borne.** Enrôlement refusé pour deux titulaires identiques ou deux clés identiques.
- **Report.** `PRD.md` §2.6.

## ADR-168 — Mission 8 : clé TLS client de la passerelle en fichier jusqu'à la mission 12b (OP-N113)

- **Statut** : Acceptée, 9 novembre 2026 (décision 32 du porteur, WP20).
- **Contexte.** La décision 22 voulait une poignée de main mTLS signée par le composant matériel. Node (`tls`) exige une clé privée en mémoire ; signer par une clé
  externe demande un module natif (fournisseur OpenSSL, PKCS#11) ou un proxy mTLS, hors du périmètre sans nouvelle dépendance.
- **Décision.** Clé TLS client en fichier jusqu'à la mission 12b, durcie : démarrage refusé si le fichier ou son répertoire sont plus larges que 0600 ou si c'est un lien
  symbolique, clé distincte de la clé `batch`, jamais journalisée. Les lots restent signés par la clé `batch` non exportable.
- **Risque.** Une copie du disque permet d'usurper la connexion de la passerelle jusqu'à la révocation de son certificat ; elle ne suffit pas à faire accepter un lot.
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Poignée de main signée par le composant matériel ; fichier refusé en production.
- **Test de borne.** Refus au démarrage (droits, lien symbolique, clé égale à `batch`) ; canari absent des journaux.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 12b) et `PRD.md` §2.6.

## ADR-169 — Mission 8 : ordres locaux à deux personnes versés à l'audit du central

Décision du porteur : 09/11/2026 ADR-169

- **Statut** : Acceptée, 9 novembre 2026 (décision 33 du porteur, WP20).
- **Contexte.** Les ordres locaux à deux personnes (levée de `STALE`, purge manuelle) doivent être versés à l'audit du central au retour du lien (B.8) ; le contrat
  (`EdgeStaffTokenAudit`) n'a pas de champ pour eux et il est stable depuis le 05/11/2026.
- **Décision.** Ajout d'un champ facultatif rétrocompatible sous `/edge/*` pour ces ordres (même principe que la décision 18), avec mise à jour de
  `tools/contract-stability/contract-baseline.json` ; contrat et réception par WP13, envoi par la passerelle en WP24.
- **Risque.** Aucun pour les clients existants (champ facultatif, route réservée aux passerelles).
- **Test de borne.** Contrôle de stabilité du contrat : seul ce sous-arbre change ; un lot sans le champ reste accepté.

## ADR-170 — Mission 8 : abandon du retour de l'autorité par une seconde demande (OP-N114)

- **Statut** : Acceptée, 9 novembre 2026 (décision 34 du porteur, relecture de WP11).
- **Contexte.** Le contrat ne distingue pas une demande de retour répétée d'une demande d'abandon ; une seconde demande `CENTRAL` à autre clé abandonne le rendu.
- **Décision.** Comportement gardé et consigné ; le back-office demande une confirmation explicite avant d'abandonner un rendu en cours.
- **Risque.** Disponibilité seulement (retour arrêté) ; aucune double dépense ; abandon audité, réservé à `OPERATOR_ADMIN`.
- **Mission qui le lève.** Back-office. **Condition de levée.** Confirmation côté interface ou champ dédié au contrat.
- **Test de borne.** Seconde demande à autre clé : abandon audité, autorité inchangée.
- **Report.** `PRD.md` §2.6.

## ADR-171 — Mission 8 : `edge_base_url` et `authority_epoch` facultatifs au schéma `Problem`

Décision du porteur : 09/11/2026 ADR-171

- **Statut** : Acceptée, 9 novembre 2026 (décision 35 du porteur, relecture de WP11).
- **Contexte.** L'exemple `edge` du contrat et la réponse `409 DEBIT_AUTHORITY_EDGE` portent `edge_base_url` et `authority_epoch`, absents du schéma `Problem` partagé.
- **Décision.** Ajout rétrocompatible de ces deux propriétés facultatives au schéma `Problem` (hors `/edge/*`, accord du porteur malgré le contrat stable du 05/11), avec
  mise à jour de `tools/contract-stability/contract-baseline.json` ; porté par WP13.
- **Risque.** Aucun pour les clients existants (propriétés facultatives).
- **Test de borne.** Contrôle de stabilité : seul ce sous-arbre change ; corps d'erreur existants inchangés.

## ADR-172 — Mission 8 : conditions de caution et d'activation répliquées vers la passerelle

Décision du porteur : 09/11/2026 ADR-172

- **Statut** : Acceptée, 9 novembre 2026 (décision 36 du porteur, compte rendu de WP22).
- **Contexte.** Le flux `/edge/replication-feed` ne porte ni le montant ni l'état de la caution, ni les frais
  d'activation sur solde. La passerelle refuse donc caution et activation pendant `EDGE` (`409 CONFLICT_STATE`,
  `DEPOSIT_TERMS_UNKNOWN`), échec fermé.
- **Décision.** Ajout facultatif rétrocompatible sous `/edge/*` (page de réplication) des conditions de caution et
  d'activation, avec mise à jour de `tools/contract-stability/contract-baseline.json`. Production par le central :
  correction de WP12 ; lecture par la passerelle (port `DEPOSIT_TERMS`) : correction de WP22, après WP12.
- **Risque.** Aucun pour les clients existants (propriétés facultatives, route réservée aux passerelles). Absence du
  champ : la passerelle garde le refus (échec fermé).
- **Test de borne.** Contrôle de stabilité : seul ce sous-arbre de `/edge/*` change ; la passerelle refuse toujours si
  le champ manque.

## ADR-173 — Mission 8 : trace en base d'un rendu d'autorité bloqué

Décision du porteur : 09/11/2026 ADR-173

- **Statut** : Acceptée, 9 novembre 2026 (décision 37 du porteur, compte rendu de WP12). Renforcement.
- **Contexte.** Le travailleur de maintenance détecte un rendu bloqué (`edge_stuck_handovers`) mais `cashless_maint`
  n'a aucun droit d'audit : l'alerte `EDGE_RELEASE_STUCK` n'existait qu'au journal applicatif.
- **Décision.** Fonction `SECURITY DEFINER` dédiée, migration correctrice `0065`, qui écrit l'entrée
  `EDGE_RELEASE_STUCK` dans `audit_log` pour un handover réellement bloqué (contrôle en base), `REVOKE ALL FROM
  PUBLIC`, `EXECUTE` à `cashless_maint` seul (test de droits). Portée par WP12 en correction.
- **Test de borne.** Les autres rôles ne peuvent pas l'exécuter ; un handover non bloqué est refusé.

## ADR-174 — Mission 8 : droits du rôle `cashless_edge` pour la réception des lots (WP13)

Décision du porteur : 09/11/2026 ADR-174

- **Statut** : Acceptée, 9 novembre 2026 (décisions 38 et 39 du porteur, compte rendu de WP13).
- **Contexte.** Sous `cashless_edge`, aucune écriture `EDGE_SYNC` n'aboutit : le déclencheur différé
  `posting_balanced` appelle `check_balanced()` avec les droits de l'appelant, sans droit sur `posting`. La réception
  doit aussi lire le curseur du registre, la clé publique d'un terminal, les résultats mémorisés d'un lot, la
  configuration des frais, et écrire l'audit (alertes, ordres locaux) ; `cashless_edge` n'a aucun droit de table.
  Sans cela la route répond `503` sans rien écrire (échec fermé).
- **Décision.** Migration correctrice `0066`, portée par WP13 en correction : (1) `ALTER FUNCTION check_balanced()
  SECURITY DEFINER SET search_path = public, pg_temp` (schéma généré inchangé) ; (2) fonctions `SECURITY DEFINER`
  étroites, chacune bornée à la passerelle authentifiée et à son prestataire, `REVOKE ALL FROM PUBLIC`, `EXECUTE` à
  `cashless_edge` seul ; aucun droit de table nouveau.
- **Rejeté.** `GRANT SELECT ON posting` (lecture directe plus large) ; connexion `cashless_app` dans le processus
  edge (cloisonnement affaibli).
- **Risque.** `check_balanced` lit, sous le propriétaire, les seules lignes de la transaction courante (aucune
  donnée rendue). Fonctions : surface d'appel nouvelle, relecture humaine exigée.
- **Test de borne.** Droits par `SET ROLE` réel : `cashless_edge` sans droit de table ; chaque fonction refuse une
  autre passerelle ou un autre prestataire ; les autres rôles ne peuvent pas l'exécuter.

## ADR-182 — Mission 8 : preuve du bracelet au central, `edge_tap_proof` (WP13)

Décision du porteur : 10/11/2026 ADR-182

- **Statut** : Acceptée, 10 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** La liste de la décision 39 (ADR-174) ne prévoyait pas de lecture de l'empreinte de signature
  d'originalité du bracelet : sans elle, le central ne peut pas poser `tap.signature_verified` à la réception d'un lot
  de la passerelle, et toute vente par bracelet faite sur la passerelle reste inutilisable.
- **Décision.** Sixième fonction `SECURITY DEFINER` de `0066`, `edge_tap_proof(uuid, bytea, bytea, bytea)`, `EXECUTE`
  à `cashless_edge` seul : rend un booléen (empreinte SHA-256 de la signature égale à `media.originality_sig_sha256`),
  pour un bracelet désigné par son empreinte de jeton ET son UID, du prestataire et du grand livre de la passerelle.
- **Risque.** Oracle d'un bit sur un bracelet déjà connu de la passerelle ; signature NTAG non devinable. Relecture
  humaine exigée (`0066`).
- **Test de borne.** `sync-real-role.spec.ts` (fonction toujours vraie : échec) ; isolation entre passerelles d'un même
  prestataire à ajouter en WP25 (mutation du filtre survivante, relecture de WP13).

## ADR-183 — Mission 8 : lecture des bracelets à sceller pour le travailleur de colis (WP15)

Décision du porteur : 10/11/2026 ADR-183

- **Statut** : Acceptée, 10 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** Le travailleur de colis de mots de passe (T068) tourne sous `cashless_tagkeys`, qui n'a aucun droit sur
  `media_batch`, `media_assignment` ni `wallet` : il ne peut pas lister les bracelets d'un événement.
- **Décision.** Option (a) : une fonction de lecture étroite en migration `0067` (`SECURITY DEFINER`,
  `search_path = public, pg_temp`, `REVOKE ALL FROM PUBLIC`, `EXECUTE` à `cashless_tagkeys` seul), qui ne rend que ce
  qu'il faut pour sceller les colis d'une passerelle (jamais de secret), plutôt qu'un balayage sans droit nouveau.
- **Risque.** Surface d'appel nouvelle pour le processus des clés ; bornée à la passerelle désignée et au prestataire.
- **Test de borne.** pgTAP : seul `cashless_tagkeys` l'exécute ; autre prestataire ou autre événement : rien rendu.

## ADR-184 — Mission 8 : clé de contenu des colis de mots de passe dérivée, sans état (WP15)

Décision du porteur : 10/11/2026 ADR-184

- **Statut** : Acceptée, 10 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** Le central ne garde pas la clé de contenu d'un colis une fois scellée pour la clé d'accord de la
  passerelle (il ne la rouvre pas : il la recalcule, puisqu'il détient la clé de données du prestataire), et
  `deposit_edge_pwd_pack_key` refuse une seconde clé pour la même clé d'accord. Correction du 10/11/2026 après la
  relecture de WP15 : la première rédaction disait à tort que le central ne pouvait pas la rouvrir.
- **Décision.** La clé de contenu est dérivée par HKDF de la plus ancienne clé de données du prestataire, de
  l'empreinte de la clé d'accord et de l'identifiant de la passerelle ; rien n'est stocké. Les prestataires servis
  par le travailleur sont désignés par une liste en configuration du processus des clés (aucun droit nouveau en base).
- **Risque.** Si la plus ancienne clé de données du prestataire disparaissait, la clé de contenu changerait et les
  colis déjà envoyés seraient à refaire. Une liste de prestataires oubliée : aucun colis (échec fermé, journalisé).
- **Levée.** Mission 12b (KMS réel) : graine dédiée par passerelle, emballée par le service de clés.
- **Test de borne.** Test qui échoue si la source de dérivation change ; travailleur sans liste : aucun dépôt.
- **Limite connue (OP-N115).** `edge_media_to_pack` sans curseur : une page de 200 bracelets illisibles arrête le
  service de la passerelle ; levée par un curseur et une alerte (WP25 ou 12b).

## ADR-185 — Mission 8 : ordre de dépense répliqué vers la passerelle

Décision du porteur : 10/11/2026 ADR-185

- **Statut** : Acceptée, 10 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** Le central règle `spend_order` (`PROMO_FIRST` ou `PAID_FIRST`) par événement ; la passerelle applique
  `PROMO_FIRST` en dur, faute de champ au contrat : la répartition payé/offert d'un événement `PAID_FIRST` diverge au
  rejeu.
- **Décision.** Ajout facultatif rétrocompatible de l'ordre de dépense dans la page de réplication, sous `/edge/*` ;
  la passerelle l'applique ; sans le champ, elle refuse les ventes qui mêlent crédit payé et crédit offert.
- **Test de borne.** Événement `PAID_FIRST` : même répartition sur la passerelle et au rejeu central ; champ absent :
  refus.

## ADR-186 — Mission 8 : purge des secrets de la passerelle, effacement incomplet consigné (WP24)

Décision du porteur : 11/11/2026 ADR-186

- **Statut** : Acceptée, 11 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** Le compte rendu de WP24 laisse trois limites à la purge : WAL et blocs libres non effacés (seul le
  chiffrement du disque protège), tables d'ajout seul non vidées, purge hors de la transaction de la file.
- **Décision.** Les trois limites sont consignées (OP-N118), sans correction dans la mission 8. Corrigés dans WP24 :
  TLS du port d'administration (décision 47) ; purge manuelle versée au central avant la destruction (décision 48).
- **Risque.** Copie du disque après la purge sur un mini-PC sans chiffrement du disque ; audit local lisible ; purge
  partielle après un arrêt.
- **Levée.** Mission 12b : chiffrement au repos sous clé matérielle détruite à la révocation (avec OP-N106).
- **Test de borne.** Canari de purge ; liste des tables non vidées figée par un test.

## ADR-187 — Mission 8 : lot de la passerelle sans opération pour verser un ordre de purge

Décision du porteur : 11/11/2026 ADR-187

- **Statut** : Acceptée, 11 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** La décision 48 veut l'ordre de purge manuelle versé au central avant la destruction. Or
  `/edge/sync-batches` exige au moins une opération et la purge exige une file vide : aucun lot ne peut porter l'ordre.
- **Décision.** Ajout rétrocompatible sous `/edge/*` (WP25) : un lot sans opération est accepté s'il porte des
  `local_orders` ; `edge_seq` et la chaîne ne bougent pas. D'ici là, la passerelle purge après 30 s sans accusé, avec
  la trace `CENTRAL_UNCONFIRMED` (OP-N119).
- **Risque.** Tant que l'ajout n'est pas fait : ordre de purge jamais vu du central si l'audit local est perdu avec
  le disque. Après l'ajout : sans lien, l'ordre n'est versé qu'avec le premier lot suivant.
- **Raison.** Décision 48 (ordre versé avant la destruction) impossible avec `operations` `minItems: 1`.
- **Mission qui lève.** WP25 de la mission 8. **Condition de levée.** Lot sans opération accepté s'il porte des
  `local_orders` ; avec lien, purge seulement après l'accusé.
- **Test de borne.** Avec lien, rien n'est détruit avant l'accusé ; lot vide sans `local_orders` refusé.
- **État.** Levé le 11/11/2026 par WP25 (partie A, `0069`, `edge-0009`), OP-N119 levé.

## ADR-188 — Mission 8 : `pack_verified` des ventes relayées cru par le central, sans preuve vérifiable

Décision du porteur : 12/11/2026 ADR-188

- **Statut** : Acceptée, 12 novembre 2026 (statut écrit le 21/12/2026, confirmé par le porteur ; audit, D-002).
- **Contexte.** Revue post-fusion de la mission 8 (constat C1). Le central reprend `tap.pack_verified` d'une vente relayée par la
  passerelle (« colis de mots de passe du bracelet lu ») sans pouvoir le vérifier : seule la passerelle détient la clé des
  colis, par conception. Gardes SQL `0070`, `0061`, `0064` ; reprise dans `edge-sync.writer.ts`.
- **Décision.** Le porteur décide le 12/11/2026 de consigner l'écart en dette (OP-N122) : le central reprend `pack_verified`
  uniquement s'il vaut le booléen `true` dans une opération reçue d'une passerelle authentifiée sur `/edge/*`, et la vente
  reste soumise aux plafonds de rejeu d'ADR-159.
- **Risque.** Une passerelle compromise affirme `pack_verified: true` sans avoir lu le bracelet ; perte bornée par les plafonds
  de rejeu (OP-N104), sans perte supplémentaire.
- **Raison.** La vérification par le central exige la preuve signée du terminal, hors périmètre de la mission 8.
- **Mission qui lève.** Mission 12b. **Condition de levée.** Preuve signée du terminal relayée et vérifiée par le central
  (même levée qu'OP-N104).
- **Test de borne.** `apps/api/test/integration/edge/sync/sync-pack-verified-bound.spec.ts` : toute valeur autre que `true`
  refusée (`TAP_PACK_NOT_VERIFIED`), appel sans certificat de passerelle refusé, ventes crues sous les plafonds d'ADR-159.
- **État.** Ouvert (OP-N122, bloque la production).
## ADR-180 — Authentification des festivaliers par code, servie avant la mission 10a ; code rendu en en-tête par le faux envoyeur (OP-N120)

- **Mise à jour du 20/11/2026 (mission 10a).** L'envoyeur devient une chaîne WhatsApp, SMS principal, SMS de repli (ADR-229) devant trois faux fournisseurs, chacun refusé au démarrage en production avec son libellé ; l'en-tête `X-Test-Otp-Code` est conservé jusqu'à la 12b ; OP-N43 : KYC et OP-N47 levés, reste OP-N120.
- **Statut** : Acceptée, 10 novembre 2026 (décision du porteur, hors Spec Kitty). Complète ADR-66 ; met à jour OP-N43.
- **Contexte.** L'équipe de l'app festivalier a besoin d'une connexion réelle (`requestCustomerOtp`,
  `exchangeCustomerOtp`, `refreshCustomerToken`, contrat inchangé) avant le vrai fournisseur d'envoi (mission 12b).
- **Décision.** (1) Comptes par numéro (migration `0080`) : code à 6 chiffres (`randomInt`), empreinte HMAC liée au défi
  (sous-clé de `CUSTOMER_AUTH_HMAC_KEY`), 300 s, 5 essais, au 5ᵉ faux le défi est invalidé et le numéro bloqué 30 min ;
  3 envois par numéro sur 15 min glissantes, `CUSTOMER_OTP_IP_HOURLY_MAX` (10) par adresse et par heure ; jeton d'accès
  JWT HS256 de 900 s (`iss` `cashless-api`, `aud` `cashless-customer`), jeton de renouvellement `crt_…` gardé en SHA-256,
  30 jours, usage unique, famille révoquée au réemploi. (2) L'identité par jeton n'est pas un faux : en production seul le
  jeton est cru ; hors production les en-têtes `X-Test-*` restent admis sans `Authorization` (un Bearer invalide : 401).
  (3) **Écart accepté** : tant que l'envoyeur est le faux (jamais en production : il refuse le démarrage), la réponse de
  `POST /customer-auth/otp` porte `X-Test-Otp-Code`.
- **Risque (écart de sécurité, règle du porteur du 13/10/2026).** Sur une API de développement, quiconque connaît l'URL et
  le code public d'un prestataire se connecte sur n'importe quel numéro. Aucun effet en production.
- **Conséquences.** Limite par adresse comptée par prestataire (la RLS ne permet pas de compter entre prestataires) : un
  appelant qui change de `operator_code` multiplie son quota. Un jeton d'accès reste valable jusqu'à son expiration même
  si sa famille est révoquée (900 s). Les trois fonctions DEFINER de `0080` supposent, comme `0019` à `0022`, un
  propriétaire qui ignore la RLS. Sous-clés distinctes par usage (signature, empreinte du code, référence d'adresse).
- **Renforcement du 10/11/2026 (revue).** Les essais faux sont cumulés par numéro et prestataire sur 30 min glissantes,
  tous défis confondus (somme de `otp_challenge.attempts`, sans migration) : au 5ᵉ essai faux cumulé le numéro est bloqué
  30 min (429 + `Retry-After`). Un nouveau code ne remet plus les essais à zéro (avant : ~12 devinettes par 15 min).
  Limite restante, inhérente : un tiers qui connaît un numéro peut le bloquer en échouant volontairement. Test :
  `attempts.spec.ts` (4 faux, nouveau code, 1 faux : 429).
- **Mission qui le lève.** Mission 12b ; condition : vrai `OtpSender`, retrait du faux et de l'en-tête du code de production.
- **Test de borne.** `production-guard.spec.ts` (envoyeur refusé en production, identité par jeton sans repli sur les
  en-têtes) ; `otp.spec.ts` (aucun en-tête avec un envoyeur réel) ; `tests_customer_auth.sql` (droits exacts, RLS,
  fonctions DEFINER) ; `attempts.spec.ts` et `tokens.spec.ts` (blocage, rotation, réemploi).

## ADR-181 — Secrets PSP de démo et simulation du paiement par le festivalier, hors production (OP-N121)

- **Statut** : Acceptée, 10 novembre 2026 (décision du porteur, hors Spec Kitty).
- **Contexte.** L'équipe de l'app festivalier doit tester la recharge PSP (`POST /topups/psp`, suivi, annulation) sur
  l'API de développement partagée avec les faux PSP, sans PSP réel ni outil de test.
- **Décision.** (1) Le seed de démo pose, pour les événements A et B, une configuration `ACTIVE` par moyen (références
  `psp/<titulaire>/demo-wave|demo-om|demo-card`, règle de frais 1,5 %), rejouée à chaque lancement. (2) Le faux coffre
  dérive les secrets de ces seules références d'un secret de test public. (3) `POST /v1/__dev/psp-topups/{id}/outcome`,
  hors contrat, passe par `WebhookIntake` (signature, idempotence, écriture `TOPUP`, plafonds) ; `FAILED` ajoute la
  finalisation `settleUnpaid`. (4) Module chargé seulement pour `NODE_ENV` `development` ou `test`.
- **Risque (écart de sécurité, règle du porteur du 13/10/2026).** Crédit de son propre portefeuille de démo sans paiement,
  par quiconque a l'URL et un compte de démo ; secrets de démo publics. Aucun effet en production.
- **Conséquences.** Le `checkout_url` du faux reste `https://fake-psp.invalid/...` : l'app appelle la route de simulation
  à la place du paiement. Le contrat `openapi.yaml` n'est pas modifié.
- **Mission qui le lève.** Mission 12b ; condition : adaptateurs réels, retrait du module, des secrets `demo-*` et des
  configurations de démo.
- **Test de borne.** `psp-dev-simulation.spec.ts` (unitaire) et `dev-simulation.spec.ts` (intégration).

## ADR-189 — Mission 9a : contre-passation d'un `WALLET_REFUND` de source `BACKOFFICE`, et renforcements de la mission

Décision du porteur : 13/11/2026 (décision n° 5 de la mission 9a, au plan).

- **Statut** : Acceptée.
- **Contexte.** Contradiction entre SPECIFICATION §11.4 (un paiement échoué rend le solde au festivalier par une
  contre-passation) et §12.1 (la matrice des statuts n'admet `REVERSAL` que pour une vente, jamais pour un
  remboursement). Sans correction, un virement `FAILED` ne peut pas recréditer le festivalier une fois l'événement en
  `SETTLING` ou après. Priorité des sources (§0.3) : la contradiction est signalée, la décision est celle du porteur.
- **Décision.** La garde de statut de `post_transaction` (inchangée) et `apps/api/src/ledger/status-matrix.ts`
  (`reversesType`, `readReversedType` sous RLS) acceptent le `REVERSAL` d'un `WALLET_REFUND` de source `BACKOFFICE`
  partout où `WALLET_REFUND` l'est. **Rien d'autre n'est élargi** : le `REVERSAL` d'une vente et celui d'un
  `WALLET_REFUND` d'une autre source restent refusés ; un grand livre `LOCKED` refuse toujours (`CL003`).
- **Risque.** Un crédit au festivalier, jamais un débit ; une seule contre-passation par transaction (index
  `journal_transaction_reverses_once`), valideur distinct de l'auteur. Le risque résiduel est celui d'OP-N126 (ADR-191).
- **Raison.** Le paiement manuel peut échouer hors système ; le solde payé doit revenir en un geste tracé.
- **Mission qui le lève.** Aucune : amendement de SPECIFICATION §12.1 proposé au porteur (matrice : `REVERSAL` d'un
  `WALLET_REFUND` `BACKOFFICE` admis comme `WALLET_REFUND`) ; à défaut la décision reste (condition de levée).
- **Tests qui échouent si la garde s'élargit.** `apps/api/test/integration/refunds/journey.spec.ts` (« négatif d'ADR-189 » :
  matrice de tous types, statuts, sources et grands livres ; moteur ; `CL003`), `apps/api/test/integration/ledger/refund-reversal-matrix.spec.ts`,
  `apps/api/test/unit/ledger/status-matrix-refund-reversal.spec.ts`. Nota : aucun pgTAP `tests_refund_reversal_guard.sql` n'existe (`post_transaction` est inchangée) ; le refus
  des statuts d'événement est porté par le moteur ; la base ne refuse que `LOCKED`.
- **Renforcements de la mission (se font, puis se consignent).** (1) Défi du titulaire lié à la demande (`purpose`,
  `subject_id`, un code vivant par numéro ET par usage ; CHECK `otp_challenge_purpose_subject`). (2) Code du nouveau
  numéro vérifié contre la destination et consommé, y compris si la création échoue ensuite. (3) Seuil de
  `cash_refund_single_max` appliqué au solde payé du guichet, puis au cumul (ADR-190). (4) Remboursement refusé hors
  portefeuille `ACTIVE` et pour bracelet `BLACKLISTED` ; blocage seulement par bracelet perdu (décision 6). (5) Garde
  d'insertion `refund_request_scope_guard`, CHECK jumelés (`AWAITING_HOLDER`/`hold_until`, `BLOCKED`/`BLOCK`, E.164,
  demandeur ≠ valideur). (6) Bracelet non `ACTIVE` refusé en chaînage (`409 MEDIA_STATE_INVALID`). (7) Liaison
  usage/sujet/numéro vérifiée avant le code sans compter d'essai ; `exchangeIn` impose `LOGIN`.
- **Fichiers à faire relire par une personne.** `packages/ledger-sql/migrations/0081_refund_requests.sql`, `0082_replace_media_cash_due.sql`,
  `post-roles.sql` § 11 ; `apps/api/src/ledger/status-matrix.ts` (`checkStatus`, `readReversedType`) ;
  `customer-auth.service.ts` (`checkCode`, `createChallenge`, `verifyChallenge`, `issueChallenge`, `exchangeIn`),
  `holder-decision.controller.ts`, `holder-challenge.service.ts` ; `refund-eligibility.ts`, `refund-requests.service.ts` ;
  `wallet-refund-action.ts`, `refund-confirm.service.ts` ; `release.service.ts` (caisse, `attach_cash_tx`, jeton).
- **Références.** SPEC §11.4, §12.1 ; ADR-91, ADR-100 ; OP-N51, OP-N55.

## ADR-190 — Mission 9a : seuil de la seconde personne au guichet appliqué au cumul des espèces sorties

Décision du porteur : 16/11/2026 (décision n° 11, implémentation de WP06). **Renforcement.**

- **Statut** : Acceptée. **Section « Renforcements »** : se fait, puis se consigne.
- **Contexte.** Au guichet de retour enchaîné, `cash_refund_single_max` ne portait que sur le `WALLET_REFUND` : une
  restitution en plusieurs écritures (caution rendue en espèces `SEPARATE`, solde payé, espèces dues) passait sous le
  seuil sans seconde personne.
- **Décision.** Le seuil est comparé (`>`) au TOTAL des espèces sorties : caution `SEPARATE` rendue en espèces + brut du
  `WALLET_REFUND` (caution `FROM_BALANCE` comprise) + espèces dues, lu avant la première écriture. Même `403
  APPROVAL_REQUIRED`, contrat inchangé.
- **Risque couvert.** Fractionnement d'un gros rendu pour éviter la seconde personne. Aucun affaiblissement.
- **Limites résiduelles** : OP-N128 (ADR-195).
- **Tests.** `apps/api/test/integration/media/release-chaining.spec.ts` (« fractionnement (décision du porteur du 16/11) »).
- **Références.** SPEC §3.2, §8.5 ; ADR-53, ADR-91.

## ADR-191 — Mission 9a : confirmation `FAILED` refusée au proposant et à l'exécutant ; une seule personne habilitée recrédite (OP-N126)

Décision du porteur : 16/11/2026 (décision n° 13, relecture de WP05). **Renforcement partiel et dette.**

- **Statut** : Acceptée (limite consignée) ; ouvert.
- **Contexte.** Le `REVERSAL` d'un `FAILED` exige un valideur distinct de l'auteur (interfaces.md l. 114), mais ce valideur
  est nominal : `approved_by` de la demande, déjà connu.
- **Décision.** `confirmRefundRequest` avec `outcome = FAILED` est refusé (`403`, réponse `Forbidden`, code déjà au contrat) à
  la personne qui a proposé (auteur de l'approbation) ou exécuté (`approved_by`) ; `PAID` reste ouvert à toute personne
  habilitée. **Renforcement.** **Limite acceptée (dette)** : une seule personne habilitée, étrangère au remboursement,
  suffit à recréditer le festivalier après un paiement fait hors système. **Il faut un troisième administrateur sur
  l'événement** pour confirmer `FAILED` (avec deux seulement, personne ne le peut).
- **Risque.** Une personne habilitée malveillante recrédite sans que le paiement ait échoué (double versement).
  Détectable seulement par rapprochement avec les relevés Wave et Orange Money.
- **Raison.** Pas de seconde validation sur la confirmation (contrat stable : aucune route, aucun champ ajouté).
- **Mission qui le lève.** Mission 9b (rapprochements avec les relevés Wave/Orange Money) ; proposition de l'orchestrateur,
  à confirmer par le porteur. **Condition de levée.** Un `FAILED` sans paiement correspondant au relevé est signalé, ou un
  second valideur est exigé au contrat.
- **Test de borne.** `apps/api/test/integration/refunds/journey-limits.spec.ts` (OP-N126), `confirm-refund.spec.ts`
  (« décision 13 ») : échoue si le proposant ou l'exécutant peut confirmer `FAILED`, ou si deux personnes en
  exigeaient trois.
- **Références.** OP-N126 ; ADR-189.

## ADR-192 — Mission 9a : code du titulaire consommé avant l'écriture de sa décision (OP-N124)

Décision du porteur : 16/11/2026 (décision n° 12a, relecture de WP03). **Limite acceptée.**

- **Statut** : Acceptée ; ouvert.
- **Contexte.** `decideRefundRequestAsHolder` vérifie et consomme le code (transaction propre de `verifyChallenge`,
  nécessaire pour que les essais faux restent comptés), puis écrit la décision.
- **Risque.** Si l'écriture échoue (panne, `409` d'une demande échue), le code est perdu : le titulaire ne peut pas
  réessayer avec lui. Un `BLOCK` perdu laisse la demande passer `REQUESTED` à l'échéance, donc approuvable. Pas de
  perte de fonds hors du circuit à deux ; l'alerte du titulaire est perdue.
- **Raison.** Pas de nouveau cycle sur WP03 (décision du porteur du 16/11/2026).
- **Mission qui le lève.** Mission 9b (consommation et décision dans une même transaction, essais faux
  comptés à part), confirmé par le porteur le 16/11/2026. **Condition de levée.** Un code n'est consommé que si la décision est
  écrite, et le code faux reste compté.
- **Test de borne.** `apps/api/test/integration/refunds/journey-limits.spec.ts` (OP-N124) : code consommé après un `409`,
  décision absente, demande `REQUESTED`.
- **Références.** OP-N124 ; ADR-189.

## ADR-193 — Mission 9a : quota de codes par numéro commun à tous les usages ; alerte de `BLOCK` réduite à une ligne d'audit (OP-N125)

Décision du porteur : 16/11/2026 (décision n° 12b, relecture de WP03). **Limite acceptée.**

- **Statut** : Acceptée ; ouvert.
- **Contexte.** Le quota (3 envois par numéro sur 15 min, `OTP_PHONE_MAX`) et le blocage de 30 min sont par numéro, tous
  usages confondus (R-05).
- **Risque.** Un tiers qui connaît un numéro et un code public de prestataire épuise le quota par des demandes de
  connexion publiques : le festivalier reçoit `429` à `createMyRefundRequest` (autre numéro), ou le titulaire ne peut plus
  recevoir ni utiliser son code pour `BLOCK`. De plus l'alerte du `BLOCK` du titulaire se réduit à une ligne d'audit
  (`REFUND_HOLDER_DECIDED`, sans code ni numéro) : aucun envoi vers le prestataire. Disponibilité et alerte, pas de perte de fonds.
- **Raison.** Contrat stable ; envoi réel non disponible avant la 12b.
- **Mission qui le lève.** Mission 12b (quota séparé par usage, vraie alerte vers le back-office avec le
  vrai fournisseur d'envoi), confirmé par le porteur le 16/11/2026. **Condition de levée.** Quotas distincts connexion /
  titulaire ; alerte de `BLOCK` livrée à une personne du prestataire.
- **Test de borne.** `apps/api/test/integration/refunds/journey-limits.spec.ts` (OP-N125) : `429` à la création après
  épuisement par la connexion ; `BLOCK` sans envoi, une ligne d'audit.
- **Références.** OP-N125 ; ADR-180.

## ADR-194 — Mission 9a : contradiction C-001, FR-012 « sans titulaire vérifié → REQUESTED » (OP-N127)

Décision du porteur : 16/11/2026 (décision n° 15). Relevée en relecture de WP04.

- **Statut** : Acceptée ; OP-N127 clos.
- **Constat.** FR-012 et le scénario 5 prévoyaient qu'un autre numéro sans titulaire vérifié passe directement `REQUESTED`. Par `/me`, toute identité est créée avec le numéro : le cas n'arrive jamais.
- **Décision.** Spec amendée : la branche est retirée de FR-012 et du scénario 5. Comportement strict gardé : un compte sans identité vérifiée est refusé (`422 REFUND_NOT_ALLOWED`). Aucun affaiblissement.
- **Test.** `journey-limits.spec.ts` (comportement strict).
- **Références.** OP-N127 ; `spec.md` FR-012.

## ADR-195 — Mission 9a : limites relevées en relecture du guichet enchaîné (OP-N128)

Relevées en relecture de WP06 (16/11/2026) ; soumises au porteur après la consignation, **acceptées le 16/11/2026**.

- **Statut** : Acceptée (porteur, 16/11/2026).
- **Constat (a), traçabilité.** Caution seule au-dessus du seuil avec jeton (`refund_deposit_by`) : l'écriture
  `DEPOSIT_REFUNDED` porte `approved_by` nul ; l'approbateur n'est que dans l'audit du jeton. Test :
  `journey.spec.ts` (OP-N128 (a)).
- **Constat (b), concurrence.** Le cumul du seuil est lu sous le verrou du bracelet, non du portefeuille : des espèces
  dues apparues entre la lecture et l'étape 5 ne sont contrôlées que par le seuil propre de `refund_cash_due`. Non
  couvert par un test (fenêtre de course).
- **Risque.** (a) trace moins directe de la seconde personne ; (b) dépassement possible du seuil cumulé par un
  événement concurrent rare, borné par le seuil de `refund_cash_due`.
- **Mission qui le lève.** Mission 9b (confirmé par le porteur le 16/11/2026). **Condition de levée.** `approved_by`
  porté par l'écriture ; cumul relu sous verrou du portefeuille.
- **Références.** OP-N128 ; ADR-190.

## ADR-196 — Mission 9a : ordre des états d'une demande de remboursement gardé par l'API seule (OP-N130)

Relevé par la revue post-fusion de la mission 9a (16/11/2026, `kitty-specs/remboursements-01M7AG5V/mission-review-report.md`, RISK-1).

- **Statut** : Acceptée (décision du porteur du 16/11/2026 : consigner, lever en 9b).
- **Contexte.** La base garde la cohérence de chaque ligne de `refund_request` mais pas les transitions ; `cashless_app` peut modifier les colonnes de transition (`post-roles.sql` § 11). Limite prévue au plan de WP01, non consignée avant la revue.
- **Décision.** Garder le code livré (l'API ordonne les états, vérifié par les parcours et la concurrence) ; consigner la limite ; ajouter le déclencheur de transition en 9b.
- **Risque.** Une demande ramenée à `REQUESTED` par un défaut ou un accès au rôle peut être approuvée une seconde fois, dans la limite du solde payé restant.
- **Test de la limite.** `tests_refund_requests.sql` : liste exacte des colonnes modifiables par `cashless_app`.
- **Mission qui le lève.** Mission 9b. **Condition de levée.** Déclencheur de transition en base conforme au graphe de `data-model.md`, montant et frais figés après `REQUESTED`, test pgTAP de chaque transition interdite.
- **Références.** OP-N130 ; C-006 ; ADR-189.

## ADR-197 — Mission 9b : copie externe des scellements simulée jusqu'à la 12b (OP-N131)

Décision du porteur : 17/11/2026 (décision n° 3, specify). Consignée par WP14 d'après la note de lane de WP12.

- **Statut** : Acceptée. **Écart accepté.**
- **Contexte.** Le scellement des grands livres et du journal d'audit est fait toutes les 5 minutes ; sa copie hors de la base (stockage à verrou d'objet, compte distinct) demande un compte externe que la 12b fournit.
- **Décision.** `createSealCopy` rend un `FakeSealCopy` hors production ; en production, la construction et le démarrage du processus `maintenance` sont refusés (« la copie externe des scellements est un faux »). La vérification quotidienne contrôle la chaîne locale.
- **Risque.** Un scellement et sa copie sont dans la même base : un administrateur de la base peut réécrire les deux.
- **Test de la limite.** `unit/production-guard.spec.ts` (faux refusé en production, garde de démarrage nommant le faux) ; `integration/maintenance/process-guard.spec.ts`.
- **Mission qui le lève.** Mission 12b (**12b-1 le 27/11/2026, ADR-237 : adaptateur `S3SealCopy` écrit, levé côté code, en attente de l'essai réel**). **Condition de levée.** Adaptateur réel essayé ; le faux reste refusé en production.
- **Références.** OP-N131 ; C-006 ; research R-11.

## ADR-198 — Mission 9b : alertes d'exploitation sans envoi à une personne (OP-N132)

Décision du porteur : 17/11/2026 (C-010, plan). Consignée par WP14 d'après la note de lane de WP12.

- **Statut** : Acceptée. **Écart accepté.**
- **Décision.** Une alerte est une ligne d'audit `OPS_ALERT` de la plateforme, un `pg_notify('ops_alert', …)` et un journal `ALERT` écrit avant la base ; dédoublonnée à 1 h ; le détail ne porte ni secret, ni numéro, ni IBAN, ni texte de requête. Aucun envoi à une personne avant la 12b.
- **Risque.** Une alerte n'est vue que si quelqu'un lit le journal ou écoute `ops_alert`.
- **Test de la limite.** `integration/controls/controls-alerts.spec.ts` (chaque contrôle échoue et lève son alerte, jamais le silence ; détail purgé) ; `invariants-cloture/consignation.spec.ts` (aucun envoyeur dans le code des alertes ; échoue aussi à la levée).
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Notificateur réel avec accusé de réception.
- **Références.** OP-N132 ; C-010 ; FR-020, FR-021.

## ADR-199 — Mission 9b : propriétaire des fonctions `ops_*` et `pg_read_all_stats` (OP-N133)

Notes de lane de WP05 et WP06 ; consigné par WP14 (relecture de WP05 : limite d'exploitation).

- **Statut** : Acceptée (limite d'exploitation, réglage de déploiement).
- **Contexte.** Les `ops_*` (0087) sont des fonctions `SECURITY DEFINER` sans `assert_tenant`, exécutables par `cashless_maint` seul.
- **Décision.** On garde l'hypothèse de 0022 : le propriétaire des fonctions est superutilisateur ou `BYPASSRLS`, faute de quoi la chaîne d'audit de la plateforme est invisible et `ops_ledgers_to_seal` échoue. `ops_long_transactions` demande que le propriétaire appartienne à `pg_read_all_stats` : ce `GRANT` n'est pas dans `post-roles.sql` mais dans la procédure de déploiement ; sans lui, la ligne `?config` et l'alerte 11 sont émises.
- **Risque.** Déploiement avec un propriétaire ordinaire : surveillance aveugle (détectée par l'alerte de configuration, pas par un refus au démarrage).
- **Test de la limite.** `packages/ledger-sql/tests/tests_9b_rights.sql` (droits exacts, ligne `?config`) ; `tests_ops_functions.sql` (propriétaire non superutilisateur).
- **Mission qui le lève.** Mission 12b (lecture prestataire par prestataire). **Fichier à faire relire par une personne** : `post-roles.sql` section 12.
- **Références.** OP-N133 ; R-13.

## ADR-200 — Mission 9b : unicité des lignes de relevé par compte (renforcement) ; correction de `data-model.md`

Relecture de WP02 (cycle 3) ; consigné par WP14.

- **Statut** : Acceptée. **Renforcement** (se fait, puis se consigne).
- **Contexte.** La contrainte globale `UNIQUE (source, external_ref)` de `external_statement_line` permettait à un prestataire de bloquer l'import d'un autre (déni de service) et de lire par la collision qu'une référence existait ailleurs (fuite entre prestataires).
- **Décision.** La contrainte globale est retirée (0083) ; l'index unique `(account_id, source, external_ref)` reste, avec `ON CONFLICT` explicite. La note de `data-model.md` (l. 51) qui conservait l'ancienne contrainte « par prudence » est corrigée par cet ADR : la contrainte n'est plus en place.
- **Tests.** `tests_statements.sql` (attaque inter-prestataires : créées = 2, déjà présentes = 0 des deux côtés) ; `reconciliation/import-statement.spec.ts`.
- **Limites résiduelles.** OP-N134, OP-N135, OP-N136 (`explained_by_anomalies` non exposé, deux lignes pour une anomalie). **Références.** OP-N146.

## ADR-201 — Mission 9b : renforcements de la phase 1 de base (WP02, WP03, WP04, WP05)

**Mise à jour du 19/11/2026 (mission 11a)** : OP-N145 est levé par la mission 11a : garde
d'insertion de `refund_request` et ancienne signature `refund_deposit_for_session` retirée ;
`refund_deposit(uuid, uuid)` gardée interne ; voir ADR-219.

Décision du porteur n° 6 du 17/11/2026 et relectures ; consigné par WP14.

- **Statut** : Acceptée. **Renforcements.**
- **Décisions faites.** (1) `closing_step_scope_guard` : les transactions d'une étape appartiennent au grand livre de l'événement (WP02). (2) `create_payout_batch` refuse une demande d'approbation non `APPROVED` ou d'une autre action que `PAYOUT` (`CL029`, `CL001`), exige auteur ≠ demandeur et valideur ≠ décideur ; `payout` exige `initiated_tx_id`, et `settled_tx_id` au règlement, avec clés étrangères composites vers le grand livre (WP03, décision 6). (3) Borne du droit net en base, `CL055`, relue sous verrou, sans soustraire les `INITIATED` déjà débités (WP03, R-07). (4) Conditions de passage ajoutées : `NO_OPEN_CASH_SESSION`, `PSP_RECONCILED` calculée, `CLOSING_STEPS_DONE`, `REFUND_DEADLINE_REACHED` (WP02, R-05, décision 6 : suites générées adaptées par les générateurs). (5) `ops_verify_audit_chain` ajoutée : FR-020 exige les deux chaînes (WP05).
- **Limites de ces renforcements.** CHECK de `payout` posés `NOT VALID` (aucune ligne ancienne) ; `INSERT` direct d'une demande de remboursement en `PAID` encore possible et anciennes signatures de `refund_deposit*` conservées (OP-N145).
- **Tests.** `tests_closing_conditions.sql`, `tests_payouts.sql` (118 tests), tests_refund_transitions.sql (169), `tests_ops_functions.sql`, `tests_event_ledger.sql`, `tests_grand_livre_cashless.sql` et `scenario_reference_test.sql` (régénérés par `gen_tests.py`, `gen_golden.py`).
- **Références.** OP-N145, OP-N146.

## ADR-202 — Mission 9b : rapprochement automatique par signe et montant (renforcement)

Décision du porteur n° 7 du 17/11/2026 (constat de WP09) ; consigné par WP14.

- **Statut** : Acceptée. **Renforcement.**
- **Contexte.** `import_statement_lines` rapprochait sur la seule référence, sans comparer signe ni montant : une ligne de signe contraire ou de montant faux était rapprochée à tort.
- **Décision.** Le rapprochement automatique n'a lieu que si la ligne a le signe du mouvement net de la transaction sur le compte et un montant égal au net, ou au brut (somme des postings de même signe : frais PSP portés par l'organisateur ou le prestataire sur le même compte). Corrigé dans `0083` par un nouveau cycle de WP02.
- **Tests.** `tests_statements.sql` §3b (signe contraire, montant différent) et §3c (+1000/−30 : 1000 et 970 rapprochées, 985 et −1000 non) ; `reconciliation/match-statement-line.spec.ts` (« signe et montant »).
- **Limite résiduelle.** OP-N135 (une transaction, plusieurs lignes).

## ADR-203 — Mission 9b : recrédit d'un `FAILED` et rapprochement, verrou de `refund_request` (levée d'OP-N126) ; arbitrages de la route 15

**Mise à jour du 19/11/2026 (mission 11a)** : OP-N140 est levé par la mission 11a : IBAN masqué dans
`redact.ts` et chiffré au repos aux trois emplacements, clé en configuration de l'API (écart
accepté, OP-N150) ; voir ADR-218.

Décisions du porteur n° 13 (16/11/2026) et n° 14 (17/11/2026) ; consigné par WP14 d'après WP11 et le cycle de WP02.

- **Statut** : Acceptée. **Renforcement.**
- **Décision.** (1) `confirm FAILED` est refusé `409` si une ligne de relevé est rapprochée à la transaction du remboursement. (2) La fenêtre de course (rapprochement validé entre la lecture et le `REVERSAL`) est fermée par la base : `match_statement_line` et le rapprochement automatique d'`import_statement_lines` verrouillent d'abord (`FOR UPDATE`, ordre des identifiants) les `refund_request` liées à la transaction ou à la référence, puis refusent (`CL043`, manuel) ou laissent non rapprochée (automatique) une ligne dont la demande est `FAILED`. Ordre des verrous : la demande de remboursement passe en tête (`interfaces.md`). (3) Route 15 `createRefundRequest` : virement bancaire créé `REQUESTED`, numéro mobile étranger au titulaire vérifié passe par `AWAITING_HOLDER`, `extra_check` au-delà de `refund_new_number_max`.
- **Tests.** refunds/failed-recredit-bound.spec.ts ; `invariants-cloture/concurrency.spec.ts` (décision 14, deux connexions : cas déterministe où le recrédit est validé pendant que le rapprochement attend le verrou, et 8 courses réelles ; échoue si le verrou est retiré de `match_statement_line`, mutation prouvée) ; `tests_statements.sql`.
- **Limites résiduelles.** OP-N144 (aucune voie de contournement), OP-N140 (`redact.ts` ne masque pas l'IBAN ; IBAN en clair au repos). **Références.** OP-N126 (levé), OP-N123 (levé).

## ADR-204 — Mission 9b : versements (rôle selon le bénéficiaire, droit net, export) ; résultat d'approbation `WALLET_REFUND` (OP-N137, OP-N147)

**Note du 25/12/2026 (mission MU)** : l'ancien modèle étant retiré, un lot demandé par `requestPayoutBatch` ne vise plus que la
redevance (`PLATFORM`) et la casse légale (`LEGAL`), à deux `OPERATOR_ADMIN` (ADR-418) ; l'`ORGANIZER_ADMIN` n'y a plus accès (OP-N391).

**Mise à jour du 19/11/2026 (mission 11a)** : OP-N137 est levé par la mission 11a (garde de
décision, refus par classe, audit du rejeu, `409 APPROVAL_INVALID` exact) ; voir ADR-220.

Décisions du porteur n° 4 (rôle), n° 8 et n° 9 du 17/11/2026 ; consigné par WP14. Contradiction 1 de `research.md`.

- **Statut** : Acceptée (amendement de `SPECIFICATION.md` §3.2).
- **Décision.** (1) Le rôle de l'action `PAYOUT` dépend du bénéficiaire : `ORGANIZER_ADMIN` pour les commerçants et l'organisateur, `OPERATOR_ADMIN` pour le prestataire et la plateforme ; un lot mixte exige les deux rôles chez l'auteur et le valideur. §3.2 amendée en conséquence. (2) Droit disponible : `net_claim = party_position + pending_payouts`, `available = party_position` ; la description de `net_claim` d'`openapi.yaml` (« Droit net (`party_position`) ») est à préciser, texte seul, par l'équipe du contrat. (3) Export CSV du lot : numéro en chiffres seuls (sans `+`), neutralisation des formules de `Csv.write` intacte. (4) Mineurs de WP08 : OP-N137.
- **Défaut relevé par WP14, corrigé par ADR-211.** Le masque d'`approval.mapper.ts` couvre `payload` mais non `result` : le numéro d'un `WALLET_REFUND` exécuté est en clair dans l'audit et `GET /approval-requests` (OP-N147), à soumettre au porteur.
- **Tests.** `payouts/payout-batch.spec.ts`, `payout-confirm.spec.ts`, `payout-export.spec.ts`, `entitlements.spec.ts` ; `invariants-cloture/payment-data-exposure.spec.ts`.

> Note du 26/11/2026 : modifiée par ADR-295 et ADR-296. Les versements sont préparés par le système à leur date (plus d'auteur humain) puis validés ; la redevance de la plateforme est validée par la plateforme, non plus par l'`OPERATOR_ADMIN` ; le droit disponible et l'export restent.

## ADR-205 — Mission 9b : étapes de clôture (régularisation `NET_OF_REFUNDS`, casse `OPERATOR`, verrous, portée) (OP-N141)

**Mise à jour du 18/11/2026 (mission 11a)** : OP-N141 est levé par la mission 11a (plafond de
l'écart de régularisation `OPERATOR_FEE`) ; voir ADR-220.

Décisions du porteur n° 10 et n° 11 du 17/11/2026 ; consigné par WP14 d'après WP07. Contradiction 4 de `research.md`.

- **Statut** : Acceptée.
- **Décision.** (1) Régularisation `NET_OF_REFUNDS` : le constructeur `OPERATOR_FEE` accepte, pour la seule variante `REGULARIZATION`, un écart explicite (frais bruts − frais nets, même règle min/max/fixe) en une transaction inversée ; la matrice des statuts n'est pas élargie (retouche hors carte de `ledger/builders/closing/fees.ts`). (2) `breakage_destination = OPERATOR` : 100 % de la casse au prestataire, `breakage_organizer_bps` ignoré (contradiction 4 tranchée). (3) Clé de verrou `closing-step:<événement>:<étape>` (même que `record_closing_step`, migration 0084). (4) Renforcement : un grand livre à portée organisateur est refusé (`422`) sur les sept étapes.
- **Limite résiduelle.** OP-N141 (écart borné par `requirePositive`).
- **Tests.** `closing/closing-steps.spec.ts`, `closing-variants.spec.ts`, `closing-order.spec.ts`, `closing-replay.spec.ts`, `invariants-cloture/concurrency.spec.ts` (étapes concurrentes) ; `scenario/closing-journey.spec.ts`.

> Note du 26/12/2026 : le point (2) de la décision (casse `OPERATOR` entière au prestataire) est remplacé par ADR-438. Statut : modifiée par ADR-438.

## ADR-206 — Mission 9b : réclamations tardives (charge revalidée, LEGAL refusé, CASH, remboursement sans frais) (OP-N138)

Décision du porteur n° 12 du 17/11/2026 ; consigné par WP14 d'après WP10.

- **Statut** : Acceptée. **Renforcement** (charge revalidée) et règle voulue (sans frais).
- **Décision.** (1) La charge d'une réclamation est revalidée à l'exécution ; (2) un bénéficiaire `LEGAL` est refusé ; (3) un remboursement tardif sur grand livre `LOCKED` est écrit sans frais (deux lignes seulement, `check_late_claim`, `waiveFee` réservé au back-office), règle voulue ; (4) `CASH` exige une session de caisse ouverte par l'auteur, donc inatteignable sur un grand livre `LOCKED` (OP-N138).
- **Tests.** late-claims/late-claim.spec.ts, late-adjustment.spec.ts, money-account.spec.ts (la base refuse sur `LOCKED` une ligne de frais, `CL024`).

## ADR-207 — Mission 9b : remboursement tardif en mobile money vers un autre numéro, sans code de vérification (OP-N139)

Décision du porteur n° 13 du 17/11/2026 ; consigné par WP14.

- **Statut** : Acceptée. **Écart accepté.**
- **Décision.** Une réclamation tardive de `WALLET_REFUND` peut payer en Wave ou Orange Money vers un numéro autre que celui du festivalier, sans le code à usage unique de l'ADR-76. Contrôle : seconde personne obligatoire (la base refuse `created_by = approved_by`), preuve (`proof`), bornes de `check_late_claim`.
- **Risque.** Deux administrateurs complices peuvent envoyer un remboursement tardif vers un numéro non vérifié.
- **Test de la limite.** late-claims/late-claim.spec.ts (« deux personnes : l'auteur ne valide pas sa demande ») : échoue si une seule personne suffit.
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Code envoyé au numéro de destination avant paiement.

## ADR-208 — Mission 9b : contradictions 2, 3 et 5 de `research.md`

Décisions du porteur du 17/11/2026 ; consigné par WP14.

- **Statut** : Acceptée.
- **Contradiction 2 (réclamations tardives).** Le contrat n'écrivait que l'annulation de casse et le remboursement : `ADJUSTMENT` est ajouté (route 14 `postLateAdjustment`, action d'approbation `ADJUSTMENT`).
- **Contradiction 3 (figeage).** « Montant et frais figés après `REQUESTED` » (OP-N130) était faux pour le code, qui recalcule à l'approbation : spécification amendée, figés après `PROCESSING` (`refund_request_transition_guard`).
- **Contradiction 5 (conditions de passage).** `CASH_DESKS_COUNTED` reste sous `SETTLING` ; `NO_OPEN_CASH_SESSION` bloque dès `RECONCILING`. Aucune modification de `CASH_DESKS_COUNTED`.
- **Tests.** late-claims/late-adjustment.spec.ts, tests_refund_transitions.sql, `closing/status-conditions.spec.ts`.

## ADR-209 — Mission 9b : relevés et export comptable (ventes internes, `closing_balance`, bornes UTC) (OP-N142, OP-N143)

Décisions du porteur n° 15, 16 et 17 du 17/11/2026 ; consigné par WP14 d'après WP13.

- **Statut** : Acceptée.
- **Décision.** (1) Relevé de l'organisateur : catégorie « Ventes internes » (comptes `MERCHANT` des participations `INTERNAL`, `payout_to` = organisateur, `PURCHASE`/`REVERSAL` sans règle de frais), conforme à `SPECIFICATION.md` §12.3. (2) `closing_balance` (facultatif) non servi dans le relevé JSON (p95 2,2 s sans index couvrant) : reporté, OP-N143. (3) **Renforcement** : les bornes de période de l'export comptable sont des jours UTC (`($3::date)::timestamp AT TIME ZONE 'UTC'`), indépendantes du fuseau de la session ; retouche hors carte de `statements/accounting-export.service.ts`.
- **Tests.** `statements/party-statement.spec.ts` (cas de vente du bar interne), `accounting-export.spec.ts`, `invariants-cloture/utc-bounds.spec.ts` (23:30 et 00:30 UTC sous `Pacific/Auckland`, `America/Los_Angeles`, UTC ; échoue sans le correctif, mutation prouvée), `statements/statement-latency.spec.ts` (NFR-004 sans `SKIP_LATENCY`).
- **Limites.** OP-N142, OP-N143.

## ADR-210 — Mission 9b : levées d'OP-N82 (rapprochement), OP-N123, OP-N124, OP-N126, OP-N128, OP-N130

Consigné par WP14 le 17/11/2026 d'après les notes de lane de WP02, WP04, WP09 et WP11 (SC-006).

- **Statut** : Acceptée. Chaque levée a son test, nommé dans la ligne correspondante de `POINTS_OUVERTS.md` : OP-N82 (anomalies PSP prises en compte, `reconciliation-state.spec.ts`, `tests_statements.sql`) ; OP-N123 (create-backoffice.spec.ts) ; OP-N124 (journey-limits.spec.ts inversé, `customer-auth/verify-then-consume.spec.ts`) ; OP-N126 (ADR-203) ; OP-N128 (journey.spec.ts (a), release-cumul-lock.spec.ts) ; OP-N130 (tests_refund_transitions.sql). ADR-191 (OP-N126), ADR-192 (OP-N124), ADR-195 (OP-N128) et ADR-196 (OP-N130) restent la référence du contexte d'origine ; leur condition de levée est remplie.
- **Reste ouvert.** OP-N3 (aucun jeu de correspondance SYSCOHADA livré), la partie « remboursement par l'adaptateur » d'OP-N82 (12b).

## ADR-211 — Mission 9b : masque du résultat des demandes d'approbation (levée d'OP-N147)

Décision de l'orchestrateur du 17/11/2026 (renforcement, règle 1 de `CLAUDE.md`) ; consigné par WP14.

- **Statut** : Acceptée. **Renforcement.**
- **Contexte.** Le masque de WP08 couvrait `payload` mais non `result` : le numéro d'un `WALLET_REFUND` exécuté était en clair dans `GET /approval-requests` et l'audit `APPROVAL_EXECUTED` (FR-024).
- **Décision.** `approvalRequestDto` applique `maskPaymentData` à `result` ; l'audit recopie ce DTO (même chemin), donc masqué aussi. Retouche hors carte de `approval/approval.mapper.ts`.
- **Test.** `invariants-cloture/payment-data-exposure.spec.ts` ; late-claims/late-claim.spec.ts (FR-024, filtré sur ses objets). **Références.** OP-N147, ADR-204.

## ADR-212 — Mission 9b : ligne de relevé importée après le recrédit d'un `FAILED` (reste d'OP-N126)

Relevé par les relectures de WP11 et de la mission ; consigné le 17/11/2026.

- **Statut** : Acceptée. **Écart accepté (limite structurelle).**
- **Contexte.** ADR-203 ferme la course entre un rapprochement validé et le `REVERSAL`. Le recrédit reste possible tant qu'aucune ligne n'est importée : la banque n'est pas encore connue.
- **Décision.** Une ligne importée après le recrédit reste « non rapprochée » (automatique) ou est refusée (manuel) ; seule l'alerte générique `statement-unmatched` est levée. Aucune alerte dédiée « paiement vu à la banque après recrédit » en 9b.
- **Risque.** Double versement possible, signalé tardivement et sans lien avec la demande.
- **Mission qui le lève.** 12b (alertes, avec envoi à une personne). **Condition de levée.** Alerte dédiée à l'import.
- **Test.** `tests_statements.sql` (section 4b) ; `invariants-cloture/consignation.spec.ts`. **Références.** OP-N148, ADR-203, OP-N126.

## ADR-213 — Mission 9b : renommage des enums Dart générés

Décision n° 6 du porteur (17/11/2026) ; consigné le 17/11/2026.

- **Statut** : Acceptée. Changement de contrat de compilation, pas un affaiblissement de sécurité.
- **Contexte.** Les valeurs ajoutées à `openapi.yaml` par la mission déplacent la numérotation des enums anonymes générés pour Dart.
- **Décision.** `Event.status` passe de `Status4` à `Status5` et `TokenFamily.status` de `Status5` à `Status6`. Les équipes clientes qui nomment ces types doivent les renommer ; la note `docs/REPONSE-ENDPOINTS-BACKOFFICE-9B.md` le dit.
- **Références.** OP-N146 (liste des renforcements et remarques), ADR-200.

## ADR-214 — Mission 9b : seconde personne pour `PAYOUT_FAILED` (amende FR-012)

Décision n° 18 du porteur (17/11/2026, revue post-fusion, RISK-1) ; consigné le 17/11/2026.

- **Statut** : Acceptée. **Renforcement** (règle 1 de `CLAUDE.md`) ; amende FR-012. **Modifiée par ADR-397** : `PAYOUT_CONFIRMED` passe aussi à deux personnes.
- **Contexte.** `settle_payout` (0085) écrivait le résultat d'un versement avec une seule personne et inscrivait comme valideur de la transaction `BACKOFFICE` celui du lot, qui n'avait pas agi. Un `PAYOUT_FAILED` recrédite le droit : une seule personne pouvait faire sortir puis rentrer l'argent (même risque que le `FAILED` d'un remboursement, décision 13 et ADR-191 de la 9a).
- **Décision.** `PAYOUT_FAILED` exige une personne distincte du préparateur (`payout.initiated_by`, auteur de la demande d'approbation) et du valideur (`payout.approved_by`). Elle est le valideur réel de la transaction ; l'auteur de la transaction est le préparateur. `PAYOUT_CONFIRMED` reste à une seule personne (inchangé). Le refus est `403 FORBIDDEN` côté API (code existant, détail « Un échec ne peut être déclaré par la personne qui a préparé ou validé le lot de versements. ») et `CL041` côté base (code existant, déjà mappé `FORBIDDEN`). Aucun code ajouté au contrat ; `openapi.yaml` inchangé.
- **Mise en oeuvre.** Migration `0089_payout_failed_second_person.sql` (`CREATE OR REPLACE` de `settle_payout`, 0085 intacte) ; garde dans `payouts.service.ts` avant toute écriture.
- **Tests.** `tests_payouts.sql` (préparateur refusé, valideur refusé, tiers admis avec valideur enregistré) ; `payouts/payout-confirm.spec.ts` (HTTP et base) ; mutation : sans la garde, ces tests échouent. **Références.** OP-N137, OP-N126, ADR-204, FR-012.
- **Fichier à faire relire par une personne.** `0089_payout_failed_second_person.sql` (`settle_payout`).

## ADR-215 — Mission 9b : ajouts du contrat admis par le contrôle de stabilité, descriptions réécrites épinglées

Décision du porteur : 18/11/2026 ADR-215

- **Statut** : Acceptée. Changement d'un garde-fou de la mission 8 (NFR-012, A23), resserré au pointeur près ; pas
  un affaiblissement : aucune différence non épinglée n'est admise.
- **Contexte.** La CI de la PR #18 refusait le contrat de la 9b : `tools/contract-stability/check.mjs` compare
  `openapi.yaml` à la référence `d2a7c538` et n'admet que les ajouts de `contract-baseline.json`, où les 20
  opérations validées par le porteur (décision 5 du 17/11/2026) n'avaient jamais été inscrites. Trois descriptions
  sont aussi réécrites : `IdempotencyKey` (`exportPayoutBatch` ajouté à la liste des réponses non conservées),
  `ProblemCode` (ligne de `PAYOUT_EXCEEDS_ENTITLEMENT`) et `StatusCondition.code` (trois valeurs de condition
  nouvelles, `PSP_RECONCILED` calculée). `code` étant une chaîne libre, cette description est la seule déclaration
  de ces valeurs dans le contrat : les retirer n'était pas neutre.
- **Décision.** (1) Les 39 ajouts de la 9b (18 chemins, 1 opération, 19 schémas, 1 valeur de `ProblemCode`) sont
  inscrits à leur pointeur exact avec l'empreinte de leur contenu. (2) `check.mjs` admet une entrée `description` :
  un `CHANGE` n'est admis que si le pointeur finit par `/description`, si le texte d'avant égale le texte épinglé et
  si l'empreinte du texte d'après égale celle épinglée. Les 3 descriptions sont épinglées ainsi. La référence
  `d2a7c538` reste la même ; décompte `x-edge-available` inchangé (16).
- **Risque.** Une description épinglée peut décrire un comportement qui change sans que l'outil le voie ; c'est
  déjà le cas de tout ajout épinglé.
- **Tests.** `check.test.mjs` : texte exact admis ; autre texte au même pointeur refusé ; entrée `description`
  sur un `operationId` refusée (mutation : sans la restriction à `/description`, ce test échoue) ; texte d'avant
  différent refusé ; T6 (description d'une route de la passerelle) toujours refusé ; 71 différences admises sur le
  contrat réel.
- **Suite.** Chaque mission qui ajoute au contrat doit inscrire ses ajouts dans `contract-baseline.json`, avec une
  décision du porteur, avant sa PR vers `main`.
- **Fichiers à faire relire par une personne.** `tools/contract-stability/check.mjs`,
  `tools/contract-stability/contract-baseline.json`.

## ADR-216 — Mission 11a : lots et statut des bracelets par fonctions (OP-N60, OP-N79)

Suite d'ADR-97 et d'ADR-127. Décision du porteur du 15/10/2026 (ADR-97) et du 26/10/2026 (ADR-127) ;
levée consignée le 18/11/2026 (OP-N79) et le 19/11/2026 (OP-N60).

- **Statut** : Acceptée. **Renforcement** (règle 1 de `CLAUDE.md`) : fait puis consigné ; aucun
  affaiblissement.
- **Contexte.** `cashless_app` écrivait directement `media_batch` (lot né `ACTIVE` ou `CLOSED`,
  clôture sans `close_batch`, quantité, index de clé) et le statut des bracelets sans motif ; rien
  dans le schéma n'imposait que le vendeur d'une vente soit celui de sa session.
- **Décision.** Migration `0091` : `create_media_batch` (lot né `ORDERED`, auteur obligatoire,
  historique « Création du lot ») et `update_media_batch` (liste blanche, `CL056`) ;
  `set_media_batch_status`, `media_set_status` et `issue_claim_codes` passent `SECURITY DEFINER` à
  corps identique, filtrés par `media_session_operator()` ; `media_set_status` limité à `SUSPENDED`
  et `BLACKLISTED`. `post-roles.sql` §13 retire `INSERT`/`UPDATE` de `media_batch` et `UPDATE
  (status)` de `media`, et laisse deux colonnes à `UPDATE` de `media`. Migration `0090` : clé
  étrangère `sale_attribution_session_vendor_fk` sur `(vendor_session_id, vendor_id)`. Routes
  inchangées (FR-004).
- **`EXECUTE` ajoutés (NFR-003 amendé), listés et figés** dans `tests_execute_grants.sql` :
  `create_media_batch`, `update_media_batch` ; ce sont des fonctions `DEFINER` qui remplacent un
  droit retiré.
- **Risque résiduel.** Verrou consultatif pris avant la RLS (OP-N161).
- **Tests.** Levée : `tests_media_batch_functions.sql`, `tests_vendor_session_key.sql`,
  `tests_11a_rights.sql`, `media/blacklist.spec.ts` (« OP-N60 levée »), `media/batches.spec.ts`.
  Borne inversée : `tests_media_api.sql`, `tests_media_claims.sql`, `tests_media_reinstate.sql`.
  Mutations : `p_to` retiré (échec `CL020`), `DROP` de la clé étrangère (échec `23503`), `GRANT
  UPDATE (status)` et `GRANT INSERT` (échec 42501), verrou neutralisé (échec). **Test de borne**
  d'OP-N161 (19/11/2026, `3c112821`) : `media/batches-op-n161.spec.ts` (`PATCH` de B sur le lot de
  A :
  `404`, aucune donnée, aucune écriture, aucun audit ; clé de verrou préfixée et propre au lot ; RLS
  de `media_batch` active). Le retard lui-même n'est pas figé.
- **Suite.** Aucune mission à lever. **Report.** `PROMPTS-A-ENVOYER.md` (11a) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `0090`, `0091`, `post-roles.sql` §13.

## ADR-217 — Mission 11a : processus `vendor-pin`, appel signé, anti-rejeu (OP-N76)

Suite d'ADR-121. Décision du porteur du 22/10/2026 (ADR-121) ; décision du 19/11/2026 (anti-rejeu) ;
levée consignée le 19/11/2026.

- **Statut** : Acceptée. **Renforcement** ; limite résiduelle acceptée (OP-N151).
- **Contexte.** Le PIN des vendeurs était vérifié dans l'API : la base rendait l'empreinte
  (`begin_vendor_pin_check`) et ouvrait la session sur la transaction de l'API
  (`open_vendor_session`) ; une API compromise pouvait ouvrir une session sans vérification.
- **Décision.** Rôle `cashless_pin` et processus `vendor-pin` (loopback, port 3003), seul à lire
  l'empreinte et à ouvrir une session de vendeur ; `cashless_app` perd `EXECUTE` sur les deux
  fonctions. Appel interne de l'API authentifié par HMAC (`x-pin-ts` en millisecondes, fenêtre de 30
  s, **aucun repli** : si le processus est absent, l'ouverture échoue), `VENDOR_PIN_SECRET` lu par
  ce seul processus, dérivé d'idempotence resté dans l'API. 19/11/2026 : cache de signatures vues
  (20 000 entrées, plein = 401), rejeu refusé en 401, corps sans `rawBody` refusé. Production : le
  processus refuse de démarrer sans son secret (aucun faux).
- **Risque, raison, levée.** *PIN en transit* : l'API voit le PIN avant de l'envoyer ; une API
  compromise peut tester des PIN au rythme du décompte d'essais (même limite qu'avant, désormais
  nommée, OP-N151). Précisé le 20/11/2026 (revue post-fusion, N-3) : un processus d'API entièrement
  compromis peut aussi **remplacer** le PIN (empreinte calculée par `POST hash`, puis
  `set_vendor_pin`, qui remet le compteur à 0 et lève le blocage) et ouvrir ensuite une session ;
  le changement est audité et ferme les sessions. Une connexion SQL seule ne le peut pas. Raison :
  seule une preuve du PIN que l'API ne voit pas la lève, et elle vient de l'app. **Mission qui la lève : 12 (avec OP-N56, 12b).** Condition : preuve du PIN calculée par
  l'app et vérifiée par le processus. Autres limites : OP-N154, OP-N158, OP-N159.
- **Limite : renvoi après une API tombée (OP-N158).** La session est ouverte par le processus hors
  de la transaction de l'API. Si l'API tombe **après** la validation de la clé d'idempotence, le
  renvoi de la clé rend `409` sans rouvrir de session et l'essai suivant est compté. Si elle tombe
  **avant** la validation (entre l'appel au processus et la validation), la clé est relâchée et le
  renvoi ouvre une nouvelle session comptée, qui **remplace l'ancienne** : cas non figé. Risque :
  un essai compté en trop, aucun accès gagné. Mission qui la lève : 13. Condition : décision du
  porteur.
- **Tests de borne (19/11/2026, `d7d1d139`).** `vendors/vendor-pin-bounds.spec.ts` (OP-N151 : le PIN
  n'est ni en base ni dans un journal ; OP-N158 ; OP-N159 : `23505` vers `409 CONCURRENT` puis `429`
  avec `Retry-After: 1`), `unit/architecture.spec.ts` (OP-N151, OP-N159 c),
  `vendor-pin-call-replay.spec.ts`
  (fenêtre 30 s, garde 70 s, cache 20 000). Le module argon2 reste chargé par l'API via
  `idempotency/idempotency.interceptor.ts` (dérivé d'idempotence, ADR-126), usage légitime ;
  seul le chargement par `vendors/` est supprimé (`common/pin-pattern.ts`).
- **Tests.** Levée : `vendor-pin-process.spec.ts`, `vendor-sessions.spec.ts`,
  `vendor-pin-call-replay.spec.ts`, `tests_11a_rights.sql`, `architecture.spec.ts` (secret lu par le
  seul processus), `config.spec.ts`, `production-guard`. Mutations : repli, garde HMAC, fenêtre,
  lecture du secret hors processus, cache anti-rejeu, refus de `rawBody`. Latence NFR-001 : p95 211
  ms.
- **Report.** `PROMPTS-A-ENVOYER.md` (12, 12b) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `main.vendor-pin.ts`,
  `vendor-pin-call-signature.ts`, `vendor-pin-call.guard.ts`, `vendor-pin.digester.ts`,
  `vendors/vendor-pin.client.ts`, `post-roles.sql` §13 (rôle `cashless_pin`).

## ADR-218 — Mission 11a : IBAN masqué et chiffré, clé dans l'API (OP-N140)

Suite d'ADR-203. **Décision du porteur du 18/11/2026** (décision différée n° 1 du plan) ; levée
consignée le 19/11/2026.

- **Statut** : Acceptée. Levée d'OP-N140 ; **écart accepté** à la décision de la spec (chiffrement
  par le service de clés existant).
- **Contexte.** `errors/redact.ts` ne masquait pas l'IBAN et l'IBAN était en clair à trois endroits
  (`refund_request.iban`, `payout.iban`, `approval_request.payload`, amendement de FR-010). La spec
  supposait un service de clés utilisable ; or le processus public n'en a aucun port et seul un faux
  existe, alors que l'export CSV qui doit rendre l'IBAN est servi par ce processus.
- **Décision.** Masque par champ et par forme dans `redact.ts` ; coffre `IbanVault` AES-256-GCM (IV
  aléatoire, AAD liée au prestataire), enveloppe `enc:v1:<kid>:…`, anneau `IBAN_KEYRING` et
  `IBAN_ACTIVE_KID` lus en configuration de l'API ; démarrage refusé en production sans anneau ni
  avec une clé de test (aucun faux) ; migration `0093` (`CHECK … NOT VALID` sur les deux tables) ;
  ouverture de l'enveloppe dans `exportBatch` seulement ; champ `iban_mask` pour l'affichage.
- **Risque.** La clé d'anneau est dans le processus public : une API compromise lit la clé et ouvre
  les IBAN qu'elle peut lire (OP-N150). Gain conservé : base, sauvegardes, réplicas, autres rôles,
  injection SQL en lecture.
- **Raison.** Aucun port KMS dans ce processus ; seul un faux existe. **Options écartées** : (1) KMS
  (impossible sans adaptateur réel) ; (2) masque seul, chiffrement reporté (laisserait l'IBAN en
  clair en base).
- **Mission qui le lève.** 12b. **Condition de levée.** Vrai KMS : `IBAN_KEYRING` retiré de la
  configuration de l'API, export servi derrière un port du service de clés (décision du porteur sur
  le contrat).
- **Tests de borne.** `unit/config.spec.ts` (production sans anneau refusée),
  `tests_iban_sealed.sql` (aucun clair en base), `unit/architecture.spec.ts` (aucun port de clés
  dans l'API publique). Limites voisines : OP-N155. **OP-N156 levé le 19/11/2026 par renforcement**
  (décision du porteur, `3c112821`) : `redact.ts` masque aussi `msisdn` et les IBAN libres à tirets,
  espaces insécables ou collés (`unit/errors/redact.spec.ts`) ; limites : nombre signé de 7 chiffres
  ou plus masqué à tort, numéro national sans `+` masqué seulement par nom de champ.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `errors/redact.ts`, `common/iban-vault.ts`,
  `config/config.ts` (anneau), `0093_iban_sealed.sql`.

## ADR-219 — Mission 11a : garde d'insertion des remboursements (OP-N145)

Suite d'ADR-201. **Décision du porteur du 18/11/2026** (décision différée n° 2) ; levée consignée le
19/11/2026.

- **Statut** : Acceptée. **Renforcement**, avec un écart à FR-012 accepté et neutre pour la
  sécurité.
- **Décision.** Migration `0092` : déclencheur `refund_request_insert_guard` (`CL057`, `409
  CONFLICT_STATE`, code existant) qui refuse tout `INSERT` hors état initial ; `INSERT` de
  `cashless_app` limité par colonne ; `refund_deposit_for_session(uuid, uuid)` retirée (seule
  accordée à l'API, appelée par aucun code TypeScript). `refund_deposit(uuid, uuid)` est **gardée**
  : appelée par `refund_deposit_from_balance` (0041), par `gen_tests.py` et définie dans le schéma
  de référence (C-004 : non modifiables ici) ; exécutable par aucun rôle applicatif.
- **Risque.** Neutre (OP-N153). Les superutilisateurs sont hors du déclencheur (fixtures du
  propriétaire ; ils pouvaient déjà le désactiver) et le `CHECK` d'IBAN `NOT VALID` bloque le
  changement d'état d'une ancienne ligne en clair (OP-N155).
- **Mission qui le lève.** Prochain remaniement du générateur et du schéma. **Condition.** Retrait
  de la fonction avec ses appelants.
- **Tests.** Levée : tests_refund_insert_guard.sql, `tests_11a_rights.sql`,
  tests_refund_transitions.sql, `invariants-cloture/limits-9b.spec.ts` (borne inversée). **Test de
  borne** de l'écart : `tests_11a_rights.sql` (« exécutable par aucun rôle ») ; OP-N155(b) :
  `tests_11a_bounds.sql` (`bde1d13b`, la garde n'exclut que les superutilisateurs). Mutations :
  déclencheur désactivé, `GRANT INSERT (status, external_reference)`.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md`.
- **Fichiers à faire relire par une personne.** `0092` (`refund_request_insert_guard()`).

## ADR-220 — Mission 11a : versements et plafond de régularisation (OP-N137, OP-N141)

Suite d'ADR-204 et d'ADR-205. Levée consignée le 18/11/2026 (OP-N141) et le 19/11/2026 (OP-N137) ;
test de l'exécution ajouté
le 19/11/2026 sur décision du porteur.

- **Statut** : Acceptée. **Renforcement** ; amendement de FR-016.
- **Décision.** Crochet `guardDecision(ctx, decision)` avant `decide` (approbation et refus) :
  approbateur du mauvais rôle `403`, demande `PENDING`, rien d'écrit ; **le refus exige aussi la
  classe de bénéficiaire** (renforcement de FR-014, signalé) ; audit `PAYOUT_CONFIRM_REPLAYED` sur
  un `confirm` rejoué ; **auto-approbation : exactement `409 APPROVAL_INVALID`** (`CL023` ;
  amendement de FR-016, la spec disait `403`, ce qui aurait changé une route, C-002). Plafond de la
  régularisation `OPERATOR_FEE` : l'écart ne dépasse pas les frais bruts (`operatorFeeTotal`).
  Charge forgée en clair : `422` dès le crochet.
- **Risque.** Export illisible : `500` sans valeur (échec fermé) ; `canSee` montre un lot mixte en
  lecture (OP-N160).
- **Tests.** Levée : `payout-guard-decision.spec.ts`, `payout-confirm.spec.ts`,
  `payout-batch.spec.ts`, `closing/closing-variants.spec.ts`. Borne inversée : le test
  d'auto-approbation n'accepte plus `[403, 409]`. Mutations : `guardDecision` retiré (4 échecs),
  audit du rejeu retiré, repli sur le brut à l'export, `checkSealed` retiré (échec, `414e35f2`),
  contrôle du plafond retiré (8 échecs), `>` en `>=` (3).
- **Mission qui le lève (résiduel).** 11 pour `canSee` (OP-N160 b) ; condition : le back-office ne
  montre pas un lot mixte à une seule classe. **Tests de borne (`3c112821`).**
  `payouts/payout-export.spec.ts` (OP-N160 a : ligne illisible, `500`, aucun CSV partiel) et
  `payouts/payout-mixed-visibility.spec.ts` (OP-N160 b : lecture seule). **Report.**
  `PROMPTS-A-ENVOYER.md` (11) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `payouts/payout-action.ts`.

## ADR-221 — Mission 11a : grand livre rendu par l'inscription (OP-N116)

Décision du porteur du 18/11/2026 (specify) ; levée consignée le 19/11/2026.

- **Statut** : Acceptée. **Renforcement** (mineur de disponibilité).
- **Décision.** Migration `0094` : `register_edge_gateway` rend `(gateway_id, ledger_id)` et refuse
  en `CL058` un événement sans grand livre ou à deux devises ; `edge-admin register` lit la table
  rendue, écrit le fichier avec `ledger_id` et **refuse `--ledger`** (même vide ou identique) avant
  la base et le fichier : un script de site qui la passe encore casse volontairement (procédure §2 à
  jour).
- **Risque.** Aucun ; écart de périmètre accepté de `commands-other.spec.ts` (5 lignes au lieu de 3,
  OP-N162).
- **Tests.** Levée : `tests_edge_gateway.sql` (`CL058`), `tools/edge-admin/test/register.spec.ts`,
  `commands-other.spec.ts`. Mutation : refus de `--ledger` retiré, 3 échecs.

## ADR-222 — Mission 11a : App Attest côté serveur, non branché (OP-N64)

**Mise à jour datée d'ADR-106** (le texte historique reste). Décision du porteur du 18/11/2026
(specify) et décision n° 3 du plan.

- **Statut** : Acceptée. **OP-N64 n'est pas levé** : côté serveur prêt.
- **Décision.** Migration `0095` : table `device_app_attest_key`, `enroll_device` à 15 arguments (la
  clé App Attest est gardée à l'enrôlement ; `23505` converti en `422 ATTESTATION_FAILED`,
  renforcement) ; `IosAppAttestAssertionVerifier` vérifie la clé de l'appareil, le compteur
  strictement croissant et le lien avec la requête (`clientDataHash`), **sans aucun appelant en
  production** (voulu, test d'architecture) ; **la borne iOS reste** : `/media/auth-keys` refuse
  toujours iOS. **Un seul `EXECUTE` nouveau accepté : `advance_app_attest_counter(uuid, bytea,
  bigint)`** (`DEFINER`, `search_path = public, pg_temp`), liste figée.
- **Risque.** Déni de service : une API compromise peut faire avancer le compteur d'un appareil et
  le bloquer, sans gagner d'accès (OP-N152). Risque cryptographique : **vecteurs d'assertion générés
  localement ; un vecteur réel d'Apple est exigé avant la mission 12** (un double hachage ECDSA y
  serait invisible). Relecture du 19/11/2026 : conforme à la procédure d'Apple.
- **Mission qui le lève.** 12 : envoyer les assertions (transport ajouté au contrat `openapi.yaml`,
  soumis au porteur avant, inscrit dans `contract-baseline.json`, ADR-215), brancher le
  vérificateur, retirer la borne iOS. **Condition.** Terminal iOS sans assertion valide refusé ;
  assertion valide et compteur croissant acceptés ; vecteur réel d'Apple.
- **Tests de borne.** `tests_11a_bounds.sql` (`bde1d13b`, OP-N152 : `EXECUTE`, compteur strictement
  croissant, `REVOKED`, autre prestataire), `tests_execute_grants.sql` et `tests_11a_rights.sql`
  (liste figée),
  `assertion-architecture.spec.ts` (aucune route), `device-auth-matrix.spec.ts` et
  `media-port-swap.spec.ts` (borne iOS inchangée). Mutations de WP13 : toutes détectées.
- **Report.** `PROMPTS-A-ENVOYER.md` (12) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `attestation/ios-app-attest-assertion.ts`
  (cryptographie), `advance_app_attest_counter` (`0095`).

## ADR-223 — Mission 11a : décisions du porteur du 18/11/2026 et amendements de la spec

Consignation du 19/11/2026 (décisions du porteur du 18/11/2026 et du 19/11/2026).

- **Statut** : Acceptée. Renvoie à ADR-216 à ADR-222.
- **Décisions du porteur (18/11/2026).** (1) Clé d'IBAN en configuration de l'API (ADR-218,
  OP-N150). (2) `refund_deposit(uuid, uuid)` gardée interne (ADR-219, OP-N153). (3) Un seul
  `EXECUTE` nouveau pour `cashless_app` hors OP-N60 : `advance_app_attest_counter` (ADR-222,
  OP-N152). **19/11/2026** : cache anti-rejeu de l'appel signé vers `vendor-pin` (ADR-217) ; test
  d'ouverture de l'enveloppe à l'exécution des versements (ADR-220).
- **Amendements de la spec.** NFR-003 : les `EXECUTE` ajoutés portent sur des fonctions `DEFINER`
  listées et figées ; FR-016 : `409 APPROVAL_INVALID`, pas `403` ; FR-010 : trois emplacements de
  l'IBAN ; FR-012 : `refund_deposit(uuid, uuid)` gardée.
- **Décisions du porteur du 19/11/2026.** (a) Relance de Colima et du conteneur de test
  `cashless-platform-pg17` ; `cashless-api-db-1` (API partagée, port 5434) reste arrêté, à relancer
  par le porteur. (b) Tests de borne écrits **avant** la fusion (règle 3) : `tests_11a_bounds.sql`
  (`bde1d13b`), `3c112821`, `d7d1d139`. (c) `msisdn` et IBAN libres masqués : **OP-N156 levé le
  19/11/2026 par renforcement** (`3c112821`, ADR-218).
- **Contradiction CL058, tranchée par le porteur le 19/11/2026 : `interfaces.md` corrigé (CL058
  traduit par edge-admin, absent de l'API).** `interfaces.md` l. 44 attribuait à WP12 le mappage
  HTTP de `CL058` dans `sqlstate-map.ts` ; or `CL058` n'est levé que par `register_edge_gateway`
  via `edge-admin` (traduit par le `main.ts` de l'outil).
- **Fichiers à faire relire par une personne.** Liste complète : `docs/POINTS_OUVERTS.md` §11.

## ADR-224 — Mission 11a : limites résiduelles relevées en relecture (OP-N154 à OP-N162)

Consignation du 19/11/2026 (règle 3 de `CLAUDE.md`).

- **Statut** : Acceptée. Aucune ne bloque la production ; aucune n'élargit un droit. Chaque limite
  a sa fiche complète dans `docs/POINTS_OUVERTS.md` §11 (risque, raison, mission qui lève,
  condition de levée, test de borne, report) ; résumé :
  - **OP-N154** : secret du PIN réutilisé dans un autre processus, non détecté. Risque : séparation
    annulée sans alerte. Raison : inhérent à la séparation (un processus seul ne voit pas les
    autres). Mission : 12b (coffre, un secret par rôle). Condition : secrets distincts émis par le
    coffre. Contrôle de déploiement, non testable.
  - **OP-N155** : `CHECK` d'IBAN `NOT VALID` ; superutilisateurs hors de la garde. Risque : nul en
    pré-production. Raison : pas de donnée réelle. Mission : 12b (décision du porteur du
    19/11/2026), **condition bloquante de passage en production, bloque la production** : purge ou
    chiffrement des lignes anciennes de `refund_request` et `payout`, puis `VALIDATE CONSTRAINT` des
    deux `CHECK` avant la première donnée réelle ; statut des superutilisateurs réexaminé alors.
    Condition : aucune ligne en clair, `CHECK` validés. Test :
    `tests_iban_sealed.sql`, `tests_11a_bounds.sql`.
  - **OP-N156** : **levé le 19/11/2026 par renforcement** (limites résiduelles dans la fiche).
  - **OP-N157** : `INSERT` de `cashless_pin` sur `audit_log` non restreint à `VENDOR_*` ; rôle sans
    mot de passe. Risque : un processus compromis écrit d'autres actions d'audit de son
    prestataire. Raison : comportement des autres rôles de processus. Mission : 12b. Condition :
    politique `VENDOR_*`, secret du rôle émis par le coffre. Test : `tests_11a_bounds.sql`.
  - **OP-N158** : session ouverte hors transaction de l'API (renvoi après une API tombée, voir
    ADR-217). Risque : un essai compté en trop. Raison : le processus ne partage pas la transaction.
    Mission : 13. Condition : décision du porteur. Test : `vendor-pin-bounds.spec.ts`.
  - **OP-N159** : mineurs de `vendor-pin` (`23505` vers `409`, route non marquée `404`, argon2).
    Risque : nul. Raison : relecture. Mission : 13. Condition : tests figés (fait). Tests :
    `vendor-pin-bounds.spec.ts`, `architecture.spec.ts`.
  - **OP-N160** : versements, export illisible `500` (échec fermé voulu) et `canSee` d'un lot mixte.
    Risque : retard d'un export ; lecture seule d'un lot mixte. Raison : `canSee` relève des
    écrans. Mission : 11 (b), aucune (a). Condition : le back-office ne montre pas un lot mixte.
    Tests : `payout-export.spec.ts`, `payout-mixed-visibility.spec.ts`.
  - **OP-N161** : verrou avant RLS. Risque : retard d'un `PATCH` d'un lot par un autre prestataire,
    sans donnée. Raison : le verrou sérialise la lecture. Mission : 13. Condition : verrou pris
    après la lecture sous RLS. Test : `batches-op-n161.spec.ts`.
  - **OP-N162** : `--ledger` refusé. Risque : un script de site casse. Raison : le grand livre vient
    de la base. Mission : sans objet (voulu). Condition : aucune. Test : `register.spec.ts`.
- **Tests de borne.** Écrits avant la fusion (décision du porteur du 19/11/2026) ; ce qui reste non
  figé est listé dans la section 11 de `POINTS_OUVERTS.md`.
- **Déploiement.** En production, tout processus qui appelle `loadConfig` exige
  `VENDOR_PIN_CALL_KEY`, `IBAN_KEYRING` et `IBAN_ACTIVE_KID`.
- **Report.** `PROMPTS-A-ENVOYER.md` (11, 12b, 13) et `PRD.md`  ; OP-N155 : 12b, condition bloquante
  de production (`PRD.md` aussi).

## ADR-225 — Mission 10a : contrat, colonne `printed_number`, deux motifs de ligne et réponse `422` de `revokeKycVerification`

Décision du porteur du 20/11/2026 (au plan, puis le soir) ; consignation du 23/11/2026.

- **Statut** : Acceptée. Ajouts rétrocompatibles au contrat (C-001) ; ni route ni champ nouveau.
- **Contexte.** `printed_number` doit venir du fichier de l'imprimeur (troisième colonne facultative) ; l'import
  liste les lignes refusées par une énumération fermée ; `revokeKycVerification` répondait `422` sans que le contrat
  le déclare (motif absent ou de moins de 10 caractères).
- **Décision.** (1) Description du corps `text/csv` d'`importClaimCodeAssociations` : colonne `printed_number`.
  (2) Valeurs `BAD_PRINTED_NUMBER` et `PRINTED_NUMBER_TAKEN` ajoutées à `ClaimCodeAssociationResult.reason`.
  (3) Réponse commune `'422'` (`VALIDATION_FAILED`) déclarée sur `revokeKycVerification` (décision du soir du
  20/11/2026). Quatre entrées de `contract-baseline.json` (description, deux `enum-value`, réponse), types TypeScript
  et Dart régénérés ; ligne « Décision du porteur : 20/11/2026 ADR-225 » exigée par `check-baseline-decision.mjs`.
- **Risque.** Aucun affaiblissement. Un client qui énumère `reason` sans cas par défaut doit gérer deux valeurs
  nouvelles (rétrocompatible pour un client tolérant).
- **Tests.** `node tools/contract-stability/check.mjs` : 0 refus ; `check.test.mjs` passe de 71 à 75 ;
  mutation : empreinte de description modifiée, `check.mjs` refuse le pointeur (WP09) ; `integration/media/claim-rotation.spec.ts`
  (« import du fichier de l'imprimeur », numéro imprimé facultatif et unique) ; `integration/kyc/revoke.spec.ts`
  (motif de 9 caractères : 422).
- **Suite.** Aucune mission à lever. **Report.** `PROMPTS-A-ENVOYER.md` (10b : types régénérés) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `tools/contract-stability/contract-baseline.json`.

## ADR-226 — Mission 10a : fonctions d'identification au guichet par la base (FR-001 à FR-006)

- **Statut** : Acceptée (périmètre et règle de l'agent titulaire : décisions du porteur du 20/11/2026).
  **Renforcement** (règle 1 de `CLAUDE.md`) : fait puis consigné ; aucun affaiblissement.
- **Contexte.** La 5b avait retiré à `cashless_app` les écritures directes dans `kyc_verification` ; rien ne
  l'écrivait. La base n'avait ni numéro vérifié du festivalier ni lien agent ↔ festivalier.
- **Décision.** Migration `0096` : `create_kyc_verification(p_wallet, p_customer, p_id_type, p_id_country,
  p_id_last4, p_id_expires_on, p_agent)` et `revoke_kyc_verification(p_id, p_by, p_reason)`, `SECURITY DEFINER`,
  prestataire de session vérifié, `SET search_path = public, pg_temp`. Codes `CL060` (compte exigé), `CL061` (agent
  titulaire), `CL062` (donnée de pièce ou motif invalide), `CL063` (déjà révoquée), traduits en `sqlstate-map.ts`
  (`422 ACCOUNT_REQUIRED`, `403 FORBIDDEN`, `422 VALIDATION_FAILED`, `409 CONFLICT_STATE`). Route `createKycVerification`
  (rôles `CASHIER` et `ORGANIZER_ADMIN` sur la portée de l'événement du portefeuille, ou d'au moins un portefeuille du
  client avec `customer_id`) ; l'agent est la personne authentifiée, jamais le corps. Révocation par la demande
  `KYC_REVOCATION` (`OPERATOR_ADMIN` ou `ORGANIZER_ADMIN`, deux personnes), portée `EVENT` avec `wallet_id`, `OPERATOR`
  sans. Niveau calculé à la date de l'opération (`wallet_kyc_level`, inchangé).
- **Renforcements.** Pièce déjà expirée refusée à la saisie ; `id_last4` normalisé en majuscules ; agent restreint au
  prestataire de session ou à la plateforme ; comparaison de numéro sans client d'un autre prestataire ;
  `id_last4` masqué des journaux (`REDACTED_FIELDS`), admis dans l'audit (`KYC_VERIFIED`, `APPROVAL_EXECUTED`) comme
  l'exige le contrat.
- **Limites acceptées (règle 3).** **OP-N163** (C-005) : agent sans numéro ou à autre numéro non détecté, décision du
  porteur ; **OP-N164** : §6.3 point 5 contre le contrat, le contrat prime (levé le 23/11/2026, spécification amendée) ; **OP-N165** : auteur de la révocation fixé
  par l'API, portée `OPERATOR` du client sans portefeuille, `403` du client sans portefeuille d'événement. Risque :
  voir les fiches. Mission qui lève : décision du porteur (OP-N163), OP-N164 levé le 23/11/2026, 12b par OP-N56 (OP-N165). OP-N165 porte aussi l'écart de WP06 : `guardDecision` ne teste pas `REVOKED`, la demande échoue à l'exécution (`CL063`), test `revoke.spec.ts`.
- **Tests.** Levée : `tests_kyc_functions.sql`, `integration/kyc/create.spec.ts`, `limits.spec.ts` (SC-001),
  `revoke.spec.ts`. **Tests de borne** : `tests_kyc_functions.sql` section 9 et `create.spec.ts` (« limite C-005 »),
  qui échouent si la règle s'élargit ou se resserre. Mutations : WP01 (a) à (e) et identité sans filtre d'opérateur,
  WP05 (a) à (e), WP06 (a) à (d), toutes détectées (voir `docs/passation-10a/preuves.md`).
- **Report.** `PROMPTS-A-ENVOYER.md` (11) et `PRD.md`. **Fichiers à faire relire par une personne.** `0096`,
  `kyc/kyc.service.ts`, `kyc/kyc.controller.ts`, `kyc/kyc-revocation.controller.ts`, `kyc/kyc-revocation-action.ts`,
  `audit/audit.service.ts`, `errors/redact.ts`.

## ADR-227 — Mission 10a : règle de l'agent titulaire (C-005) et contradiction SPECIFICATION §6.3 point 5

- **Statut** : Acceptée (décision du porteur du 20/11/2026 pour la règle ; contradiction signalée, non tranchée par
  l'agent).
- **Contexte.** Le lien agent ↔ compte festivalier n'existe pas ; §6.3 point 5 et le contrat divergent sur la
  révocation.
- **Décision.** (1) L'agent titulaire est détecté par l'égalité du numéro vérifié du compte et de `app_user.phone`
  de l'agent (`CL061`, `403`). (2) La révocation suit le contrat (deux personnes) ; **spécification amendée le 23/11/2026, décision du porteur** :
  SPECIFICATION §6.3 point 5 dit désormais deux personnes (amendement minimal et daté, renvoi à cette ADR).
- **Risque (OP-N163).** Un agent sans numéro, ou qui identifie un compte à un autre numéro que le sien, n'est pas
  détecté. **Raison.** Pas de lien agent ↔ compte (écarté au specify). **Mission qui le lève.** À décider par le
  porteur. **Condition de levée.** Un lien ou un second contrôle qui détecte les deux cas ; test de borne inversé.
  **Test qui échoue si la limite s'élargit :** `packages/ledger-sql/tests/tests_kyc_functions.sql` (section 9),
  `apps/api/test/integration/kyc/create.spec.ts`.
- **Contradiction (OP-N164), LEVÉE le 23/11/2026.** Décision du porteur : `SPECIFICATION.md` §6.3 point 5 amendé pour
  s'aligner sur `openapi.yaml`. Test : `integration/kyc/revoke.spec.ts`.
- **Report.** `PROMPTS-A-ENVOYER.md` (10a, 11) et `PRD.md`. **Fichier à faire relire.** `0096`.

## ADR-228 — Mission 10a : rotation immédiate du secret des codes de rattachement (OP-N47 levé)

Décision du porteur du 20/11/2026 ; suite d'ADR-87 et d'ADR-104.

- **Statut** : Acceptée. **Renforcement** (règle 1) : fait puis consigné ; aucun affaiblissement. Remplace la
  condition de levée d'ADR-104 (double empreinte) par la rotation immédiate.
- **Contexte.** Changer `CLAIM_CODE_HMAC_KEY` invalidait toutes les empreintes sans procédure.
- **Décision.** Migration `0097` : `media.claim_key_version`, `claim_code.key_version`, `media_claim.key_version`
  (défaut 1) ; `issue_claim_codes`, `associate_claim_code`, `claim_media`, `confirm_media_claim`,
  `public_balance_lookup` reçoivent `p_key_version` et les anciennes signatures sont retirées ; une empreinte d'une
  autre version compte comme absente (même erreur qu'un code inconnu, pas d'oracle) ; `claim_key_version_max()`
  (refus de démarrage de l'API si `CLAIM_CODE_HMAC_KEY_VERSION` est inférieure) ; `reissue_claim_codes` et
  `reissuable_media` (`nfc_uid`, `printed_number`) ; `claim_media_reissuable` ; `media.printed_number`
  (`CL064`, `CL065`). Rôle `cashless_claimadmin` (`post-roles.sql` §14) : `EXECUTE` de ces trois fonctions seulement,
  aucun droit de table. Commande `apps/api/src/cli/reissue-claim-codes.ts` (`--operator`, `--batch`, `--out`, codes
  de sortie 0 à 3), configuration `claimAdminSettings`, procédure
  `docs/procedure-rotation-codes-rattachement.md`. Fichier de réémission à cinq colonnes
  `rank,code,url,uid,printed_number` (décision du porteur du 20/11/2026, soir) : plus d'import après réémission.
- **Renforcement.** La réémission est hors de portée de `cashless_app` : une connexion compromise de l'API ne peut
  pas remplacer les codes de bracelets non rattachés ; `migrate.ts` refuse de démarrer en production sans mot de passe
  de `cashless_claimadmin` ; fichier en mode `0600`, jamais écrasé, supprimé si la base refuse.
- **Limites (OP-N167, OP-N169).** Fichier de codes en clair ; fichier orphelin ; disque plein et `COMMIT` d'issue
  incertaine sans test ; spec d'intégration absent de la passe parallèle. Mission qui lève : 13. Condition :
  procédure jouée sur un lot réel, deux cas figés par test.
- **Tests.** Levée : `integration/media/claim-rotation.spec.ts`, `integration/cli/reissue-claim-codes.spec.ts`,
  `tests_claim_key_version.sql`, `tests_10a_rights.sql`. **Borne inversée :** un ancien code est refusé comme inconnu
  (l'ancienne condition le rattachait pendant une période). Mutations : WP02 (a) à (f), WP04 (a) à (e), WP07 (a) à
  (f), WP08 (écriture du fichier après la base, retrait de `wx`, mode `0644`, codes sur la sortie standard, UID
  permutés), toutes détectées.
- **Report.** `PROMPTS-A-ENVOYER.md` (13 : procédure sur un lot réel) et `PRD.md`.
- **Fichiers à faire relire par une personne.** `0097`, `post-roles.sql` §14, `packages/ledger-sql/src/migrate.ts`,
  `apps/api/src/cli/reissue-claim-codes.ts`, `kms/claim-hash.ts`, `config/config.ts`, `media/batches/claim-codes.service.ts`,
  `media/personalization/personalization.service.ts`, `.github/workflows/ledger-tests.yml`, `tools/dev-db/env.sh`,
  `tools/dev-db/env.test.example`, `apps/gateway/test/support/disposable-databases.ts`.

## ADR-229 — Mission 10a : chaîne d'envoi des codes, code en mémoire, trois faux refusés en production

Décision du porteur du 20/11/2026 ; met à jour ADR-180 (OP-N120).

- **Statut** : Acceptée. Aucun affaiblissement : les trois faux refusent le démarrage en production (règle 2).
- **Contexte.** FR-011 à FR-013 : WhatsApp puis SMS principal (10 s) puis SMS de repli (20 s), un seul code par défi.
- **Décision.** `ChainedOtpSender` (`otp-chain.ts`) devant trois `OtpProvider` (`FakeWhatsAppProvider`,
  `FakeSmsPrimaryProvider`, `FakeSmsFallbackProvider`) ; délais `OTP_WHATSAPP_TIMEOUT_MS` (1 000 à 15 000) et
  `OTP_SMS_PRIMARY_TIMEOUT_MS` (1 000 à 20 000) ; `deliveryRef` et `onDelivery` pour les accusés ; code **en mémoire
  du processus seulement**, 35 s au plus (`OTP_CODE_HARD_CAP_MS`), effacé à la confirmation ou au dernier envoi,
  1 000 entrées au plus, jamais en base ni dans un journal ; table `otp_channel_attempt` (`0099`, aucun code ni
  empreinte). Libellés de refus de `bootstrap.ts` : « l'envoi des codes par WhatsApp », « l'envoi des codes par SMS
  (principal) », « l'envoi des codes par SMS (repli) ». `X-Test-Otp-Code` conservé tant qu'un fournisseur est un faux.
- **Limites (OP-N166).** Bascule perdue au redémarrage ; chaîne arrêtée sans repli ni essai noté quand le plafond de
  35 s tombe avant l'étape suivante ; un échec isolé sur 50 en intégration. Mission qui lève : 12b. Condition : délais
  réels mesurés, décision du porteur sur un essai noté au plafond.
- **Tests.** `unit/customer-auth/otp-chain.spec.ts` (19/19 ; « plafond dur seul » : mutation retrait de
  `arm(entry, OTP_CODE_HARD_CAP_MS, …)`, 1 échec sur 19), `integration/customer-auth/otp-chain.spec.ts` (5/5),
  `apps/gateway/test/e2e/production-refusals.spec.ts` (35/35), `unit/production-guard.spec.ts`,
  `tests_otp_channel_attempt.sql`. Mutations (a) à (f) et (h) de WP10 détectées.
- **Report.** `PROMPTS-A-ENVOYER.md` (10b, 12b) et `PRD.md`. **Fichiers à faire relire par une personne.**
  `otp-chain.ts`, `otp-providers.ts`, `otp-sender.ts`, `processes/bootstrap.ts`, `customer-auth.service.ts`,
  `customer-auth.module.ts`, `0099`.

## ADR-230 — Mission 10a : `/me`, numéro imprimé et avis de solde provisoire par terminal et grand livre

- **Statut** : Acceptée. Approximation assumée, sans effet sur un solde.
- **Contexte.** FR-009 et FR-010 : l'app doit afficher le numéro imprimé et prévenir d'un solde provisoire.
- **Décision.** `printed_number` lu en base (`media.printed_number`, `0097`) pour `CustomerMedia` et la déclaration de
  perte. `pending_offline_notice` par portefeuille via `wallet_pending_offline_notice(p_wallet)` (`0098`, `STABLE`,
  `SECURITY INVOKER`, sous RLS) : vrai si l'événement n'est pas `CLOSED` et si au moins un terminal non révoqué a un
  accusé de snapshot sur le grand livre du portefeuille plus récent que son dernier lot (ou sans lot).
- **Limites (OP-N168).** Tous les statuts de lot comptent ; grands livres `ORGANIZER` et `OPERATOR_BILLING` toujours
  faux. Mission qui lève : 13. Condition : confirmation ou affinement par le porteur.
- **Tests.** `tests_pending_offline_notice.sql`, `integration/customer-app/me-10a.spec.ts` (SC-004 ; NFR-004 : p95
  `getMe` 24 ms, `listMyWallets` 51 ms à l'implémentation, 26 et 73 ms à la relecture, seuil 300 ms). Mutations :
  `notice = false` (2 tests échouent), `printed_number = null` (2 échouent), WP03 (a) à (e).
- **Report.** `PROMPTS-A-ENVOYER.md` (10b) et `PRD.md`. **Fichier à faire relire.** `0098`.

## ADR-231 — Mission 10a : décisions du porteur du 20/11/2026 et limites résiduelles (OP-N163 à OP-N169)

Consignation du 23/11/2026 (règle 3 de `CLAUDE.md`).

- **Statut** : Acceptée. Renvoie à ADR-225 à ADR-230. Aucune limite ne bloque la production ; aucune n'élargit un droit.
- **Décisions du porteur (20/11/2026).** Périmètre (KYC, OP-N47, `printed_number`, `pending_offline_notice`, chaîne
  d'envoi) ; agent titulaire par égalité du numéro vérifié et de `app_user.phone` (OP-N163) ; rotation immédiate sans
  double empreinte, version du secret sur chaque empreinte (OP-N47 levé, ADR-228) ; réémission par commande
  d'exploitation sous `cashless_claimadmin` ; code en mémoire du processus seulement, 35 s au plus (ADR-229) ;
  `printed_number` en troisième colonne facultative (ADR-225). **Soir du 20/11/2026 :** deux motifs de ligne ajoutés
  au contrat (ADR-225) ; réponse `'422'` déclarée sur `revokeKycVerification` (ADR-225) ; fichier de réémission à
  cinq colonnes (ADR-228).
- **Limites résiduelles (résumé).** OP-N163 : agent titulaire non détecté dans deux cas (porteur ; test de borne
  `tests_kyc_functions.sql`). OP-N164 : §6.3 point 5 contre le contrat (**levé le 23/11/2026**, spécification amendée ; `revoke.spec.ts`). OP-N165 : auteur
  de la révocation fixé par l'API, portée `OPERATOR`, `403` du client sans portefeuille d'événement (12b par OP-N56 ;
  `revoke.spec.ts`, `create.spec.ts`). OP-N166 : code en mémoire, plafond de 35 s sans repli (12b ; `otp-chain.spec.ts`).
  OP-N167 : fichier de codes en clair, disque plein et `COMMIT` incertain sans test (13 ;
  `reissue-claim-codes.spec.ts`). OP-N168 : avis de solde approximatif (13 ; `tests_pending_offline_notice.sql`).
  OP-N169 : mineurs (13).
- **Décisions du porteur du 23/11/2026.** (a) La réponse `422` de `revokeKycVerification` reste dans ADR-225 (validé) ; (b) `SPECIFICATION.md` §6.3 point 5 amendé (deux personnes), OP-N164 levé (ADR-227).
- **Écart de WP07 (OP-N169).** `personalization.service.ts` sans contrôle applicatif de `claim_code_used_at` : la base refuse (`CL020`), test `tests_claim_key_version.sql` l. 298-299.
- **Report.** `PROMPTS-A-ENVOYER.md` (10a, 10b, 11, 12b, 13) et `PRD.md`. Liste complète des fichiers à faire
  relire : `docs/POINTS_OUVERTS.md` §12.

## ADR-232 — Mission 10a : changement du secret des codes sans hausse de version, limite consignée (OP-N172)

Consignation du 23/11/2026 (règle 3 de `CLAUDE.md`), sur décision du porteur après la revue post-fusion de la 10a (M-5).

- **Statut** : Acceptée. Ne bloque ni le code ni la production ; n'élargit aucun droit.
- **Risque.** Un exploitant change `CLAIM_CODE_HMAC_KEY` sans monter `CLAIM_CODE_HMAC_KEY_VERSION` : les empreintes déjà en base ne correspondent plus, les codes imprimés sont refusés comme inconnus, et rien ne signale la cause. Aucune fuite : l'effet est un déni de service sur le rattachement, réparé par la procédure de rotation (`docs/procedure-rotation-codes-rattachement.md`) avec une hausse de version.
- **Raison.** Un contrôle au démarrage (empreinte du secret stockée avec la version) n'a pas été retenu par le porteur le 23/11/2026 ; la procédure de rotation exige déjà la hausse de version.
- **Mission qui le lève.** 12b : le secret passe au KMS réel, dont la version de clé est portée par le service.
- **Condition de levée.** Un changement de secret sans changement de version est impossible ou refusé au démarrage.
- **Test.** Aucun test de borne : limite déclarée non figée, comme OP-N167 à OP-N169. Seule la baisse de version est figée (refus au démarrage, `claims.service.ts`).
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.

## ADR-233 — Mission 9c : rendu partiel en espèces au guichet, autorisé par le prestataire, activé par l'organisateur

Consignation du 23/11/2026 (règle 3 de `CLAUDE.md`), sur décisions du porteur du 23/11/2026.

- **Statut** : Acceptée. Réalise ADR-53 point 3 (espèces « sur présentation du bracelet lu par le terminal », bracelet anonyme compris), que ADR-91 avait rangé dans le seul guichet de retour. Renvoie à ADR-190 (seuil de la seconde personne comparé au cumul) et ADR-195 (cumul relu sous le verrou du solde payé).
- **Contexte.** Le solde payé ne se rendait en espèces qu'avec la restitution du bracelet (`releaseMedia`). Le porteur veut que le festivalier récupère une partie de son solde en gardant son bracelet, et que la fonction soit permise événement par événement.
- **Décision.** Opération `refundPartialCash` (`POST /media/{media_id}/partial-cash-refunds`, guichet `TOPUP_DESK`, `CASHIER` ou `SUPERVISOR`, session de caisse ouverte) qui écrit un `WALLET_REFUND` marqué `partial_cash_refund` sans libérer le bracelet. Deux réglages, faux par défaut : `cash_partial_refund_allowed` (clé de cascade du prestataire, `OPERATOR_ADMIN`) et `event.cash_partial_refund_enabled` (colonne, migration `0100`, `ORGANIZER_ADMIN`) ; l'activation sans autorisation est refusée (`422`, règle `operator.cash_partial_refund_allowed`). Refus sans code nouveau : `422 REFUND_NOT_ALLOWED` avec la raison `PARTIAL_CASH_REFUND_DISABLED`.
- **Décisions du porteur (23/11/2026).** (a) **Cumul par portefeuille** (tous bracelets, jour UTC), **renforcement** par rapport au choix initial par bracelet : un portefeuille à plusieurs bracelets ne multiplie pas le seuil ; (b) bracelets anonymes acceptés, frais à chaque rendu ; (c) le prestataire autorise, l'organisateur active ; (d) le montant saisi est débité (brut), les espèces remises sont nettes des frais ; (e) ajouts au contrat acceptés, et seulement eux (opération, deux schémas, propriété facultative d'`Event` et d'`EventUpdate`, phrase de description de la clé de cascade ; `contract-baseline.json` et test de gel `contract-additions-9b.spec.ts`).
- **Conséquences.** Aucun droit nouveau pour `cashless_app` (migration `0100` : colonne et index partiel seulement). `SPECIFICATION.md` §8.5 et §17 amendés le 23/11/2026 **sans changer le numéro de version** (décision du porteur). Le guichet de retour est inchangé.
- **Alternatives écartées.** Deux colonnes d'événement (le prestataire devrait régler chaque événement) ; clé de cascade de l'organisateur (activation pour tous ses événements) ; paramètre `amount` sur `releaseMedia` (mélange restitution et rendu) ; saisie du net remis (le moteur devrait inverser les frais) ; cumul par bracelet (un portefeuille à plusieurs bracelets multiplie le seuil) ; inclure le guichet de retour dans le cumul (change un comportement existant) ; code d'erreur nouveau (énumération gelée).
- **Références.** SPEC §8.5, §17 ; ADR-53, ADR-91, ADR-190, ADR-195, ADR-234 ; `research.md` D1 à D6 de la mission.
- **Report.** `PROMPTS-A-ENVOYER.md` (11, 12, 13) et `PRD.md`. **Fichiers à faire relire.** `docs/POINTS_OUVERTS.md` §13.

## ADR-234 — Mission 9c : limites et écarts relevés (OP-N173 à OP-N184)

Consignation du 23/11/2026 (règle 3 de `CLAUDE.md`).

- **Statut** : Acceptée. Renvoie à ADR-233. Aucune limite ne bloque la production ; **aucune n'élargit un droit** ni ne retire un contrôle de sécurité. Les renforcements (cumul par portefeuille, `refund_policy` sans `channels` refusée) sont consignés comme tels.
- **Limites (résumé).** OP-N173 : un `REVERSAL` d'un rendu partiel n'est pas déduit du cumul (choix prudent, seuil plus vite atteint ; renforcement ; partial-refund-threshold.spec.ts). OP-N174 : les espèces dues ne sont pas rendues par ce chemin (L2 ; guichet de retour et `refundCashDue` inchangés, C-002 ; absence de test assumée, c'est une absence de fonction). OP-N175 : pas de message localisé propre pour `operator.cash_partial_refund_allowed` (message de repli, la règle est citée ; partial-refund-settings.spec.ts). OP-N176 : `422 WALLET_BLOCKED` absent de la description de `refundPartialCash` (code existant du catalogue, contrat gelé ; partial-cash-refund.spec.ts). OP-N177 : une `refund_policy` sans `channels` est refusée (renforcement ; partial-cash-refund.spec.ts). OP-N178 : pas de contrôle explicite du mode `TOPUP_DESK`, comme le guichet de retour (la session ouverte exigée n'existe que pour ce mode ; partial-cash-refund.spec.ts). OP-N179 : phases d'événement tenues par la matrice du moteur (`status-matrix.ts`) : `WALLET_REFUND` `ONLINE` permis de `LIVE` à `CLOSED` non verrouillé, refusé en `DRAFT` (partial-cash-refund.spec.ts). OP-N180 : tests absents « paiement suivant accepté » (US1) et `VENDOR` explicite (absence assumée). OP-N181 : mutation du verrou du solde payé détectée environ 4 fois sur 5 (test de concurrence probabiliste ; partial-cash-refund-concurrency.spec.ts). OP-N182 : choix de l'index partiel non mesuré à volume réel (`tests_cash_partial_refund.sql` fige l'existence de l'index, pas son choix par le planificateur). OP-N183 : filtre `p.amount > 0` défensif, couvert par aucun test (mutation sans échec, absence assumée). OP-N184 : lignes de plus de 100 caractères (reformatage à la fusion).
- **Missions qui les lèvent.** OP-N173 à OP-N177, OP-N179 : 12 (écran du guichet, messages) et 13 (recette) ; OP-N180 à OP-N183 : 13 ; OP-N178 : sans objet (voulu, aligné sur le guichet de retour) ; OP-N184 : fusion (Prettier). Conditions dans `docs/POINTS_OUVERTS.md` §13.
- **Test qui échoue si la limite s'élargit.** Cité à chaque point ; **absence assumée** pour OP-N174, OP-N180, OP-N182, OP-N183.
- **Report.** `PROMPTS-A-ENVOYER.md` (11, 12, 13) et `PRD.md`.

## ADR-235 — Mission 11b : routes serveur du back-office, décisions du porteur du 24/11/2026

Consignation du 25/11/2026 (règle 3 de `CLAUDE.md`), sur décisions du porteur du 24/11/2026 (`research.md` D1 à D10 de la mission `routes-backoffice-01M86KT6`) et du 25/11/2026 (relectures). Lève OP-N170.

- **Statut** : Acceptée. Renvoie à ADR-232 à ADR-234 (format) et à ADR-236 (limites). **Aucune écriture au grand livre** (C-002) : la mission ne crée ni transaction ni écriture ; les résolutions d'anomalie qui écrivent de l'argent sont reportées (OP-N185).
- **Contexte.** Le back-office web (mission 11, déléguée) a besoin de routes que le contrat ne servait pas : profil du personnel, rôles autorisés par opération, ventes, anomalies, recherche, modèles de téléphone (manques 1, 2, 3, 5, 6 et 8 du dossier de design, OP-N170).
- **Décisions du porteur (24/11/2026).**
  - **D1.** Dix types d'anomalie sont **classables** (`CASH_DIFF`, `CLOCK_SKEW`, `CARD_VELOCITY`, `IDEMPOTENCY_CONFLICT`, `CHAIN_BROKEN`, `COUNTER_DUPLICATE`, `COUNTER_TIME_INVERSION`, `UID_MISMATCH`, `RETIRED_IDENTITY`, `SIGNATURE_MISMATCH`) : aucun ne laisse d'argent en attente. La liste est **tenue par la base** (`anomaly_classifiable`, migration `0101`) ; l'API la lit (`classifiable`) et ne la recopie pas. Les 13 autres types (dont `PSP_TOPUP_NOT_CREDITED` et `CASH_TOPUP_OVER_LIMIT`) sont refusés au classement : OP-N185. C-005 tenue : aucun type ajouté ni retiré.
  - **D2.** Le modèle du téléphone est **déclaré par le terminal** (`device_model`, facultatif). **Exception à C-001**, limitée à deux requêtes (`DeviceEnrollmentRequest`, `HeartbeatRequest`) et à deux réponses (`DeviceAdminDetail`, élément de `DevicePage`, avec `nfc_level`). Valeur informative, **non vérifiée** (OP-N186), qui ne refuse jamais un enrôlement (C-003).
  - **D3.** `x-roles` est contrôlé par une **matrice échantillon** : pour chaque opération, un appel avec un rôle déclaré (jamais 403 pour droit) et un appel avec un rôle non déclaré (403). Limites : OP-N187.
  - **D4 (renforcement).** Le classement passe par `classify_anomaly(p_anomaly, p_reason, p_actor)` (`SECURITY DEFINER`, migration `0101`), qui refuse un type non classable, une anomalie non ouverte et un motif vide, et ne touche jamais `resolution_tx_id`. **WP01 a retenu le retrait du droit**, non le déclencheur : `post-roles.sql` § 15a retire `UPDATE (status, resolution_tx_id)` sur `anomaly` à `cashless_app`. Preuve : aucun `UPDATE anomaly` dans `apps/api/src` (grep vide), `has_column_privilege('cashless_app', 'anomaly', 'status', 'UPDATE')` faux après remise à zéro ; les clôtures existantes passent par des fonctions `SECURITY DEFINER` (`waive_seq_gap`, `refund_cash_due`, `replace_media`, `record_device_seq`, les fonctions PSP, etc.). L'`INSERT` direct est conservé (statu quo). **Conséquence relevée par la batterie (26/11/2026) :** un `SELECT ... FOR UPDATE` sur `anomaly` exige aussi `UPDATE` ; celui de `cash-due.service.ts` (redondant : `refund_cash_due` verrouille et re-somme) est retiré, D4 tient, et `architecture.spec.ts` échoue si un verrou ou une écriture directe sur `anomaly` revient dans `src/`. Tests : `tests_backoffice_writes.sql`, `anomalies-classification.spec.ts` (bloc « D4 »).
  - **D5.** Ventes et anomalies sont lues par des **vues `security_invoker`** (`sale_overview`, `anomaly_overview`, migration `0102`) sous la RLS du prestataire ; le filtre de portée est dans la requête SQL. Pagination par curseur opaque, `limit` au plus 200.
  - **D6.** Un `MERCHANT_ADMIN` ne voit que les ventes de ses commerçants, filtre dans la requête.
  - **D7.** `POST /search/customers` : numéro dans le corps, E.164 strict, égalité exacte ; **audit sans le numéro** (ni clair ni empreinte, donc aucun secret nouveau) ; numéro masqué en réponse. Limite : OP-N189.
  - **D8.** 20 recherches par minute et par personne (`STAFF_PHONE_SEARCH_PER_MINUTE`), comptées en base sur l'audit ; `429 RATE_LIMITED` avec `Retry-After`.
  - **D9.** Modèles de téléphone dans une **table de plateforme** (`phone_model`, sans prestataire), écrite par `upsert_phone_model` et `delete_phone_model` (rôle de plateforme seul), lue par `cashless_app`. Niveau calculé à la lecture (`RECOMMENDED`, `TOLERATED`, `UNTESTED`) : OP-N190.
  - **D10.** **Aucun code d'erreur nouveau** : `422 VALIDATION_FAILED` avec `reason = ANOMALY_KIND_NOT_CLASSIFIABLE`, `409 CONFLICT_STATE`, `429 RATE_LIMITED`, `404 NOT_FOUND`.
- **Droits nouveaux de `cashless_app`, nommés (analyse F1).** `SELECT` sur `sale_overview`, `anomaly_overview` (vues `security_invoker` : la RLS de l'appelant s'applique, tables sous-jacentes déjà lisibles) et sur `phone_model` ; `EXECUTE` sur `classify_anomaly`, `anomaly_classifiable`, `normalize_phone_model` et `set_device_model` (migration `0101`, droits posés dans `post-roles.sql` § 15 et § 16, rejoué après `roles.sql`). **`cashless_app` n'a ni `INSERT`, ni `UPDATE`, ni `DELETE` sur `phone_model` ni sur les deux vues** (`REVOKE` en § 15b et § 16, testé par `phone-models.spec.ts`, « cashless_app : ni INSERT, ni UPDATE, ni DELETE sur phone_model », et `tests_backoffice_read_views.sql`). `upsert_phone_model` et `delete_phone_model` ne sont exécutables que par `cashless_platform`, qui n'a **pas** `SELECT` sur `phone_model`. Ces droits relèvent de D5 et D9 (décidés par le porteur) ; **un droit plus large que la ligne « aucun droit nouveau » de la fiche de lot** : le dire ici évite qu'il passe pour un oubli. Test de borne : `tests_execute_grants.sql` (liste exacte des fonctions exécutables), `tests_offline_rights.sql`.
- **`set_device_model`** (écart de WP01 à `interfaces.md`, accepté). Au lieu de nouvelles signatures d'`enroll_device` et `record_device_heartbeat` (qui auraient cassé `tests_device_app_attest.sql`, `tests_device_enrollment.sql`, `tests_enrollment_event_state.sql` et obligé à recopier un corps `SECURITY DEFINER` sensible), une fonction `set_device_model(p_device, p_manufacturer, p_model)` est appelée par l'API dans la même transaction, sous `SAVEPOINT` (C-003 : un échec n'empêche jamais l'enrôlement). Valeurs normalisées par la base ; `NULL` n'efface pas la valeur connue ; refus pour un terminal d'un autre prestataire ou révoqué.
- **`search_path = public, pg_temp`** (écart de WP01 à `interfaces.md`, neutre à renforçant) : `tests_definer_search_path.sql` exige `pg_temp` en dernier ; `interfaces.md` disait « jamais `pg_temp` », ce qui aurait fait échouer le garde existant.
- **Renforcements, faits puis consignés (règle 1).** (a) **`PLATFORM_ADMIN` exclu de `searchCustomerByPhone`** (décidé aux tâches le 24/11/2026) : une recherche sans prestataire porterait sur tous les prestataires ; refus `403` sans ligne d'audit (`search-customer.spec.ts`, « PLATFORM_ADMIN, CASHIER, VENDOR, MERCHANT_ADMIN : 403 »). (b) **Retrait de l'`UPDATE` de `cashless_app` sur `anomaly`** (D4, ci-dessus). (c) **Trois rôles retirés de `x-roles`** (décision du 25/11/2026, après la matrice de WP10) : `CASHIER` de `listCashSessions`, `OPERATOR_ADMIN` de `setOrganizerOfflinePolicy` et `setEventOfflinePolicy` ; le contrat déclarait un rôle que le service refusait : on aligne la déclaration sur le code, aucun droit n'est élargi ni retiré au serveur ; trois empreintes de `contract-baseline.json` recalculées. (d) **`REVOKE INSERT, UPDATE, DELETE, TRUNCATE` sur les deux vues** (`post-roles.sql` § 16, `roles.sql` rendant ces droits à toute relation). (e) **`x-roles.test.mjs` ajouté à `check:stability`** (`package.json`) et à `.github/workflows/ledger-tests.yml` : `check.mjs` ne voit pas la perte de `x-roles`, ce test est le seul garde. (f) **Ventes de `MERCHANT_ADMIN` limitées aux attributions de portée `MERCHANT`**, et ventes sans attribution exclues (OP-N192).
- **Ajouts au contrat** (`contracts/backoffice-routes.md`, A1 à A6, tous rétrocompatibles ; `contract-baseline.json` final : 310 entrées admises = 84 d'avant la mission + 226 nouvelles, soit 32 de WP03 (10 chemins, 18 schémas, 4 propriétés) et 194 extensions `x-roles` ; les empreintes de 20 des 84 entrées d'avant et de 11 des 32 de WP03 ont été recalculées par WP04 et WP10 (décompte par comparaison de `contract-baseline.json` aux commits `9645bbd6`, `8515ada6` et à l'état de la lane k) ; ligne « Décision du porteur » dans le commit de WP03, contrôle `check-baseline-decision`). **11 opérations** : `getStaffProfile`, `listEventSales`, `getSale`, `listAnomalies`, `classifyAnomaly`, `searchMedia`, `getWalletOverview`, `searchCustomerByPhone`, `listPhoneModels`, `upsertPhoneModel`, `deletePhoneModel` ; extension `x-roles` sur 226 opérations (forme (a) retenue par le porteur) ; huit opérations sans route restent sans `x-roles` (OP-N188). `SaleDetail` est autonome (correction de WP04 : un `allOf` sur `SaleSummary`, qui porte `additionalProperties: false`, aurait fait rejeter `lines` par un validateur strict).
- **Décisions du porteur du 25/11/2026.** Libellé fixe « Administration de la plateforme » pour une personne de la plateforme (OP-N191) ; ventes sans attribution exclues de la liste et détail en `404` (OP-N192) ; dérives de `x-roles` alignées sur le code (ci-dessus) ; test de gel `contract-additions-9b.spec.ts` retouché au plus juste (clé `x-roles` sous une opération seulement).
- **Alternatives écartées.** Classement par `UPDATE` direct de l'application ; déclencheur `anomaly_resolve_guard` (la liste D1 aurait été tenue deux fois) ; matrice `x-roles` complète (plus de 2 000 appels) ; registre unique des rôles (refonte de toutes les missions) ; `x-operation-roles` en table de premier niveau (forme (b)) ; recherche de numéro par `GET` (le numéro serait dans l'URL et les journaux d'accès) ; empreinte du numéro en audit (un secret de plus à gérer) ; liste des modèles propre à chaque prestataire ; modèle saisi par un administrateur ; nouveaux codes d'erreur.
- **Références.** SPEC §12.2 (23 types, colonne « Classable ») et §15 « Lecture NFC », amendés le 24/11/2026 **sans changer le numéro de version** (décision du porteur) ; ADR-133 (`PSP_TOPUP_NOT_CREDITED`), ADR-233, ADR-234, ADR-236 ; `research.md` D1 à D10.
- **Report.** `PROMPTS-A-ENVOYER.md` (11, 11b, 11c) et `PRD.md`. **Fichiers à faire relire par une personne.** `docs/POINTS_OUVERTS.md` §15.

## ADR-236 — Mission 11b : limites et écarts relevés (OP-N185 à OP-N198)

Consignation du 25/11/2026 (règle 3 de `CLAUDE.md`).

- **Statut** : Acceptée. Renvoie à ADR-235. **Aucune limite n'élargit un droit** ni ne retire un contrôle de sécurité sans décision du porteur ; les renforcements sont consignés dans ADR-235. Deux limites touchent à un contrôle de sécurité et sont nommées comme telles : OP-N189 (limite de débit par personne, pas par numéro) et OP-N196 (la base ne vérifie pas l'auteur d'un classement).
- **Limites (résumé).** OP-N185 : les résolutions d'anomalie qui écrivent de l'argent (13 types non classables) ne sont pas livrées ; la mission n'écrit rien au grand livre (C-002) ; **absence de test de borne assumée**, le refus est testé (`anomalies-classification.spec.ts`, `it.each(['OFFLINE_SHORTFALL', 'PSP_TOPUP_NOT_CREDITED', 'CASH_TOPUP_OVER_LIMIT'])`). OP-N186 : le modèle déclaré par le terminal n'est pas vérifié (`phone-models-devices.spec.ts`, « C-003 »). OP-N187 : la matrice `x-roles` est un échantillon (1 281 appels) : un rôle oublié mais refusé à juste titre n'est pas détecté ; trois opérations de recharge PSP non jouées, 99 opérations sans rôle déclaré abouti en 2xx, `SUPERVISOR` d'`approveApprovalRequest` et `rejectApprovalRequest` par union d'actions (`x-roles-matrix.spec.ts`). OP-N188 : huit opérations sans route sans `x-roles` (`x-roles.test.mjs`, liste `DOUBTS_ACCEPTED`). OP-N189 : limite de débit par personne ; audit sans numéro (`search-rate-limit.spec.ts`, `search-customer.spec.ts`). OP-N190 : niveau NFC calculé à la lecture, sans historique (`phone-models-devices.spec.ts`). OP-N191 : nom affiché de la plateforme fixe (`staff-profile.spec.ts`). OP-N192 : ventes sans attribution invisibles (`sales.spec.ts`). OP-N193 : liste des ventes qui dépend du planificateur (`sales-latency.spec.ts`, absent de la passe `SKIP_LATENCY`). OP-N194 : **levé le 25/11/2026** par un correctif d'intégration avant la fusion (trois tests et extension de `consignation.spec.ts`). OP-N195 : NFR-001 non mesuré pour les anomalies, la fiche d'un portefeuille et la recherche par numéro. OP-N196 : `classify_anomaly` ne vérifie pas que l'auteur appartient au prestataire (`anomalies-classification.spec.ts`, « l'auteur est toujours la personne de la session »). OP-N197 : écarts de forme et de documentation, dont une anomalie sans grand livre (`ledger_id IS NULL`) que seul `OPERATOR_ADMIN` lit et classe (`ORGANIZER_ADMIN` : absente de la liste, `404` au classement ; `anomalies.spec.ts`, `anomalies-classification.spec.ts`). OP-N198 : lignes de plus de 100 caractères.
- **Missions qui les lèvent.** OP-N185, OP-N196 : mission 11c (résolutions d'anomalie ; elle étend `classify_anomaly` et ses voies, et vérifie l'auteur) ; OP-N186 : mission 12 (app terminal) si l'attestation du terminal porte le modèle, sinon limite permanente à ré-accepter ; OP-N187, OP-N195 : mission 13 (recette) ; OP-N188 : la mission qui écrit les routes `posClient` (elle déclare leurs rôles) ; OP-N189 : décision du porteur, avec la mission 12b (si une empreinte du numéro devient acceptable avec le KMS réel) ; OP-N190 : mission 11 (écran) ; OP-N191 : mission 11 ou 12b (lecture du vrai nom de la personne de la plateforme) ; OP-N192, OP-N193 : mission 13 (volumétrie de recette) ; OP-N194 : levé avant la fusion (décision du porteur du 25/11/2026) ; OP-N197 : mission 11 ; OP-N198 : fusion (Prettier, décision du 14/10/2026). Conditions dans `docs/POINTS_OUVERTS.md` §15.
- **Test qui échoue si la limite s'élargit.** Cité à chaque point ; **absence assumée** pour OP-N185 (absence de fonction), OP-N187 (limite de méthode), OP-N190, OP-N191, OP-N193, OP-N195, OP-N197 et OP-N198.
- **Garde.** `consignation.spec.ts` vérifie la présence de chaque OP-N185 à OP-N198 (tableau, fiche du §15, reprise par ADR-236) et leur report dans `PRD.md` et `PROMPTS-A-ENVOYER.md`.
- **Report.** `PROMPTS-A-ENVOYER.md` (11, 11c, 12, 13) et `PRD.md`.

## ADR-237 — Mission 12b-1 : adaptateurs des fournisseurs choisis, décisions du porteur du 26/11/2026

Décision du porteur : 26/11/2026 ADR-237

Consignation du 27/11/2026 (règle 3 de `CLAUDE.md`), sur décisions du porteur du 26/11/2026 (`plan.md` D1 à D9 de la mission `adaptateurs-fournisseurs-choisis-01M8BXJA`, puis décisions prises aux relectures). Réalise en code, sans accès extérieur, ce que préparaient ADR-70, ADR-131 (OP-N81), ADR-138 (OP-N89) et ADR-197 (OP-N131).

- **Statut** : Acceptée. Renvoie à ADR-238 (PayDunya), ADR-239 (attestations) et ADR-240 (limites). **Aucune migration, aucun `.sql` généré modifié (C-006), aucun droit nouveau de la base, aucune écriture au grand livre hors du chemin de crédit existant.**
- **Contexte.** Les faux des services externes ne suivaient pas le fonctionnement des fournisseurs : le port `PspAdapter` était calqué sur Stripe (HMAC sur `t.corps`, ±300 s, deux secrets), alors que Wave signe `t + corps` sans séparateur et que PayDunya prouve l'origine de son IPN par `data[hash]`, en formulaire, sans corps signé ni horodatage. Le porteur a demandé des adaptateurs conformes aux documentations publiques, pour qu'il ne reste qu'à poser identifiants et clés.
- **Décisions du porteur (26/11/2026).**
  - **D1.** Orange Money hors périmètre (documentation derrière un compte du portail Sonatel) ; ses faux et ceux des codes SMS et WhatsApp, du serveur d'identité, du matériel de la passerelle et de la banque restent tels quels (SC-004).
  - **D2.** Notification PayDunya = signal ; crédit seulement après relecture authentifiée par `checkout-invoice/confirm/{token}` : ADR-238, OP-N199.
  - **D3 et D6.** Refus en production jusqu'à l'essai réel de chaque service ; **liste unique dans le code** (`PRODUCTION_ENABLED_SERVICES`, `external-services/production-enabled.ts`), vide, modifiée par une PR relue jointe au compte rendu d'essai (`docs/essais/<service>.json`). Règle de production, qui fait foi (analyse I1) : réglage absent = `real` ; `fake` posé = refus ; `real` hors liste : PSP et coffre indisponibles (démarrage permis), KMS et copie des scellements refusent de démarrer. OP-N209.
  - **D4.** Stripe inclus ; éligibilité d'un marchand établi au Sénégal et devise XOF sans décimale à vérifier par le porteur à l'essai (OP-N206).
  - **D5.** Aucun remboursement au payeur par la plateforme (OP-N82 inchangé).
  - **D7.** Carte PayDunya sans preuve 3-D Secure : non créditée, règle d'ADR-77 gardée : ADR-238, OP-N200.
  - **D8.** Rétention des copies de scellement : 10 ans (`SEAL_COPY_RETENTION_DAYS`, 3 650 par défaut), mode COMPLIANCE, réglable.
  - **D9 (contrat, ajout rétrocompatible, C-001).** `receivePspWebhook` gagne : le contenu `application/x-www-form-urlencoded` (objet libre, réservé à `paydunya`), une description par fournisseur de la preuve d'origine, et une description de `pspHmac` qui dit que Stripe signe `t + "." + corps_brut`, que Wave signe `t` suivi du corps brut sans séparateur, et que PayDunya prouve son origine par `data[hash]`. Le contenu JSON, `x-roles`, la sécurité et les paramètres de l'opération sont inchangés. `contract-baseline.json` passe de 310 à 313 entrées admises (trois pointeurs exacts), la ligne « Décision du porteur » ci-dessus est celle que lit `check-baseline-decision.mjs` ; types TypeScript et Dart regénérés. Tests : `receive-psp-webhook-12b1.spec.ts` (le contenu JSON existant est inchangé ; le formulaire est réservé à `paydunya` ; rien d'autre ne change), `contract-additions-9b.spec.ts` (exemptions D9 exactes, quatrième changement refusé), `check.test.mjs` (313). **Fichier à faire relire par une personne : `tools/contract-stability/contract-baseline.json`.**
- **Décisions du porteur aux relectures (26/11/2026).**
  - **Stripe, 3-D Secure (lecture stricte d'ADR-77).** Seul `authenticated` vaut `SUCCEEDED` ; `attempt_acknowledged` devient `NOT_PERFORMED` (recharge reçue, non créditée, anomalie existante). Renforcement par rapport à `research.md` R-06, qui rangeait `attempt_acknowledged` parmi les succès. Test : `stripe-adapter.spec.ts` (table de valeurs, `attempt_acknowledged` → `NOT_PERFORMED`).
  - **Stripe, litige rattaché par relecture.** `charge.dispute.created` est une notification de kind `DISPUTE`, `confirmationRequired: true`, référence = `payment_intent` ; le port gagne une méthode facultative `resolvePaymentReference?` ; WP03 conserve le litige à relire, le résout hors transaction (borne d'une résolution par minute) puis le passe au répartiteur de litiges existant. **Non rattaché : voie « sans correspondance » conservée** (`UNMATCHED`, nouvelles tentatives, anomalie `UNMATCHED_EXPIRED` à 24 h par `expireUnmatched`), comme les autres litiges ; la proposition du cycle 2 (journal seul, événement marqué traité) retirait ce contrôle et a été refusée (règle 1). Tests : `dispute-relecture.spec.ts`. Limites : OP-N208.
  - **Stripe, session `open` après un refus** : reste `PENDING` (le payeur peut réessayer) ; `contracts/psp-fournisseurs.md` corrigé par l'orchestrateur.
  - **Relecture sur `close`** de la réponse (connexion coupée avant `finish`), une seule fois ; borne par minute posée seulement après une relecture aboutie (`APPLIED` ou `PENDING`), libérée après `FAILED` (WP03, cycle 2).
  - **Secret PayDunya (analyse L4).** `notification` différent de `credentials.master_key` : `REF_INVALID` (WP08).
- **Renforcements, faits puis consignés (règle 1).** Liste dans `docs/POINTS_OUVERTS.md` §16 (corps brut d'un signal non conservé, session Stripe d'une autre recharge refusée, recherche Wave filtrée, faux refusé à la fabrique, sortie d'essai sans secret, adresses non `https` refusées en production). Aucun écart qui affaiblit la sécurité n'a été codé sans décision du porteur : ceux qui l'affaiblissent sont ADR-238 et ADR-239.
- **Alternatives écartées.** Croire la notification PayDunya (refusé par le porteur) ; relire le statut pendant la réception (réponse sous 2 s au contrat, Wave exige un `2xx` sous 5 s, le répartiteur est sans appel réseau) ; migration `0103` remplaçant `psp_poll_candidates` (plus lourde, même effet à 2 min près) ; bibliothèques officielles Stripe et PayDunya (surface large) ; `fetch` natif (pile arrêtée par ADR-78 : `axios`).
- **Références.** SPEC §10.3, §11.1, §13.2, §13.7 ; ADR-70, ADR-77, ADR-78, ADR-131, ADR-138, ADR-197 ; `kitty-specs/adaptateurs-fournisseurs-choisis-01M8BXJA/` (`plan.md`, `research.md`, `interfaces.md`).
- **Report.** `PROMPTS-A-ENVOYER.md` (12b-1, 12, 12b, 13) et `PRD.md` §2.8 et §8. **Fichier à faire relire par une personne.** `tools/contract-stability/contract-baseline.json`.

## ADR-238 — Mission 12b-1 : PayDunya, preuve d'origine fixe, carte non créditée, rapprochement manuel (OP-N199 à OP-N201)

Consignation du 27/11/2026 (règle 3 de `CLAUDE.md`), sur décisions du porteur du 26/11/2026 (D2, D7). **Écart de sécurité décidé par le porteur avant d'être codé.**

- **Statut** : Acceptée. Renvoie à ADR-237. **L'écart D2 affaiblit un contrôle** (la règle du port exigeait une signature du contenu).
- **Contexte.** PayDunya ne signe pas le contenu de ses notifications : l'IPN est un formulaire dont le champ `data[hash]` vaut le SHA-512 de la clé maître (module WooCommerce officiel et SDK `paydunyadev/*`, le site de documentation refusant la lecture automatique). La documentation ne dit ni horodatage, ni relevé, ni annulation, ni preuve 3-D Secure dans la confirmation.
- **Décision.** (1) **D2 / OP-N199** : la notification est un `SIGNAL` (identifiant `paydunya:<token>:<statut>`, référence, aucun montant, aucune devise, aucune carte) ; `data[hash]` est comparé à temps constant ; **aucun crédit sur le signal** : le crédit vient de `getStatus` (`GET checkout-invoice/confirm/{token}` avec les trois clés de la configuration), au montant confirmé, devise de la configuration. (2) **D7 / OP-N200** : la confirmation ne porte pas de preuve 3-D Secure : `threeDs: 'NOT_PERFORMED'`, `fingerprint: null` ; la recharge par carte est reçue, non créditée, avec une anomalie. (3) **OP-N201** : `readStatement` rend une liste vide, `cancel` rend `cancelled: false` ; rapprochement manuel.
- **Risque.** OP-N199 : qui connaît la valeur fixe (clé maître, ou hash lu dans une notification passée) forge un signal. Le signal ne crédite rien ; il déclenche une relecture authentifiée, au plus une par recharge et par minute et par processus : au pire une charge d'appels vers PayDunya. Une clé maître compromise permet bien davantage que ce signal (la clé sert aussi à relire le statut). OP-N200 : paiements par carte PayDunya non crédités jusqu'à preuve 3-D Secure. OP-N201 : aucun contrôle automatique de l'argent reçu côté PayDunya.
- **Raison.** Fonctionnement de PayDunya (aucune signature du contenu) ; le porteur préfère un écart nommé à un fournisseur écarté.
- **Mission qui le lève.** OP-N199 : aucune tant que PayDunya ne signe pas son contenu ; à réexaminer à l'essai réel (porteur). OP-N200 : réexamen après l'essai en bac à sable (porteur). OP-N201 : mission à ouvrir si PayDunya publie un relevé.
- **Condition de levée.** OP-N199 : signature du contenu par PayDunya, ou décision du porteur d'accepter la limite en production. OP-N200 : preuve 3-D Secure lisible dans la confirmation. OP-N201 : relevé documenté.
- **Test de borne (échoue si la limite s'élargit).** Un crédit sans confirmation, un signal qui porte un montant, une relecture au-delà de la borne, une carte jugée authentifiée sans preuve : `paydunya-adapter.spec.ts` (« borne OP PayDunya (D2) », « carte jamais déclarée 3-D Secure (D7) », « sans appel : non annulé, relevé non pris en charge »), `signal-relecture.spec.ts` (« 100 signaux d'identifiants distincts : une relecture (borne par minute), un seul crédit », « signal à preuve fausse : 401, rien conservé, aucun appel à getStatus »), `real-adapters-credit.spec.ts`. Mutations vérifiées (notes de lane de WP06 et WP03, rejouées en partie par les relecteurs) : comparaison `timingSafeEqual` remplacée par `!==`, verdict `NOTIFICATION` au lieu de `SIGNAL`, JSON accepté, `threeDs: 'SUCCEEDED'`, secret précédent utilisé, montant non entier, secret précédent de signal, borne par minute : tests rouges.
- **Garde de production.** PayDunya reste refusé en production tant que `psp.paydunya` n'est pas dans `PRODUCTION_ENABLED_SERVICES` (OP-N209) ; l'essai en bac à sable `psp.paydunya.sandbox` est refusé par la liste et ne vaut pas preuve du service réel.
- **Incohérence de l'exemple de hash (OP-N212).** La documentation de PayDunya publie des hash d'exemple que `sha512(clé principale d'exemple)` ne redonne pas (vérifié le 27/11/2026). **Risque** : si l'algorithme réel diffère du texte de la doc, l'adaptateur refuse toute notification valide (échec fermé : aucun crédit, seulement des anomalies) ; aucun risque de crédit indu, le crédit venant toujours de la confirmation authentifiée (D2). **Raison** : la doc est la seule source et ne se vérifie pas. **Mission qui le lève** : l'essai réel (12b). **Condition de levée** : une notification réelle de PayDunya vérifiée par l'adaptateur, consignée dans le compte rendu d'essai, avant d'ajouter PayDunya à `PRODUCTION_ENABLED_SERVICES` (aujourd'hui vide).
- **Références.** SPEC §11.1 ; ADR-77, ADR-131, ADR-237 ; `research.md` R-05.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b-1, 12b, 13) et `PRD.md` §2.8. **Fichier à faire relire par une personne.** `apps/api/src/psp/paydunya/paydunya-adapter.ts`.

## ADR-239 — Mission 12b-1 : attestations Android (exception) et Apple (contrôles reportés), OP-N202 et OP-N203

Consignation du 27/11/2026 (règle 3 de `CLAUDE.md`), sur décisions du porteur du 26/11/2026 (WP12, cycles 1 et 2). **Écarts de sécurité décidés par le porteur avant d'être codés.**

- **Statut** : Acceptée. Renvoie à ADR-237, ADR-106 (App Attest) et ADR-110 (Android).
- **Contexte.** WP12 a comparé `android-key-attestation.ts`, `google-revocation-cache.ts`, `ios-app-attest.ts` et `ios-app-attest-assertion.ts` aux documentations de Google et d'Apple (`docs/passation-12b-1/attestations-comparaison.md`). Deux écarts de sécurité ressortent.
- **Décision.** (1) **Android, OP-N202 : assouplissement codé.** Google demande de continuer à faire confiance aux chaînes de la racine d'usine `f92009e853b6b045` malgré une validité échue (appareils d'avant 2021) ; le code contrôlait toute période de validité. Exception limitée à cette seule racine, reconnue par le SHA-256 de sa clé publique (`GOOGLE_FACTORY_ROOT_SPKI_SHA256`) : la période de validité des certificats autres que la feuille n'est plus exigée sous elle. **Inchangés** : chaîne vérifiée cryptographiquement, racine configurée, liste de révocation, validité de la feuille, début de validité futur refusé. Le certificat racine lui-même est exempté de sa date de fin. **Plus strict que la décision** : une chaîne qui porte l'extension de provisionnement RKP (`1.3.6.1.4.1.11129.2.1.30`) n'a aucune exception, la documentation exigeant la validité des certificats RKP ; l'OID est à confirmer à l'essai et **aucun test ne prouve cette exclusion** (mutation survivante). (2) **Apple, OP-N203 : aucun code.** `apple_validation_category_01` (0 invalide ; 7, 8 et 9 inadaptées) et `apple_bundle_version_01` de `authData.extensions` (étapes 10 et 11 de la validation) ainsi que l'assertion 7 et 8 ne sont pas contrôlés : une attestation de catégorie invalide est acceptée aujourd'hui. Le porteur décide un contrôle en mission 12, avec un vecteur réel d'Apple ; d'ici là, écart ouvert. **Décision du porteur : 27/11/2026** : OP-N203 ne bloque pas la production, écart ouvert jusqu'à la mission 12. **OP-N202 ne bloque pas la production, décision du porteur du 27/11/2026.** Mineur : l'aaguid de production reste admis en environnement `development` (plus souple que la documentation, hors production seulement).
- **Risque.** OP-N202 : un certificat expiré de la racine d'usine est accepté ; l'effet est limité aux appareils dont la chaîne remonte à cette racine et reste soumis à la révocation. Une erreur sur l'empreinte figée, ou une seconde racine ajoutée, élargirait l'exception. OP-N203 : un terminal iOS dont l'attestation porte une catégorie de validation invalide est enrôlé ; l'accès iOS à `/media/auth-keys` reste refusé (OP-N64).
- **Raison.** OP-N202 : la documentation de Google l'impose pour les appareils anciens. OP-N203 : le contrôle exige un vecteur réel d'Apple, indisponible pendant la mission.
- **Mission qui le lève.** **Mission 12** pour les deux : test d'exclusion RKP et confirmation de l'OID (OP-N202) ; contrôle des deux extensions Apple avec un vecteur réel, et assertion 7 et 8 (OP-N203).
- **Condition de levée.** OP-N202 : test qui refuse une chaîne RKP expirée sous la racine d'exception, OID confirmé sur une chaîne réelle. OP-N203 : contrôle des deux extensions, vecteur réel d'Apple dans les tests.
- **Test de borne.** OP-N202 : `android.spec.ts` (« exception des certificats d'usine expirés (racine Google f92009e853b6b045 seule) » : intermédiaire expiré accepté, feuille expirée refusée, pas encore valide refusé, certificat révoqué refusé) ; mutations de borne de WP12 (cycle 2, relues par le relecteur) : exception étendue à toute racine, puis à la feuille, tests rouges ; `consignation.spec.ts` échoue si une seconde racine entre dans l'exception par défaut. **Manque** : test de l'exclusion RKP (à écrire en mission 12 dans `android.spec.ts`, hors carte de WP13). OP-N203 : **manque** (test à écrire en mission 12 dans `ios.spec.ts`, hors carte de WP13) ; `consignation.spec.ts` échoue si `ios-app-attest.ts` lit ces extensions sans que OP-N203 soit mise à jour.
- **Références.** ADR-106, ADR-110 ; documentation de Google (Key Attestation) et d'Apple (« Validating apps that connect to your server »), lues le 26/11/2026.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 12) et `PRD.md` §2.8 (mission 12). **Fichiers à faire relire par une personne.** `android-key-attestation.ts`, `ios-app-attest.ts`, `ios-app-attest-assertion.ts`.

## ADR-240 — Mission 12b-1 : limites et écarts relevés (OP-N204 à OP-N211)

Consignation du 27/11/2026 (règle 3 de `CLAUDE.md`).

- **Statut** : Acceptée. Renvoie à ADR-237. **Aucune limite n'élargit un droit** ni ne retire un contrôle de sécurité sans décision du porteur ; les deux écarts qui affaiblissent la sécurité sont dans ADR-238 et ADR-239. Une limite touche à un contrôle de sécurité de test : OP-N207 (garde réseau des tests contournable).
- **Limites (résumé).** OP-N204 : Wave sans clé d'idempotence, reprise par recherche (`wave-adapter.spec.ts`). OP-N205 : relectures et `expires_at` Stripe en mémoire de chaque processus, borne multipliée par le nombre d'instances (`signal-relecture.spec.ts`, `stripe-adapter.spec.ts`). OP-N206 : points « à confirmer à l'essai », levés par les essais (`production-enabled.spec.ts`). OP-N207 : garde réseau contournable par `lookup`. OP-N208 : limites du litige Stripe relu (`dispute-relecture.spec.ts`). OP-N209 : `PRODUCTION_ENABLED_SERVICES` vide, aucun service réel en production (`production-enabled.spec.ts`, `production-guard.spec.ts`, `processes.spec.ts`). OP-N210 : mineurs de la commande d'essai. OP-N211 : mineurs des relectures.
- **Missions qui les lèvent.** OP-N204 : essai réel de Wave (porteur) ; OP-N205 : mesure à la recette avec plusieurs instances, puis décision du porteur (état partagé en base si nécessaire, décision du 27/11/2026), aucune mission affectée ; OP-N206, OP-N209, OP-N210 : essais réels du porteur, service par service, puis PR relue (D6) ; OP-N207, OP-N208, OP-N211 : mission 13 (décision du porteur du 27/11/2026). Conditions dans `docs/POINTS_OUVERTS.md` §16.
- **Test qui échoue si la limite s'élargit.** Cité à chaque point ; **absence assumée** pour OP-N205 (multiplicateur d'instances), OP-N206, OP-N207 (test manquant, à écrire : apps/api/test/unit/support/no-external-network.spec.ts (fichier à créer), hors carte de WP13), OP-N208 (transaction ouverte pendant `resolvePaymentReference`, vérifiée par lecture), OP-N210, OP-N211. Le test de borne de la garde (OP-N209, dont la limite : preuve d'injection du test d'architecture sur `S3SealCopy` seul) : `production-enabled.spec.ts` échoue si un service est listé sans compte rendu d'essai réussi sans secret, si un nom inconnu ou hors périmètre apparaît.
- **Garde.** `consignation.spec.ts` (mission 12b-1) vérifie la présence de chaque OP-N199 à OP-N212 (tableau, fiche du §16, reprise par ADR-238, ADR-239 ou ADR-240) et leur report dans `PRD.md` et `PROMPTS-A-ENVOYER.md`, la présence d'ADR-237 à ADR-240, la ligne « Décision du porteur » d'ADR-237 lue par `check-baseline-decision.mjs`, l'existence des tests cités, l'exception Android à une seule racine et l'absence de contrôle des extensions Apple.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b-1, 12, 12b, 13) et `PRD.md` §2.8. **Fichiers à faire relire par une personne.** Liste au §16 de `docs/POINTS_OUVERTS.md`.

## ADR-241 — Mission 12b-2 : autorité des terminaux et signataire des jetons d'appareil sur AWS KMS, décisions du porteur du 30/11/2026

Décision du porteur : 30/11/2026 ADR-241

Consignation du 30/11/2026 (règle 3 de `CLAUDE.md`), sur décisions du porteur du 30/11/2026
(`plan.md` D1 à D5 de la mission `autorite-terminaux-kms-01M8NZVS`, décision A prise à
l'implémentation). Réalise en code, sans accès extérieur, ce que préparaient ADR-107 et ADR-119
(OP-N73) : les deux faux de l'autorité des terminaux et du signataire des jetons d'appareil ont
chacun un adaptateur réel dont la clé P-256 vit dans AWS KMS.

- **Statut** : Acceptée. Renvoie à ADR-242 (limites, OP-N214 à OP-N217). **Aucune migration, aucun
  `.sql` généré modifié, aucun droit nouveau de la base, aucune dépendance nouvelle.**
- **Numérotation (décidée par le porteur le 01/12/2026).** ADR-241 et ADR-242 sont gardés. La
  SPEC 2.0 (PR #31, brouillon) réutilisait ADR-233 à ADR-241 avec un autre sens : ses ADR 233 à 296
  se décalent ensuite (prévus en ADR-243 à ADR-306). La ligne « Décision du porteur » ci-dessus et
  le `_comment` de `contract-baseline.json` citent `ADR-241` et restent justes.
- **Contexte.** `DeviceCaPort` et `TokenSignerPort` n'avaient que des faux (OP-N73, ADR-119),
  refusés en production : les processus public et `tag-keys` ne démarraient pas en production
  (OP-N209). Le porteur a décidé le 30/11/2026, pendant la refonte du modèle d'argent (OP-B3),
  d'avancer sur ce qui n'en dépend pas. La mission réutilise `AwsKms` et `SignPort` de la 12b-1
  (ADR-237).
- **Décisions du porteur (30/11/2026).**
  - **D1.** Autorité des terminaux auto-signée, clé P-256 dans KMS, qui n'en sort jamais. AWS
    Private CA n'est pas retenu (coût). La révocation reste celle d'aujourd'hui : statut du terminal
    et empreinte du certificat en base (C-007) ; aucune liste de révocation ni OCSP.
  - **D2.** Rotation par recouvrement : une seule clé active par usage (autorité, jetons) ; les clés
    retirées ne signent jamais, mais leurs signatures restent acceptées (faisceau d'autorités du TLS
    mutuel, JWKS des jetons) jusqu'à l'échéance de leurs certificats ou jetons ; aucun terminal
    n'est coupé. Une clé sort de la liste par la configuration, puis un redémarrage.
  - **D3.** Le processus public détient `kms:Sign` et `kms:GetPublicKey` sur les seules clés de
    cette mission (actives et retirées) : écart de sécurité C-006, voir ci-dessous. Un processus de
    signature dédié a été écarté par le porteur.
  - **D4.** Démarrage dégradé. KMS injoignable ou lent au démarrage : le processus démarre en état
    `UNVERIFIED`, l'enrôlement et le renouvellement répondent `503` avec une alarme, nouvelle
    tentative en fond (30 s, puis croissante jusqu'à 5 min ; contrôle de fond toutes les 10 min une
    fois `READY`). Clé absente, désactivée, d'un autre type ou discordante avec le certificat ou le
    JWKS déclaré : refus de démarrer, en nommant le réglage ; discordance trouvée en fond : état
    `MISMATCH`, `503` et alarme (`data-model.md`).
  - **D5 (contrat, ajout rétrocompatible, C-001).** `enrollDevice` et `refreshDeviceToken` gagnent
    la réponse `503 SERVICE_UNAVAILABLE` (réessayer, en-tête `Retry-After`) et une phrase finale
    dans leur description (reprise de l'enrôlement ou du renouvellement). Rien d'autre ne change ;
    `x-roles` inchangé. `contract-baseline.json` passe de 313 à 317 entrées admises (deux réponses,
    deux descriptions) ; types TypeScript regénérés, Dart inchangé. Tests :
    `device-keys-503.spec.ts`, `contract-additions-9b.spec.ts` et `receive-psp-webhook-12b1.spec.ts`
    (retouchés pour ces quatre pointeurs exacts), `check.test.mjs` (317). La ligne « Décision du
    porteur » ci-dessus est celle que lit `check-baseline-decision.mjs`. **Fichier à faire relire
    par une personne : `tools/contract-stability/contract-baseline.json`.** Le texte générique de la
    réponse commune `ServiceUnavailable` parle de « MÊME clé » (idempotence) : il est inchangé et
    imprécis pour ces deux opérations (voir `docs/passation-12b-2/note-equipes.md`).
  - **Décision A (30/11/2026, option A, prise pendant l'implémentation).** Exemptions nommées de la
    borne C-006 pour les commandes hors processus : une **liste fermée** (`FACTORY_EXEMPT` dans
    `apps/api/test/unit/architecture.spec.ts`) de fichiers qui peuvent nommer une fabrique du
    signataire lié, sous trois conditions testées : (1) le fichier n'est atteint par aucune racine
    de processus ; (2) la commande refuse de tourner si `NODE_ENV=production` ; (3) elle ne signe
    qu'avec la clé qu'elle vient de créer ou avec les clés configurées. Fichiers nommés par la
    décision : `cli/device-keys.ts` et `external-services/trial/device-keys-trial.ts`. **État livré
    : une seule entrée est utilisée, `cli/device-keys.ts`** (commande `create-ca` : auto-signature
    par un signataire lié à la clé qu'elle vient de créer). L'essai (`device-keys-trial.ts`) n'a pas
    eu besoin de l'exemption : il passe par un contexte Nest qui injecte `DEVICE_SIGNING_KEYS` et ne
    nomme aucune fabrique (`device-keys-trial.spec.ts`, « le dossier d'essai ne nomme aucune
    fabrique du signataire lié ni de port de signature »). Tout ajout à la liste exige une décision
    du porteur et un ADR.
- **Écart de sécurité C-006 (OP-N213), accepté par le porteur le 30/11/2026 avant d'être codé (règle
  1).**
  - **Risque.** Une API publique compromise peut faire signer des certificats de terminaux et des
    jetons d'appareil tant qu'elle reste compromise, sans pouvoir emporter les clés. Le certificat
    n'est utile que si le terminal existe en base avec cette empreinte, ce qu'une API compromise
    peut aussi écrire : le risque est consigné tel quel, sans le minimiser (`research.md` A1). Avec
    la décision A, une commande de plus (`cli/device-keys.ts`) sait signer, pour qui détient les
    droits AWS de l'administration des clés et le code.
  - **Raison.** Un processus de signature dédié a été écarté par le porteur (D3).
  - **Droits exacts.** `kms:Sign` et `kms:GetPublicKey` sur les seuls ARN actifs et retirés des deux
    clés (politique IAM de `quickstart.md` §2). Le processus `tag-keys` n'a aucun droit KMS.
    Barrière du code : le public ne reçoit qu'un signataire lié (`DeviceSigningKeys`), sans méthode
    qui prenne une référence ; ni `SIGN_PORT` ni `KMS_PROVIDER` ne se résolvent dans son module.
  - **Mission qui le lève.** **Mission 13** : réexamen à l'audit de sécurité externe (SPEC §13.6),
    **décision du porteur du 01/12/2026**.
  - **Condition de levée.** Processus de signature dédié (ou HSM) qui retire le droit de signer au
    public, et suppression du test de borne (b) au profit de l'ancien (« le public n'atteint pas KMS
    »).
  - **Classement « bloque la production ».** `Non`, **décision du porteur du 01/12/2026** (risque
    accepté par D3 ; réexamen à l'audit de sécurité de la mission 13).
  - **Test de borne** (échoue si la limite s'élargit) : `architecture.spec.ts` (le public n'atteint
    le service de clés que par `device-keys/device-keys.module.ts` ; `device-keys/` ne nomme ni le
    module de KMS ni un jeton de port ; aucune fabrique du signataire lié hors
    `device-keys.module.ts` et de la liste fermée ; liste fermée atteinte par aucune racine, refus
    de production de la commande) ; `device-signing-keys.spec.ts` (« KMS ne reçoit que les deux
    références configurées, quel que soit l'argument ») ; `public-process-ports.spec.ts` (aucun port
    dans les modules de clés du public ni dans `PublicProcessModule`) ; `verification-keys.spec.ts`
    (`tag-keys` n'a aucun signataire). Mutations : voir `docs/passation-12b-2/preuves.md`.
- **`tag-keys` démarre en production avec le seul JWKS.** Ce n'est pas un faux : aucun signataire
  n'est construit (`isFake` absent), `tag-keys` n'a aucun droit KMS, et il vérifie les jetons
  localement par `readTokenJwks` (matériel public). Il refuse toujours en production un faux qu'il
  porte (attestation, KMS des bracelets). Tests : `verification-keys.spec.ts` (« TOKEN_SIGNER n'est
  pas résoluble, verify fonctionne, issue lève une erreur interne »), `processes.spec.ts`.
- **OP-N73 levé côté code, en attente de l'essai réel.** `device-ca` et `device-token-signer`
  restent hors de `PRODUCTION_ENABLED_SERVICES`, qui reste vide : le réel non listé est refusé en
  production (`UntriedInProductionError` nommant le service), le faux aussi
  (`FakeInProductionError`). Le point n'est retiré qu'après les deux essais réels (`npm run essai -w
  @cashless/api -- device-ca` et `-- device-token-signer`, comptes rendus
  `docs/essais/<service>.json`) et la PR relue qui ajoute les deux services à la liste. **Aucun
  essai n'a eu lieu contre AWS.**
- **Renforcements, faits puis consignés (règle 1).** Liste dans `docs/POINTS_OUVERTS.md` §17
  (auto-signature de l'autorité contrôlée par sujet égal à l'émetteur et signature propre ;
  vérification locale du certificat et du jeton avant remise ; refus de tout DER non canonique et de
  `r` ou `s` ≥ n ; `kid` inconnu refusé avant la cryptographie ; commande de clés refusée en
  production avant toute lecture ; compte rendu d'essai tronqué à 16 caractères). Aucun écart qui
  affaiblit la sécurité n'a été codé sans décision du porteur.
- **Alternatives écartées.** AWS Private CA (coût, D1) ; processus de signature dédié (D3) ;
  fournisseur `SubtleCrypto` mandataire global (partagé avec l'attestation Android, `research.md`
  R-03) ; clé de l'autorité ou des jetons hors de KMS (SPEC §13.2).
- **Références.** SPEC §8.2, §13.2, §13.4 ; ADR-107, ADR-119, ADR-237 ;
  `kitty-specs/autorite-terminaux-kms-01M8NZVS/` (`plan.md`, `research.md`, `interfaces.md`,
  `quickstart.md`).
- **Report.** `PROMPTS-A-ENVOYER.md` (12b-2, 12b, 13) et `PRD.md` §2.11. **Fichiers à faire relire
  par une personne.** Liste au §17 de `docs/POINTS_OUVERTS.md` et dans
  `docs/passation-12b-2/preuves.md`.

## ADR-242 — Mission 12b-2 : limites et écarts relevés (OP-N214 à OP-N217)

Consignation du 30/11/2026 (règle 3 de `CLAUDE.md`), classements **décidés par le porteur le
01/12/2026**. Limites consignées : OP-N214 (bornes de preuve du test d'architecture), OP-N215
(démarrage dégradé, recouvrement, clés), OP-N216 (mineurs des relectures) et OP-N217 (clé retirée
parce que compromise, sans borne codée).

- **Statut** : Acceptée (décision du porteur du 01/12/2026 sur les classements ci-dessous). Renvoie
  à ADR-241. **Aucune limite n'élargit un droit** ni ne retire un contrôle de sécurité : ce sont des
  preuves absentes ou des cas non couverts, relevés par les relectures de WP01 à WP07.
- **Limites (résumé).** OP-N214 : bornes de preuve du test d'architecture (import pour effet,
  `import()` dynamique, accès calculé par chaîne non vus ; fabriques bornées par leur nom ; liste
  d'exemption fermée). OP-N215 : démarrage dégradé, recouvrement et clés (`TAG_JOB_POLL_SECONDS=0`,
  `AccessDenied`, limitation de débit, clé refusée en fond, région par défaut, clé retirée gardée
  sans borne codée (sortie en OP-N217), refus des clés privées limité aux formes connues, déni de
  service par KMS bloqué au démarrage). OP-N217 : clé retirée parce que compromise, qui reste acceptée
  tant qu'elle figure dans le faisceau ou le JWKS, le code n'imposant aucune durée. OP-N216 : mineurs de relecture sans effet de sécurité connu (mutations survivantes,
  dossier d'essai, course de `create-token-key`, écart de forme du mode des deux fabriques).
- **Missions qui les lèvent et classements (décision du porteur du 01/12/2026).** OP-N214 : ne bloque
  pas la production, mission 13 (la lever par un graphe d'import complet). OP-N215 : ne bloque pas,
  mission 13 ; le point (2), `AccessDenied` et limitation de débit qui dégradent, est accepté, avec un
  test à écrire en mission 13. OP-N216 : ne bloque pas, mission 13. **OP-N217 : bloque la
  production (Oui)**, mission 13 ; risque : une clé retirée parce que compromise reste acceptée
  tant qu'elle est dans le faisceau ou le JWKS ; condition de levée : une borne codée, **ou** la
  procédure de retrait (`quickstart.md`, « Clé compromise ») testée en recette.
- **Test qui échoue si la limite s'élargit.** Cité à chaque point au §17 de `docs/POINTS_OUVERTS.md`
  ; **absence assumée** dite là où il n'y en a pas. Pour OP-N217 : `public-keys.spec.ts` (« 5
  entrées : refus », « 5 clés : refus ») borne le nombre de clés acceptées à quatre, et
  `rotation.spec.ts` (cas 3 et 4) prouve qu'une clé retirée ne signe plus et qu'une clé sortie de la
  liste est refusée ; aucun test ne borne la durée, ce que lève la condition de levée.
- **Garde.** `consignation.spec.ts` vérifie la présence d'OP-N213 à OP-N217 (tableau, fiche du §17,
  reprise par ADR-241 ou ADR-242, report dans `PRD.md` et `PROMPTS-A-ENVOYER.md`), le classement
  (bloque ou non, mission) de chacun, d'ADR-241 et ADR-242, de la ligne « Décision du porteur » d'ADR-241 et de la mention « levé côté code »
  d'OP-N73.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b-2, 12b, 13) et `PRD.md` §2.11. **Fichiers à faire relire
  par une personne.** Liste au §17 de `docs/POINTS_OUVERTS.md`.

## ADR-243 — App festivalier : une seule app, habillée selon l'événement

> Anciennement ADR-78 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026 (point 1 de `CONTEXTE_APP_FESTIVALIER.md` §3, option C).
- **Contexte.** Le contrat d'API prévoit une app multi-prestataires (`operator_code`). Un festivalier doit pourtant reconnaître son festival, et un prestataire peut un jour vouloir une app à son nom. Une app par prestataire multiplie les fiches et les validations Apple et Google. Elle oblige aussi à publier une nouvelle version pour chaque nouveau domaine de lien.
- **Décision.** Une seule app, à la marque de la plateforme, pour tous les prestataires. Chaque événement peut avoir un habillage (nom, logo, couleur principale) réglé dans la cascade de configuration (prestataire, organisateur, événement) et renvoyé avec ses portefeuilles. Le code isole dans une configuration de compilation ce qu'une app à la marque d'un prestataire changerait ; une seule configuration est livrée en V1.
- **Conséquences.** Une seule app à publier et à maintenir. L'habillage ne sert jamais de preuve sur un écran de paiement. Logo et couleur sont contrôlés à l'enregistrement (taille, contraste WCAG AA) et le logo est réhébergé par la plateforme. Il reste à fixer comment l'app connaît le prestataire avant la connexion. Aucune modification du schéma : la clé `branding` vit dans `config_version.settings`. Les tests SQL ne changent pas (464 assertions).
- **Alternatives écartées.** A : une app sans habillage (le festivalier ne reconnaît pas son festival). B : une app par prestataire dès la V1 (fiches, validations et versions multipliées, sans demande d'un prestataire).
- **Références.** SPEC §1.2, §4.1, §8.5 ; `SPEC_APP_FESTIVALIER.md` §1 ; openapi `Branding`, `Wallet.event.branding`.

> Note du 23/11/2026 (réconciliation) : le comptage « 464 assertions » est celui du kit du projet, pas celui du dépôt. La question laissée ouverte (« comment l'app connaît le prestataire avant la connexion ») est tranchée par ADR-244.

## ADR-244 — App festivalier : prestataire retrouvé depuis le code imprimé, ou choisi dans la liste des événements

> Anciennement ADR-79 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026 (option B).
- **Contexte.** Un compte festivalier appartient à un prestataire, et `requestCustomerOtp` exige `operator_code`. Pourtant le lien imprimé (`/c/<code>`) et la saisie manuelle ne donnent pas le prestataire, et `lookupBalanceByClaimCode` doit déjà le retrouver depuis le code seul. Le schéma n'a d'ailleurs aucune colonne pour le code public du prestataire.
- **Décision.** Le serveur retrouve le prestataire depuis le code imprimé (`resolveClaimCode`) : l'empreinte du code est unique sur toute la plateforme, et une fonction de niveau plateforme (`resolve_claim_code`) ne renvoie que le prestataire, l'organisateur et l'événement. Sans bracelet, le festivalier choisit son festival dans la liste publique des événements (`listPublicEvents`, réglage `app_listing`). Le code public du prestataire est stocké dans `party.public_code`. L'app garde une session par prestataire.
- **Conséquences.**
  - Le parcours est le même pour le QR, le lien et la saisie ; l'impression ne change pas.
  - Deux opérations publiques, limitées en débit, sans donnée de solde ni de personne.
  - Une fonction sans `assert_tenant`, exception à SPEC §13.1, bornée à la découverte du tenant et couverte par un test pgTAP : elle ne renvoie rien d'autre.
  - Un festivalier qui fréquente deux prestataires a deux comptes et reçoit un code à usage unique pour chacun.
  - Un organisateur peut retirer un événement de la liste (`app_listing`). La liste montre les événements de tous les prestataires de la plateforme.
- **Alternatives écartées.**
  - A : prestataire écrit dans le lien imprimé. Cela change l'impression, et il faut quand même une liste pour la saisie manuelle.
  - C : choix systématique dans une liste. C'est un écran de plus pour qui a déjà un bracelet, et la consultation sans compte garde le même besoin de résolution.
- **Références.** SPEC §7.8, §8.5, §13.1, §14.2 (S19) ; `SPEC_APP_FESTIVALIER.md` §2 ; openapi `resolveClaimCode`, `listPublicEvents`, `PublicEvent`, `ClaimCodeResolution`, `requestCustomerOtp`.

> Note du 23/11/2026 (réconciliation, conflit K9) : le code public du prestataire n'est pas une colonne `party.public_code` ; il est déjà stocké dans la table `operator_public_code` et lu par `operator_by_public_code` (migration 0080, servie le 10/11/2026), que la décision réutilise. Le reste de la décision (`resolveClaimCode`, `resolve_claim_code`, `listPublicEvents`, `app_listing`) s'ajoute sans conflit.

## ADR-245 — App festivalier : code PIN de paiement vérifié par le serveur, sans biométrie en V1

> Anciennement ADR-80 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026 (option A). Modifie SPEC §8.3 : « code PIN ou biométrie » devient « code PIN ».
- **Contexte.** La confirmation d'un paiement par QR se faisait « par code PIN ou biométrie », sans règle de création, de stockage, de vérification ni de blocage. Une session volée, ou un téléphone déverrouillé laissé sans surveillance, ne doit pas suffire pour payer. Beaucoup de téléphones d'entrée de gamme n'ont ni empreinte ni code de déverrouillage.
- **Décision.** Un code PIN à 6 chiffres propre au compte. Il est vérifié par le serveur, qui n'en garde que l'empreinte argon2id. Il est exigé à chaque paiement par QR commerçant, à chaque affichage d'un QR client et à chaque demande de remboursement (`X-Customer-Pin`). Les PIN trop simples sont refusés. Après 5 erreurs, le PIN est bloqué 30 min ; après 3 blocages en 24 h, il faut le réinitialiser après un code à usage unique. Pas de biométrie en V1.
- **Conséquences.**
  - Même geste sur tous les téléphones.
  - Une session volée ne permet ni de payer ni de se faire rembourser.
  - Le festivalier tape son code à chaque paiement par QR. Le bracelet reste le moyen le plus rapide.
  - Le serveur porte un secret de plus, protégé par argon2id et par la limite d'essais.
  - Nouvelle opération `setMyPin`, nouvel en-tête `X-Customer-Pin`, quatre codes d'erreur (`PIN_REQUIRED`, `PIN_INVALID`, `PIN_LOCKED`, `PIN_TOO_WEAK`), colonnes du PIN dans `customer_identity` (S17).
  - La biométrie pourra s'ajouter plus tard comme raccourci, par une clé propre au téléphone, sans changer le PIN.
- **Alternatives écartées.**
  - B : verrouillage du téléphone seul, par une clé propre au téléphone. Il exclut les téléphones sans verrouillage.
  - C : PIN avec biométrie en raccourci. Plus pratique, mais plus de travail en V1 ; il reste possible plus tard.
- **Références.** SPEC §8.3, §8.5, §14.2 (S17, S21) ; `SPEC_APP_FESTIVALIER.md` §3 ; openapi `setMyPin`, `CustomerPin`, `CustomerProfile`, `payPaymentRequest`, `createCustomerQrToken`, `createMyRefundRequest`, `ProblemCode`.

## ADR-246 — App festivalier : messages par WhatsApp ou SMS, sans notifications de l'app en V1

> Anciennement ADR-81 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026.
- **Contexte.** Plusieurs événements arrivent sans que le festivalier regarde l'app : recharge confirmée ou échouée après la réponse du PSP, bracelet suspendu, remboursement qui avance, demande de remboursement vers un autre numéro (48 h pour bloquer, ADR-76), code PIN changé. Le kit ne prévoyait aucun message, sauf les codes à usage unique.
- **Décision.** Pas de notifications de l'app en V1. Six messages sont envoyés au numéro vérifié : recharge réussie, recharge échouée, bracelet bloqué, suivi du remboursement, décision du titulaire (ADR-76), PIN changé. Ils partent par WhatsApp si le client l'a accepté, sinon ou en cas d'échec par SMS, avec la même chaîne que les codes (ADR-66). Aucun message pour les paiements. Les trois messages de sécurité ne se désactivent pas. Envoi par une boîte d'envoi alimentée dans la transaction métier, un seul message par changement d'état.
- **Conséquences.**
  - Le festivalier est prévenu même sans l'app ou sans les notifications de l'app.
  - Coût limité : quelques messages par festivalier et par événement.
  - Il n'est pas prévenu d'un paiement fait avec son bracelet : la détection repose sur l'historique et la déclaration de perte.
  - Six modèles par langue à faire valider par Meta.
  - Nouvelle opération `updateMe` ; champs `locale` et `whatsapp_opt_in` du profil.
  - Nouvelle table `customer_notification` (S28) ; port `CustomerNotifier`.
  - Pas de projet Firebase ni de certificat Apple Push en V1. Les notifications de l'app pourront s'ajouter plus tard, sur la même boîte d'envoi.
- **Alternatives écartées.**
  - Notifications de l'app pour tout, avec ou sans SMS en doublon pour les messages critiques : elles dépendent de l'installation de l'app et du réglage des notifications.
  - Un message pour chaque paiement : trop de messages, coûteux et agaçant.
- **Références.** SPEC §8.5, §11.1, §14.2 ; ADR-66, ADR-76, ADR-245 ; `SPEC_APP_FESTIVALIER.md` §4 ; openapi `updateMe`, `CustomerProfile`.

## ADR-247 — App festivalier : page du PSP dans un onglet de navigateur par-dessus l'app, retour par lien du domaine

> Anciennement ADR-82 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026 (option C).
- **Contexte.** Pour une recharge par carte, le festivalier saisit sa carte puis confirme auprès de sa banque (3-D Secure, ADR-77), sur une page de PayDunya ou de Stripe. Il fallait choisir où elle s'ouvre et comment l'app attend la confirmation, qui n'arrive qu'au webhook. Le contrat laissait l'app fournir une adresse de retour à schéma propre (`cashless://`), qu'une autre app peut intercepter.
- **Décision.** La page du PSP s'ouvre dans un onglet de navigateur par-dessus l'app : Chrome Custom Tabs sur Android, `SFSafariViewController` sur iOS. Les liens Wave et Orange Money peuvent ouvrir leur app. Les vues web intégrées sont interdites, et il n'y a pas de SDK de carte natif. Le serveur fixe l'adresse de retour `https://<domaine de l'app>/t/<topup_id>` (App Link et Universal Link). L'app suit la recharge par `getPspTopup` pendant 2 min, puis renvoie au message WhatsApp ou SMS d'ADR-246.
- **Conséquences.**
  - Le festivalier voit l'adresse du vrai site, et les pages des banques fonctionnent.
  - Il reste dans l'app, qui ne voit jamais les données de carte.
  - Un retour falsifié ne crédite rien.
  - Le domaine de l'app doit publier les fichiers d'association Android et iOS, avec une page de repli pour `/t/` (point « distribution » à trancher).
  - `return_url` n'est plus utilisé par l'app client.
- **Alternatives écartées.**
  - A : page dans une vue web de l'app. L'adresse est invisible, certaines pages de banque échouent, et l'app pourrait lire la saisie.
  - B : navigateur externe. Le festivalier peut ne pas revenir dans l'app.
- **Références.** SPEC §8.5, §11.1 ; ADR-70, ADR-72, ADR-77, ADR-246 ; `SPEC_APP_FESTIVALIER.md` §5 ; openapi `initiatePspTopup`, `PspTopupRequest.return_url`, `getPspTopup`.

## ADR-248 — App festivalier sans réseau : dernier état connu, déclaration de perte mise en file

> Anciennement ADR-83 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026 (options B et C combinées).
- **Contexte.** Sur un festival, le réseau mobile manque souvent. Rien ne se paie sans réseau dans l'app (ADR-64), mais le festivalier veut voir son solde, et un bracelet perdu dans une zone sans réseau doit être bloqué au plus vite.
- **Décision.**
  - **Dernier état connu.** Sans réseau, l'app affiche les soldes, avec leur heure, l'historique récent et les bracelets, dans une base chiffrée. Les actions qui demandent le serveur sont grisées.
  - **Perte.** La déclaration de perte peut être faite sans réseau. Elle est mise en file, puis envoyée dès le retour du réseau avec la clé d'idempotence créée au moment de la déclaration. L'app dit aussitôt d'aller au guichet pour un blocage immédiat.
  - **Heure de référence.** Le blocage part de l'heure de réception par le serveur ; l'heure du téléphone est gardée pour information.
- **Conséquences.**
  - Le festivalier garde ses repères sans réseau.
  - Un bracelet perdu hors réseau est bloqué au premier retour du réseau, ou plus tôt au guichet.
  - Le solde affiché peut être en retard ; il porte son heure et la mention « provisoire ».
  - Nouveau champ facultatif `declared_on_device_at` de `reportMyMediaLost`. Pas de changement du schéma : l'heure du téléphone peut aller dans la raison de `media_status_history`.
- **Alternatives écartées.**
  - A : écran « Pas de connexion » seul : aucun repère pour le festivalier.
  - B seule : perte impossible à déclarer sans réseau.
  - Prendre l'heure du téléphone comme heure de blocage : permettrait d'antidater une déclaration.
- **Références.** SPEC §8.5 ; sync_protocol §7.3 ; ADR-42, ADR-64, ADR-245, ADR-246 ; `SPEC_APP_FESTIVALIER.md` §6 ; openapi `reportMyMediaLost`, `Wallet.balance_as_of`, `Wallet.pending_offline_notice`.

## ADR-249 — App festivalier en cinq langues : français, anglais, espagnol, italien, portugais

> Anciennement ADR-84 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026. Modifiée par ADR-276. Modifie SPEC §15 pour l'app festivalier seulement : « français et anglais » devient « français, anglais, espagnol, italien et portugais ».
- **Contexte.** Le kit prévoyait toutes les interfaces en français et en anglais. Le porteur du projet vise aussi des festivaliers venus d'autres pays ; le wolof a été envisagé puis écarté pour la V1.
- **Décision.**
  - L'app festivalier, ses textes venant du serveur et ses messages WhatsApp et SMS existent en cinq langues : français, anglais, espagnol, italien et portugais.
  - La langue du téléphone est prise si elle en fait partie, sinon le français ; le festivalier peut la changer.
  - L'app affiche ses propres textes d'erreur à partir des codes stables.
  - Règles d'accessibilité WCAG 2.1 AA de base.
  - Le back-office et l'app terminal restent en français et en anglais.
- **Conséquences.**
  - Traductions et relectures dans trois langues de plus.
  - Au moins 35 modèles WhatsApp à faire valider.
  - Textes juridiques en cinq langues.
  - Le serveur traduit libellés et erreurs dans cinq langues pour les opérations de l'app.
  - `CustomerProfile.locale`, `updateMe.locale` et `Accept-Language` acceptent `es`, `it` et `pt`.
  - Une sixième langue, le wolof par exemple, s'ajoute par un fichier et une mise à jour.
- **Alternatives écartées.**
  - Français et anglais seulement : ne sert pas les visiteurs hispanophones, italophones et lusophones.
  - Wolof dès la V1 : écarté par le porteur du projet.
- **Références.** SPEC §10.1, §15 ; ADR-66, ADR-246 ; `SPEC_APP_FESTIVALIER.md` §7 ; openapi `AcceptLanguage`, `CustomerProfile.locale`, `updateMe`.

> Note du 23/11/2026 (réconciliation) : modifiée par ADR-276 pour l'app terminal, qui passe elle aussi à ces cinq langues (sans arabe). Le back-office reste en français et en anglais.

## ADR-250 — App festivalier publiée par une société de la plateforme

> Anciennement ADR-85 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026 (option A).
- **Contexte.** L'app doit être publiée sur le Google Play Store et l'App Store sous un compte développeur dont le nom s'affiche comme éditeur. Apple et Google demandent en général qu'une app qui manipule de l'argent soit publiée par une organisation. L'app est unique pour tous les prestataires (ADR-243).
- **Décision.** L'app est publiée par une société de la plateforme, avec des comptes développeur « organisation » (Apple Developer Program, Google Play Console) appuyés sur un numéro D-U-N-S. Deux administrateurs au moins, avec double authentification. Publication automatique par clés d'API à droits limités. Signature Android gérée par Google, avec une copie de secours de la clé d'envoi.
- **Conséquences.**
  - L'éditeur affiché est neutre vis-à-vis des prestataires.
  - Les démarches (société, D-U-N-S, comptes) sont à lancer dès maintenant, car elles prennent plusieurs semaines.
  - Les déclarations des magasins (fonctions financières, sécurité des données, confidentialité) sont à remplir avant la première publication.
  - Les identifiants de l'app dépendent du domaine de la plateforme et ne changeront plus.
  - Aucun changement du contrat ni du schéma.
- **Alternatives écartées.**
  - B : compte d'un prestataire. L'app appartiendrait à un seul prestataire, contrairement à ADR-243.
  - C : compte personnel. Risque de refus pour une app financière, et nom personnel affiché.
- **Références.** ADR-243, ADR-247 ; `SPEC_APP_FESTIVALIER.md` §8.1.

> Note du 23/11/2026 (réconciliation) : l'app terminal est elle aussi publiée sur iOS et Android (décision K5 du 23/11/2026, ADR-272), sous le même compte d'éditeur.

## ADR-251 — App festivalier : neuf modules, réalisés dans l'ordre, contre un serveur simulé

> Anciennement ADR-86 du registre du projet Cashless (`kit/docs/DECISIONS_ADR.md`, 17/11/2026), absente du dépôt. Renumérotée le 23/11/2026 (`docs/adr_renumbering.yaml`) : seuls le numéro et les renvois à ADR-78 à 86 (devenus 243 à 251) changent, le reste est le texte d'origine.

- **Statut** : Acceptée, 17 novembre 2026.
- **Contexte.** Les décisions ADR-243 à ADR-250 fixent ce que fait l'app. Il fallait un découpage et un ordre de réalisation, et un moyen d'avancer sans attendre l'API centrale.
- **Décision.**
  - Neuf modules : socle, compte, solde et historique, bracelets, consultation sans compte, recharge, paiement QR, remboursement, publication.
  - Ils sont réalisés dans cet ordre : voir son argent, puis en faire entrer, puis en faire sortir.
  - L'app est développée contre un serveur simulé généré depuis `openapi.yaml`, puis branchée module par module sur le vrai serveur.
  - Un module est terminé quand ses écrans existent dans les 5 langues, que ses tests (y compris hors ligne et erreurs) et ses contrôles d'accessibilité passent, et qu'aucun type d'API n'est écrit à la main.
- **Conséquences.**
  - L'app avance en parallèle de l'API.
  - Le contrat d'API devient la référence des tests de l'app.
  - Le nom et le domaine (§8.2) peuvent attendre jusqu'au module 9.
- **Alternatives écartées.** Commencer par le paiement QR : c'est la fonction la plus risquée, et elle dépend du compte, du PIN et des portefeuilles.
- **Références.** SPEC §2.1, §2.2 (types générés) ; ADR-243 à ADR-250 ; `SPEC_APP_FESTIVALIER.md` §9.

## ADR-252 — Borne de recharge en libre-service (`SELF_TOPUP_KIOSK`), sans espèces, toujours en ligne

> Anciennement ADR-78 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Le contexte et les alternatives ne sont remplis que là où la synthèse les donne. Numéro attribué le 23/11/2026 (`docs/adr_renumbering.yaml`).

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Aux heures de pointe, les guichets de recharge font la queue. Un festivalier qui paie par mobile money ou par carte n'a pas besoin d'un caissier.
- **Décision.** Un quatrième mode d'app, `SELF_TOPUP_KIOSK` : borne de recharge sans personnel. Le festivalier pose son bracelet, choisit un montant et un moyen (Wave, Orange Money, carte) et paie sur son propre téléphone en scannant le QR affiché. **Jamais d'espèces.** **Toujours en ligne** : la base force `offline_enabled = false` et `cash_topup_offline = false`, pas de snapshot ; sans réseau, la borne affiche « borne indisponible » ; elle est exclue de l'état de remontée à la clôture. Opérations permises : lecture (`getMediaAuthKey`, `createTap`), recharge (`initiatePspTopup` avec `tap_id`, `getPspTopup`) et opérations communes des terminaux ; toute autre écriture est refusée (`422 DEVICE_MODE_NOT_ALLOWED`). Pas de session de vendeur.
- **Conséquences.** Nouvelle valeur `SELF_TOPUP_KIOSK` de `DeviceAppMode`. Aucune donnée de carte ne passe par la borne. Bornes avec espèces reportées en V2 si le terrain le justifie.
- **Alternatives écartées.** Non conservé (seule mention de la synthèse : bornes avec espèces reportées en V2).
- **Références.** Synthèse §1.2, §1.3, P8, FR-080 à FR-083 ; ADR-253 à ADR-257 ; openapi `DeviceAppMode`, `initiatePspTopup`, `getPspTopup`.

> Note du 23/11/2026 (réconciliation, K5) : la borne exige la lecture NFC (ADR-253) ; un appareil iOS ne peut pas être enrôlé dans ce mode (ADR-290). L'écran s'efface selon `event.kiosk_idle_seconds` (ADR-278).

## ADR-253 — Borne : appareil dédié, bracelet identifié par lecture NFC seulement

> Anciennement ADR-79 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Non conservé.
- **Décision.** La borne est un appareil de recharge dédié (`kind = TOPUP`), Android avec NFC, jamais un téléphone personnel, avec l'app propriétaire de l'appareil en verrouillage complet (contrainte `device_kiosk_check`), fixé dans un boîtier antivol. Le bracelet n'y est identifié que par lecture NFC, jamais par le QR ni par le code imprimé.
- **Conséquences.** Un passant qui a vu le code imprimé d'un bracelet ne peut pas consulter son solde à la borne. Le contrôle d'authenticité de la puce (signature d'originalité, ADR-59) s'applique à chaque recharge.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-080, FR-084 ; ADR-252, ADR-266.

## ADR-254 — Borne : solde affiché, recharge suivie jusqu'à son état final, écran effacé

> Anciennement ADR-80 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-278 (délai d'inactivité).
- **Contexte.** Une borne est vue par les personnes qui attendent derrière le festivalier.
- **Décision.** Après la lecture, la borne affiche le solde (payé, offert). Elle suit la recharge jusqu'à un état final (`SUCCEEDED`, `FAILED`, `EXPIRED`, `CANCELLED`) et affiche le nouveau solde (`PspTopup.wallet`). Aucun historique de mouvements n'est affiché. L'écran s'efface après une courte inactivité.
- **Conséquences.** `PspTopup` porte le nouveau solde du portefeuille.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse P8, FR-085 ; ADR-252.

> Note du 23/11/2026 (réconciliation) : le délai d'effacement est le réglage `event.kiosk_idle_seconds` (ADR-278).

## ADR-255 — Recharge PSP lancée avec une lecture (`tap_id`), une recharge par lecture

> Anciennement ADR-81 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Au guichet et à la borne, la recharge Wave, Orange Money ou carte est lancée après la lecture du bracelet, mais n'est écrite qu'au webhook du PSP, parfois plusieurs minutes plus tard.
- **Décision.** `initiatePspTopup` reçoit le `tap_id` de la lecture. La lecture est réservée au lancement et consommée par l'écriture du webhook ; une seule recharge par lecture. Une lecture expirée ou déjà utilisée au lancement donne `409 TAP_UNUSABLE` : le terminal relit le bracelet.
- **Conséquences.** La recharge est liée au bracelet présenté, sans saisie du portefeuille.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-062, §9 ; ADR-50, ADR-71 (`consume_tap`) ; openapi `PspTopupRequest.tap_id`.

> Note du 23/11/2026 (réconciliation) : le dépôt porte déjà `tap_id` dans `PspTopupRequest` ; la décision est conforme à l'existant.

> Note du 26/11/2026 : modifiée par ADR-292. Le guichet ne lance plus de recharge PSP (moyens « Espèces » et « Autre ») ; `initiatePspTopup` avec `tap_id` ne sert plus qu'à la borne.

## ADR-256 — Borne : limites contre les abus, côté serveur

> Anciennement ADR-82 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Une borne sans surveillance, volée ou détournée, pourrait servir à demander en masse les mots de passe des bracelets.
- **Décision.** Le serveur limite chaque borne à `kiosk_auth_keys_per_minute` (6 par défaut) demandes de mot de passe par minute ; au-delà, `429 RATE_LIMITED` et anomalie `KIOSK_RATE_LIMIT`. Au-delà de `kiosk_auth_keys_per_hour_suspend` (60 par défaut) par heure, la borne est suspendue automatiquement. Une seule recharge en attente à la fois (`409 TOPUP_ALREADY_PENDING`). Réglages du prestataire.
- **Conséquences.** Nouveau type d'anomalie ; deux réglages de l'événement.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-086, §11 ; ADR-252.

## ADR-257 — Borne : maintenance par code à usage unique signé

> Anciennement ADR-83 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Une borne verrouillée doit pouvoir être entretenue (Wi-Fi, test NFC, redémarrage) sans que n'importe qui puisse sortir de l'app, y compris sans réseau.
- **Décision.** Un superviseur génère au back-office un code de maintenance pour une borne précise (`createDeviceMaintenanceCode`) : usage unique, 15 min au plus, signé par le serveur, affiché en QR. Un geste caché ouvre la lecture du code par la caméra ; la borne vérifie seule la signature avec `DeviceConfig.maintenance_keys`, même sans réseau. L'écran de maintenance donne l'état, le réglage du Wi-Fi, le test du NFC, le redémarrage de l'app et la sortie de l'épinglage ; il se referme à la sortie ou après 5 min d'inactivité. Chaque usage est déclaré au signal de vie suivant (`HeartbeatRequest.maintenance_uses`) et tracé.
- **Conséquences.** Nouvelle opération, nouveaux champs de configuration et de signal de vie.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse P9, FR-087 ; ADR-252, ADR-266.

## ADR-258 — App terminal : neuf modules

> Anciennement ADR-84 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Non conservé.
- **Décision.** L'app terminal est découpée en neuf modules : socle ; enrôlement et configuration ; NFC et format B ; journal et numérotation ; encaissement en ligne ; hors ligne ; QR ; guichet ; borne. Chaque module ne dépend que du socle et des modules de rang inférieur, et a ses propres tests.
- **Conséquences.** Découpage repris par les missions Spec-kitty de l'app terminal.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §6.1 ; ADR-259.

> Note du 23/11/2026 (réconciliation) : la connexion des vendeurs (module 2) suit ADR-264 modifiée par ADR-290 (session ouverte en ligne). Le module NFC n'est pas construit sur iOS (ADR-290, K5).

## ADR-259 — App terminal : ordre de réalisation, simulateur de puce, faux serveur

> Anciennement ADR-85 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Non conservé.
- **Décision.** Ordre : modules 1, 2, 4, 3, 5, 7, 8, 9 — la version pilote, toujours en ligne — puis 6 (hors ligne). Le module NFC est développé sur le simulateur de puce du banc ; l'app est testée contre un faux serveur tiré du contrat tant que l'API centrale n'est pas disponible.
- **Conséquences.** Le pilote se fait sans hors ligne.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §6.2, FR-026 ; ADR-39, ADR-258.

## ADR-260 — Générateur Dart maison du contrat

> Anciennement ADR-86 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : **Abandonnée le 23/11/2026, remplacée par ADR-290 (K11).** Acceptée à l'origine (date non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Non conservé.
- **Décision (d'origine).** Générateur maison `packages/contracts/gen_dart.py` : Dart pur, conversion JSON et client des 76 opérations V1 ; la CI vérifie l'écart et compile.
- **Conséquences (d'origine).** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §6.3 ; ADR-261.

> Note du 23/11/2026 (réconciliation, K11) : ce générateur n'a jamais existé dans le dépôt. Les types Dart viennent du générateur du dépôt (`packages/contracts/scripts/generate-dart.sh`, `swagger_parser`, `json_serializable`) ; voir ADR-290.

## ADR-261 — Client Dart sur un transport abstrait `ApiTransport`

> Anciennement ADR-87 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-290 (K11).
- **Contexte.** Non conservé.
- **Décision (d'origine).** Le client Dart des opérations est généré et s'appuie sur un transport abstrait `ApiTransport`, pour que la pile réseau native (mTLS) et le faux serveur des tests se branchent sans changer le client.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §6.3 ; ADR-260, ADR-262.

> Note du 23/11/2026 (réconciliation, K11) : le client n'est plus généré. Chaque app écrit un client mince sur `ApiTransport`, à partir des types générés par le dépôt ; aucun type n'est écrit à la main.

## ADR-262 — Authentification par la pile réseau native et jeton lié

> Anciennement ADR-88 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-290 (K10).
- **Contexte.** Non conservé.
- **Décision (d'origine).** mTLS avec le certificat d'enrôlement et jeton d'appareil lié au certificat (`cnf.x5t#S256`, RFC 8705) ; toutes les requêtes passent par la pile réseau native d'Android ; connexions réutilisées ; la clé du Keystore ne signe qu'à l'ouverture d'une connexion (aucun coût de signature par paiement).
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-003, NFR-03, §6.3.

> Note du 23/11/2026 (réconciliation, K10) : la règle du dépôt s'applique (ADR-107) : trois preuves ensemble, mTLS, jeton lié à la clé de signature (`cnf.jkt`) et signature RFC 9421 de chaque requête. La pile réseau native reste. La clé de signature des requêtes peut être dans le stockage matériel ordinaire si StrongBox est trop lente ; le banc NFC mesure ce coût. Sur iOS, la clé est dans le Secure Enclave et liée à App Attest (ADR-106, ADR-222).

## ADR-263 — État de l'app : un Bloc par automate

> Anciennement ADR-89 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Le kit décrit plusieurs automates : mode du terminal, vente, caisse, borne.
- **Décision.** L'état de l'app est géré avec `flutter_bloc` : un Bloc par automate du kit, testé transition par transition avec `bloc_test`.
- **Conséquences.** Chaque automate a une suite de tests de transitions (critère d'acceptation global 2 de la synthèse).
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §6.3, §10.

## ADR-264 — Connexion du personnel : vendeurs sur le terminal, caissiers et superviseurs en ligne

> Anciennement ADR-90 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-290 (K1, K3), ADR-277 et ADR-286.
- **Contexte.** Le kit disait « vendeur par code PIN » et les opérations du guichet exigeaient un jeton de personne, mais aucune opération ne décrivait la connexion d'un vendeur ou d'un caissier sur un terminal enrôlé, ni la vérification du PIN, ni la façon dont l'identité de la personne accompagne les requêtes de l'appareil (point T-01).
- **Décision (d'origine).** Vendeurs : PIN vérifié sur le terminal à partir des empreintes argon2id de `DeviceConfig.vendors`, même hors ligne ; 5 PIN faux = blocage 15 min ; `vendor_id` sur chaque vente, annulation, QR commerçant et opération hors ligne (champ chaîné). Caissiers et superviseurs : session ouverte en ligne (`createStaffSession`), jeton de personne lié au certificat du terminal, 12 h au plus, verrouillage après 10 min d'inactivité ; la session survit à une coupure, aucune ouverture sans réseau ; jamais sur une borne.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §2, FR-014, FR-015, T-01.

> Note du 23/11/2026 (réconciliation, K1 et K3) : la session d'un vendeur s'ouvre en ligne, PIN vérifié par le serveur (processus `vendor-pin`, ADR-121, ADR-217) ; hors ligne, seul le déverrouillage d'une session déjà ouverte sur le terminal est possible, par une empreinte propre à la session. `DeviceConfig.vendors` ne porte plus d'empreinte. Le jeton d'un caissier ou d'un superviseur est délivré par le serveur d'identité, via `createStaffSession`, et passe dans `X-Staff-Authorization` (ADR-113). Voir ADR-277, ADR-279, ADR-286, ADR-290.

## ADR-265 — Jeton d'approbation sur place (`createApprovalToken`)

> Anciennement ADR-91 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-290 (K4).
- **Contexte.** La seconde personne saisit son code sur le terminal et un serveur d'identité délivre le jeton (ADR-74), mais l'échange avec ce serveur n'était pas décrit (point T-02).
- **Décision.** Opération `createApprovalToken` : identifiant et code PIN de la seconde personne vérifiés en ligne ; rôle `SUPERVISOR` ou `ORGANIZER_ADMIN`, jamais l'auteur ; jeton de 5 min, à usage unique, lié à l'action, envoyé dans `X-Approval-Token` ; `403 APPROVAL_REQUIRED` ou `APPROVAL_INVALID` sinon. Sert au remboursement en espèces au-delà de `cash_refund_single_max` et à l'annulation au-delà de la fenêtre.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-045, FR-066, T-02 ; ADR-74.

> Note du 23/11/2026 (réconciliation, K4) : l'API fait vérifier le code par le serveur d'identité et rend le jeton signé par celui-ci ; la vérification d'ADR-74 ne change pas. La fermeture de caisse s'ajoute aux actions qui exigent ce jeton (ADR-286).

## ADR-266 — Verrouillage : app propriétaire de l'appareil sur la borne, épinglage ailleurs

> Anciennement ADR-92 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** L'épinglage d'écran simple d'Android se quitte par un geste ; le verrouillage complet (« lock task ») exige que l'app soit propriétaire de l'appareil, posée à l'initialisation par un QR de provisionnement, sans outil de gestion de flotte (point T-03, compatibilité avec ADR-69).
- **Décision.** Borne : app propriétaire de l'appareil (Lock Task complet, provisionnement par QR après remise à zéro), obligatoire. Caisses, TPE et guichets dédiés : épinglage, avec le code de l'appareil pour sortir (verrouillage complet possible). Téléphone personnel : jamais verrouillé. État déclaré au signal de vie (`lock_task_active`). PIN vendeur obligatoire, sauf sur la borne.
- **Conséquences.** Compatible avec ADR-69 (pas de MDM).
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-009, T-03 ; ADR-69.

> Note du 23/11/2026 (réconciliation, K5) : sur iOS (caisse et TPE seulement), l'équivalent de l'épinglage est l'Accès guidé du système, activé à la main ; `lock_task_active` le déclare. Point à préciser dans la spécification des terminaux.

## ADR-267 — Type d'appareil cohérent avec le mode, contrôlé par la base

> Anciennement ADR-93 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Rien n'empêchait un appareil `TOPUP` en mode caisse, ou `POS` au guichet (point T-04).
- **Décision.** Contrainte de la base `device_kind_mode_check` : `POS` pour `CATALOG_POS` et `KEYPAD_TPE`, `TOPUP` pour `TOPUP_DESK` et `SELF_TOPUP_KIOSK`.
- **Conséquences.** Un code d'enrôlement incohérent est refusé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-016, T-04.

> Note du 23/11/2026 (réconciliation, K5) : la base refuse aussi un appareil iOS en `TOPUP_DESK` et `SELF_TOPUP_KIOSK` (ADR-290).

## ADR-268 — Reçus : affichés partout, imprimés au guichet en option

> Anciennement ADR-94 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Le contrat porte un `receipt_number`, mais rien ne disait si le terminal imprime, affiche ou envoie un reçu (point T-05).
- **Décision.** Chaque opération affiche son résultat : nature, montant, solde après, numéro de reçu = clé `<serial>:<seq>`. Pas d'impression aux caisses, TPE et bornes. Au guichet, ticket imprimé facultatif pour les opérations d'espèces (terminal à imprimante intégrée, adaptateur par fabricant) : après le succès seulement, mentions de SPEC §8.2, réimpression « DUPLICATA » ; un échec d'impression n'annule rien.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-047, FR-072, T-05.

## ADR-269 — Déclaration de perte au guichet

> Anciennement ADR-95 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-290 (K7).
- **Contexte.** La SPEC disait la perte déclarable au guichet, mais seule l'app festivalier avait une opération (point T-06).
- **Décision (d'origine).** Déclaration d'un bracelet absent par `createLostMediaReport` puis `confirmLostMediaReport` : par le code imprimé (bracelet non rattaché) ou par le compte et un code à usage unique envoyé au numéro ; suspension immédiate, puis remplacement.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse P7, FR-073, T-06.

> Note du 23/11/2026 (réconciliation, K7) : la suspension passe par la route existante `reportMediaLost` ; une seule route de guichet est ajoutée, pour retrouver les bracelets par le code imprimé ou par le numéro du compte avec un code à usage unique ; la liste n'est rendue qu'après la preuve. Pas de `createLostMediaReport` ni de `confirmLostMediaReport`.

## ADR-270 — Remise en stock d'un bracelet `POOL` au guichet

> Anciennement ADR-96 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-290 (K6).
- **Contexte.** La synthèse croyait que `reassign_pool_media` n'était exposée par aucune opération (point T-07) ; la route `reassignPoolMedia` existait dans le dépôt depuis le 15/10/2026 (ADR-93 du dépôt).
- **Décision (d'origine).** En deux temps : `startPoolReassignment` (identité tirée par le serveur, chiffrée pour le terminal, la même pendant 5 min), écriture des pages 5 à 8 et du CRC, relecture, `confirmPoolReassignment` ; bracelet `ISSUED` puis activation ; jamais hors ligne.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-027, FR-074, T-07.

> Note du 23/11/2026 (réconciliation, K6) : la route `reassignPoolMedia` du dépôt est gardée. Le terminal tire l'identité, l'enregistre dans son journal local avant d'écrire la puce, relit, puis appelle la route ; un renvoi avec la même identité est accepté sans erreur. Jamais hors ligne.

## ADR-271 — Confiance dans le serveur : autorité de certification de la plateforme seule

> Anciennement ADR-97 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Un certificat serveur inattendu, même valide pour le magasin du système, doit être refusé par les terminaux (point T-08).
- **Décision.** Pour l'API (central et passerelles), seule l'autorité de certification de la plateforme est reconnue : deux racines embarquées, un intermédiaire par prestataire ; jamais le magasin du système. Une racine ne change que par une mise à jour de l'app.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-017, T-08.

> Note du 23/11/2026 (réconciliation, K5) : la règle vaut aussi pour l'app terminal sur iOS.

## ADR-272 — App terminal sur Android seulement en V1

> Anciennement ADR-98 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : **Remplacée par ADR-290 (K5) le 23/11/2026.** Acceptée à l'origine (date non conservée, au plus tard le 20 octobre 2026).
- **Contexte.** Le mTLS sur iOS, pour des terminaux QR seulement, posait question (point T-09).
- **Décision (d'origine).** Terminaux Android seulement en V1 ; terminaux iOS en V2.
- **Conséquences.** Non conservé.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse §1.3, NFR-07, §6.3, T-09.

> Note du 23/11/2026 (réconciliation, K5) : décision de Fadel : les terminaux et les apps des utilisateurs fonctionnent sur iOS et Android (Flutter) ; sur iOS, pas de fonction qui exige la NFC. Voir ADR-290. Le dépôt allait déjà dans ce sens (ADR-106, ADR-222).

## ADR-273 — Langues : six langues, arabe compris

> Anciennement ADR-99 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-276.
- **Contexte.** Langues de la borne (point T-11).
- **Décision (d'origine).** Français (défaut et repli), anglais, espagnol, italien, portugais et arabe pour toutes les interfaces ; choix de la langue sur chaque interface (dès l'accueil de la borne, retour au français quand l'écran s'efface) ; arabe en mise en page miroir, montants et numéros en chiffres occidentaux ; messages du serveur dans la langue demandée (`Accept-Language`).
- **Conséquences.** Chaque écran conçu et testé dans les deux sens d'écriture ; polices couvrant l'alphabet arabe ; traductions relues par une personne de langue maternelle.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-013, NFR-06, T-11.

> Note du 23/11/2026 (réconciliation) : ADR-276 retire l'arabe : l'app terminal et la borne ont cinq langues (fr, en, es, it, pt), comme l'app festivalier (ADR-249).

## ADR-274 — Libellés du catalogue : français obligatoire, traductions facultatives

> Anciennement ADR-100 de `SPEC_TERMINAUX_BORNES.md` (synthèse du 20/10/2026). **Reconstituée le 23/11/2026 depuis `SPEC_TERMINAUX_BORNES.md`** : la fiche d'origine n'a pas été retrouvée. Numéro attribué le 23/11/2026.

- **Statut** : Acceptée (date d'origine non conservée, au plus tard le 20 octobre 2026). Modifiée par ADR-276 et **remplacée par ADR-454 (21/12/2026)**.
- **Contexte.** Le contrat ne porte qu'un libellé (`CatalogItem.name`), alors que SPEC §8.1 et la table S18 en demandent deux (français et anglais) ; avec plusieurs langues, il fallait une règle (point T-13).
- **Décision.** Libellé en français obligatoire, traductions facultatives dans les autres langues de l'app terminal, affichées dans la langue choisie ou en français à défaut.
- **Conséquences.** `CatalogItem` reçoit des traductions facultatives.
- **Alternatives écartées.** Non conservé.
- **Références.** Synthèse FR-040, T-13 ; ADR-35.

> Note du 23/11/2026 (réconciliation) : les langues de traduction sont celles d'ADR-276 (en, es, it, pt), sans arabe.

## ADR-275 — Unité affichée : UV pour le solde et les paiements, FCFA pour l'argent réel (« 1 UV = 1 FCFA »)

> Décision D1 de l'inventaire de réconciliation, prise hors du registre (`claude/00_LISEZ_MOI.md` du projet Cashless, 18 et 22/11/2026). Numéro attribué le 23/11/2026 (`docs/adr_renumbering.yaml`).

- **Statut** : Acceptée, 18 novembre 2026, complétée le 22 novembre 2026, puis le 23 novembre 2026 (décisions de Fadel).
- **Contexte.** L'argent des portefeuilles est un crédit utilisable seulement dans le réseau de l'organisateur (ADR-48). L'afficher en FCFA le fait passer pour de la monnaie ; une unité propre rappelle qu'il s'agit de crédits, tout en gardant une conversion simple.
- **Décision.** Les montants des portefeuilles s'affichent en **UV** dans l'app festivalier, avec le rappel « 1 UV = 1 FCFA » ; les montants d'argent réel (recharge, remboursement) y sont aussi donnés en FCFA. **Le 23 novembre 2026, l'UV est étendue à tous les écrans où le festivalier voit son solde ou paie avec : app festivalier, TPE (`KEYPAD_TPE`), caisse à catalogue (`CATALOG_POS`) et borne (solde affiché).** Les FCFA restent seulement pour l'argent réel qui entre ou sort (recharge en espèces ou mobile money, remboursement), au guichet et à la borne, toujours avec le rappel « 1 UV = 1 FCFA ». L'unité est un **affichage** : le grand livre, le contrat et la base restent en XOF, unités entières (ADR-09).
- **Conséquences.** Modifie `SPEC_APP_FESTIVALIER.md` §7.7 (montants dans l'unité de la devise). Aucun changement du schéma ni du contrat. Le risque relevé par la revue de cohérence n° 3 (§D), un même montant affiché « 5 000 UV » au TPE et « 5 000 F » à la caisse voisine, est levé. Les prix du catalogue s'affichent en UV.
- **Alternatives écartées.** UV dans l'app et au TPE seulement, FCFA ailleurs (deux unités côte à côte). FCFA partout (abandon de l'UV).
- **Références.** `00_LISEZ_MOI.md` du projet ; `REVUE_COHERENCE_3.md` §D ; ADR-09, ADR-48 ; `SPEC_APP_FESTIVALIER.md` §7.7.

## ADR-276 — App terminal en cinq langues, sans arabe ; langue choisie à l'enrôlement, préférence de chaque personne

> Décision D2 (proposition d'ADR « Vendeurs, caissiers et superviseurs sur les terminaux » du projet Cashless, §2.14, 22/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décision de Fadel). Modifie ADR-273 (six langues, arabe compris), ADR-274 (langues des libellés du catalogue) et ADR-249 (le terminal restait en français et en anglais).
- **Contexte.** La synthèse des terminaux prévoyait six langues, arabe compris, avec la mise en page miroir. L'app festivalier en a cinq, sans arabe (ADR-249).
- **Décision.**
  - Cinq langues sur l'app terminal, guichet et borne compris : français (défaut et repli), anglais, espagnol, portugais, italien. Pas d'arabe, donc pas de mise en page miroir.
  - La langue du terminal se choisit dès l'enrôlement (drapeau dans la barre des écrans d'enrôlement) et vaut pour tout le terminal, écran de connexion compris ; l'écran de connexion n'a pas de choix de langue.
  - Après sa connexion, chaque vendeur ou caissier peut changer de langue dans « Mon compte » ; ce choix est gardé sur le terminal comme sa préférence, jamais envoyé au serveur ; à la déconnexion, le terminal revient à sa langue.
  - La borne revient au français à l'accueil.
  - Les langues sont montrées avec un drapeau : France, Royaume-Uni, Espagne, Portugal, Italie.
- **Conséquences.** `Accept-Language` accepte `fr`, `en`, `es`, `it`, `pt` pour les opérations des terminaux (comme ADR-249 pour l'app festivalier). Les traductions des libellés du catalogue (ADR-274) sont en `en`, `es`, `it`, `pt`. Le back-office reste en français et en anglais.
- **Alternatives écartées.** Six langues avec l'arabe (ADR-273) : mise en page miroir et polices à prévoir sans demande confirmée.
- **Références.** Proposition §2.14 ; ADR-249, ADR-273, ADR-274.

## ADR-277 — Vendeurs : habilitation par point de vente, PIN tiré ou choisi, code d'activation

> Décision D3 (proposition, §2.1 à §2.10 et §2.15, 22/11/2026), **écrite selon la décision K2 de la réconciliation** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décisions de Fadel, Q1 à Q3), adaptée au dépôt le 23 novembre 2026 (K1, K2). Complète ADR-121, ADR-217 et ADR-264.
- **Contexte.** Le dépôt a déjà les vendeurs : un vendeur appartient à un commerçant (`/merchants/{id}/vendors`), l'administrateur tape son PIN de 6 chiffres à la création, la session s'ouvre en ligne (`openVendorSession`), PIN vérifié par le processus `vendor-pin`, et 5 essais bloquent le vendeur (ADR-121, ADR-217). Il manquait : sur quels points de vente un vendeur peut travailler, qui choisit le PIN, comment éviter les PIN trop simples.
- **Décision.**
  1. **Rattachement.** Un vendeur appartient à un seul commerçant (inchangé). Il est géré par le `MERCHANT_ADMIN` du commerçant, ou par l'`ORGANIZER_ADMIN` pour un commerçant interne.
  2. **Habilitation par point de vente.** Un vendeur peut être habilité sur un ou plusieurs points de vente de son commerçant ; sans habilitation précise, il a accès à tous les points de vente du commerçant. Le terminal ne propose (`listTerminalVendors`) que les vendeurs actifs habilités sur son point de vente ; 100 au plus. Un terminal sans point de vente (guichet, borne) ne reçoit aucun vendeur.
  3. **PIN de 6 chiffres** (inchangé), **PIN trop simples refusés** : six chiffres identiques, suites croissantes ou décroissantes, liste de refus d'au moins 20 codes courants tenue par le serveur (`422 PIN_TOO_WEAK`).
  4. **Qui choisit le PIN** : réglage `vendor_pin_mode` de la cascade, fixé par l'`ORGANIZER_ADMIN` pour l'événement et modifiable par le `MERCHANT_ADMIN` pour sa participation.
     - `GENERATED` (défaut) : le serveur tire le PIN à la création et à chaque réinitialisation ; il est affiché une seule fois à l'administrateur ; le vendeur ne le change pas sur le terminal.
     - `SELF_CHOSEN` : le vendeur est créé sans PIN ; le serveur tire un **code d'activation** de 8 chiffres (usage unique, 72 h, 5 essais), affiché une seule fois ; à sa première connexion, le vendeur saisit ce code puis choisit son PIN (`activateVendor`, en ligne, vérifié par le processus `vendor-pin`). Le vendeur peut ensuite changer son PIN sur le terminal, en ligne (`changeVendorPin`, ancien puis nouveau code ; un ancien code faux compte comme un essai faux).
     - L'administrateur ne tape plus jamais le PIN : `VendorCreate.pin` est retiré.
     - Changement de mode en cours d'événement : les PIN existants restent valables ; le nouveau mode vaut pour les créations et les réinitialisations suivantes.
  5. **Ouverture de session en ligne** (K1) : en mode `GENERATED` comme en `SELF_CHOSEN`, la première connexion et chaque ouverture de session exigent le réseau. Hors ligne, voir ADR-278 (déverrouillage d'une session déjà ouverte).
  6. **Vendeur sur les opérations.** Chaque vente, annulation, QR commerçant et opération hors ligne porte le vendeur de la session ; en ligne, le serveur vérifie qu'il est actif et habilité sur le point de vente du terminal (`403 VENDOR_NOT_ALLOWED`).
  7. **Retrait** : un vendeur désactivé (`setVendorStatus`) ne peut plus ouvrir de session ; sa session ouverte est refusée à la requête suivante. Hors ligne, une opération faite dans une session ouverte avant le retrait est acceptée (jugée sur la configuration détenue, comme les plafonds, sync_protocol §7.2).
- **Conséquences.** Nouveaux réglage, table d'habilitation, opérations `activateVendor`, `changeVendorPin`, codes `PIN_TOO_WEAK`, `VENDOR_NOT_ALLOWED`, `VENDOR_ACTIVATION_INVALID`. Le terminal ne reçoit **aucune empreinte** de PIN (K1). L'heure de la dernière connexion de chaque vendeur sur un terminal et ses préférences restent sur le terminal.
- **Alternatives écartées.** PIN vérifié sur le terminal à partir des empreintes de tous les vendeurs (proposition d'origine, ADR-264) : un terminal volé livrerait tous les PIN (K1). Administrateur qui tape le PIN (dépôt) : il connaît le code de ses vendeurs.
- **Références.** Proposition §2.1 à §2.10, §2.15 ; ADR-121, ADR-217, ADR-264, ADR-278, ADR-284, ADR-290 ; openapi `createVendor`, `listTerminalVendors`, `openVendorSession`.

## ADR-278 — Verrouillage par inactivité, et déverrouillage d'une session pendant une coupure

> Décision D4 (proposition, §2.11, 22 et 23/11/2026), **écrite selon la décision K1** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décision de Fadel, Q4), adaptée le 23 novembre 2026 (K1). Modifie ADR-254.
- **Contexte.** Seuls les caissiers avaient un délai d'inactivité (`staff_session_idle_minutes`). Un terminal laissé ouvert au comptoir permet à n'importe qui d'encaisser au nom du vendeur.
- **Décision.**
  - Deux réglages de l'événement, bornés par la base et servis dans `DeviceConfig.terminal_settings`, jamais réglables sur le terminal : `vendor_idle_minutes` (5 min, de 1 à 30, réglé par l'organisateur) pour la caisse et le TPE ; `kiosk_idle_seconds` (30 s, de 15 à 120, réglé par le prestataire) pour la borne. `staff_session_idle_minutes` (10 min) reste celui des caissiers.
  - Caisse et TPE : le compte à rebours repart à chaque toucher et à chaque lecture ; il est suspendu pendant une opération en cours (attente du bracelet, QR, issue inconnue, validation d'un superviseur). Au verrouillage, l'écran de connexion s'ouvre avec le vendeur présélectionné ; le panier est rendu au même vendeur, vidé si un autre se connecte.
  - **Le verrouillage ne ferme pas la session** ouverte côté serveur (K1). En ligne, le PIN de déverrouillage est vérifié par le serveur. **Pendant une coupure**, il est vérifié sur une **empreinte de session** : à l'ouverture de la session, le terminal calcule une empreinte argon2id du PIN saisi, avec un sel tiré pour l'occasion, et la garde dans sa base chiffrée ; elle est effacée à la fin de la session (déconnexion, 12 h au plus, retrait, révocation). 5 PIN faux hors ligne ferment la session sur ce terminal ; les échecs sont déclarés au signal de vie suivant. Même règle que les caissiers (ADR-286).
  - Borne : s'applique aux écrans où le festivalier agit, pas pendant le suivi d'une recharge ; au retour à l'accueil, la langue revient au français et aucune donnée ne reste à l'écran. L'écran de maintenance garde 5 min fixes.
- **Conséquences.** Deux colonnes de `event` avec `CHECK`. Un terminal volé ne contient que l'empreinte de la session ouverte, pour 12 h au plus.
- **Alternatives écartées.** Réglage sur le terminal (le vendeur pourrait supprimer le verrouillage). Pas de déverrouillage hors ligne (le vendeur perd sa session à chaque coupure).
- **Références.** Proposition §2.11 ; ADR-61, ADR-254, ADR-277, ADR-286, ADR-290.

## ADR-279 — Déblocage d'un vendeur

> Décision D5 (proposition, §2.12, 22/11/2026), **écrite selon la décision K1** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026, adaptée le 23 novembre 2026 (K1).
- **Contexte.** Dans le dépôt, 5 essais bloquent le vendeur côté serveur (« compter d'abord », ADR-121) et seul un nouveau PIN (`setVendorPin`) le débloque. Un vendeur bloqué en plein service attend que son administrateur lui donne un nouveau code.
- **Décision.**
  - Nouvelle opération `unlockVendor`, qui lève le blocage **sans toucher au PIN**. Appelants : `MERCHANT_ADMIN` (ses vendeurs), `ORGANIZER_ADMIN` (vendeurs des commerçants de ses événements), `SUPERVISOR` (vendeurs des points de vente de son événement, pendant l'événement).
  - Deux façons : au back-office ; ou sur le terminal bloqué, « Débloquer avec un superviseur », avec un jeton d'approbation (`createApprovalToken`, `act = unlockVendor`, ADR-265) ; la personne qui débloque n'est jamais le vendeur.
  - Le blocage est tenu par le serveur et vaut sur tous les terminaux (K1). Le blocage local d'une session pendant une coupure (ADR-278) ferme la session ; il n'y a rien à débloquer hors ligne.
  - Chaque déblocage est écrit au journal d'audit (qui, rôle, vendeur, terminal, quand, d'où).
- **Conséquences.** Une opération de plus ; `act = unlockVendor` ajouté aux actions des jetons d'approbation.
- **Alternatives écartées.** Code de déblocage signé utilisable hors ligne (coûteux pour une attente de 15 min, proposition §6).
- **Références.** Proposition §2.12 ; ADR-121, ADR-265, ADR-277, ADR-278.

## ADR-280 — Superviseurs rattachés à l'organisateur, habilités par événement

> Décision D6 (proposition, §2.13, 22/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décision de Fadel, Q5).
- **Contexte.** Le rôle `SUPERVISOR` porte sur un événement (SPEC §3.2), mais rien ne disait qui le donne ni de qui il dépend.
- **Décision.** Le rôle `SUPERVISOR` est donné par l'`ORGANIZER_ADMIN`, sur un ou plusieurs de ses événements (portée `EVENT`), jusqu'au passage en `CLOSED` ou un retrait plus tôt ; ni le prestataire ni un commerçant ne le donne. Le superviseur agit sur tous les stands, guichets et bornes de l'événement, jamais sur un autre événement. Il valide sur place (annulation hors délai, remboursement en espèces au-delà du plafond, sortie de liste noire, fermeture d'une session de caisse) et au back-office (trou de séquence, import d'un journal, sortie de liste noire) ; il génère les codes de maintenance des bornes ; il consulte et débloque vendeurs et caissiers ; il prend en charge les appels des stands. Il ne gère ni vendeurs, ni caissiers, ni catalogues, ni commerçants, ni réglages, ni versements. Il reste un compte du serveur d'identité ; sur un terminal, il agit seulement par jeton d'approbation.
- **Conséquences.** L'attribution passe par la route existante `grantRole` (portée `EVENT`) et `revokeRole` du dépôt ; l'`ORGANIZER_ADMIN` ne peut attribuer que `SUPERVISOR` et `CASHIER` sur ses événements. Un compte ne peut pas être `SUPERVISOR` et `CASHIER` sur le même événement (ADR-286).
- **Alternatives écartées.** Superviseur rattaché au prestataire ou au commerçant (proposition §6).
- **Références.** Proposition §2.13 ; SPEC §3.2 ; ADR-74, ADR-265, ADR-286 ; openapi `grantRole`, `revokeRole`.

## ADR-281 — Appel d'un superviseur depuis un stand ou un guichet

> Décision D7 (proposition, §2.16, 22/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026.
- **Contexte.** Un vendeur qui a besoin d'un superviseur (annulation hors délai, bracelet refusé, terminal en panne) n'avait aucun moyen de l'appeler depuis le terminal.
- **Décision.** Depuis « Mon compte », le vendeur ou le caissier choisit un motif (annuler une vente, bracelet refusé, problème de terminal, autre besoin) et envoie l'appel (`createSupervisorCall`, route de terminal, en ligne seulement) : événement, point de vente, terminal, personne, motif, heure. Les superviseurs de l'événement le voient au back-office (`listSupervisorCalls`) et le prennent en charge (`acknowledgeSupervisorCall`) ; le terminal affiche « Appel envoyé », puis « Pris en charge par … » au signal de vie suivant. Un seul appel ouvert par terminal ; un nouvel appel remplace le précédent.
- **Conséquences.** Une table et trois opérations. Les notifications sur le téléphone du superviseur sont hors de cette décision.
- **Alternatives écartées.** Non consignées.
- **Références.** Proposition §2.16 ; ADR-280.

## ADR-282 — Historique et export des transactions sur le terminal

> Décision D8 (proposition, §2.17, 22/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décision de Fadel, Q7, option C).
- **Contexte.** Un vendeur veut voir ses ventes du jour et en garder une trace.
- **Décision.** Onglet « Ventes » : nombre et total du jour, 5 dernières transactions, « Voir plus ». Liste complète filtrée par type et par date, parmi les jours gardés sur le terminal (`local_retention_days`) ; au-delà, le back-office. Les données viennent du journal local : consultation et export marchent hors ligne. Export en PDF ou CSV par la feuille de partage du système : heure, type, montant, moyen, état, reçu, vendeur ; **aucun nom, numéro ni identifiant de bracelet de festivalier**. Le vendeur ne voit et n'exporte que **ses propres** ventes ; la vue du stand reste au back-office. Chaque export est noté dans le journal local et déclaré au signal de vie (`HeartbeatRequest.exports` : heure, personne, période, nombre de lignes).
- **Conséquences.** Champ du signal de vie. Sur iOS (ADR-290, K5), le partage passe par la feuille de partage d'iOS.
- **Alternatives écartées.** Vue de tout le stand sur le terminal (le journal local ne connaît que ce terminal).
- **Références.** Proposition §2.17 ; ADR-61.

## ADR-283 — Écrans « Mon compte » et « État du terminal »

> Décision D9 (proposition, §2.18 et §3, 22/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026.
- **Contexte.** Le compte du vendeur sur le terminal n'était pas décrit.
- **Décision.** « Mon compte » est un onglet de la barre du bas (colonne de gauche en paysage) : profil (nom, stand, heure de connexion) ; « Mon service » (annuler ma dernière vente dans la fenêtre, ventes à envoyer) ; « Préférences » (langue, son et vibration, taille du texte, changer mon PIN en mode `SELF_CHOSEN`) ; « Aide » (appeler un superviseur, mémo) ; « Se déconnecter ». « Changer de vendeur » est supprimé. « État du terminal » concerne l'appareil : il s'ouvre en touchant la pastille de connexion de la barre du haut, sur tous les écrans, sans PIN ; ses informations ne sont pas sensibles.
- **Conséquences.** Décision d'interface, sans effet sur le contrat ni sur la base.
- **Alternatives écartées.** Non consignées.
- **Références.** Proposition §2.18, §3 ; ADR-277, ADR-281, ADR-282.

## ADR-284 — Commerçants rattachés à l'organisateur

> Décision D10 (proposition, §2.19, 22/11/2026), **écrite selon la décision K2** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décision de Fadel, Q8), adaptée le 23 novembre 2026 (K2). Modifie SPEC §3.1.
- **Contexte.** SPEC §3.1 rattache le commerçant au prestataire. Dans le dépôt, seul un commerçant interne est relié à son organisateur (`party.parent_id`).
- **Décision.** Un commerçant est une entité de l'organisateur qui regroupe un ou plusieurs points de vente ; il est créé par l'`ORGANIZER_ADMIN` et ne participe qu'aux événements de cet organisateur. Commerçant interne (`INTERNAL`) : recettes à l'organisateur, pas d'administrateur propre, l'`ORGANIZER_ADMIN` gère son catalogue et ses vendeurs. Commerçant externe (`EXTERNAL`) : organisation tierce, recettes à elle, comptabilité séparée (compte `L-MCH` de sa participation, relevé, versement) ; l'`ORGANIZER_ADMIN` invite son premier `MERCHANT_ADMIN` par e-mail, qui gère ensuite ses vendeurs et peut inviter d'autres administrateurs. Un même commerçant chez deux organisateurs = deux commerçants distincts. Pas d'entité « zone ».
- **Conséquences.** **K2 :** le rattachement utilise `party.parent_id`, étendu à tous les commerçants (obligatoire pour un `MERCHANT`, une partie `ORGANIZER` du même prestataire), et non une nouvelle colonne `organizer_id` ; contrainte : une participation ne lie un commerçant qu'à un événement de son organisateur. `merchant_participation.link_type` et `payout_to` restent.
- **Alternatives écartées.** Commerçant rattaché au prestataire (SPEC §3.1) : ne correspond pas à l'usage (bar du festival, zones d'un hôtel).
- **Références.** Proposition §2.19 ; SPEC §3.1 ; ADR-40, ADR-277, ADR-290.

## ADR-285 — Code d'enrôlement des terminaux : 8 caractères, créé par l'organisateur

> Décision D11 (proposition, §2.20, 22 et 23/11/2026), **écrite selon la décision K8** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 22 novembre 2026 (décisions de Fadel, Q9 et Q10), adaptée le 23 novembre 2026 (K8 : 8 caractères au lieu de 6).
- **Contexte.** Dans le dépôt, le code a 12 caractères (60 bits), il est créé par l'`OPERATOR_ADMIN` ou l'`ORGANIZER_ADMIN`, et `enrollDevice` est limité par code et par adresse (ADR-117) ; ces limites ne sont pas atomiques, ce que le dépôt accepte grâce aux 60 bits. Le code est pénible à saisir à la main.
- **Décision.**
  - Seul l'`ORGANIZER_ADMIN` crée un code d'enrôlement, pour un terminal de l'un de ses événements ; l'`OPERATOR_ADMIN` reçoit `403 FORBIDDEN`.
  - **8 caractères** tirés d'un générateur cryptographique dans l'alphabet sans ambiguïté des bracelets (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`), soit 40 bits, affichés en deux groupes de 4 (`K7QM-4XPA`) ; la saisie ignore espaces, tirets et casse ; le même code est porté par le QR. Un code n'est tiré que s'il n'existe pas déjà parmi les codes valides du prestataire.
  - Inchangé : usage unique, 5 min à 7 jours (24 h par défaut), lien à l'événement, au point de vente et au mode ; limites d'ADR-117.
  - En plus : `enrollment_max_failures_per_hour` (6, de 3 à 20 ; au-delà, `429` par adresse et par clé de terminal) et `enrollment_alert_failures_per_hour` (20, de 5 à 200 ; au-delà, alerte au prestataire et aux organisateurs qui ont des codes valides, et audit), réglés par le prestataire (portée `OPERATOR`).
- **Conséquences.** Avec 40 bits, la limite non atomique d'ADR-117 reste sans effet pratique (K8). Le format du contrat (`EnrollmentCode.code`) passe à 8 caractères.
- **Alternatives écartées.** 6 caractères (proposition d'origine) : environ un milliard de codes, la limite non atomique devenait une faille (K8). 12 caractères : saisie pénible.
- **Références.** Proposition §2.20 ; ADR-69, ADR-117, ADR-290 ; openapi `createDeviceEnrollmentCode`, `enrollDevice`.

## ADR-286 — Caissiers : compte en ligne géré par l'organisateur

> Décision D12 (proposition, §2.21, 23/11/2026), **écrite selon les décisions K3 et K4** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 23 novembre 2026 (décisions de Fadel, Q11 à Q13), adaptée le même jour (K3, K4). Précise ADR-264.
- **Contexte.** Le dépôt exige au guichet le jeton de la personne, délivré par le serveur d'identité (`X-Staff-Authorization`, ADR-113), mais ne disait pas qui crée le compte d'un caissier, comment il se connecte au guichet, ni comment on le retire ou le débloque.
- **Décision.**
  1. **Gestion.** L'`ORGANIZER_ADMIN`, et lui seul, crée, modifie, habilite, réactive et retire le compte d'un caissier : compte du serveur d'identité, rôle `CASHIER`, sans accès au back-office ; nom affiché (40 caractères), état, et selon la méthode d'accès une adresse e-mail ou un numéro. Le `SUPERVISOR` consulte et débloque.
  2. **Premier accès.** Réglage d'événement `cashier_access_method` : `IN_PERSON` (code affiché une fois au back-office), `SMS` ou `EMAIL`. Code d'activation de 8 chiffres, usage unique, 72 h, 5 essais, vérifié en ligne, jamais envoyé aux guichets. Au guichet : toucher son nom, saisir le code, choisir son PIN. `resendCashierAccess` renvoie un nouveau code par l'une des trois méthodes, annule le précédent, et retire le PIN existant (réinitialisation). Contenu de l'e-mail et du SMS : proposition §2.21, point 2. Envois : ADR-287 (e-mail), ADR-288 (SMS).
  3. **PIN** de 6 chiffres, mêmes règles qu'ADR-277, empreinte gardée par le serveur d'identité seulement ; changement en ligne (`changeCashierPin`).
  4. **Blocage** : 5 PIN faux = 15 min, compté par le serveur, sur tous les guichets ; `unlockCashier` par l'`ORGANIZER_ADMIN` ou un `SUPERVISOR` (au guichet avec un jeton d'approbation, `act = unlockCashier`) ; écrit à l'audit.
  5. **Retrait** : coupe aussitôt les sessions ouvertes (jeton révoqué, `401` à la requête suivante) ; une opération déjà envoyée se termine ; la session de caisse reste ouverte et un superviseur la ferme. Hors ligne, effet au retour du réseau.
  6. **Habilitation** par événement (`grantRole`, portée `EVENT`), jusqu'à `CLOSED`.
  7. **Connexion** (K3) : le guichet reçoit `DeviceConfig.cashiers` (identifiant, nom, état `ACTIVE`, `TO_ACTIVATE` ou `LOCKED` avec l'heure de fin), **sans empreinte**. Le caissier touche son nom et tape son PIN ; le guichet appelle `createStaffSession` (route de terminal) ; **l'API fait vérifier le PIN par le serveur d'identité et rend le jeton délivré par celui-ci**, lié au certificat du terminal (RFC 8705), 12 h au plus ; il passe ensuite dans `X-Staff-Authorization`, avec les contrôles inchangés d'ADR-113. Sans réseau, pas de connexion.
  8. **Verrouillage** après `staff_session_idle_minutes` ; déverrouillage en ligne par le serveur, hors ligne sur une empreinte de session (règle d'ADR-278).
  9. **Relève** : une session de caisse appartient à qui l'a ouverte (`CashSession.opened_by`) ; les opérations en espèces ne désignent qu'une session du caissier connecté (`409 CONFLICT_STATE`). À la relève, le sortant compte, un superviseur ferme (`closeCashSession`, au back-office ou au guichet avec un jeton d'approbation `act = closeCashSession`, K4), l'entrant ouvre une nouvelle session.
  10. **Identification d'un festivalier.** La règle de l'agent titulaire du dépôt s'applique (refus quand le numéro vérifié du compte est celui de l'agent, ADR-227). En plus, anomalie `KYC_SELF_SUSPECTED` quand le caissier qui a identifié un portefeuille y fait ensuite, pendant l'événement, des opérations en espèces dont le total dépasse `cash_refund_single_max`.
  11. Un compte ne peut pas être `CASHIER` et `SUPERVISOR` sur le même événement (contrainte en base, `409 CONFLICT_STATE`) ; aucun jeton d'approbation dont le valideur est le caissier connecté.
- **Conséquences.** Le serveur d'identité doit permettre : compte sans e-mail, connexion par nom et PIN depuis un terminal authentifié, jeton lié au certificat (RFC 8705), blocage, révocation immédiate, rôles par événement (ADR-289). Nouvelles opérations : `createCashier`, `listCashiers`, `updateCashier`, `disableCashier`, `resendCashierAccess`, `activateCashier`, `changeCashierPin`, `unlockCashier`, `createStaffSession`.
- **Alternatives écartées.** Caissiers créés et connectés comme les vendeurs, PIN vérifié sur le terminal (proposition §6). Jetons de personne signés par l'API (K3).
- **Références.** Proposition §2.21 ; ADR-74, ADR-113, ADR-227, ADR-264, ADR-265, ADR-278, ADR-280, ADR-287 à ADR-290.

## ADR-287 — E-mails envoyés par le compte de messagerie du prestataire

> Décision D13 (proposition, §2.21 point 2, 23/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 23 novembre 2026 (décisions de Fadel, Q15, Q16).
- **Contexte.** La méthode `EMAIL` du premier accès des caissiers (ADR-286) exige un expéditeur.
- **Décision.** L'`OPERATOR_ADMIN` enregistre un compte d'envoi par prestataire (adresse et nom d'expédition, serveur SMTP et port, identifiant, mot de passe) ; le mot de passe va dans AWS Secrets Manager, rattaché au prestataire, jamais réaffiché ni journalisé. Connexion chiffrée obligatoire (TLS implicite sur 465 ou STARTTLS sur 587). Gmail et Microsoft 365 : mot de passe d'application ; OAuth en V2. Le formulaire rappelle SPF et DKIM. Un e-mail d'essai à l'`OPERATOR_ADMIN` active le compte. Échec d'envoi : le caissier reste « Accès à envoyer », l'organisateur renvoie ou change de méthode. Sans compte actif, `EMAIL` n'est pas proposée. Usage limité aux codes d'activation des caissiers, élargissable plus tard (invitation d'un administrateur de commerçant).
- **Conséquences.** Table `operator_mail_account` ; opérations `getOperatorMailAccount`, `setOperatorMailAccount`, `testOperatorMailAccount`.
- **Alternatives écartées.** Non consignées.
- **Références.** Proposition §2.21 point 2 ; SPEC §13.2 ; ADR-286.

## ADR-288 — SMS : compte de la plateforme ou du prestataire, facturation par lots

> Décision D14 (proposition, §2.21 point 2, 23/11/2026). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 23 novembre 2026 (décision de Fadel, Q17).
- **Contexte.** La méthode `SMS` du premier accès des caissiers (ADR-286) exige un compte d'envoi. La chaîne des codes à usage unique des festivaliers (ADR-66, ADR-229) est distincte.
- **Décision.** La plateforme a son compte chez un fournisseur. Réglage de plateforme `sms_operator_choice` (`PLATFORM_ONLY` ou `OPERATOR_CHOICE`, par le `PLATFORM_ADMIN`) ; réglage du prestataire `sms_mode` (`PLATFORM` ou `OWN`, quand la plateforme le permet). En `OWN`, le prestataire enregistre fournisseur, identifiants (Secrets Manager) et nom d'expéditeur ; un SMS d'essai l'active. Changement de mode à tout moment, pour les envois suivants ; si la plateforme repasse en `PLATFORM_ONLY`, les prestataires en `OWN` passent en `PLATFORM` et sont avertis, leur compte reste enregistré. Compte de la plateforme facturé après coup, par lots entiers entamés, au mois civil, hors grand livre ; tarifs et compteur du mois visibles à la configuration. Chaque SMS est enregistré (prestataire, compte, date, objet, jamais le code). Échec : comme l'e-mail ; pas de bascule d'un compte `OWN` en panne vers la plateforme ; alerte au prestataire. Fournisseurs `OWN` : ceux qui ont un adaptateur.
- **Conséquences.** Tables `operator_sms_account`, `sms_dispatch` ; opérations `getPlatformSmsSettings`, `setPlatformSmsSettings`, `getOperatorSmsSettings`, `setOperatorSmsSettings`, `testOperatorSmsAccount`, `listOperatorSmsInvoices`.
- **Alternatives écartées.** Non consignées.
- **Références.** Proposition §2.21 point 2 ; ADR-66, ADR-229, ADR-286.

## ADR-289 — Un seul serveur d'identité, configuré par la plateforme

> Décision D15 (proposition, §2.21 point 4, 23/11/2026), **lue avec les décisions K3 et K4** (ADR-290). Numéro attribué le 23/11/2026.

- **Statut** : Acceptée, 23 novembre 2026 (décision de Fadel, Q14).
- **Contexte.** Le dépôt suppose un serveur d'identité OIDC (ADR-74, ADR-113) sans dire qui le configure.
- **Décision.** Un seul serveur pour toute la plateforme, configuré au back-office de la plateforme par le `PLATFORM_ADMIN` (adresse OIDC, identifiant client, secret dans Secrets Manager) ; les comptes de chaque prestataire y sont séparés par `operator_id`. Le produit n'est pas imposé. Exigences : compte sans e-mail obligatoire, code d'activation et ses trois méthodes, connexion par nom et PIN depuis un terminal authentifié, blocage, révocation immédiate, rôles par événement, et (K3) **jetons liés au certificat du terminal (RFC 8705)**. Il est le **seul émetteur** des jetons de personne et des jetons d'approbation (K3, K4).
- **Conséquences.** Le choix du produit se vérifie contre cette liste.
- **Alternatives écartées.** Un serveur par prestataire. Jetons signés par l'API (K3, K4).
- **Références.** Proposition §2.21 point 4 ; ADR-74, ADR-113, ADR-286, ADR-290.

## ADR-290 — Réconciliation du 23/11/2026 : décisions K1 à K11 et M1

- **Statut** : Acceptée, 23 novembre 2026 (décisions de Fadel, une par une). Modifie ADR-261, ADR-262, ADR-264, ADR-265, ADR-269, ADR-270 ; remplace ADR-260 et ADR-272 ; précise ADR-277, ADR-278, ADR-279, ADR-284, ADR-285, ADR-286, ADR-289.
- **Contexte.** Trois séries de décisions avaient été prises hors du dépôt, sur des numéros déjà pris par lui : l'app festivalier (registre du projet, ex-ADR-78 à 86), les terminaux et bornes (synthèse du 20/10/2026, ex-ADR-78 à 100) et des décisions récentes non numérotées. La réconciliation prend pour référence le dépôt `atrona8/cashless-platform`, `main@4ea39d7` du 23/11/2026, renumérote ces séries en ADR-243 à 289 (`docs/adr_renumbering.yaml`) et tranche leurs conflits avec le dépôt (`claude/RECONCILIATION_conflits.md` du projet Cashless).
- **Décision.**
  1. **K1, PIN des vendeurs.** La session d'un vendeur s'ouvre en ligne, PIN vérifié par le serveur (ADR-121, ADR-217 inchangées). Hors ligne, seul le déverrouillage d'une session déjà ouverte sur le terminal, par une empreinte propre à la session (12 h au plus). Aucune empreinte des PIN des vendeurs n'est servie aux terminaux.
  2. **K2, création des vendeurs.** Socle du dépôt gardé (vendeur d'un commerçant, routes existantes) ; ajouts : habilitation par point de vente, modes `GENERATED` et `SELF_CHOSEN`, refus des PIN trop simples, code d'activation vérifié par `vendor-pin`. Rattachement des commerçants à l'organisateur par extension de `party.parent_id`.
  3. **K3, connexion des caissiers et superviseurs.** Le serveur d'identité reste le seul émetteur des jetons de personne ; `createStaffSession` passe par l'API, qui fait vérifier le PIN par le serveur d'identité et rend son jeton, lié au certificat du terminal (RFC 8705) ; `X-Staff-Authorization` (ADR-113) inchangé.
  4. **K4, jeton d'approbation sur place.** `createApprovalToken` passe par l'API, qui rend le jeton signé par le serveur d'identité ; vérification d'ADR-74 inchangée ; la fermeture de caisse s'ajoute aux actions.
  5. **K5, plates-formes.** Les terminaux et les apps des utilisateurs fonctionnent sur iOS et Android (Flutter) ; sur iOS, pas de fonction qui exige la NFC : `CATALOG_POS` et `KEYPAD_TPE` en QR seulement, toujours en ligne ; un appareil iOS n'est jamais enrôlé en `TOPUP_DESK` ni en `SELF_TOPUP_KIOSK`. La mission 12 branche App Attest et lève le refus des terminaux iOS (ADR-106, ADR-222).
  6. **K6, remise en stock `POOL`.** Route `reassignPoolMedia` gardée ; le terminal tire l'identité, l'enregistre dans son journal avant d'écrire la puce, relit, puis appelle la route ; renvoi idempotent avec la même identité.
  7. **K7, perte au guichet.** Suspension par `reportMediaLost` ; une route de guichet de recherche des bracelets, par le code imprimé ou par le numéro du compte avec un code à usage unique ; liste rendue après la preuve seulement.
  8. **K8, code d'enrôlement.** 8 caractères (40 bits), deux groupes de 4 ; reste d'ADR-285.
  9. **K9, code public du prestataire.** Table `operator_public_code` du dépôt gardée.
  10. **K10, authentification des terminaux.** Trois preuves d'ADR-107 gardées ; la clé de signature des requêtes peut rester dans le stockage matériel ordinaire si StrongBox est trop lente ; le banc NFC mesure ce coût.
  11. **K11, code Dart.** Types produits par le générateur du dépôt (`generate-dart.sh`) ; client mince écrit par chaque app sur `ApiTransport` ; aucun type écrit à la main.
  12. **M1, spécification.** Une SPEC 2.0 consolidée : la 1.2, plus les changements des ADR-78 à 232, les amendements des missions (`kitty-specs/*/spec.md`) et les ADR-243 à 290 ; chaque passage modifié cite son ADR ; `docs/archive/CHANGEMENTS_2.0.md` liste les écarts avec la 1.2.
- **Conséquences.** Aucune décision déjà codée dans le dépôt n'est défaite. Les ajouts au contrat et au schéma sont reportés dans la SPEC 2.0, `openapi.yaml` et de nouvelles migrations. Condition à vérifier au choix du serveur d'identité : RFC 8705.
- **Alternatives écartées.** Pour chaque point, les options écartées sont dans `claude/RECONCILIATION_conflits.md` du projet Cashless.
- **Références.** ADR-74, ADR-93, ADR-106, ADR-107, ADR-113, ADR-117, ADR-121, ADR-217, ADR-222 ; ADR-243 à ADR-289 ; `docs/adr_renumbering.yaml`, `docs/archive/CHANGEMENTS_2.0.md`.

> Note du 26/11/2026 : la phrase « aucune décision déjà codée dans le dépôt n'est défaite » souffre une exception, décidée par Fadel le 24/11/2026 (ADR-291, Q1) : les droits de l'`OPERATOR_ADMIN` sur les commerçants, vendeurs, superviseurs et caissiers, et la portée `ORGANIZER` de `SUPERVISOR` et `CASHIER`, sont retirés (renforcement).

## ADR-291 — SPEC 2.0, §0 à §4 : décisions du porteur des 24 et 25/11/2026 (Q1, Q2, Q4, Q5)

- **Statut** : Acceptée, 24 et 25 novembre 2026 (décisions de Fadel, une par une, sur les questions de `docs/archive/CHANGEMENTS_2.0.md` §6). Modifie ADR-82 (exception nommée) ; précise ADR-264, ADR-277, ADR-280, ADR-284, ADR-286 ; fait exception à ADR-290 (« aucune décision déjà codée n'est défaite ») pour Q1.
- **Contexte.** La rédaction des §0 à §4 de la SPEC 2.0 a relevé cinq contradictions ou trous entre les sources (ADR contre contrat du dépôt, ADR contre ADR, SPEC 1.2 contre ADR). La règle de §0.3 interdit de trancher en silence. Q3 (qui initie un versement) a été remplacée par une décision plus large (ADR-295 et ADR-296).
- **Décision.**
  1. **Q1, option A — droits du prestataire sur le personnel des événements.** L'`ORGANIZER_ADMIN` seul crée les commerçants, crée et gère les caissiers, et attribue `SUPERVISOR` et `CASHIER` ; les vendeurs sont créés par le `MERCHANT_ADMIN` du commerçant, ou par l'`ORGANIZER_ADMIN` pour un commerçant interne. L'`OPERATOR_ADMIN` reçoit `403 FORBIDDEN` pour ces actions et pour l'attribution de `MERCHANT_ADMIN`. `SUPERVISOR` et `CASHIER` ne s'attribuent qu'avec la portée `EVENT`, un événement à la fois ; la portée `ORGANIZER` est refusée pour ces deux rôles (`422 VALIDATION_FAILED`).
  2. **Q2, option A — `vendor_pin_mode`.** Exception nommée à la règle « un rôle par réglage » d'ADR-82 : l'`ORGANIZER_ADMIN` règle ce réglage au niveau de l'événement, le `MERCHANT_ADMIN` au niveau de sa participation, sans seconde personne même pendant `LIVE` (le réglage ne touche pas l'argent et ne vaut que pour les PIN créés ou réinitialisés ensuite).
  3. **Q4, option A — effet des ADR postérieures.** Règle 4 de SPEC §0.3 : une ADR acceptée après la date de version de la SPEC, qui dit modifier une section, s'applique dès son acceptation ; la section est alignée à la révision suivante. Une ADR antérieure n'a d'effet que par ce que la SPEC en reprend.
  4. **Q5, option A — réglages de session du personnel.** `staff_session_idle_minutes` : 10 min par défaut, de 1 à 30, réglé par le prestataire. `staff_session_max_minutes` : 720 min par défaut, de 60 à 720, réglé par le prestataire. `cashier_access_method` : réglé par l'organisateur, `IN_PERSON` par défaut.
- **Conséquences.**
  - Q1 restreint des droits déjà codés : `grantRole`, `createMerchant` et `createVendor` acceptent encore l'`OPERATOR_ADMIN`, et `grantRole` la portée `ORGANIZER` pour ces rôles. Contrat, code et tests sont à aligner (restriction de droits, donc renforcement au sens de la règle 1 de `CLAUDE.md`), avec un test de refus pour chaque cas.
  - Q2 : le catalogue des réglages porte un second rôle pour `vendor_pin_mode` au niveau participation, et le test des bornes du catalogue le couvre.
  - Q5 : deux colonnes de `event` avec `CHECK`, servies dans `DeviceConfig.terminal_settings` (SPEC §9.8, à écrire).
- **Alternatives écartées.** Q1 : dépôt gardé et ADR-280, 286 corrigées (B) ; restriction limitée à `SUPERVISOR` et `CASHIER` (C). Q2 : organisateur seul (B) ; demande validée par l'organisateur (C). Q4 : la SPEC modifiée dans le même commit que chaque ADR (B) ; ADR sans effet avant la révision de la SPEC (C). Q5 : valeurs fixes non réglables (B).
- **Références.** SPEC §0.3, §3.2, §3.3, §4.1, §4.2 ; `docs/archive/CHANGEMENTS_2.0.md` §6 ; ADR-82, ADR-264, ADR-277, ADR-280, ADR-284, ADR-286, ADR-290 ; openapi `grantRole`, `createMerchant`, `createVendor`.

## ADR-292 — Achats d'UV : app et borne encaissées par le prestataire, guichet en « Espèces » ou « Autre »

- **Statut** : Acceptée, 25 novembre 2026 (décisions de Fadel, E1 à E3 et E5). Modifie ADR-70 (point 1), ADR-72 (titulaire de la configuration) et ADR-255 (recharge PSP au guichet).
- **Contexte.** ADR-70 et ADR-72 font encaisser toutes les recharges mobile money et carte sur les comptes du détenteur des fonds de l'événement, et ADR-255 permet au guichet de lancer une recharge PSP liée au bracelet lu. Le porteur distingue l'achat d'UV dans l'app festivalier, encaissé par le prestataire, de l'achat au guichet, qui est une opération de caisse comme une autre.
- **Décision.**
  1. **Dans l'app festivalier** (Wave, Orange Money, carte) : l'argent est encaissé sur **le compte du prestataire** chez le PSP, quel que soit le détenteur des fonds de l'événement. Le paiement est confirmé par le PSP (webhook, interrogation), comme aujourd'hui.
  2. **À la borne** (`SELF_TOPUP_KIOSK`) : comme dans l'app. Le festivalier paie sur son téléphone, l'argent arrive sur le compte PSP du prestataire, le paiement est confirmé par le PSP (option A).
  3. **Au guichet**, hors app : opération de caisse. Le caissier choisit le moyen **« Espèces »** ou **« Autre »** (paiement reçu hors du système : Wave ou Orange Money sur le téléphone du festivalier, carte sur un TPE bancaire, virement…). En « Autre », il valide l'achat après avoir reçu le paiement, avec les contrôles d'ADR-293. **Le guichet ne lance plus de paiement PSP.**
- **Conséquences.**
  - Les configurations PSP de l'app et de la borne sont celles du prestataire ; la règle d'ADR-72 « titulaire de la configuration = détenteur des fonds » ne vaut plus que pour ce que le détenteur encaisse lui-même. Le modèle `psp_configuration` / `event_psp_selection` est à revoir (SPEC §11.1, §14.2 S26, S26b).
  - `initiatePspTopup` avec `tap_id` (ADR-255) ne sert plus qu'à la borne ; le mode `TOPUP_DESK` ne l'appelle plus.
  - Nouveau moyen de paiement « Autre » pour `TOPUP_CASH` ou un type voisin, avec son compte d'argent (à fixer à l'étape §5 de la SPEC 2.0) ; le moyen « Espèces » est inchangé.
  - L'argent d'un même événement est à deux endroits : voir ADR-294.
- **Alternatives écartées.** Borne côté guichet, sur le compte PSP du détenteur des fonds (deux comptes PSP par événement) ; pas de borne en V1.
- **Références.** SPEC §1.2, §8.5, §11.1, §11.2, §14.2 (S26, S26b) ; ADR-70, ADR-72, ADR-252, ADR-255, ADR-293, ADR-294 ; `claude/reconciliation/DECISIONS_EN_COURS_versements_encaissements.md` (projet Cashless), E1 à E3, E5.

## ADR-293 — Moyen « Autre » au guichet : seuil, preuve, plafond et comptage

- **Statut** : Acceptée, 25 novembre 2026 (décision de Fadel, E6, option A), valeurs confirmées le 26 novembre 2026.
- **Contexte.** En « Autre » (ADR-292), l'argent arrive hors du tiroir et hors du système : seul le caissier atteste l'avoir reçu. Sans contrôle, un caissier peut créditer des UV sans paiement. Saisir une référence complète à chaque achat ralentirait le guichet aux heures de pointe.
- **Décision.**
  1. Le caissier choisit le **détail du moyen** : Wave, Orange Money, carte sur TPE, virement, autre.
  2. En dessous d'un **seuil** (`other_payment_proof_threshold`, 10 000 F par défaut), rien d'autre à saisir.
  3. Au-dessus du seuil, une **preuve** est exigée, au choix du caissier : **photo du reçu** (écran de confirmation du téléphone du festivalier ou ticket du TPE, prise en un geste) ou **quatre derniers caractères** de la référence du paiement.
  4. Au-delà d'un **plafond** (`other_payment_supervisor_threshold`, 50 000 F par défaut), un superviseur valide sur place, par jeton d'approbation (`createApprovalToken`, ADR-265).
  5. Seuil et plafond sont réglés par l'organisateur, par événement.
  6. Les paiements « Autre » entrent dans la **session de caisse** : à la fermeture, le caissier déclare le total reçu par moyen ; un écart est imputé comme un écart d'espèces (`cash_diff_bearer`).
  7. Le relevé du compte qui a reçu l'argent est **rapproché** ligne à ligne (montant, heure, quatre caractères ou photo).
  8. « Autre » est **refusé sans réseau**.
  9. La photo est protégée comme une donnée personnelle (elle montre le nom et le numéro du festivalier) et **effacée 90 jours après le rapprochement**.
- **Conséquences.** Nouveaux réglages de l'événement (seuil, plafond), nouvelle action du jeton d'approbation, champ de preuve sur l'opération, stockage chiffré des photos avec purge, comptage par moyen à la fermeture de caisse (SPEC §8.5, §11.2, §11.3, §13.5).
- **Alternatives écartées.** Seuil et quatre caractères sans photo (B) : aucune donnée personnelle gardée, mais un peu plus lent. Saisie différée seulement (C) : contrôle tardif, cumul de paiements non justifiés avant la fermeture. Référence complète à chaque achat : trop lent.
- **Références.** SPEC §8.5, §11.2, §11.3, §13.5 ; ADR-265, ADR-286, ADR-292 ; `DECISIONS_EN_COURS_versements_encaissements.md`, E6.

## ADR-294 — Deux détenteurs d'argent par événement, compensation entre prestataire et organisateur

- **Statut** : Acceptée, 25 novembre 2026 (décisions de Fadel, E4 et E7, option A). Modifie ADR-70 (point 1) et SPEC §4.4 (un seul détenteur des fonds par événement). **Remplacée par ADR-313** (3 décembre 2026, mission J) pour les grands livres `PLATFORM`.
- **Contexte.** Avec ADR-292, l'argent d'un même événement est à deux endroits : chez le prestataire pour l'app et la borne, chez le détenteur choisi pour l'événement (souvent l'organisateur) pour le guichet. Il fallait dire qui paie qui.
- **Décision.**
  1. **Deux détenteurs.** Le prestataire détient l'argent encaissé dans l'app et à la borne ; le détenteur des fonds choisi pour l'événement (`event.funds_holder`) détient l'argent du guichet (espèces et « Autre »).
  2. **Chacun paie d'abord avec ce qu'il détient.** Le prestataire paie la redevance de la plateforme et se paie lui-même ; l'organisateur (ou le détenteur choisi) paie ses commerçants et se paie lui-même.
  3. **Un seul virement de compensation.** Le système calcule le solde entre les deux et prépare **un seul virement** de l'un vers l'autre. Il suit les règles des versements (délai, validation par celui qui paie, blocage ; ADR-295 et ADR-296).
  4. **Remboursements des festivaliers.** Par mobile money : payés par le prestataire, avec l'argent de l'app ; en espèces au guichet : payés par le détenteur du guichet. Le prestataire garde de quoi payer les remboursements en ligne à venir, et la compensation en tient compte.
  5. **Recalcul final** à la fin de la période de remboursement, après la casse.
- **Conséquences.** Les comptes `A-*` du grand livre ont deux titulaires dans un même événement ; le calcul de la compensation, son écriture et son contrôle à la clôture sont à spécifier (SPEC §4.4, §5.2, §5.3, §11.4, §12.1). Un commerçant reçoit un seul virement, toujours de l'organisateur ; l'organisateur peut attendre la compensation avant de pouvoir le payer.
- **Alternatives écartées.** Le prestataire détient tout, l'organisateur lui remet l'argent du guichet (B) ; l'organisateur reste seul détenteur, le prestataire lui reverse l'argent de l'app (C) ; le prestataire paie directement les commerçants avec l'argent de l'app (deux payeurs pour un même commerçant).
- **Références.** SPEC §4.4, §5.2, §11.4, §12.1 ; ADR-70, ADR-204, ADR-292, ADR-295, ADR-296 ; `DECISIONS_EN_COURS_versements_encaissements.md`, E4, E7.

## ADR-295 — Versements programmés : délais en cascade, départ, calendrier des jours ouvrés

- **Statut** : Acceptée, 24 et 25 novembre 2026 (décisions de Fadel, V1 à V4, V6, V12, V14, V15). Modifie SPEC §1.3 (« versements automatiques hors V1 ») et §11.4 (versements préparés à la main) ; remplace la question Q3 de `docs/archive/CHANGEMENTS_2.0.md`.
- **Contexte.** Dans le dépôt (ADR-204), une personne prépare un lot de versements et une seconde le valide. Le porteur veut que chacun sache à l'avance quand il est payé, selon une politique fixée par celui qui le paie.
- **Décision.**
  1. **Préparation automatique.** À sa date, le système prépare lui-même le versement, du droit disponible du bénéficiaire. Le virement reste fait hors du système, par une personne du détenteur de l'argent, qui le confirme (option B). Pas de virement par l'API d'un PSP en V1.
  2. **Délai.** Juste après la fin de l'événement, ou N jours ouvrés ou calendaires après.
  3. **Qui fixe le délai.**
     - Plateforme et prestataire : la plateforme, avec une politique par défaut et une politique propre à chaque prestataire si elle le veut.
     - Organisateurs : leur prestataire, avec une valeur par défaut dans ses préférences, appliquée à tous ses organisateurs et modifiable organisateur par organisateur.
     - Commerçants internes et externes : leur organisateur, même mécanisme.
  4. **Départ du délai** (option A). Date du versement = fin de l'événement (`ends_at`) + délai, **jamais avant le passage en règlement** (`SETTLING`) ; si le règlement est plus tardif, le versement est préparé à cette date.
  5. **Calendrier** (option A). Un calendrier par pays, tenu par la plateforme : week-ends, jours fériés fixes, fêtes à date variable saisies chaque année, avec un rappel automatique en début d'année. Un prestataire peut y ajouter ses jours fermés. L'événement prend le calendrier de son pays. En jours calendaires, un versement qui tombe un jour fermé est préparé ce jour-là, et le virement réel se fait au jour ouvré suivant.
  6. **Commerçant interne** (option C). L'organisateur choisit, stand par stand : « ajouté à mon versement » (défaut ; le relevé garde le détail par stand) ou « versement séparé vers un autre compte ».
- **Conséquences.** Nouveaux réglages en cascade (délai, type de jours), nouvelle table de calendrier par pays et de jours fermés par prestataire, tâche planifiée de préparation, champ de destination par stand interne. Les droits disponibles et l'export d'ADR-204 restent.
- **Alternatives écartées.** Virement automatique par l'API d'un PSP (A) : connexion bancaire nouvelle et erreur en argent réel ; mixte (C). Départ au passage en règlement (date inconnue à l'avance) ; départ à la fin de l'événement sans attendre, avec versement complémentaire. Week-ends seulement ; calendrier par prestataire. Un seul versement pour l'organisateur sans choix (A) ; un versement par stand interne (B).
- **Références.** SPEC §1.3, §4.2, §11.4, §12.1 ; ADR-204, ADR-294, ADR-296 ; `DECISIONS_EN_COURS_versements_encaissements.md`, V1 à V4, V6, V12, V14, V15.

## ADR-296 — Versements : validation, confirmation, échec et blocage

- **Statut** : Acceptée, 24 et 25 novembre 2026 (décisions de Fadel, V5, V7 à V11). Modifie ADR-204 (qui valide la redevance de la plateforme, préparation automatique) ; garde ADR-214. Note du 25/12/2026 (mission MU) : la redevance (point 2) se demande et se valide à deux `OPERATOR_ADMIN` (ADR-418), pour tout grand livre.
- **Contexte.** La préparation devient automatique (ADR-295). Il fallait dire quels contrôles humains restent, et comment retenir un versement en cas de doute.
- **Décision.**
  1. **Validation avant le virement**, toujours : le versement préparé attend la validation d'une personne habilitée, puis passe « à payer ».
  2. **Qui valide.** L'organisateur pour ses commerçants internes et externes et pour lui-même ; le prestataire pour lui-même ; celui qui paie pour le virement de compensation (ADR-294) ; **la plateforme pour sa redevance** (option A) : une personne de la plateforme valide, puis le prestataire fait le virement et le confirme. La plateforme reçoit un accès limité à ces seuls versements. (Seule la ligne de la redevance a reçu une réponse explicite ; le reste du tableau proposé le 25/11/2026 est retenu sans objection.)
  3. **Confirmation du virement réglable** : `payout_confirmation_mode` = `ONE_PERSON` (défaut) ou `TWO_PERSONS`, réglé comme les délais (option A) : la plateforme pour les versements des prestataires et le sien, le prestataire pour ses organisateurs, l'organisateur pour ses commerçants.
  4. **Échec d'un virement** (`PAYOUT_FAILED`, droit rendu) : toujours noté par une personne distincte de celles qui ont validé et confirmé (ADR-214 gardée, non réglable).
  5. **Blocage vers le bas.** La plateforme bloque un versement prévu d'un prestataire, le prestataire celui d'un organisateur, l'organisateur celui d'un commerçant. Motif obligatoire, visible du bénéficiaire ; une personne bloque, la même partie débloque ; journal d'audit ; le versement repart au passage suivant (option A).
- **Conséquences.** L'action `PAYOUT` des demandes d'approbation porte la validation d'un versement préparé par le système (plus d'auteur humain) ; un rôle de plateforme sur ces seuls versements ; un statut « bloqué » avec motif ; un réglage `payout_confirmation_mode`. SPEC §3.4 et §11.4 sont à réécrire.
- **Alternatives écartées.** Deux personnes à chaque étape sans réglage ; le prestataire valide la redevance avec une alerte (B) ; pas de validation pour la redevance (C). Blocage limité dans le temps (B) ; déblocage à deux (C).
- **Références.** SPEC §3.4, §11.4 ; ADR-74, ADR-204, ADR-214, ADR-294, ADR-295, ADR-297 ; `DECISIONS_EN_COURS_versements_encaissements.md`, V5, V7 à V11.

## ADR-297 — Contestation d'un versement vers le haut, selon la confiance

- **Statut** : Acceptée, 25 novembre 2026 (décision de Fadel, V13, option A), durée maximale confirmée le 26 novembre 2026.
- **Contexte.** Le blocage d'ADR-296 va toujours vers le bas. Un organisateur qui conteste les frais de son prestataire, ou un prestataire qui conteste la redevance, n'avait aucun moyen d'agir, alors qu'avec la compensation (ADR-294) c'est parfois lui qui paie.
- **Décision.**
  1. Réglage `upward_dispute_mode`, un par relation :
     - `NONE` : rien ; le versement part à sa date ;
     - `CONTEST` (défaut) : le payeur marque le versement « contesté », avec un motif ; alerte au bénéficiaire et à la plateforme ; le versement part quand même ;
     - `BLOCK` : le payeur bloque le versement, avec un motif ; alerte immédiate à la plateforme, qui peut lever le blocage ; levée automatique après **15 jours**, sauf prolongation par la plateforme.
  2. **Réglé par celui qui reçoit l'argent**, partenaire par partenaire : le prestataire pour chacun de ses organisateurs (valeur par défaut dans ses préférences), la plateforme pour chaque prestataire (redevance).
  3. Un désaccord fondé se corrige par une écriture `ADJUSTMENT` validée à deux.
- **Conséquences.** Un réglage par relation, un statut « contesté », un blocage à durée limitée avec levée automatique, des alertes.
- **Alternatives écartées.** Réglé par la plateforme pour toutes les relations (B) ; fixé dans le contrat, versionné (C). Pas de contestation vers le haut ; blocage vers le haut sans limite.
- **Références.** SPEC §11.4 ; ADR-294, ADR-296 ; `DECISIONS_EN_COURS_versements_encaissements.md`, V13.

## ADR-298 — Grand livre : comptes du moyen « Autre », type `TOPUP_OTHER`, compensation entre détenteurs

- **Statut** : Acceptée, 26 novembre 2026 (décisions de Fadel, questions 1 à 3 de l'étape §5-§6 de la SPEC 2.0, option A chaque fois). Précise ADR-292, ADR-293 et ADR-294.
- **Contexte.** ADR-292 à ADR-294 créent le moyen « Autre » au guichet et deux détenteurs d'argent par événement, sans fixer leurs comptes ni leurs écritures dans le grand livre.
- **Décision.**
  1. **Comptes du moyen « Autre ».** Un compte d'argent par moyen et par événement : `A-AUTRE-WAVE`, `A-AUTRE-OM`, `A-AUTRE-TPE`, `A-AUTRE-VIREMENT`, `A-AUTRE-DIVERS` (`family = ASSET`, `purpose = OTHER_PAYMENT`), dont le titulaire est le détenteur du guichet. Chaque compte correspond à un compte de réception réel et se rapproche avec son relevé (ADR-293 point 7). Le suivi par caissier se lit par la session de caisse du guichet portée par chaque ligne.
  2. **Type `TOPUP_OTHER`.** Débit `A-AUTRE-<moyen>`, crédit `L-WAL-P`. Rattaché à une session de caisse du guichet ouverte par l'auteur. Source `ONLINE` seule : refusé dans un lot hors ligne et au rejeu de la passerelle. Détail du moyen, preuve et jeton de superviseur selon ADR-293. Plafonds de §6.3 comme pour les autres recharges, sans découpage : un dépassement est refusé. Les règles propres aux espèces (ADR-63, ADR-137, ADR-163, comptage du tiroir) ne s'y appliquent jamais.
  3. **Compensation.** Deux types : `HOLDER_COMPENSATION` à l'initiation (débit `A-COMP-TRANSIT`, crédit du compte bancaire du payeur) et `HOLDER_COMPENSATION_CONFIRMED` à l'arrivée (débit du compte bancaire du bénéficiaire, crédit `A-COMP-TRANSIT`). Un échec se corrige par la contre-passation (`REVERSAL`) de l'initiation. `A-COMP-TRANSIT` (`purpose = COMPENSATION_TRANSIT`) n'a pas de titulaire. Chaque détenteur a son compte bancaire `A-BANQUE-<titulaire>` ; les comptes `A-PSP-<canal>` ont pour titulaire le prestataire (ADR-292).
  4. **Position par détenteur.** Vue `holder_position` : argent détenu par chaque titulaire de comptes `A-*` moins les droits qu'il paie (§11.4). Avant `CLOSED`, chaque position vaut zéro et `A-COMP-TRANSIT` est à zéro (condition de clôture, `CL019`). Si le détenteur des fonds est le prestataire, les deux détenteurs se confondent et aucune compensation n'est écrite.
- **Conséquences.** Une migration : les trois types, les `purpose` `OTHER_PAYMENT` et `COMPENSATION_TRANSIT`, un compte bancaire par titulaire, titulaire des `A-PSP-*` changé (aujourd'hui `funds_holder_id`, migration `0037`), gardes de `post_transaction` pour `TOPUP_OTHER`, la vue et la condition de clôture, des tests ; scénario de référence à étendre. SPEC §5.1 (G9), §5.2, §5.3, §5.4, §5.6, §5.7, §6.3, §11.4, §12.1.
- **Alternatives écartées.** Question 1 : un compte « Autre » par caisse du guichet (B), un seul compte (C). Question 2 : `TOPUP_CASH` avec un champ « moyen » (B), type général `TOPUP_DESK` (C). Question 3 : une seule écriture à la confirmation (B), compensation hors grand livre (C).
- **Références.** ADR-63, ADR-133, ADR-137, ADR-163, ADR-292, ADR-293, ADR-294, ADR-295, ADR-296 ; SPEC §5, §6.3, §11.4, §12.1.

## ADR-299 — Caution payée à part (mode D) : espèces seulement, rendue en espèces

- **Statut** : Acceptée, 26 novembre 2026 (décision de Fadel, question 9 de l'étape §7 de la SPEC 2.0, option A). Modifie SPEC 1.2 §5.3 (`DEPOSIT_TAKEN`, `DEPOSIT_REFUNDED`) et §7.9.
- **Contexte.** La SPEC 1.2 permettait de payer une caution de mode D en espèces ou par mobile money, et de la rendre par le même canal (`A-CAISSE` ou `A-PSP`). Le dépôt ne sert que les espèces, sur la session de caisse du guichet (mission des bracelets, C-007 ; mission des caisses). Depuis ADR-292, le guichet ne lance plus de paiement PSP, et la SPEC ne disait pas si le moyen « Autre » vaut pour une caution.
- **Décision.** Une caution de mode D (`SEPARATE`) se paie **en espèces seulement**, au guichet, sur la session de caisse ouverte du terminal (`take_deposit_for_session`), et se rend **en espèces** au guichet de retour (`refund_deposit_for_session`). Le moyen « Autre » et le paiement dans l'app ne valent pas pour une caution. Qui ne veut pas payer à part choisit un lot en mode C (`FROM_BALANCE`).
- **Conséquences.** Aucun code à changer : la SPEC rejoint le dépôt. Une caution de mode D reste chez le détenteur du guichet (`A-CAISSE`) et n'entre pas dans la compensation (ADR-294). SPEC §5.3, §7.9.
- **Alternatives écartées.** Espèces ou « Autre », rendue en espèces (B) ; espèces, « Autre » ou app, rendue par le même canal (C). B pourra être ajoutée plus tard sans rien défaire.
- **Références.** ADR-53, ADR-91, ADR-292, ADR-293, ADR-294 ; `kitty-specs/bracelets-nfc-01M4TD3W/spec.md` C-007 ; `apps/api/src/media/lifecycle/deposit.service.ts`.

## ADR-300 — Configurations PSP du prestataire, moyens activés événement par événement

- **Statut** : Acceptée, 27 novembre 2026 (décision de Fadel, question 12 de l'étape §10-§11 de la SPEC 2.0). Modifie ADR-70 (point 3) et ADR-72. Point 2 (activation par événement) et point 3 remplacés par ADR-303.
- **Contexte.** Depuis ADR-292, tout achat d'UV payé par un PSP (app festivalier, borne) est encaissé sur le compte du prestataire ; le guichet n'utilise plus de PSP. Le dépôt rattache encore les configurations PSP à l'organisateur et exige que leur titulaire soit le détenteur des fonds (ADR-72, migration `0037`).
- **Décision.**
  1. **Le prestataire définit ses moyens de paiement** : chaque configuration PSP (moyen, fournisseur, identifiants rangés dans le coffre, statut) lui appartient et il en est le titulaire. Il peut en avoir plusieurs par moyen et par pays.
  2. **Activation par événement.** Pour chaque événement, le prestataire active les moyens convenus avec l'organisateur, et pour chacun la configuration à utiliser (`event_psp_selection`). Un moyen non activé n'est pas proposé dans l'app ni à la borne, et toute recharge par ce moyen est refusée (`PSP_NOT_CONFIGURED`). Il n'y a plus de configuration par défaut appliquée sans choix.
  3. Exemple visé : un organisateur sponsorisé par Orange Money obtient un événement où seul Orange Money est activé, sans Wave, PayDunya ni Stripe.
  4. Les règles existantes restent : activation d'une configuration à deux personnes ; changement de sélection pendant `LIVE` à deux personnes ; une recharge garde la configuration avec laquelle elle a été lancée (`psp_topup`).
- **Conséquences.** Migration : `psp_configuration.organizer_id` retiré ou facultatif, titulaire = prestataire vérifié par la base, repli sur la configuration par défaut supprimé, `event_psp_selection` réglé par l'`OPERATOR_ADMIN`. Contrat et back-office : écran d'activation des moyens par événement. SPEC §4.2, §8.5, §11.1, §14.2.
- **Alternatives écartées.** Configurations par organisateur avec le prestataire pour titulaire (identifiants copiés chez chaque organisateur) ; une configuration unique par prestataire et par moyen, sans choix par événement.
- **Références.** ADR-70, ADR-72, ADR-77, ADR-82, ADR-133, ADR-292 ; migration `0037`.

## ADR-301 — Remboursement par virement bancaire payé par le prestataire

- **Statut** : Acceptée, 27 novembre 2026 (décision de Fadel, question 11 de l'étape §10-§11 de la SPEC 2.0, option A). Précise ADR-294 point 4.
- **Contexte.** ADR-294 fixe le payeur d'un remboursement par mobile money (le prestataire) et en espèces au guichet (le détenteur du guichet), pas celui d'un virement bancaire, créé au back-office, en général pour un gros montant.
- **Décision.** Un remboursement par virement bancaire est payé par **le prestataire**, depuis son compte bancaire (`A-BANQUE-OPE`), comme le mobile money. Règle unique : le guichet rend les espèces ; tout autre remboursement est payé par le prestataire. La compensation et le recalcul final (ADR-294) corrigent les écarts entre les deux détenteurs.
- **Conséquences.** `WALLET_REFUND` de canal `BANK_TRANSFER` crédite `A-BANQUE-OPE` ; la position du prestataire en tient compte. SPEC §5.3, §11.5, §11.6.
- **Alternatives écartées.** Payé par le détenteur du guichet (B) ; payeur choisi à chaque demande (C).
- **Références.** ADR-53, ADR-76, ADR-294, ADR-298.

## ADR-302 — Simplification : pas de borne, pas de remboursement, portefeuille de l'app permanent

- **Statut** : Acceptée, 27 novembre 2026 (décisions de Fadel ; questions S1 à S5 et Q13 du même jour). Remplace ADR-252 à 257 et la partie « borne » d'ADR-253, 255, 266, 267, 278, 292, 300 ; ADR-53, ADR-63 (espèces dues), ADR-67, ADR-75, ADR-76, ADR-163 (part « espèces à rendre »), les décisions de la mission des remboursements (ADR-189 à 207, sauf ce qui touche les cautions et les versements), ADR-294 points 4 et 5 (réserve et payeurs des remboursements), ADR-301 ; modifie ADR-48 (§6.5), ADR-292, ADR-294, ADR-298 et ADR-299. Rend les questions Q10 et Q11 sans objet. Points 3 et 6 précisés le même jour (confirmations C1 et C2 = A).
- **Contexte.** Le porteur juge le système trop compliqué et décide de le simplifier.
- **Décision.**
  1. **Plus de borne.** Le mode `SELF_TOPUP_KIOSK` et tout ce qui le sert (limites, maintenance par code signé, réglages `kiosk_*`) sont retirés. On achète des UV dans l'app festivalier ou au guichet (« Espèces » ou « Autre »).
  2. **Plus de remboursement de solde.** Les UV d'un bracelet sont liées à son événement : non consommées à la fin de l'événement, elles sont perdues (casse, partagée selon le contrat). Plus de demande de remboursement (mobile money, virement, espèces), plus de période de remboursement, plus de réclamation tardive ni de casse réversible. `breakage_destination = NONE` disparaît.
  3. **Portefeuille de l'app** : lié au compte du festivalier, pas à un événement ; sans date de fin ; alimenté par les achats dans l'app (PSP, sur le compte du prestataire). Il paie chez tous les organisateurs du prestataire (paiement par QR) et peut recharger les bracelets de ces organisateurs (S1 = A) rattachés au compte du festivalier (précisé le 27/11/2026, confirmation C2 = A : vers le bracelet d'un autre, ce serait un transfert). **Aucun transfert entre festivaliers.** Aucun retour vers de l'argent.
  4. **Envoi vers un bracelet** : des UV envoyées de l'app vers un bracelet deviennent des UV de l'événement du bracelet et suivent sa règle (perdues si non consommées). Elles ne reviennent jamais dans l'app (S4 = A).
  5. **Grand livre de l'app** (S5 = A) : un grand livre par prestataire et par devise tient les portefeuilles de l'app et l'argent des achats dans l'app (`A-PSP-<canal>`). Chaque paiement ou envoi vers un bracelet depuis l'app écrit deux transactions liées, une dans chaque grand livre, par un compte de liaison par événement ; une transaction ne touche toujours qu'un grand livre (G2). La compensation entre détenteurs (ADR-294) solde la liaison.
  6. **Cautions** (S2) : l'organisateur choisit, pour chaque événement, entre une caution **rendue** au retour du bracelet, **pas de caution**, ou une caution **jamais rendue** (prix du bracelet, acquise dès l'encaissement). Précisé le 27/11/2026 (confirmation C1 = A) : une caution rendue se paie à part, en espèces, et se rend en espèces (mode D, ADR-299) ; une caution prélevée sur le solde (mode C) n'est permise que si elle n'est jamais rendue, car sans remboursement de solde elle ne rendrait rien.
  7. **Plafonds au guichet** (S3 = A) : une recharge qui dépasserait un plafond réglementaire est refusée, y compris par la passerelle locale, qui vérifie le plafond au moment de la recharge. Plus d'« espèces à rendre » (`L-ESP-A-RENDRE`, `refund_cash_due`).
  8. **Suivi de l'argent du détenteur** (Q13) : la plateforme n'accède jamais aux comptes Wave ou bancaires des détenteurs. Elle contrôle chaque achat « Autre » contre le relevé du compte qui l'a reçu, puis ne suit plus sur quel compte réel se trouve l'argent : à la fermeture d'une session de caisse, les espèces comptées et les totaux « Autre » rejoignent un seul compte d'argent du détenteur (`A-DETENTEUR-<titulaire>`), d'où partent les versements. Le dépôt des espèces en banque n'est plus suivi.
- **Conséquences.** SPEC §1, §3, §4.2, §4.4, §5, §6, §7.8, §7.9, §8, §9, §10.4, §11, §12, §13 réécrites ; §14 à §17 à reprendre. Code du dépôt à retirer : mission des remboursements (demandes, canaux, réclamations tardives, `refund_cash_due`), mode borne dans `device`. Code à écrire : grand livre de l'app, liaison, envoi vers un bracelet, choix de caution par événement. **Risque réglementaire** : un solde permanent utilisable chez plusieurs organisateurs sort des conditions « un réseau = un émetteur » et « durée limitée » de l'instrument à usage limité (§6.5) ; avis écrit du juriste exigé avant de servir le portefeuille de l'app. La perte des UV non consommées est aussi à faire valider (droit de la consommation).
- **Alternatives écartées.** Transfert entre festivaliers (proposé puis retiré par le porteur) ; portefeuille de l'app limité à un organisateur (S1 = B) ; caution unique imposée (S2) ; rendu des espèces dues (S3 = B) ; retour des UV d'un bracelet vers l'app (S4 = B) ; un seul grand livre par prestataire (S5 = B) ; suivi compte par compte de l'argent du détenteur (Q13 initiale).
- **Références.** ADR-48, ADR-53, ADR-63, ADR-67, ADR-163, ADR-252 à 257, ADR-292 à 301 ; document d’avis « Simplification du système : risque réglementaire et questions ouvertes » du 27/11/2026.

## ADR-303 — Moyens de paiement de l'app réglés par le prestataire, sans choix par événement

- **Statut** : Acceptée, 27 novembre 2026 (décision de Fadel, question Q14 = B). Remplace les points 2 et 3 d'ADR-300 ; garde ses points 1 et 4.
- **Contexte.** ADR-300 faisait activer par le prestataire, pour chaque événement, les moyens PSP convenus avec l'organisateur (par exemple Orange Money seul pour un événement sponsorisé). Depuis ADR-302, un paiement PSP ne se fait plus que dans l'app et crédite le portefeuille de l'app, qui n'est lié à aucun événement : l'activation par événement n'a plus d'objet. Le guichet, seul lieu de paiement propre à un événement, n'utilise aucun PSP.
- **Décision.**
  1. Le prestataire règle **une fois**, pour l'app, les moyens proposés et, pour chacun, la configuration PSP à utiliser, par devise (`app_psp_selection` : prestataire, devise, moyen → configuration). Le changement demande deux personnes. Un moyen sans sélection n'est pas proposé, et un achat par ce moyen est refusé (`PSP_NOT_CONFIGURED`). Pas de configuration par défaut appliquée sans choix.
  2. **Aucun choix de moyen par événement**, ni dans l'app ni au guichet (les moyens « Autre » restent ceux de §8.5). Un accord de sponsoring se gère hors du système.
  3. Une recharge garde la configuration avec laquelle elle a été lancée (`psp_topup`).
- **Conséquences.** `event_psp_selection` retirée ; action d'approbation `EVENT_PSP_SELECTION` remplacée par `APP_PSP_SELECTION`. SPEC §3.4, §10.4, §11.1, §14.2, §17. Contrat et back-office : écran des moyens de l'app du prestataire.
- **Alternatives écartées.** Moyens « Autre » du guichet choisis par événement (Q14 = A) ; achat dans l'app rattaché à un événement choisi (Q14 = C, contournable).
- **Références.** ADR-70, ADR-72, ADR-82, ADR-292, ADR-300, ADR-302.

## ADR-304 — Simplifications des parcours et passerelle locale reportée en V2

- **Statut** : Acceptée, 30 novembre 2026 (décisions de Fadel des 27 et 30 novembre 2026, revue de cohérence n° 4, questions P1 à P10 ; P8 en attente). Remplace ADR-52, ADR-155 à 188 et ADR-163 pour la V1 (passerelle) ; remplace ADR-15 (plusieurs devises sur un bracelet) ; modifie ADR-31 (identité réglable), ADR-36, ADR-56, ADR-64, ADR-90 (activation depuis l'app) et ADR-302 (point 7).
- **Contexte.** Après la simplification d'ADR-302, une revue de cohérence de la SPEC (§0 à §13) a relevé des règles devenues inutiles ou contradictoires (bracelet à plusieurs devises, lieux permanents sans modèle) et des parcours à simplifier. La passerelle locale a fait l'objet d'une note de décision (« Disponibilité du système et utilité de la passerelle locale », 27/11/2026).
- **Décision.**
  1. **Un bracelet = un événement** (P1 = A). Un bracelet porte un seul portefeuille, celui d'un événement. Il n'est réutilisé qu'au travers d'un lot `POOL`, remis en stock au guichet. Disparaissent : le bracelet à plusieurs devises (`attach_wallet`, rattachement par devise) et la politique de réutilisation `PERSONAL`.
  2. **Paiement par QR depuis l'app = portefeuille de l'app seulement** (P2 = A). Le bracelet paie en le présentant au terminal.
  3. **Rattachement d'un bracelet approvisionné** (P3 = A) : la confirmation au guichet est gardée (ADR-57).
  4. **Pas de restitution sans caution rendue** (P4 = A). Avec `deposit_policy` `NONE` ou `NON_REFUNDABLE`, le festivalier garde son bracelet ; son solde passe en casse à la fin de l'événement. Seuls les bracelets d'un lot `POOL` repassent au guichet pour être remis en stock.
  5. **Activation au premier crédit** (P5 = A). Le bracelet s'active seul à son premier crédit : achat au guichet (`TOPUP_CASH`, `TOPUP_OTHER`) ou envoi depuis l'app (`APP_LOAD`). Le réglage `activation_modes` disparaît. Le rattachement à un compte dans l'app reste possible avant ce premier crédit ; il n'active rien.
  6. **Frais d'activation gardés** (P6 = B), prélevés sur le premier crédit.
  7. **Lieux permanents hors V1** (P7 = A, précisée) : la V1 sert des événements datés seulement, y compris pour le portefeuille de l'app.
  8. **Identité** (P9 = A) : bracelet anonyme toujours permis, compte facultatif ; le réglage `identity_mode` disparaît. Le compte reste exigé pour ce qui passe par l'app.
  9. **Passerelle locale reportée en V2** (P10). Elle sort de la V1 : aucune passerelle ne peut être inscrite, l'autorité de débit reste au central (`CENTRAL`), la source `EDGE_SYNC`, les codes `CL006`, `CL014`, `CL016`, `CL017`, `CL058`, l'action `FORCE_CENTRAL_AUTHORITY` et l'anomalie `EDGE_REPLAY_FAILED` ne peuvent pas se produire. Le code du dépôt (`apps/gateway`, `tools/edge-admin`) et les objets du schéma sont gardés, désactivés. Pendant une coupure du site, les stands vendent hors ligne dans leurs limites et le guichet s'arrête. Le cas résiduel de dépassement d'un plafond au rejeu disparaît : une recharge en espèces n'est écrite qu'au central (`CASH_TOPUP_OVER_LIMIT` retiré).
  10. **Corrections de cohérence** : la matrice des statuts (§12.1) ne régit que les grands livres d'événement ; le grand livre de l'app accepte tous ses types. Le déblocage après contestation carte (`WALLET_UNBLOCK`) revient à deux `OPERATOR_ADMIN`.
  11. **En attente** : P8, repli si le juriste refuse le portefeuille de l'app (achat dans l'app directement sur un bracelet rattaché).
- **Conséquences.** SPEC §1, §2, §3.4, §4.2, §5, §6, §7.7 à §7.9, §8, §9, §12, §13, §14, §17 mises à jour. Mesures de disponibilité proposées dans la note (connexion de secours indépendante du réseau mobile, limites hors ligne non nulles par défaut, etc.) : à décider par l'ingénieur produit. Points pour le juriste : plafonds comptés par portefeuille et non par personne ; émetteur des UV de l'app une fois envoyées sur un bracelet.
- **Alternatives écartées.** Bracelet à plusieurs événements (P1 = B) ; choix de la source du paiement par QR (P2 = B) ; rattachement libre d'un bracelet approvisionné (P3 = B) ; restitution pour tous les événements (P4 = B) ; trois modes d'activation (P5 = B) ; frais d'activation retirés (P6 = A) ; lieux traités comme des événements à durée fixe (P7 = B) ; compte exigible par l'organisateur (P9 = B) ; passerelle de secours ou permanente en V1, recharge en espèces hors ligne, tout en ligne (note du 27/11/2026).
- **Références.** ADR-15, ADR-31, ADR-36, ADR-52, ADR-56, ADR-57, ADR-64, ADR-90, ADR-133, ADR-137, ADR-155 à 188, ADR-302, ADR-303 ; `claude/reconciliation/REVUE_COHERENCE_4_simplifications.md` (projet Cashless).

## ADR-305 — Revue de cohérence n° 5 : priorité de la SPEC, activation, caution, clôture, portefeuille de l'app

- **Statut** : Acceptée, 30 novembre 2026 (décisions de Fadel sur la revue de cohérence n° 5, questions R1 à R13). Modifie ADR-291 (décision Q4 : règle de priorité), ADR-49, ADR-57, ADR-73, ADR-82, ADR-90, ADR-91, ADR-302 (points 3, 5 et 6) et ADR-304 (points 4 et 5).
- **Contexte.** La revue n° 5 (`claude/reconciliation/REVUE_COHERENCE_5.md`, projet Cashless) a cherché ce qu'une IA qui code la SPEC à la lettre ferait de travers. Les simplifications d'ADR-302 et ADR-304 avaient retiré des règles sans dire ce qui les remplace dans les cas limites, et la règle de priorité faisait primer sur la SPEC des fichiers qui portent encore les flux retirés.
- **Décision.**
  1. **Priorité** (R1 = C). La SPEC passe au premier rang, au-dessus des tests, du schéma, du contrat et de `sync_protocol.md`. Un fichier normatif qui la contredit est en défaut et s'aligne par une migration ou une modification qui cite l'ADR. Un écart qui affaiblit la sécurité reste soumis au porteur avant d'être codé.
  2. **Lots préchargés** (R2 = A). Un bracelet d'un lot à crédits offerts s'active à sa remise au guichet : le caissier le lit, ce qui l'active et pose les crédits offerts.
  3. **Premier crédit payé** (R3 = A, R4 = B). Les frais d'activation et une caution de mode C sont pris sur le premier crédit payé du rattachement (`TOPUP_CASH`, `TOPUP_OTHER`, `APP_LOAD`), frais d'abord. Ce crédit DOIT les couvrir ensemble, sinon il est refusé ; le minimum est affiché avant la saisie. L'état de caution `DUE` disparaît.
  4. **Caution de mode D** (R5 = A). Un bracelet dont le lot exige une caution de mode D ne s'active qu'au guichet, à l'encaissement de la caution. Un envoi depuis l'app vers ce bracelet est refusé tant qu'il n'est pas actif.
  5. **Bracelets après l'événement** (R6 = A). Au début du règlement (`SETTLING`), tout bracelet encore rattaché à l'événement passe `RETIRED`, avec la casse de son solde.
  6. **Restitution après la fin des ventes** (R7 = A). Le guichet de retour reste ouvert en `CLOSING` et `RECONCILING` : la casse d'une restitution y est permise.
  7. **Achat dans l'app au-delà du plafond** (R8 = A). Le plafond est contrôlé avant de lancer le paiement. Un achat payé qui le dépasse malgré tout (deux achats simultanés) est crédité en entier, avec une anomalie `APP_TOPUP_OVER_LIMIT` à signaler au juriste ; elle remplace `PSP_TOPUP_OVER_LIMIT`. Un paiement confirmé après l'expiration de sa demande est crédité.
  8. **Liaison** (R9 = A). Pas de règlement anticipé : la liaison se règle au seul début du règlement de l'événement.
  9. **Frais des achats dans l'app** (R10 = B). Choisis par le prestataire pour chaque moyen de l'app (`app_psp_selection.customer_fee_mode`) : `SURCHARGE` (défaut), les frais du PSP calculés par la règle du moyen s'ajoutent au prix, sans taxe ; ou `SERVICE_FEE`, des frais de service du prestataire déduits du montant et taxés, le prestataire supportant les frais réels du PSP. `psp_fee_bearer` disparaît.
  10. **Arrêté mensuel du grand livre de l'app** (R11 = A). Chaque mois, la redevance de la plateforme est calculée sur les frais du prestataire, puis le droit net du prestataire est soldé par un versement à lui-même, sans virement.
  11. **Portefeuille de l'app dormant** (R12 = B). Un compte dont le portefeuille de l'app a un solde non nul n'est jamais anonymisé ; seuls ses historiques plus anciens que le délai de conservation sont détachés de la personne.
  12. **Clôture** (R13 = A). L'`ORGANIZER_ADMIN` fait avancer l'événement : `CLOSING` et `RECONCILING` seul, `SETTLING` et `CLOSED` à deux personnes (`EVENT_SETTLE`, `EVENT_CLOSE`). Des rappels et une escalade au prestataire relancent chaque étape non faite.
  13. **Corrections sans décision** (revue n° 5) : état « portefeuille de l'app désactivé » écrit ; compte `L-LIAISON` froid ; types refusés en `CLOSING` ; contrôles des positions des détenteurs à la clôture ; `deposit_policy` figé après `DRAFT` ; rôles et noms d'actions ; codes d'erreur ; résidus de la borne, de la passerelle et des remboursements.
- **Conséquences.** SPEC §0, §3, §4, §5, §6, §7, §8, §9, §11, §12, §13 mises à jour. Schéma : `media_assignment` ou `media` porte le compte rattaché avant activation ; `deposit_status` sans `DUE` ; actions `EVENT_SETTLE`, `EVENT_CLOSE`, `OFFLINE_LIMITS_CHANGE` ; `app_psp_selection.customer_fee_mode` ; comptes de versement et de redevance dans le grand livre de l'app ; anomalie `APP_TOPUP_OVER_LIMIT`. Tests, contrat et `sync_protocol.md` à aligner (point 1).
- **Alternatives écartées.** Règle de transition seulement (R1 = A) ; activation en masse des lots préchargés (R2 = B) ; caution de mode C due (R4 = A) ; lots `SINGLE_USE` toujours réservés (R6 = B) ; achat non crédité rendu hors système (R8 = B) ; règlement anticipé avec annulation par l'argent du prestataire (R9 = B) ; frais par événement (R10 bis = C) ; casse des portefeuilles de l'app dormants (R12 = C) ; clôture automatique (R13 = B).
- **Références.** ADR-49, ADR-57, ADR-73, ADR-82, ADR-90, ADR-91, ADR-205, ADR-291, ADR-302, ADR-303, ADR-304.

## ADR-306 — Questions restantes : usages de l'app selon le pays (P8), achat au guichet, délai et validation des versements, rappels

- **Statut** : Acceptée, 30 novembre 2026 (décisions de Fadel sur les questions restantes après la SPEC 2.0 complète). Règle P8 (ADR-302, ADR-304 point 11). Remplace le réglage `app_wallet_enabled` (ADR-302). Modifie ADR-296 point 2 (qui valide un versement) et ADR-305 point 12 (rappels).
- **Contexte.** Il restait cinq questions : les délais des rappels de clôture, P8 (repli si le juriste refuse le portefeuille de l'app), l'opération de l'API pour l'achat « Autre » au guichet, les valeurs par défaut des versements, et la ligne « qui valide » d'ADR-296, confirmée seulement pour la redevance.
- **Décision.**
  1. **Rappels de clôture** (question 1 = A). Délais confirmés : une heure après `ends_at`, puis toutes les 6 h ; chaque jour dès que l'étape suivante est possible ; alerte à l'`OPERATOR_ADMIN` après trois rappels sans action. Chaque rappel part **par e-mail et par une notification dans le back-office**.
  2. **Usages de l'app selon le pays** (P8 ; questions 2 = B, 2 bis = C, 2 ter = B). Un **mode de l'app** (`customer_app_mode`), quatre valeurs construites en V1, de la plus étroite à la plus large :
     - `NONE` : l'app ne vend rien et le QR ne paie rien ; achats d'UV au guichet seulement ;
     - `MEDIA_TOPUP` : achat d'UV dans l'app **directement sur un bracelet rattaché** au compte, sans solde dans l'app ; QR refusé ;
     - `MEDIA_TOPUP_QR` : comme `MEDIA_TOPUP`, et le QR de l'app paie avec le solde d'un bracelet rattaché de l'événement du commerçant ;
     - `APP_WALLET` : portefeuille de l'app (ADR-302).
     Le **profil de législation** du pays liste les modes permis (`app_modes_allowed`, `NONE` seul tant que l'avis écrit du juriste manque) ; le **prestataire** en choisit un (défaut : le plus large permis) ; l'**organisateur** peut fermer, pour son événement, l'achat ou l'envoi depuis l'app vers ses bracelets et le paiement par QR à ses stands.
  3. **Paiement confirmé trop tard en achat direct** (question 2 quater = B). Si le PSP confirme un achat direct alors que le bracelet ne peut plus être crédité (événement sorti de `LIVE` ; par la vérification du 30/11, aussi bracelet bloqué, perdu ou retiré, interrupteur fermé ou premier crédit devenu insuffisant entre le lancement et la confirmation ; tout est contrôlé avant le lancement), l'argent reste dû au festivalier dans le grand livre de l'app (`L-APP-A-REMBOURSER`), une anomalie `APP_DIRECT_LATE_PAYMENT` est ouverte, et le prestataire rembourse à la main, hors du système, puis l'écrit par un `ADJUSTMENT` à deux. Ce n'est pas un remboursement de solde : les UV n'ont jamais existé.
  4. **Achat d'UV au guichet** (question 3 = A). Une seule opération `createDeskTopup` remplace `createCashTopup`, avec un champ moyen (`CASH` ou `OTHER`) ; elle écrit `TOPUP_CASH` ou `TOPUP_OTHER`.
  5. **Délai des versements** (question 4 = A). La valeur par défaut de `payout_delay` et `payout_day_type` est portée par le profil de législation du pays : 3 jours ouvrés au départ. Chaque niveau de la cascade peut la changer pour ceux qu'il paie.
  6. **Qui valide un versement** (question 5 = B). **Celui qui paie valide tout versement qui sort de chez lui** : personne ne valide l'argent qu'il se verse. Exception gardée : la redevance de la plateforme, validée par la plateforme (ADR-296). Un versement d'une partie à elle-même (l'argent est déjà chez elle) est écrit et confirmé par le système, sans validation humaine, comme l'arrêté mensuel du grand livre de l'app (ADR-305).
  7. **Validations complémentaires** (même jour, questions V1 à V4) :
     - V1 = A : la restriction de l'organisateur est faite de deux interrupteurs, `app_load_allowed` et `app_qr_allowed`, ouverts par défaut ; ils ne peuvent que fermer un usage permis par le mode ; le back-office grise un interrupteur sans effet dans le mode du prestataire et dit pourquoi ;
     - V2 = A : le réglage s'appelle `customer_app_mode` (`device.app_mode` existe déjà pour les terminaux) ;
     - V3 = A : détenteur du guichet `THIRD_PARTY` : l'organisateur valide les versements aux commerçants, le prestataire celui de l'organisateur ; le tiers vire sur instruction ;
     - V4 = C : les commerçants sont payés par le détenteur du guichet, en un seul virement ; leur versement est **toujours validé par l'organisateur**, quel que soit le détenteur. Exception au point 6, comme la redevance.
- **Conséquences.** SPEC §1.1, §3.4, §4.2, §5.2, §5.3, §5.7, §6.5, §6.6, §6.7, §8.3, §8.5, §9, §11.1, §11.4, §11.5, §12.1, §12.2, §14, §16, §17 mises à jour. Schéma : `jurisdiction_profile.app_modes_allowed`, `default_payout_delay`, `default_payout_day_type` ; réglages de la cascade `customer_app_mode` (prestataire), `app_load_allowed` et `app_qr_allowed` (événement) ; compte `L-APP-A-REMBOURSER` ; anomalie `APP_DIRECT_LATE_PAYMENT` ; `app_wallet_enabled` retiré. Contrat : `createDeskTopup` ; code `APP_USE_NOT_ALLOWED` remplace `APP_WALLET_DISABLED`.
- **Alternatives écartées.** Rappels plus serrés ou quotidiens seulement (1 = B, C). Pas de repli (2 = B initial), repli unique sans réglage par pays, deux ou trois modes seulement (2 = A, C) ; mode imposé par le pays (2 bis = B). Annulation automatique auprès du PSP (2 quater = A) ; crédit quand même, perdu en casse (2 quater = C). Deux opérations au guichet, ou `createCashTopup` étendue sans renommage (3 = B, C). 7 jours calendaires ou 0 jour par défaut (4 = B, C). Tableau d'ADR-296 tel quel (5 = A) ; double validation (5 = C). Mode choisi par l'organisateur ou interrupteur unique (V1 = B, C) ; nom `app_mode` (V2 = B) ; accès du tiers au back-office ou validation de tout par l'organisateur (V3 = B, C) ; commerçants payés par l'organisateur après compensation, ou validés par le payeur (V4 = B, A).
- **Références.** ADR-48, ADR-73, ADR-287, ADR-293, ADR-295, ADR-296, ADR-302, ADR-303, ADR-304, ADR-305 ; `CHANGEMENTS_2.0.md` §12.

## ADR-307 — SPEC 2.0 : incorporée au fur et à mesure, cible séparée, numérotation continue, retraits du contrat autorisés, retrait de la 9c

Décisions du porteur du 01/12/2026, consignées à l'étape 0 de la SPEC 2.0 (`docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §7 et §8.1).

- **Statut** : Acceptée, 1er décembre 2026. Modifie ADR-291 (décision Q4, règle de priorité) et ADR-305 (point 1, R1 = C) : leur règle de priorité ne s'applique pas tant que la SPEC 2.0 n'est pas incorporée.
- **Contexte.** La SPEC 2.0 (patchs reçus le 30/11/2026, PR #31) part de `main` du 23/11/2026 (`4ea39d7`), antérieur aux missions 9c, 11b, 12b-1 et 12b-2. Elle place la SPEC au premier rang (ADR-305, R1) et reprend les numéros ADR-233 à 296, déjà pris dans `main`. Le code, les tests et le contrat suivent encore la SPEC 1.2.
- **Décision.**
  1. **Incorporation au fur et à mesure.** La SPEC 2.0 ne passe pas immédiatement au-dessus des tests et du contrat : l'ordre de `CLAUDE.md` reste valable (tests exécutables > schéma, contrat, protocole > SPEC > `PRD.md`). Elle entre dans le dépôt comme **cible**, dans `docs/archive/SPECIFICATION-2.0-CIBLE.md`, **sans valeur normative**. `docs/SPECIFICATION.md` reste la SPEC en vigueur. Chaque mission de la refonte (A à I, `PROMPTS-A-ENVOYER.md`) reporte ses sections dans `SPECIFICATION.md` et aligne tests, schéma et contrat **dans la même mission**.
  2. **ADR de la SPEC 2.0.** Ils entrent au registre comme décisions acceptées, **sans effet avant l'incorporation** de leurs sections dans `SPECIFICATION.md`. La règle 4 du §0.3 de la SPEC 2.0 (ADR applicables dès leur acceptation) est écartée jusque-là. Les mentions « Modifiée par ADR-2xx/30x » portées sur des ADR antérieurs prennent effet à la même condition.
  3. **Numérotation continue.** Les ADR de `main` (jusqu'à ADR-242) ne bougent pas ; ceux des patchs, 233 à 296, deviennent **243 à 306** (+10), dans `DECISIONS_ADR.md`, `SPECIFICATION-2.0-CIBLE.md`, `CHANGEMENTS_2.0.md` et `adr_renumbering.yaml`. ADR-307 est le premier numéro libre ensuite.
  4. **Retraits du contrat autorisés**, par exception à la consigne du 05/11/2026, pour la seule liste « À retirer » de `CHANGEMENTS-PRODUIT-SPEC-2.0.md` §5.1. Chaque mission met à jour `contract-baseline.json` en citant cet ADR ; les équipes clientes sont prévenues avant la fusion. Cette autorisation ne vaut pas accord sur les points de sécurité du §7.4 du même document, soumis au porteur au plan de chaque mission (règle du 13/10/2026).
  5. **Retrait de la mission 9c** (rendu partiel en espèces, ADR-233 et ADR-234) avec les remboursements de solde, dans la mission B.
- **Conséquences.** Aucun code, aucun test ni aucun contrat ne change à cette étape. Les numéros de migration de la SPEC 2.0 (à partir de `0100`, déjà pris) sont remplacés au premier numéro libre par chaque mission. OP-B3 et `ANALYSE-IMPACT-REGLEMENTAIRE.md` sont à revalider. L'avis écrit du juriste reste requis pour tout mode de l'app autre que `NONE` en production.
- **Alternatives écartées.** SPEC 2.0 au premier rang dès son entrée (R1 = C appliqué tout de suite : la SPEC contredirait le code jusqu'à la fin des missions A à I) ; remplacer `SPECIFICATION.md` immédiatement ; renuméroter les ADR de `main` (233 à 242).
- **Références.** ADR-48, ADR-233, ADR-234, ADR-291, ADR-305 ; `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` ; `docs/archive/CHANGEMENTS_2.0.md` ; `docs/adr_renumbering.yaml` ; OP-B3.
- **Report.** `PROMPTS-A-ENVOYER.md` (missions A à I) et `PRD.md`.

Décision du porteur : 01/12/2026 ADR-307

## ADR-308 — Passerelle locale reportée en V2 : garde en base, interrupteur de test par prestataire, refus de démarrer, contrat, CI

Décisions du porteur du 01/12/2026 (D1, D3, D5, S3) et du 02/12/2026 (amendement « par prestataire », retrait du scan
Trivy), mises en œuvre par la mission A (`passerelle-v2-01M8S54V`, lots WP01 à WP05 ; commits approuvés lane-a
`87516b6e`, lane-b `a643457b`, lane-c `345d563c`, lane-d `4ee86879`, lane-e `af1cc9b4`).

- **Statut** : Acceptée, 2 décembre 2026. Met en œuvre ADR-304 (P10) et ADR-307 pour la passerelle ; ne lève aucun des
  points OP-N100 à OP-N113, reclassés V2 (levée : « V2 de la passerelle (ADR-304) »).
- **Contexte.** ADR-304 reporte la passerelle locale en V2. Le dépôt garde tout son code (C-001 : aucun fichier, objet
  de base ni test supprimé) et la désactive par des gardes à chaque niveau. La recharge en espèces hors ligne est déjà
  refusée depuis la mission 7 (contrainte `CL047` de la politique hors ligne, rejet `OFFLINE_NOT_ALLOWED` d'un
  `TOPUP_CASH` de lot dans `offline-operation.processor.ts`) : aucun code n'est écrit pour elle.
- **Décision.**
  1. **Garde `CL070` en base** (migration `0103_gateway_v2_guard.sql`, message « Passerelle locale reportée en V2
     (ADR-304) »). Posée par `CREATE OR REPLACE` (même signature, mêmes attributs, même OID, corps d'origine repris)
     sur les trois enveloppes exécutables par un rôle applicatif : `register_edge_gateway`, `edge_grant_authority`,
     `edge_ack_handover`, avant tout verrou ou écriture. **Non gardées, volontairement** : `grant_edge_authority`,
     `set_debit_authority`, `ack_edge_handover` (fonctions brutes du kit, révoquées de tout rôle applicatif, appelées en
     propriétaire par la suite de référence générée, qui reste inchangée).
  2. **Création d'un grand livre** (relecture de WP01, cycle 1, 02/12/2026). `cashless_app` a le droit `INSERT` sur
     `ledger` (droit du kit) et pouvait créer un grand livre déjà sous autorité `EDGE` : déclencheur `BEFORE INSERT`
     `ledger_insert_central_only()` (SECURITY DEFINER, `search_path = public, pg_temp`), refus `CL070` si l'autorité
     n'est pas `CENTRAL` ou si `edge_gateway_id` est posé et que l'interrupteur du prestataire est fermé.
     **Renforcement,
     fait puis consigné.** Le retrait du droit lui-même est écarté dans la mission et ouvert en OP-N221.
  3. **Interrupteur de test, par prestataire** (D1 du 01/12/2026, amendement du 02/12/2026). Table
     `gateway_v2_switch (operator_id, enabled, changed_at)` ; absence de ligne = fermé ; fonctions de lecture SECURITY
     DEFINER `gateway_v2_enabled(uuid)` (exécutable par `cashless_app`) et `gateway_v2_any_enabled()` (`cashless_edge`).
     **Aucun rôle `cashless_*` n'a de droit de table** (`post-roles.sql` § 17) : seul le **propriétaire de la base**
     l'ouvre, pour lancer à la main les tests de la passerelle. *Raison du « par prestataire »* : les suites Jest
     partagent une base et tournent en parallèle ; une ligne globale ouverte par une suite de la passerelle rendrait
     instables les tests de refus. C'est un **renforcement** (ouverture plus étroite : l'interrupteur d'un prestataire
     n'ouvre pas les autres). Un paramètre de session (GUC) a été écarté : n'importe quel rôle connecté peut le régler.
  4. **Écart qui affaiblit la sécurité, soumis et accepté avant d'être codé** (règle 1 de `CLAUDE.md`) : qui détient le
     compte propriétaire de la base de production peut ouvrir la garde en base. Risque accepté par le porteur le
     01/12/2026 ; refus de démarrer en production gardé (point 6). Consigné par **OP-N218** (bloque la production :
     non).
  5. **`422 GATEWAY_V2_ONLY`** (D3). `CL070` est traduit en `422 GATEWAY_V2_ONLY` (`sqlstate-map.ts`, messages
     `src/http/messages.{en,fr}.json`). Le refus est fait **en amont**, dans `requestDebitAuthorityChange` (cible
     `EDGE`,
     `gateway_v2_enabled` faux), avant toute demande d'approbation, toute écriture et tout appel à
     `edge_grant_authority` ;
     `CL070` reste la défense de dernier rang. Seule cette opération a un refus codé : les cinq opérations `/edge/*`
     n'en ont pas (aucune route ajoutée), leur refus tient au refus de démarrer, à l'absence de passerelle inscriptible
     et
     au contrat marqué V2. La reprise forcée vers le central et la lecture de l'autorité ne changent pas.
  6. **Refus de démarrer** (WP04). Le processus `edge` de l'API (`serve`, `apps/api/src/edge/gateway-v2-startup.ts`)
     refuse en production, avant `NestFactory.create`, sans connexion ni port, et aucun réglage ne le lève ; hors
     production, il refuse tant que `gateway_v2_any_enabled()` est faux (échec sûr : réponse absente, non booléenne ou
     requête qui lève). La passerelle (`apps/gateway`) refuse en production par la règle `GATEWAY_V2`, toujours : elle
     est
     **entièrement V2** (`request`, `enroll` et `migrate` sont refusés en production comme le démarrage), hors
     production
     elle démarre (tests manuels). Hors production, l'API a donc un prestataire dédié au démarrage de la fixture
     `startEdge`
     (jamais utilisé par un test de refus).
  7. **Contrat** (WP02, ADR-307 point 4). `x-release: V2` sur les cinq opérations `/edge/*` ; `422` documenté
     (`GATEWAY_V2_ONLY`) sur `requestDebitAuthorityChange`, dont la cible `EDGE` est V2 ; valeur `GATEWAY_V2_ONLY`
     ajoutée
     à `ProblemCode` ; **D5** : `cash_topup_offline` **gardé** (champ obligatoire des réponses, absent de la liste des
     retraits d'ADR-307), toujours faux, marqué `deprecated`. Aucun retrait. `contract-baseline.json` : 334 entrées
     admises
     et la décision citée. Les missions suivantes qui touchent le contrat mettent à jour ces compteurs et
     `apps/api/test/unit/contracts/gateway-v2-strip.ts`.
  8. **CI** (WP05, S3). Le job `gateway-e2e` est retiré de `.github/workflows/ledger-tests.yml` ; les tests restent dans
     le
     dépôt, lançables à la main ; les gardes du workflow encore utiles (épinglage des actions par SHA, étapes de
     stabilité,
     migrations et suites `gateway-integration`) tournent dans le job `ledger`. **Le scan Trivy de l'image de la
     passerelle part avec le job** (image non livrée en V1) : **décision du porteur du 02/12/2026**, **écart qui
     affaiblit
     la sécurité**, consigné par **OP-N220** (bloque la production : non).
- **Tests qui bornent l'écart.**
  - WP01 : `tests_gateway_v2_guard.sql` (39 assertions) : fermé (aucune ligne) puis `enabled = false` : `CL070` sur les
    trois enveloppes sans écriture (pas de passerelle, pas d'audit `EDGE_GATEWAY_REGISTERED`, autorité `CENTRAL/0`,
    aucune
    ligne `debit_authority_handover`, handover `GRANTED` inchangé) ; « l'interrupteur de A n'ouvre pas B » ; « aucun
    rôle
    cashless_* n'a aucun droit sur gateway_v2_switch (borne : un droit ajouté fait échouer) » ; exécution des fonctions
    de
    lecture par un seul rôle chacune ; « les fonctions brutes du kit restent non exécutables par un rôle applicatif » ;
    création d'un grand livre `EDGE` refusée pour le propriétaire et pour `cashless_app`, `CENTRAL` accepté, déclencheur
    posé et actif. Suites retouchées : `tests_execute_grants.sql` (liste exacte des fonctions de `cashless_edge`, 24),
    `tests_offline_rights.sql`, `tests_definer_trigger_writers.sql` ; `tests_edge_gateway.sql`,
    `tests_edge_handover.sql`
    et `tests_edge_replication.sql` ouvrent l'interrupteur dans leur transaction.
  - WP02 : `apps/api/test/unit/contracts/contract-gateway-v2.spec.ts` (« GATEWAY_V2_ONLY est un code de ProblemCode… »,
    « requestDebitAuthorityChange documente 422 GATEWAY_V2_ONLY », « cash_topup_offline reste obligatoire partout où il
    l'était », « rien n'est retiré du contrat de main (chemins, opérations, champs, valeurs d'enum, required) », « le
    détecteur de retraits voit un champ, un enum et un required retirés (mutation) ») ; `contract-additions-9b.spec.ts`
    (liste `ADDED_BY_A` : **seize pointeurs exacts**, aucun autre ajout admis) ;
    `tools/contract-stability/check.test.mjs`.
    Le test de non-retrait compare à `main` par un SHA figé (`BASE_COMMIT`) : à rafraîchir si `main` avance avant la
    fusion (la base réelle de la mission est `origin/main`, PR #31, `a9e9e3dc`).
  - WP03 : `apps/api/test/integration/debit-authority/gateway-v2-refused.spec.ts` (« interrupteur fermé : 422
    GATEWAY_V2_ONLY, aucun effet (NFR-002), autorité CENTRAL et même époque », « un appelant sans le rôle exigé reçoit
    le
    refus de droit d'avant, pas 422 », « la lecture répond toujours CENTRAL », « défense de dernier rang :
    edge_grant_authority par cashless_app, interrupteur fermé, lève CL070 → 422 », « même prestataire, interrupteur
    ouvert
    ensuite par le propriétaire : la bascule passe ») ; `debit-paths-refused.spec.ts` ; `sqlstate-map.spec.ts`
    (`CL070`).
    **Limite** : un refus déplacé après des effets serait masqué par l'annulation de la transaction ; seul le test du
    détail (aucun effet) protège l'ordre.
  - WP04 : `apps/api/test/unit/edge/gateway-v2-startup.spec.ts` (refus en production ; « aucun interrupteur ouvert :
    refus
    qui nomme l'ADR-308 » ; réponse sans ligne, valeur non booléenne ou requête qui lève : refus ; « le module réel
    refuse
    en production quel que soit l'environnement » ; « gateway-v2-startup.ts ne lit ni environnement, ni argument, ni
    mécanisme de test » ; « l'appel de serve est inconditionnel pour edge et ne dépend que de config.production ») ;
    `apps/api/test/integration/edge/process/edge-process-start.spec.ts` (« en production, passerelle reportée en V2 :
    refus avant tout port », « en production, aucun réglage ne lève le refus V2 », « hors production, interrupteur
    illisible : refus avant l'écoute ») ; `apps/gateway/test/startup/gateway-v2-guard.spec.ts` (règle `GATEWAY_V2`) ;
    `apps/gateway/test/startup/startup-guard.spec.ts` (« câblage de bootstrap prouvé par de vrais démarrages ») ;
    `apps/gateway/test/startup/dev-key-file.spec.ts` (« en production, request, enroll et migrate refusés (GATEWAY_V2),
    rien écrit ») ; `apps/gateway/test/e2e/production-refusals.spec.ts` (« la configuration de production saine ne viole
    que GATEWAY_V2 »). **Limite** : `edge-process-start.spec.ts` et `production-refusals.spec.ts` posent un `jest.mock`
    de
    `assertEdgeProcessAllowed` (le vrai module enveloppé dans `jest.fn`) et neutralisent la garde V2 une seule fois
    (`mockImplementationOnce`) pour atteindre leurs autres refus (faux, TLS) ; la non-neutralisation depuis `src/` est
    prouvée à part, par les cas du module réel ci-dessus.
  - WP05 : `apps/gateway/test/startup/ci-workflow.spec.ts` (déplacé de `test/e2e`) : « le workflow du dépôt respecte
    toutes les règles (témoin positif) », « le workflow est lisible, porte le job ledger et plus de job gateway-e2e »,
    mutations « réglage M8_E2E_LONG réapparu » et « image de la passerelle construite sans décision ».
- **Conséquences.** `docs/sync_protocol.md` et `docs/SPECIFICATION.md` alignés (V1 sans passerelle ; hors ligne des
  stands
  limité aux ventes et annulations ; recharge en espèces hors ligne non permise). Note aux équipes clientes :
  `docs/passation-A/note-equipes.md`. Points ouverts : OP-N218 à OP-N221 (`POINTS_OUVERTS.md` § 18). Aucun code, aucune
  migration ni aucun test de la passerelle supprimé ; aucun fichier `.sql` généré modifié.
- **Risque, mission qui le lève, condition de levée.**
  - OP-N218 (interrupteur ouvrable par le propriétaire de la base) : mission V2 de la passerelle ; suppression de
    l'interrupteur ou garde de production en base.
  - OP-N219 (collision des SQLSTATE `CL065` à `CL070` avec la cible : `CL066`, `CL067`, `CL068`) : missions B à H, avant
    leurs migrations.
  - OP-N220 (image de la passerelle non scannée tant qu'elle n'est pas livrée) : mission V2 de la passerelle ; scan
    rétabli
    en CI avant toute livraison.
  - OP-N221 (droit `INSERT` de `cashless_app` sur `ledger` et autres tables du kit) : non bloquant, étude hors mission (décision du porteur du 02/12/2026).
- **Alternatives écartées.** Refus absolu partout, sans interrupteur (tests de la passerelle morts, V2 repartant d'un
  code
  non vérifié) ; interrupteur global (instabilité des suites parallèles) ; paramètre de session (réglable par tout rôle
  connecté) ; suppression du code de la passerelle (C-001) ; retrait du champ `cash_topup_offline` du contrat (absent de
  la
  liste d'ADR-307, champ obligatoire des réponses) ; refus HTTP sur les cinq routes `/edge/*` (aucun appelant légitime
  en V1,
  surface contractuelle de plus) ; retrait immédiat du droit `INSERT` de `cashless_app` sur `ledger` (l'API peut en
  dépendre).
- **Références.** ADR-52, ADR-137, ADR-155 à ADR-188, ADR-304, ADR-307 ; OP-N100 à OP-N113, OP-N218 à OP-N221 ;
  `kitty-specs/passerelle-v2-01M8S54V/` (`spec.md`, `plan.md`, `research.md` R-03 à R-05, `interfaces.md`).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission A, missions B à H, mission V2 de la passerelle) et `PRD.md`.

## ADR-309 — Retrait des remboursements de solde : garde sur l'historique, contestation tardive retirée, casse au guichet de retour

Décisions du porteur du 02/12/2026, prises au plan de la mission B (`retrait-remboursements-01M8VDPK`, Decision Moments
`01M8VFEGX9W6R2Q5YEBW4XHGJV`, `01M8VFPQQV72ZKVJX010VZH3QY`, `01M8VGHAPJ29KN0ND5YT6RFCWA`).

- **Statut** : Acceptée, 2 décembre 2026. Met en œuvre ADR-302 (points 2 et 7) et ADR-307 (points 4 et 5) ; les
  passages correspondants de la SPEC 2.0 sont reportés dans `SPECIFICATION.md` par la mission B.
- **Contexte.** ADR-302 supprime tout remboursement de solde ; ADR-307 confie à B le retrait des missions 9a, 9b (partie
  tardive) et 9c. Une valeur d'enum PostgreSQL ne se retire pas et des lignes existantes référencent les types et les
  comptes retirés.
- **Décision.**
  1. **Garde sur l'historique (D2).** En base, les valeurs et colonnes qui portent de l'historique restent ; toute
     nouvelle écriture est refusée (`post_transaction` pour `WALLET_REFUND` et `BREAKAGE_REVERSAL`, contraintes
     `NOT VALID` pour les listes fermées, plus de transition vers `REFUND_WINDOW`). Les fonctions, les routes, la table
     `refund_request` et la création du compte `L-ESP-A-RENDRE` sont supprimées. Le contrat et le serveur ne gardent
     rien.
  2. **Contestation tardive retirée maintenant (D3).** `LATE_CHARGEBACK`, `postLateAdjustment`, `check_late_claim`,
     `late_claims_until` partent avec B ; un grand livre `LOCKED` refuse tout. **Écart de sécurité accepté** :
     OP-N222, levé par la mission H.
  3. **Casse au guichet de retour (D4).** SPEC 2.0 §7.9 : caution rendue, crédits offerts expirés, solde payé en casse,
     restitution à solde nul (`CL020` gardé). Motif du porteur : « le montant d'un bracelet non utilisé à la fin reste
     chez nous » (directeur).
  4. **Casse définitive en tête du règlement** : étapes de clôture toutes en `SETTLING`, `BREAKAGE` d'abord ;
     `OPERATOR_FEE_REGULARIZATION` retirée des étapes ; comptes de casse créés sans négatif ; destination `NONE`
     refusée.
  5. **Outil de stabilité du contrat** : forme « retrait admis », épinglée par empreinte et par décision (ADR-307).
- **Conséquences.** Aucun nouveau SQLSTATE. La mission D place le passage `RETIRED` des bracelets après la casse ; la
  mission H lève OP-N222 ; la V2 de la passerelle lève OP-N223. Le juriste valide la perte des UV non consommées
  (OP-B3) avant la production.
- **Implémenté** (lots WP01 à WP10, mission `retrait-remboursements-01M8VDPK`, 2 décembre 2026).
  - **Base** : WP01 `0104_refund_guards.sql` (`1e7cf4a9`) : `WALLET_REFUND` et `BREAKAGE_REVERSAL` refusés `CL001`
    (toute source), grand livre `LOCKED` fermé à toute écriture (`CL003`), `check_late_claim` supprimée, listes fermées
    `NOT VALID`, cycle `SETTLING → CLOSED`, casse en première étape. WP02 `0105_refund_drops.sql` (`45502d84`) :
    `refund_request`, espèces dues, `L-ESP-A-RENDRE` supprimés, comptes de casse sans négatif (comptes créés après la
    migration, FR-008, C-001), droits retirés de `post-roles.sql`, inventaire NFR-002. Les noms du plan
    (`0104_refund_removal.sql`) sont périmés.
  - **Scénario** WP03 (`9d037a65`, 46 transactions). **Serveur** WP04 (`8125e3e2`) modules retirés ; WP05 (`2b62391f`)
    guichet de retour et recharge sans découpage ; WP06 (`01d37482`) clôture en six étapes, réglages retirés, `NONE`
    refusé ; WP07 (`a82ee1ac`) matrices et inventaire. **Contrat** WP08 (`70fb1d94`) outil de stabilité ; WP09
    (`22c911c6`) 13 opérations, 11 schémas, 50 retraits épinglés. **Documents** WP10.
  - **Tests de borne** : `tests_refund_removal.sql`, `tests_refund_drops.sql`, `tests_edge_fixes.sql`,
    `tests_edge_counter_ops.sql`, `tests_psp_topups.sql` (cas « contestation tardive : refusée (CL003, OP-N222) ») ;
    Jest `late-chargeback-refused.spec.ts`, `release-breakage.spec.ts`, `release-chaining.spec.ts`,
    `no-balance-refund.spec.ts`, `desk-topup.spec.ts` (renommé le 22/12/2026, mission RS), `removed-settings.spec.ts`, `contract-refund-removal.spec.ts`,
    `check.test.mjs`. Les fiches 9a, 9b et 9c citent des tests supprimés avec leur domaine : leurs noms y sont écrits
    sans guillemets obliques, à titre d'historique.
  - **Écarts au plan** : forme `required` de l'outil de stabilité (valeurs déjà épinglées admises à côté d'un retrait
    d'enum, WP09) ; OP-N223 plus large qu'annoncé (toute recharge `EDGE_SYNC` refusée `ACCOUNT_MISSING`, refus fermé) ;
    `DEPOSIT_FORFEITED` passé en `SETTLING` (WP05, conforme au cycle) ; `refund_deadline` ignoré à la création d'un
    événement, refusé en 400 à la modification ; contestation sur `LOCKED` : événement du webhook en `RETRY`, 5 reprises
    puis abandon avec alarme (OP-N222).
  - **Écarts acceptés, risque, raison, mission qui les lève, condition de levée** (règle 3) : OP-N222 (contestation
    tardive non écrite, mission H : écriture dans le grand livre de l'app) ; OP-N223 (passerelle V2, V2 de la
    passerelle : refus au plafond) ; OP-N224 (anomalies historiques `CASH_TOPUP_OVER_LIMIT`, aucune mission, décision
    du porteur si reprise de données) ; OP-N225 (casse au guichet sans confirmation vérifiée, **décision du porteur du
    02/12/2026 : garder tel quel** ; mission D : confirmation exigée par le serveur) ; OP-N226 (limite de l'inventaire
    NFR-002, aucune levée) ; OP-N227 à OP-N229 (commentaire, code mort `fees.ts`, restes du contrat).
  - **Retraits du contrat** : autorisés par la décision du 01/12/2026 d'ADR-307 ; le commit de WP09 et ADR-307 portent la
    ligne exigée par `check-baseline-decision.mjs`.
  - **Fichiers à faire relire par une personne** (règle 4) : `0104_refund_guards.sql`, `0105_refund_drops.sql`,
    `post-roles.sql`, `release.service.ts`, `tools/contract-stability/check.mjs`, `contract-baseline.json`.
- **Alternatives écartées.** Suppression réelle avec remise à zéro des bases (D2, option A) ; garder la contestation
  tardive jusqu'à H (D3, options B et C) ; laisser le solde sur un bracelet restitué jusqu'à la casse du règlement
  (D4, option B, qui levait `CL020`).
- **Références.** ADR-49, ADR-67, ADR-75, ADR-77, ADR-233, ADR-234, ADR-302, ADR-305, ADR-307 ; OP-N222, OP-N223.

## ADR-310 — Back-office : sessions du personnel en mémoire d'une seule instance (OP-N230)

Décision du porteur du 03/12/2026, après la fusion de la mission 14 (`back-office-web-01M8W82D`, premier lot).

- **Statut** : Acceptée, 3 décembre 2026. Écart de sécurité nommé (règle 3 de `CLAUDE.md`).
  **Levée par ADR-317** (second lot du back-office, mission 14b, 4 décembre 2026 ; effective à la fusion de la mission).
  Texte d'origine conservé ci-dessous (historique). Preuves de la levée : `apps/back-office/test/server/session/pg-store.test.ts`
  (« crée, relit par un second magasin sur le même pool (redémarrage simulé, NFR-006) » ; « jetons et identifiant absents
  en clair en base ») et `test/server/config/config.test.ts` (« memory admis hors production sans base ni clé, refusé en
  production »).
- **Contexte.** Les sessions du back-office vivent dans la mémoire du processus Next.js (`apps/back-office/src/server/session/store.ts`) ;
  aucun jeton ne sort vers le navigateur (NFR-001 tenue).
- **Décision.** Garder le magasin en mémoire pour la démonstration et le premier lot.
- **Risque.** Un redémarrage déconnecte tout le monde ; deux instances ne partagent pas leurs sessions (pas de
  répartition de charge) ; les jetons du personnel vivent dans la mémoire d'un seul processus (pas de révocation
  centrale des sessions). Atteinte à la disponibilité plus qu'à la confidentialité.
- **Raison.** Un magasin partagé (Redis ou base) ajoute une dépendance et une surface que la pile (ADR-78) ne tranche
  pas encore ; échéance du 04/12/2026.
- **Mission qui le lève.** Second lot du back-office. **Condition de levée.** Magasin de sessions partagé et chiffré au
  repos avant toute production à plusieurs instances ; ce point **bloque la production à plusieurs instances**.
- **Test qui épingle la limite.** `apps/back-office/test/server/session/store.test.ts` (« limite défensive : retire la
  plus ancienne », magasin en `Map` du processus). Aucun test ne peut épingler « une seule instance » : la limite se lève par le magasin
  partagé.
- **Fichier à faire relire par une personne** (règle 4) : `src/server/session/store.ts`.
- **Références.** OP-N230, OP-N232, `contracts/session.md` de la mission 14.

## ADR-311 — Keycloak de démonstration en mode développement (OP-N231)

Décision du porteur du 03/12/2026.

- **Statut** : Acceptée, 3 décembre 2026. Écart de sécurité nommé (règle 3). Un faux gardé : il refuse de démarrer en
  production (règle 2).
- **Contexte.** Keycloak 26 de démonstration (`tools/keycloak`) tourne en mode développement : HTTP local, base H2,
  secrets publics.
- **Décision.** Le garder pour la démonstration ; l'API et le back-office refusent ces réglages en configuration de
  production (garde de production testée, `apps/back-office/test/server/config/config.test.ts`).
- **Risque.** Identités du personnel sans TLS, sans base durable ni sauvegarde, avec des secrets connus de tous : toute
  mise en production avec ce serveur donnerait un accès administrateur à n'importe qui.
- **Raison.** Le serveur d'identité de production dépend de l'hébergement (OP-N11), pas encore choisi.
- **Mission qui le lève.** Mise en production du serveur d'identité, avec l'hébergement. **Condition de levée.** TLS,
  base durable, sauvegarde, comptes et secrets propres à la production. **Bloque la production : oui.**
- **Test qui épingle la limite.** `apps/back-office/test/server/config/config.test.ts` (refus des réglages de
  démonstration en production).
- **Fichiers à faire relire par une personne** (règle 4) : `tools/keycloak/*`, `src/server/config.ts`.
- **Références.** OP-N231, OP-N11, ADR-78.

## ADR-312 — Back-office : limites de la connexion et de la session (OP-N232)

Décision du porteur du 03/12/2026, limites relevées à la relecture de WP03 et consignées par WP09.

- **Statut** : Acceptée, 3 décembre 2026. Écarts de sécurité nommés (règle 3). **Partiellement levée** par ADR-317
  (4 décembre 2026, mission 14b) : points 1 et 2 levés ; points 3, 4 et 5 restent ouverts, inchangés.
- **Contexte.** Connexion OIDC du personnel par code d'autorisation et PKCE, session côté serveur, cookie
  `__Host-bo_sid` `HttpOnly`.
- **Décision et risque**, limite par limite.
  1. **[LEVÉ par ADR-317 : durée absolue de 12 h, `test/server/session/pg-store.test.ts` « durée absolue : fermée 12 h + 1 s
     après la connexion malgré une activité continue » ; texte d'origine conservé]** **Pas de durée absolue de session** : inactivité 30 min plus jeton de rafraîchissement Keycloak de 8 h. Une
     session active reste ouverte tant que le jeton se rafraîchit ; un cookie volé dure aussi longtemps.
     Test : `test/server/session/store.test.ts` (« expire par inactivité », 30 min) et
     `test/server/config/config.test.ts` (défaut 30).
  2. **[LEVÉ par ADR-317 : 20 par adresse, sans éviction, `test/server/auth/pending-login.test.ts` « 21 put simultanés d'une
     adresse : exactement 20 acceptés, sans éviction » ; texte d'origine conservé]** **Connexions en cours plafonnées à 1000, éviction de la plus ancienne** : un flot de `/login` anonymes peut annuler
     des connexions légitimes (déni de service léger). Test : `test/server/auth/pending-login.test.ts` (plafond 1000,
     ajouté le 03/12/2026).
  3. **[LEVÉ le 06/12/2026 : la déconnexion n'envoie plus d'`id_token_hint` ; `client_id` et l'adresse de retour
     enregistrée, Keycloak demande une confirmation. Correctif d'un défaut (la redirection 303 vers Keycloak était bloquée
     par la CSP `form-action 'self'` : déconnexion sans effet dans Chrome), décision du porteur : page de relais
     (`logoutRelayPage`) sans jeton. Test : `flow.test.ts` « déconnexion : aucun jeton dans les en-têtes, le corps ni
     les cookies » ; texte d'origine conservé]** **`id_token_hint` dans l'URL de redirection de déconnexion** (navigateur, journaux de Keycloak), comme le prévoit
     `contracts/session.md` ; seul cet endroit en porte un jeton. Test : `test/server/auth/flow.test.ts` (« déconnexion :
     seul le Location porte l'id_token… », ajouté le 03/12/2026 ; « aucun jeton dans la réponse » à la connexion).
  4. **URL de retour Keycloak dans le journal de `next dev`** (code d'autorisation et `state`) en développement
     seulement ; code à usage unique lié au PKCE ; `next start` ne l'écrit pas. Pas de test (comportement du framework).
  5. **Safari refuse le cookie `Secure` en `http://localhost`** : démonstration sur Google Chrome. Test : `flow.test.ts`
     (cookie `Secure`, `HttpOnly`, `Lax`).
- **Raison.** Délai du 04/12/2026 ; durée absolue et plafond par adresse demandent des décisions de produit.
- **Mission qui le lève.** Points 1 et 2 : levés par le second lot du back-office (ADR-317). Points 3, 4 et 5 : restent
  ouverts. **Condition de levée (points restants).** `id_token_hint` à revoir avec le serveur d'identité de production
  (ADR-311) ; point 4 : comportement de `next dev`, sans levée prévue ; point 5 : démonstration sur Chrome, sans levée
  prévue. Bloque la production : à soumettre au porteur.
- **Fichiers à faire relire par une personne** (règle 4) : `src/server/session/store.ts`,
  `src/server/auth/pending-login.ts`, `src/app/auth/logout/route.ts`, `src/app/auth/callback/route.ts`.
- **Références.** OP-N230, OP-N231, OP-N232, `contracts/session.md`.

## ADR-313 — Plateforme émettrice et détentrice des fonds, conversion explicite en UV, dette du guichet, versement unique au prestataire

- **Statut** : Acceptée, 3 décembre 2026 (mission J, décisions du porteur du 02/12/2026 au specify et du 03/12/2026 au
  plan, `kitty-specs/conversion-uv-01M8VE70/plan.md`). **Remplace ADR-294** (deux détenteurs et compensation).
  **Modifie ADR-70** (point 1 : comptes marchands au nom de la plateforme) et **ADR-298** (points 3 et 4 : plus de
  compensation entre détenteurs ni de position par détenteur pour un grand livre `PLATFORM`). La SPEC 2.0 cible est
  mise à jour en conséquence.
- **Contexte.** Le porteur veut que tout l'argent des festivaliers arrive sur un compte de la plateforme, qui l'échange
  contre des UV par une écriture explicite, pour un seul émetteur au-dessus de tous les prestataires. Le nom « UV » ne
  change pas la qualification juridique : celle-ci dépend des règles du réseau limité (§6.5, ADR-48) et de l'avis du
  juriste (OP-B3).
- **Décision.**
  1. **Modèle par grand livre.** `ledger.funds_model` vaut `PLATFORM` pour tout grand livre d'événement ouvert après la
     migration 0106 et `LEGACY` pour les autres, qui ne changent pas (pas de remise à zéro).
  2. **Émetteur et détenteur.** En `PLATFORM`, la partie `PLATFORM` est l'émetteur et la titulaire de `A-BANQUE` et
     `A-PSP-*`. Les comptes marchands des PSP sont au nom de la plateforme.
  3. **Conversion.** Chaque achat d'UV (`TOPUP`, `TOPUP_CASH`) écrit, dans une transaction, l'argent reçu vers le compte
     de passage `C-CONVERSION`, puis `C-CONVERSION` vers `L-WAL-P`, au taux fixe 1 UV = 1 FCFA (base XOF, ADR-275). Une
     garde de fin de transaction refuse un `C-CONVERSION` non soldé et, en `PLATFORM`, toute UV d'achat émise sans
     conversion.
  4. **Dette du guichet.** `A-CAISSE-<série>` et `A-TRANSIT` sont au nom du détenteur du guichet (`event.funds_holder`) :
     leur solde est sa dette envers la plateforme, arrêtée à la fermeture de caisse (`CASH_CLOSE`), soldée par le dépôt
     (`CASH_DEPOSIT`). Le passage en `SETTLING` est refusé tant qu'elle n'est pas soldée (condition `DESK_DEBT_OPEN`,
     `CL019`).
  5. **Dette non versée.** Après un délai fixé par la plateforme (15 jours après la fin de l'événement, défaut
     provisoire), deux personnes de la plateforme la passent en créance sur le prestataire (`DESK_DEBT_TO_OPERATOR`,
     débit `L-OPE-PERTES`), retenue sur son versement ; un reste éventuel demeure une créance ouverte. Aucune dette
     n'est effacée.
  6. **Versement unique.** En `PLATFORM`, les droits des commerçants, de l'organisateur et du prestataire forment un
     seul versement au prestataire par événement, justifié ligne par ligne ; la redevance de la plateforme reste à part.
     Le prestataire paie ses organisateurs et commerçants hors du système. Calendrier, validation et blocage : ceux
     d'aujourd'hui, repris par la mission F.
  7. **Contrat.** À la création d'un événement, `funds_holder` désigne le détenteur du guichet ; `issuer` est retiré
     (ADR-307).
- **Risques.** Concentration des fonds (écart accepté, **OP-N236**) ; prestataire redevenu intermédiaire qui détient
  l'argent de ses commerçants (question au juriste) ; dette d'un guichet jamais versée (point 5, sans perte pour la
  plateforme).
- **Conséquences.** Mission C : `TOPUP_OTHER` suit le même modèle de dette (comptes « Autre » au nom du détenteur du
  guichet). Mission F : versement unique au prestataire, plus de compensation entre détenteurs. Mission H : le
  portefeuille de l'app a le même émetteur. Production fermée par OP-B3.
- **Alternatives écartées.** Chaque prestataire émetteur (specify, Q1) ; guichet sans encaissement hors plateforme
  (Q2) ; paiement direct de chaque bénéficiaire par la plateforme (Q3) ; grand livre propre à la plateforme avec
  écritures entre grands livres (plan, Q1) ; deux transactions liées (Q2) ; règlement bloqué sans limite ou perte pour
  la plateforme (Q5) ; compte cantonné exigé dès la mission (Q4) ; remise à zéro des bases (Q7).
- **Références.** SPEC 2.0 §5, §6.5, §8.5, §11 ; ADR-48, ADR-70, ADR-275, ADR-294, ADR-298, ADR-302, ADR-307 ;
  OP-B3, OP-N236.

### ADR-313 : précisions de la réalisation (WP10, 4 décembre 2026)

Ce qui a été livré, contrôlé contre le code des lanes. Où une précision diffère du plan, elle prime
sur `plan.md` ; `interfaces.md` a été corrigé en conséquence.

- **Migrations.** Trois migrations de base, plus une : `0106` (modèle), `0107` (garde, type, action,
  condition), `0108` (vues, versement unique), `0109` (ADR-314). Droits : `post-roles.sql`, jamais
  dans une migration (E2).
- **E1 et E7 : `funds_model`.** La colonne vaut `LEGACY` par défaut, sur `event` et sur `ledger` ;
  `open_event_ledger` recopie celle de l'événement. L'API de création d'événement pose toujours
  `PLATFORM` et n'accepte pas le champ ; aucune route ne permet `LEGACY`. Le déclencheur
  `event_funds_model_frozen` interdit tout changement après l'ouverture du grand livre. Les jeux de
  test qui insèrent un grand livre à la main restent `LEGACY`.
- **E3 : réglage du délai.** `desk_debt_writeoff_delay_days` (défaut 15, provisoire, §17.2) est une
  clé de `edge_platform_setting`.
- **E4 : scénario de référence.** Inchangé (`LEGACY`) ; la couverture est prouvée sur des scénarios
  `PLATFORM` (pgTAP `tests_platform_views_payout.sql`, Jest
  `apps/api/test/integration/platform-conversion/`).
- **E5 : renforcement (configurations PSP).** En `PLATFORM`, une configuration PSP a pour titulaire
  la plateforme ; un `OPERATOR_ADMIN` ou un `ORGANIZER_ADMIN` ne peut pas en créer une à ce
  titulaire (403, aucune ligne écrite), ni demander son activation ; seule la décision d'un
  `PLATFORM_ADMIN` l'active. Limite : aucune route ne permet à un `PLATFORM_ADMIN` de la créer
  (ADR-315, OP-N237).
- **E6 : passerelle V2.** `edge_counter_op` n'est pas adaptée ; en `PLATFORM`, sa recharge est
  refusée par la garde (refus fermé, chemin déjà hors service, OP-N223). La colonne `funds_model`
  n'est pas répliquée par `edge_ref_event` (OP-N243).
- **Garde de conversion : quatre contrôles, pas trois.** Le plan en prévoyait trois ; la réalisation
  en ajoute un (**renforcement**, WP02) : garde 4, en `PLATFORM`, un `TOPUP` ou `TOPUP_CASH` doit
  faire entrer l'argent converti par un **débit d'un compte `ASSET` de la même transaction**
  (`CL001`, `UV sans argent reçu`). Sans elle, une transaction « `C-CONVERSION` → portefeuille »
  seule, équilibrée par un compte de droits, émettrait des UV sans argent. Les gardes 1 à 3
  (`C-CONVERSION` soldé, UV créditées = débits de `C-CONVERSION`, type interdit sur `C-CONVERSION`)
  se lisent sur les lignes de la transaction ; la garde 3 n'ajoute aucune requête.
- **`C-CONVERSION` non soldé : `CL007`, pas `CL001`.** Le contrôle de solde non négatif par compte
  (antérieur à la garde) refuse un `C-CONVERSION` débiteur ou créditeur net : le code réel est
  `CL007`. `interfaces.md` §1.4 annonçait `CL001` : corrigé. Refus plus tôt, même effet ; test
  `topup-conversion.spec.ts` (code `CL007`).
- **Versement unique : retenue (P3).** En `PLATFORM`, le montant du versement au prestataire est la
  **somme signée** des droits nets des parties autres que la plateforme (commerçants, organisateur,
  prestataire), créance restante comprise ; refusé (`CL055`) si elle est nulle ou négative. Les
  lignes de `PAYOUT_INITIATED` soldent **tous** ces droits, positifs (débit) et négatifs (crédit),
  contre `L-VERS-ENCOURS`. Une créance sur le prestataire (point 5 de la décision) est donc
  **retenue** sur son versement, et la plateforme ne verse jamais les droits des commerçants en
  laissant la créance de côté. Ces lignes sont construites en SQL par `create_payout_batch` (0108),
  seul chemin de production ; le constructeur serveur `buildPayoutInitiated` (registre) refuse les
  montants négatifs. `interfaces.md` §1.6 disait « droits nets positifs » : corrigé.
- **Bénéficiaire `LEGAL`.** En `PLATFORM`, la base admet les bénéficiaires `OPERATOR`, `PLATFORM`
  **et `LEGAL`** (casse due au compte légal, `L-LEGAL-CASSE`). `LEGAL` n'est pas exprimable côté
  serveur (`PAYEE_KINDS`), avant comme après J : le versement légal ne passe que par le chemin de la
  base. `interfaces.md` §1.6 corrigé.
- **Passage en créance.** `DESK_DEBT_TO_OPERATOR` : source `BACKOFFICE`, deux personnes, ouvert
  après `ends_at` plus le délai (`CL019` avant, avec la date) ; le serveur exige que le demandeur et
  le valideur soient tous deux `PLATFORM_ADMIN`. Les lignes ne sont imposées que par le constructeur
  (la base exige seulement la source, le modèle et le délai) : test unitaire exact des lignes.
  Montant : `outstanding` de la vue `desk_debt` au moment de l'exécution.
- **Couverture : choix de transaction.** `check_issuance_coverage` ouvre l'anomalie
  `ISSUANCE_COVERAGE_GAP` (une par grand livre et par jour). Avant `SETTLING`, le serveur refuse le
  passage (409 `CLOSING_CONDITION_NOT_MET`) **sans annuler l'anomalie** : le refus est validé avec
  elle (`CommittedProblem`), puis rejoué à l'identique.
- **Lectures de la plateforme.** `/platform/cash-position` et `/platform/issuance-coverage`
  parcourent les prestataires actifs et lisent les vues dans la transaction cloisonnée de chacun
  (droits existants de `cashless_app`), puis agrègent côté serveur : aucun droit nouveau, aucune RLS
  contournée. La première renvoie 409 s'il y a plusieurs devises (OP-N238).
- **`ADJUSTMENT` à deux personnes.** Un `ADJUSTMENT` de source `BACKOFFICE` peut créditer des UV
  sans conversion (comportement antérieur, non élargi par J) ; la vue `issuance_coverage` l'expose
  dans `credited_other`, qui n'entre pas dans l'écart (OP-N242).
- **Retrait du contrat.** `issuer` est retiré de `EventCreate`, `EventUpdate` et `Event`
  (`admitted_removals`, `decision: ADR-313`) ; `Event.funds_model` est facultatif dans les types
  générés (l'outil refuse l'ajout d'un champ obligatoire) mais toujours émis par le serveur.
- **Écarts de sécurité ouverts après J** : OP-N236 (accepté, plan), OP-N237 (ADR-315, accepté le
  04/12/2026). Aucun autre. Renforcements : garde 4, E5, refus fermé de
  `desk_debt_writeoff_open_at`.
- **Fichiers à faire relire par une personne** (règle 4) : `0106` à `0109`, `post-roles.sql` (droits
  des vues et fonctions), `0108` (`create_payout_batch`), la pose de la configuration PSP de
  démonstration (`tools/demo-data/seed-platform-demo.ts`).

## ADR-314 — `desk_debt_writeoff_open_at` en `SECURITY DEFINER` étroit (migration 0109)

- **Statut** : Acceptée, 4 décembre 2026 (mission J, lot WP06, décision du porteur). Complète
  ADR-313 (point 5).
- **Contexte.** La fonction de `0107` calcule la date d'ouverture du passage en créance (`ends_at` +
  délai). Elle était `SECURITY INVOKER` et lisait `edge_platform_setting`, table fermée au rôle
  applicatif (`post-roles.sql`, §9b) : `getDeskDebt` et la demande de passage en créance échouaient
  en production (42501), sans que les tests, qui tournent avec le propriétaire, le voient.
- **Décision.** Migration `0109` : même signature, même retour, mêmes `STABLE` et `search_path`
  (`public, pg_temp`), même logique ; changent `SECURITY DEFINER` et
  `assert_tenant(tenant_of_ledger(p_ledger))` en tête de corps (le grand livre doit être celui du
  prestataire de la session, sinon `P0002 Objet introuvable`). La fonction ne lit que le réglage
  `desk_debt_writeoff_delay_days` et la date de fin de l'événement du grand livre. Sans date de fin
  ou sans réglage : `infinity` (refus fermé). `REVOKE ALL … FROM PUBLIC` ; `GRANT EXECUTE` à
  `cashless_app` dans `post-roles.sql` (aucune migration ne nomme de rôle).
- **Risque.** Un droit d'exécution de plus, en `DEFINER`. Il est étroit : une seule date en lecture,
  aucune écriture, cloisonnement par `assert_tenant` ; elle ne peut pas servir à lire le réglage
  d'un autre prestataire ni un autre réglage. Le risque d'une fonction `DEFINER` qui lit une table
  fermée est l'élargissement ultérieur de son corps.
- **Raison.** Les autres issues élargissaient davantage : ouvrir `edge_platform_setting` en lecture
  à `cashless_app` (tous les réglages de la plateforme visibles) ou copier le délai dans une table
  lisible (deux sources).
- **Tests.** `packages/ledger-sql/tests/tests_desk_debt_open_at.sql` (date calculée ; `infinity`
  sans fin ou sans réglage ; grand livre inconnu ou étranger refusé par `assert_tenant` ; `SECURITY
  DEFINER` ; exécution refusée à `PUBLIC` et à `cashless_platform`, accordée à `cashless_app`) ;
  `tests_execute_grants.sql` (la fonction est dans la liste des droits attendus) ;
  `tests_conversion_guard.sql` (grand livre inconnu : `P0002` au lieu de `infinity`, toujours un
  refus). Ils échouent si le droit s'élargit.
- **Mission qui le lève.** Aucune : la fonction reste telle quelle. **Condition de réexamen** : tout
  ajout de lecture à son corps repasse par une relecture humaine.
- **Fichier à faire relire par une personne** (règle 4) : `0109_desk_debt_open_at_definer.sql`, et
  la ligne de `post-roles.sql` qui accorde l'exécution.
- **Références.** ADR-313, mission J (WP06).

## ADR-315 — Accès HTTP d'un `PLATFORM_ADMIN` aux prestataires : reporté

- **Statut** : Acceptée, 4 décembre 2026 (mission J, décision du porteur au lot WP06). Écart
  consigné (règle 3) : OP-N237. Ne change pas ADR-313.
- **Contexte.** Les routes `/ledgers/{id}/…` et les décisions de `/approval-requests` s'exécutent
  dans la transaction cloisonnée d'un prestataire ; `IdentityTenantContext` n'admet un
  `PLATFORM_ADMIN` que sur `/operators/{operator_id}/…` et sur les routes de plateforme. Un
  `PLATFORM_ADMIN` n'a donc aucun prestataire de transaction sur ces routes et reçoit 403, bien que
  le contrat l'annonce. Quatre conséquences en J : (1) la demande de passage en créance
  (`requestDeskDebtWriteoff`) n'est pas atteignable par HTTP ; (2) `getOperatorPayoutJustification`
  répond 403 à un `PLATFORM_ADMIN` malgré le contrat (plus strict que le contrat) ; (3) aucune
  configuration PSP au titulaire plateforme n'est créable par l'API (la route est réservée à
  `OPERATOR_ADMIN`) ; (4) la démo la pose avec le rôle propriétaire de la base.
- **Décision.** Ne pas élargir l'accès en J. Le passage en créance est prouvé par les services
  (`DeskDebtWriteoffActions`, `ApprovalService`, registre et base réels) ; le 403 HTTP est figé par
  un test, pour qu'il ne change pas sans décision.
- **Risque.** Une dette de guichet non versée ne peut pas être passée en créance sur le prestataire
  par l'API : elle reste une dette ouverte, sans perte pour la plateforme, mais sans moyen de la
  solder en production. Aucune configuration PSP plateforme n'est posable par l'API : aucune
  recharge PSP sur un événement `PLATFORM` sans pose manuelle. Ce n'est pas un droit plus large :
  c'est un droit prévu et non servi. La démonstration pose la configuration hors API, en
  développement seulement (règle 2 : le script refuse `NODE_ENV=production` et les bases hors
  `seed-guard.ts`).
- **Raison.** Donner à la plateforme un accès aux transactions des prestataires est une décision de
  droits qui dépasse J (qui voit quoi, journal d'audit, cloisonnement) ; délai du 04/12/2026.
- **Mission qui le lève.** Une mission d'accès de la plateforme aux prestataires (à créer ;
  PROMPTS-A-ENVOYER.md : entrée « Mission P »), qui sert aussi la mission F pour
  `getOperatorPayoutJustification`. **Condition de levée** : un `PLATFORM_ADMIN` atteint par HTTP
  les routes citées avec un prestataire de transaction explicite et journalisé ; la création d'une
  configuration PSP au titulaire plateforme par un `PLATFORM_ADMIN` ; les tests de 403 deviennent
  des tests d'accès. Bloque l'exploitation du modèle `PLATFORM` en production (avec OP-B3).
- **Tests qui échouent si la limite s'élargit.** `desk-debt.spec.ts` (« limite connue : un
  PLATFORM_ADMIN sans prestataire reçoit 403 par HTTP (droit non élargi) ») ;
  `operator-payout.spec.ts` (cas `PLATFORM_ADMIN` (403)) ; `platform-reads.spec.ts` (création et
  activation d'une configuration plateforme : 403 pour les rôles de prestataire).
- **Références.** ADR-313, ADR-314, OP-N237, OP-N244.

## ADR-316 — Couverture de l'émission conforme à la spec (migration 0110)

- **Statut** : Acceptée, 4 décembre 2026 (mission J, revue post-fusion ; correction demandée par le
  porteur le 04/12/2026). Complète ADR-313. Lève OP-N242. Renforcement de la sécurité (règle 1 :
  fait, puis consigné).
- **Contexte.** La revue post-fusion de J a relevé deux écarts non consignés à FR-008 et à US5. (I1)
  La vue `issuance_coverage` calculait `gap = converted − issued`, où `issued` ne compte que les
  crédits des achats d'UV : le contrôle ne suivait pas la formule de la spec (« UV en circulation =
  argent converti − UV dépensées − casse »), et un crédit de portefeuille d'un autre type
  (`credited_other`) restait hors de l'écart. (I2) La garde de conversion (garde 2) ne portait que
  sur `TOPUP` et `TOPUP_CASH` : un `ADJUSTMENT` à deux personnes pouvait créditer des UV sans argent,
  et rien en base ne bornait une contre-passation à ce que l'original avait débité.
- **Décision.** Migration `0110_issuance_coverage_spec.sql` :
  1. `post_transaction`, garde 5 (grands livres `PLATFORM`) : hors `TOPUP` et `TOPUP_CASH`, une
     écriture ne crédite pas net les portefeuilles payés (`CL001`, « UV sans conversion ») ; un
     transfert entre portefeuilles (net nul) et un débit restent permis. Une `REVERSAL` ne rend que
     ce que l'original a débité (net cumulé de l'original et de sa contre-passation borné ; `CL001`,
     « contre-passation au-delà de l'original »). La caution rendue sur le solde (`DEPOSIT_REFUNDED`, mode
     `FROM_BALANCE`) reste permise, bornée par la caution prélevée sur le même portefeuille : une
     caution payée en argent hors solde ne peut pas revenir en UV (`CL001`).
  2. `issuance_coverage` : `gap = converted − wallets_paid − spent − breakage − other_out`, la formule
     de la spec, identique à `converted − issued − credited_other`. Les mouvements sont regroupés par
     écriture d'origine (une contre-passation est rangée avec ce qu'elle annule). Colonnes ajoutées à
     la fin : `spent`, `breakage`, `other_out` ; `credited_other` devient le crédit net par écriture
     d'origine et entre dans l'écart. Droits inchangés.
- **Risque résiduel.** Un débit manquant (une vente qui ne débite pas le portefeuille) reste
  invisible à tout contrôle interne d'un grand livre en partie double : il relève des contrôles de
  l'API et des terminaux, pas de cette vue. Une écriture insérée hors `post_transaction` par le
  propriétaire de la base n'est pas refusée, mais elle est vue par l'écart.
- **Tests qui échouent si la limite s'élargit.** `tests_platform_views_payout.sql` : `ADJUSTMENT` qui
  crédite un portefeuille refusé (`CL001`) ; débit par ajustement permis ; contre-passation d'une
  vente au-delà de l'original refusée, contre-passation exacte acceptée ; formule de la spec nulle à
  chaque étape ; caution prise sur le solde puis rendue : permise ; caution payée en argent rendue
  en UV : refusée ; un crédit hors achat inséré hors `post_transaction` entre dans l'écart
  (`gap = −1100`, identité `converted − issued − credited_other`).
- **Fichier à faire relire par une personne** (règle 4, invariant d'émission) :
  `packages/ledger-sql/migrations/0110_issuance_coverage_spec.sql`.
- **Références.** ADR-313, FR-008, US5, OP-N242 (levé).

## ADR-317 — Back-office : sessions en base chiffrées, authentification récente, plafond par adresse, CSP à nonce

Décision du porteur du 04/12/2026 (second lot du back-office, mission 14b `back-office-ecritures-01M90MS5` ; magasin en
base : décision `01M90QNNDJ1AVH3Q8KJVSPC990`). Décrite d'après le code approuvé de WP01 à WP04 (lanes a à d).

- **Statut** : Acceptée, 4 décembre 2026. Lève ADR-310, lève les points 1 et 2 d'ADR-312. Écarts de sécurité nommés
  (règle 3) pour les risques restants ci-dessous : OP-N246.
- **Contexte.** ADR-310 et ADR-312 avaient accepté des sessions en mémoire d'une seule instance, sans durée absolue, avec un
  plafond de 1000 connexions en cours à éviction. Le second lot remplace ces limites.
- **Décision**, élément par élément (chemins sous `apps/back-office/`).
  1. **Sessions en base.** Base `cashless_bo`, rôle `cashless_bo_app`, droits `SELECT/INSERT/UPDATE/DELETE` sur les seules
     tables `staff_session` et `pending_login` (`db/grants.sql`, rejoué après les migrations ; aucune migration ne nomme de
     rôle). Magasin `src/server/session/pg-store.ts`, pool `pool.ts` (10 connexions, `statement_timeout` 5 s).
     Risque restant : l'application détient un accès en écriture à ces deux tables ; l'URL de la base est dans la
     configuration du processus. Tests : `test/server/session/pg-store.test.ts` (« le rôle de l'application ne peut ni
     créer, ni supprimer, ni lire hors de ses tables » ; « crée, relit par un second magasin sur le même pool
     (redémarrage simulé, NFR-006) ») ; `describe('migrations des sessions')` (« aucune migration ne nomme de rôle ni de
     droit »).
  2. **Jetons chiffrés.** AES-256-GCM (`src/server/session/crypto.ts`), IV de 12 octets tiré à chaque écriture, identifiant
     de session haché en SHA-256 (clé de ligne et données associées : un blob recollé sur une autre ligne est refusé).
     Clés `BO_SESSION_KEYS` (`k1:<base64 32 octets>[,k2:…]`, la première chiffre, les autres déchiffrent : rotation).
     Risque restant : **la clé est dans la configuration du processus** ; qui compromet le serveur lit les jetons des
     sessions vivantes (la base seule ne suffit pas). Les jetons sont rafraîchis par le serveur à chaque appel de l'API
     (la ligne est réécrite). Tests : `test/server/session/pg-store.test.ts` (« jetons et identifiant absents en clair en
     base » ; « un blob recollé sur une autre ligne est refusé et la ligne supprimée » ; « rotation : k1 chiffre, k2
     ajoutée en tête, ancienne session relisible, nouvelle sous k2 ») ; `test/server/session/crypto.test.ts` (« format
     iv(12) | tag(16) | chiffré ; aucun jeton en clair ; IV différent à chaque écriture » ; « un blob recollé sur une autre
     session (autre AAD) est refusé »).
  3. **Durée de session.** Absolue 12 h après la connexion, même active (`SESSION_ABSOLUTE_HOURS`, non configurable) ;
     inactivité 30 min (réglable de 5 à 240). Test : `pg-store.test.ts` (« durée absolue : fermée 12 h + 1 s après la
     connexion malgré une activité continue » ; « inactivité : fermée et supprimée dans le même appel ») ;
     `config.test.ts` (« la durée absolue et le délai de réauthentification ne sont pas configurables »).
  4. **Authentification récente (NFR-003).** Toute écriture relayée exige `auth_time` de moins de 5 min (300 s, tolérance
     de 60 s vers le futur) : sinon `401 REAUTH_REQUIRED` sans appel à l'API ; l'absence d'`auth_time` n'est jamais une
     acceptation. La réauthentification passe par `prompt=login` et `max_age=300`, exige le même `sub` (sinon la session
     est supprimée) et un `auth_time` présent et récent ; `createdAt` ne bouge pas. L'écriture reprend avec la **même clé
     d'idempotence**. Risque restant : la fenêtre de réauthentification s'ouvre par `window.open` (bloquée : bouton de
     reprise) et son retour passe par un `postMessage` de même origine sans donnée ; `reauth/done` n'émet son script
     qu'avec un nonce valide en production. Tests : `test/server/bff/write-guard.test.ts` (« 299 s : acceptée ; 300 s :
     acceptée ; 301 s : REAUTH_REQUIRED » ; « auth_time absent, non numérique ou dans le futur lointain : refus, jamais
     acceptation ») ; `test/server/bff/route-write.test.ts` (« authTime à 301 s : 401 REAUTH_REQUIRED, API non appelée,
     corps non lu » ; « réauthentification avant clé… ») ; `test/server/auth/reauth-flow.test.ts` (« redirige avec
     prompt=login, max_age=300, PKCE S256, state et nonce » ; « auth_time absent n'est jamais remplacé par « maintenant »
     en réauthentification… » ; « autre sub : session supprimée… » ; « sans x-nonce hors production : script sans nonce ;
     en production : aucun script ») ; `test/ui/socle/use-write.test.tsx` (« une clé par action, créée au montage et
     gardée pour tous les essais » ; « message d'une autre origine ou d'un autre type : ignoré »).
  5. **Plafond de connexions en cours.** 20 par adresse, **sans éviction** (la 21e reçoit `429` avec `Retry-After`), 10 000
     au total (au-delà : refus), 10 min de validité, verrou consultatif en base. L'adresse vient de `X-Forwarded-For`
     (n-ième élément depuis la droite, `BO_TRUSTED_PROXY_HOPS`) ; **en production, démarrage refusé si
     `BO_TRUSTED_PROXY_HOPS` vaut 0 ou manque, et `x-real-ip` n'est jamais cru** (décision du porteur du 04/12/2026,
     règle 1 : `x-real-ip` est forgeable sans proxy de tête ; le back-office se déploie derrière un proxy ou un
     équilibreur qui pose `X-Forwarded-For`). Risques restants : l'adresse de confiance dépend du bon réglage du proxy
     (un nombre de sauts trop grand ou un proxy qui ne réécrit pas l'en-tête rend l'adresse forgeable) ; un flot venu de
     nombreuses adresses (ou d'adresses `unknown`, qui comptent comme une seule) peut atteindre le plafond global de
     10 000 et refuser les connexions pendant 10 min (déni de service léger, sans éviction des connexions légitimes) ;
     le cookie `__Host-bo_login` porte le `state` (clé de `take`), non un identifiant distinct : divergence acceptée avec
     le plan. Tests : `test/server/auth/pending-login.test.ts` (« constantes : 20 par adresse, 10 min, 10 000 au total » ;
     « la 21e est refusée, les 20 premières restent intactes, une autre adresse passe » ; « plafond global de sécurité :
     au-delà, refus » ; « 21 put simultanés d'une adresse : exactement 20 acceptés, sans éviction ») ;
     `test/server/auth/client-ip.test.ts` (« hops = 0 : X-Forwarded-For forgé ignoré, adresse de x-real-ip » ; « x-real-ip
     n'est jamais cru : hops = 0 ou X-Forwarded-For absent ou trop court ») ; `test/server/config/config.test.ts`
     (« production : BO_TRUSTED_PROXY_HOPS absent, vide ou 0 refusé (proxy de tête obligatoire) » ; « hops 1 à 5 acceptés
     en production, 0 à 5 hors production ») ; `test/server/auth/reauth-flow.test.ts` (« 21e /login d'une adresse : 429 +
     Retry-After 600… » ; « BO_TRUSTED_PROXY_HOPS=0 : X-Forwarded-For forgé ne contourne pas le plafond »).
  6. **CSP à nonce.** `src/middleware.ts` pose sur chaque requête (sauf `_next/static`, `_next/image`, `favicon.ico`) un
     nonce de 128 bits et la politique du contrat (`src/server/security/csp.ts`) ; `x-nonce` et CSP forgés par le client
     sont écrasés ; `unsafe-eval` **seulement hors production** ; aucun `unsafe-inline` dans `script-src`. Risque restant :
     `unsafe-eval` présent en développement et en test ; `style-src` à nonce ; l'absence d'erreur CSP dans un navigateur
     réel reste à prouver par le parcours Playwright de WP12. Tests : `test/server/security/csp.test.ts` (« production :
     exactement la politique du contrat, sans unsafe-eval » ; « développement et test : unsafe-eval ajouté à script-src,
     rien d autre » ; « aucun unsafe-inline dans script-src, frame-ancestors 'none' présent ») ;
     `test/server/security/middleware.test.ts` (« nonce différent à deux requêtes consécutives, présent dans la réponse » ;
     « un x-nonce ou une CSP forgés par le client sont écrasés » ; « le matcher exclut exactement _next/static,
     _next/image et favicon.ico »).
  7. **Aucun faux en production (règle 2).** Démarrage refusé en production avec le magasin en mémoire, avec une clé `k0`
     (démonstration), avec `BO_TRUSTED_PROXY_HOPS` à 0, avec le secret de démonstration, des URL non https ou de test, ou une
     variable `BO_TEST_*`. Tests : `config.test.ts` (« memory admis hors production sans base ni clé, refusé en
     production » ; « production : clé de démonstration k0 refusée (admise en développement) » ; « refuse : %s » (cas « sans clé » et
     « sans URL de base »)) ; `test/server/config/instrumentation.test.ts` (« refuse de démarrer en production avec
     une variable BO_TEST_* »).
- **Réserve connue, antérieure au lot — LEVÉE le 04/12/2026** (lecture en flux bornée, `readBounded` ; test « JSON : flux
  sans fin ni Content-Length… » de `route-write.test.ts`, mutation vérifiée ; OP-N246 point 5). Texte d'origine : `readJsonBody` (`src/server/bff/validate.ts`) lit tout le corps
  (`request.text()`) avant de mesurer sa taille quand `Content-Length` est absent ou faux ; seule la limite de 16 Kio est
  appliquée après lecture. Le CSV, lui, est lu en flux avec borne dure. Risque : consommation de mémoire par un corps
  volumineux sans `Content-Length` (membre du personnel authentifié, derrière la session et la garde d'écriture).
  Aucun test n'épingle le cas sans `Content-Length` pour le JSON (le test « JSON de 16 Kio accepté, 16 Kio + 1 refusé sans
  appel » couvre le corps déclaré). À durcir en flux, comme `readCsvBody`.
- **Limite connue de la révocation des identifications (I1/C1, contrat inchangé).** Aucune route du contrat ne liste les
  identifications d'un festivalier : la révocation se fait depuis l'identification créée dans la session ou depuis un
  identifiant saisi, et elle crée une demande à deux personnes (`KYC_REVOCATION`, `202`). Le back-office suit le contrat ;
  l'API reste seule juge (NFR-002).
- **Raison.** Un magasin partagé et durable est nécessaire à toute production à plusieurs instances (condition de levée
  d'ADR-310) ; la durée absolue et le plafond par adresse étaient les décisions de produit attendues d'ADR-312 ; la
  réauthentification récente est exigée par NFR-003. Le chiffrement par `node:crypto` évite toute dépendance nouvelle
  (ADR-78) ; `pg` 8.23.1 est déjà résolu par `apps/api` (`docs/08-pile-logicielle.md` §2).
- **Mission qui le lève (risques restants).** Clé en configuration du processus : service de clés de l'hébergement (mission
  d'hébergement, après OP-N11) ; condition de levée : clé tenue par un KMS, non lisible par le processus. Adresse de
  confiance : déploiement (mission 13, recette V1), condition de levée : topologie du proxy fixée et vérifiée. Corps JSON
  non borné avant lecture : levé le 04/12/2026 par la mission 14b (lecture en flux bornée). Révocation sans liste :
  mission qui ajoute une route de liste au contrat (aucune planifiée). **Bloque la production : oui** pour la clé, le
  proxy et le plafond global de connexions en cours (décision du porteur du 04/12/2026) ; non pour les autres.
- **Fichiers à faire relire par une personne** (règle 4) : `src/server/session/crypto.ts`, `pg-store.ts`, `pool.ts`,
  `db/grants.sql`, `db/migrations/**`, `src/server/config.ts`, `src/server/auth/**` (`client-ip.ts`, `pending-login.ts`,
  `reauth.ts`), `src/app/auth/callback/**`, `src/app/auth/reauth/**`, `src/middleware.ts`, `src/server/security/csp.ts`,
  `src/app/api/bff/**`, `src/server/bff/**`. L'agent qui a écrit le code et ce texte ne vaut pas relecture indépendante.
- **Références.** ADR-310 (levée), ADR-312 (points 1 et 2 levés ; 3, 4 et 5 ouverts), ADR-311, ADR-78, OP-N230 (levé),
  OP-N232 (resserré), OP-N246, NFR-001, NFR-003, NFR-006.

## ADR-318 — Back-office : apparence des maquettes PC v2 (mission 14c)

Mission 14c `back-office-maquettes-v2-01M95XY3` (refonte visuelle du back-office des missions 14 et 14b). Décisions du
porteur du 06/12/2026 pour l'unité affichée (WP01) et les entrées sans route (WP04) ; les autres sont de la mission.

- **Statut** : Acceptée, 6 décembre 2026. **Aucun écart qui affaiblit la sécurité** : aucun droit élargi, aucune garde
  retirée, aucun secret exposé, aucun faux gardé. Les restes (captures, thème non essayé, contradictions
  maquettes/contrat) sont consignés en OP-N247 à OP-N255.
- **Contexte.** Les maquettes PC v2 (`docs/maquettes-backoffice-v2/`) redessinent le back-office. La mission change
  l'apparence seulement : aucune logique d'écriture, garde, session, CSP, relais ni contrat n'est modifié (vérifié à la
  fin : `git diff` vide sur `src/server`, `src/middleware.ts` et `packages/contracts` depuis le commit du plan).
- **Décisions.**
  1. **Maquettes non normatives.** Elles sont sous la règle de priorité de `SPECIFICATION.md` §0.3 : en cas de
     contradiction avec le contrat (`openapi.yaml`, `x-roles`) ou la spécification, le contrat gagne, et la
     contradiction est signalée, pas tranchée en silence (voir `carte-ecrans.md` et OP-N254 et OP-N255).
  2. **Carte des écrans, source unique de la barre.** `src/lib/nav/screen-map.json` (62 écrans des maquettes et 13
     écrans hors maquette `BO-xx`) fait foi pour la barre de navigation par profil ; une route n'appartient qu'à une
     seule entrée ; le test `screen-map.test.ts` en valide le schéma, les opérations et les routes.
  3. **Entrées grisées sans valeur de contrôle (C-005).** Une entrée dont l'écran n'a pas de page, ou dont l'opération
     n'est pas permise, est grisée ou masquée, mais griser n'est pas protéger : l'API reste seule juge. Aucune garde
     n'est retirée ni contournée. Les entrées « partiel » sans route servies par un onglet existant mènent à cet onglet
     quand un événement est choisi (décision du porteur du 06/12/2026) ; sinon elles restent grisées.
  4. **Suffixe FCFA gardé** contre le « F » des maquettes (décision du porteur du 06/12/2026, ADR-275) : l'unité affichée
     ne change pas, seule la présentation change.
  5. **Icônes et polices recopiées, sans dépendance.** Elles sont servies par l'application (aucune origine externe, la
     CSP est inchangée) ; aucune dépendance n'est ajoutée (C-002) : `package.json` ne change que par le script
     `gen:screen-map`. Aucun attribut `style` (CSP) ; couleurs et mesures par jetons seulement, l'or réservé à l'action
     attendue.
  6. **Thème Keycloak limité à l'apparence** (`tools/keycloak/themes/cashless/login/`, `realm-cashless.json`) : aucun
     flux d'authentification, aucune exigence de mot de passe ni durée n'est touché ; il est appliqué au Keycloak
     partagé **par le porteur**, jamais par l'agent. Non essayé pendant les lots (pas de Docker), il l'a été le
     06/12/2026 sur une instance jetable (`verifier-theme.sh` OK, OP-N248).
  7. **Coque « Personnel »** (décision du porteur du 06/12/2026, au plan, DM-01M95YFCQF4GT7HV4JNT206NDE).
     Le profil `STAFF` (rôles `CASHIER` et `PERSONALIZER`, `src/lib/nav/profile.ts`) a sa propre coque et sa
     barre tirée de la carte ; elle n'ouvre aucune opération de plus : les entrées restent celles que la carte
     `x-roles` ouvre au rôle.
- **Conséquences.** Comparaison aux maquettes sur la structure et les composants, pas au pixel (NFR-001) ; captures
  de relecture dans `docs/maquettes-backoffice-v2/captures-14c/` (OP-N247). Lignes de plus de 100 caractères
  (commentaires, chaînes de classes) à reformater à la fusion (OP-N252).
- **Références.** ADR-275, ADR-317 (relais et CSP inchangés), ADR-78 (pile), `SPECIFICATION.md` §0.3, spec de la mission
  (C-001 à C-008, FR-019, NFR-001), `docs/maquettes-backoffice-v2/carte-ecrans.md`.

## ADR-319 — Back-office : écrans du prestataire et de la plateforme (mission 14d)

Mission 14d `back-office-prestataire-plateforme-01M96BW6` : écrans nouveaux sur des opérations **existantes** du
contrat, dans l'apparence de la 14c (ADR-318).

- **Statut** : Acceptée, 6 décembre 2026. **Aucun écart qui affaiblit la sécurité** : aucun droit élargi, aucune garde
  retirée, aucun secret exposé, aucun faux gardé. Les restes sont consignés en OP-N256 à OP-N261.
- **Contexte.** Les profils plateforme (PLT) et prestataire (OPE) n'avaient pas de page pour des opérations déjà au
  contrat (prestataires, organisateurs, contrats, profils de législation, clés des bracelets, trésorerie).
- **Décisions.**
  1. **Relais étendu de 22 opérations, liste fermée** (73 au total), écrites en dur dans les tests. Toute écriture
     reste sous les gardes du relais (session, origine, réauthentification récente, corps borné).
  2. **Entier strict** : `key_index` (clés des bracelets) est déclaré en `intParams` (0 à 65535, sans signe, sans zéro
     initial, sans notation scientifique ni espace) ; toute autre valeur est refusée avant l'appel.
  3. **Règles en lecture** : les profils de législation s'affichent et se versionnent, sans édition libre des règles.
  4. **Créations directes** (prestataire, organisateur, contrat initial, profil) par `useWrite` ; **demandes à deux**
     (nouvelle version de contrat, nouvelle version de profil, clés des bracelets) : réponse `202` affichée par un
     bandeau avec lien vers la demande, sans mise à jour locale de l'objet.
  5. **Carte des écrans** : PLT-02, PLT-03, PLT-05, OPE-02, OPE-04 et OPE-08 sont `servi`, PLT-01 `partiel` ;
     PLT-04, PLT-06, OPE-03 et OPE-05 sont des fenêtres de la fiche parente (aucune route propre : une route
     n'appartient qu'à une seule entrée). Les détails sans entrée (profil, clé) rendent courante l'entrée de leur
     liste. Griser n'est pas protéger : l'API reste seule juge.
  6. **Contrat et dépendances inchangés** (`openapi.yaml`, `package.json`).
- **Conséquences.** Captures de relecture dans `docs/maquettes-backoffice-v2/captures-14d/` (OP-N256) ; fichiers à faire
  relire par une personne (OP-N260) ; défauts de confort et d'accessibilité (OP-N257 à OP-N259).
- **Références.** ADR-318, ADR-317 (relais et CSP), ADR-78 (pile), `kitty-specs/back-office-prestataire-plateforme-01M96BW6/`.

## ADR-320 — Back-office : cycle de l'événement de l'organisateur (mission 14e)

Mission 14e `back-office-cycle-evenement-01M96NC3` : écrans de l'organisateur (création, vue d'ensemble, réglages,
politique hors ligne, clôture) sur des opérations **existantes** du contrat, et libellé « Nom · identifiant abrégé »
dans tout le back-office, dans l'apparence de la 14c (ADR-318).

- **Statut** : Acceptée, 7 décembre 2026. **Aucun écart qui affaiblit la sécurité** : aucun droit élargi, aucune garde
  retirée, aucun secret exposé, aucun faux gardé. Le seul élargissement du relais (méthodes amont `PATCH`/`PUT`, point 2)
  est borné, accepté par le porteur (DM `01M96Q6DP6BM1B8CWQP53D31DD`, 06/12/2026) et à relire (OP-N264). Les restes sont
  consignés en OP-N263 à OP-N270.
- **Contexte.** L'organisateur n'avait pas de page pour créer un événement, le régler, fixer sa politique hors ligne ni
  le clôturer, alors que le contrat porte les opérations ; les identifiants d'objet s'affichaient bruts.
- **Décisions.**
  1. **Relais étendu de 14 opérations, liste fermée** (87 au total), écrites en dur dans les tests ; toute écriture
     reste sous les gardes du relais (session, origine, réauthentification récente, clé d'idempotence, corps borné).
     Le paramètre `step` est validé contre l'énumération `ClosingStep` du contrat.
  2. **`PATCH` et `PUT` par `POST` du navigateur** : le navigateur n'envoie que `POST` au relais ; la propriété
     `upstream` d'une entrée (3 opérations : `updateEvent`, `setEventOfflinePolicy`, `setDeviceOfflinePolicy`) ne sert
     qu'à `api-client.ts`. `route.ts` n'exporte ni `PATCH` ni `PUT` (testé).
  3. **Libellé d'objet** : `ObjectLabel` et `useObjectName`, table fixe `NAME_SOURCES` (une opération de lecture et un
     champ par type), `can(op)` testé avant tout appel, cache de 5 min, échec = identifiant abrégé seul. Les personnes
     viennent de `listUsers` du prestataire, **limitée à 5 pages de 100**, seul `display_name` retenu (jamais e-mail ni
     téléphone). Le profil de législation s'affiche par son code pays (le contrat n'a pas de nom) ; le terminal n'a pas
     de nom au contrat.
  4. **Clôture** : aperçu obligatoire avant toute exécution d'étape ; étapes exécutables seulement en `SETTLING` ;
     `202` (demande à deux) affiché par un bandeau sans valeur appliquée localement.
  5. **Réservé à l'organisateur** : pages **nouvelles** seulement (`events/new`, réglages, hors ligne, clôture), par
     `RequireOperation` et `OrganizerOnly`. La liste et la fiche d'événement restent accessibles aux rôles qui les ont
     (PLT, OPE, ORG, SUP). Griser ou masquer n'est pas protéger : l'API reste seule juge.
  6. **Réglages par rôle** : `updateEvent` n'envoie que les clés d'un seul rôle, `status` jamais ; l'onglet
     synchronisation et terminaux est en lecture seule pour l'organisateur.
  7. **Clé d'idempotence** : dans les écrans de la 14e, nouvelle clé seulement après un refus 4xx définitif (remontage
     du composant porteur de `useWrite`), jamais après `REAUTH_REQUIRED`, une 5xx ni une erreur réseau. Les écrans
     antérieurs gardent le défaut (OP-N267).
  8. **Carte des écrans** : ORG-02 à ORG-05 et ORG-17 sont `servi` ; ORG-20 est un onglet de la page des réglages
     (aucune route propre : une route n'appartient qu'à une seule entrée) ; ORG-04, ORG-05 et ORG-17 sont dans la barre
     du seul organisateur, ORG-01 reste visible des profils actuels. Contrat et dépendances inchangés.
- **Conséquences.** Captures de relecture dans `docs/maquettes-backoffice-v2/captures-14e/` (OP-N263) ; fichiers à faire
  relire par une personne (OP-N264) ; restes d'affichage, de cache et de formulaires (OP-N265 à OP-N270).
- **Références.** ADR-318, ADR-319, ADR-317 (relais et CSP), ADR-78 (pile), `kitty-specs/back-office-cycle-evenement-01M96NC3/`.

**Complément du 7 décembre 2026 (revue post-fusion, constat I-1, renforcement).** La règle « nouvelle clé d'idempotence seulement après un refus 4xx définitif » était écrite de quatre façons dans les écrans de la 14e ; trois d'entre elles produisaient une nouvelle clé sur `409 IDEMPOTENCY_KEY_IN_PROGRESS`, alors que la première requête n'est pas finie et que seule la même clé en rend la réponse (`idempotency.repository.ts`). Un renvoi après perte de réponse pouvait donc repartir comme une demande neuve (pour une étape de clôture, seul l'état côté API l'aurait arrêté). Correction : une seule fonction, `apps/back-office/src/lib/api/refusal.ts` (`isDefinitiveRefusal` : 4xx sauf 401, 408, 425, 429, `IDEMPOTENCY_KEY_IN_PROGRESS` et `REAUTH_REQUIRED`), utilisée par l'assistant de création, les réglages, la politique hors ligne et la clôture ; test `test/ui/api/refusal.test.ts`. À faire relire par une personne avec les fichiers d'OP-N264.

**Complément (OP-N267 levé, même jour).** `useWrite` applique la même règle à tous les formulaires (`77a5eb42a`) : nouvelle clé après un refus définitif, même clé sinon. Limite connue, relevée par la relecture : une route `transient` (ex. `createDeviceEnrollmentCode`) répond à un renvoi de la même clé par `409 CONFLICT_STATE` (`notReplayable`), indiscernable d'un vrai conflit d'état ; `useWrite` y produirait une nouvelle clé alors que l'écriture a eu lieu. Aucun écran n'appelle une telle route aujourd'hui. Condition : la mission qui câblera une route `transient` garde la clé après un `409` sur cet écran (ou n'utilise pas `useWrite`), avec un test.

**Complément (connexion, même jour, signalé par le porteur).** Après la connexion, une page « La connexion a échoué. Recommencez. » s'affichait parfois alors que la session était ouverte : un second retour de Keycloak (deux onglets de connexion, rechargement de la page Keycloak) arrivait avec une connexion en cours déjà consommée (`no_pending_login`). `src/app/auth/callback/route.ts` mène désormais à la page visée (303) quand le navigateur a déjà une session valide, au lieu de la page d'échec : rien n'est échangé ni créé, la liaison du cookie de connexion au `state` est inchangée, l'échec reste journalisé (`…:already_signed_in`). Sans session valide, la page d'échec reste la règle. Le second passage d'une réauthentification rejouée reste refusé (aucun échange, session inchangée) mais mène lui aussi à l'accueil. Tests : `test/server/auth/flow.test.ts`, `test/server/auth/reauth-flow.test.ts`. À faire relire par une personne (fichier de sécurité). Relecture distincte : bon, pas d'affaiblissement. Limites consignées : la lecture de la session avance `lastSeenAt` (une navigation vers `/auth/callback` prolonge l'inactivité, comme toute page du back-office, dans la limite absolue de 12 h) ; un rejeu de réauthentification fait arriver la fenêtre sur `/fr` au lieu de la page de fin de réauthentification (sans effet de sécurité). Le libellé d'objet n'a plus de bouton « Copier » (demande du porteur) ; l'identifiant complet reste au survol.

**Complément (noms des terminaux et des lots, même jour, demande du porteur).** `ObjectLabel` nomme un terminal par son nom de poste (`station_name`), sinon son numéro de série (`getDevice`, déjà au relais), et un lot de bracelets par sa référence de commande d'impression (`print_order_ref`, le contrat n'a pas de nom de lot), sinon l'identifiant abrégé. Le relais gagne une lecture, `getMediaBatch` (88 opérations, liste fermée mise à jour, droits de l'API inchangés : OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR, CASHIER) ; la lecture n'a lieu que si `can('getMediaBatch')`. La vue d'ensemble et le sélecteur de la politique hors ligne affichent aussi le nom de poste avant le numéro de série. `src/server/bff/operations.ts` reste à faire relire par une personne (OP-N264).

## ADR-321 — Back-office 14f : ajouts au contrat, garde de réauthentification côté API

Mission 14f `back-office-mise-en-place-argent-01M984P6` : cinq opérations nouvelles réservées à `OPERATOR_ADMIN`
(`getOperatorDashboard`, `getOperatorAppLedger`, `getOperatorEmailSettings`, `setOperatorEmailSettings`,
`sendOperatorTestEmail`), par ajouts rétrocompatibles (schémas, chemins, quatre codes `EMAIL_SETTINGS_NOT_SET`,
`SMTP_PASSWORD_MISSING`, `RECIPIENT_MISSING`, `SMTP_HOST_NOT_ALLOWED`, puis `REAUTH_REQUIRED` sur les deux écritures),
et réglage `customer_app_mode` (ADR-324).

Décision du porteur : 07/12/2026 ADR-321

- **Statut** : Acceptée, 7 décembre 2026. Les ajouts sont rétrocompatibles ; `contract-baseline.json` porte une entrée par
  pointeur ajouté, `x-roles` les cinq opérations (`OPERATOR_ADMIN`), types générés et `operation-roles.ts` régénérés.
- **Contexte.** Le tableau de bord, le grand livre de l'app et le compte d'envoi des e-mails n'avaient aucune opération.
  La relecture de WP04 a montré que la réauthentification récente (`REAUTH_REQUIRED`) n'était exigée que par le relais du
  back-office : un jeton `OPERATOR_ADMIN` volé, utilisé directement sur l'API, aurait changé l'hôte et le mot de passe SMTP
  sans réauthentification.
- **Décision (renforcement de la sécurité).** Sur `setOperatorEmailSettings` et `sendOperatorTestEmail`, l'API lit `auth_time`
  du jeton d'accès (`RecentAuthGuard`, `@RequireRecentAuth()`, avant l'idempotence) : absent, non numérique, plus vieux que
  300 s ou plus de 60 s dans le futur, `401 REAUTH_REQUIRED` ; l'absence n'est jamais une acceptation (mêmes bornes que
  `apps/back-office/src/server/auth/reauth.ts`). Le relais garde la session sur un `401 REAUTH_REQUIRED` d'écriture.
- **Écart accepté qui affaiblit la sécurité : les autres écritures du personnel** (`createUser`, `grantRole`,
  `revokeRole`, `setVendorPin`, `createDeviceEnrollmentCode`…) restent gardées par le relais seul pour la réauthentification
  récente, comme avant la mission. **Risque.** Un jeton volé utilisé directement sur l'API les exécute sans réauthentification
  (les droits, l'isolation par prestataire et l'idempotence restent jugés par l'API). **Raison.** Étendre la garde à toutes
  les écritures déborde la mission et demande de vérifier `auth_time` sur chaque parcours d'identité. **Mission qui le lève.**
  Mission E (connexion du personnel) ou une mission de durcissement décidée par le porteur. **Condition de levée.**
  `@RequireRecentAuth()` sur chaque écriture du personnel, avec un test par opération.
  **Test de borne.** `consignation.spec.ts` (mission 14f) échoue si l'ensemble des contrôleurs qui portent
  `@RequireRecentAuth()` change : la limite ne peut s'élargir ni se lever sans mettre ce document à jour.
- **Vérification réelle d'`auth_time` : non faite par la mission** (OP-N285). Le relais juge la fraîcheur sur le jeton
  d'identité, l'API sur le jeton d'accès ; le flux navigateur doit porter `auth_time` dans les deux (mappeur du scope `basic`
  de Keycloak 26.8.2, qui expose la revendication `auth_time`). La preuve n'a pas pu être produite (voir OP-N285) ; elle reste
  à faire avant d'activer le compte d'envoi en production : `presta.demo` enregistre le compte d'envoi après
  réauthentification, sans boucle `REAUTH_REQUIRED`. **Mise à jour du 07/12/2026 : preuve faite après la fusion**, OP-N285
  levé : essai de bout en bout fait le 07/12/2026 (accord du porteur, port 3100) : `apps/back-office/e2e/demo/op-n285.spec.ts`, Keycloak de démo réel, API et back-office de la branche sur une base de démo dédiée, aucune écriture en base ni recul d'horloge ; statuts du relais `[200, 401 REAUTH_REQUIRED, 200]` : enregistrement direct à la connexion, puis, après 5 min 10 s réelles, un seul refus, réauthentification `prompt=login&max_age=300`, mot de passe ressaisi (jamais conservé), un seul succès, sans boucle ; l'API a accepté le nouveau jeton d'accès (PUT 200).
- **Fichiers à faire relire par une personne** : `apps/api/src/identity/recent-auth.guard.ts`,
  `apps/api/src/identity/oidc-verifier.ts` (lecture d'`auth_time`), `apps/back-office/src/app/api/bff/[operation]/route.ts`,
  `tools/contract-stability/contract-baseline.json` (liste complète : OP-N280).
- **Report.** Mission E (personnel) pour la garde des autres écritures ; mission d'hébergement pour la preuve en production.
- **Références.** OP-N277, OP-N285, ADR-317 (relais, authentification récente), ADR-322, ADR-323.

## ADR-322 — Mot de passe SMTP du prestataire scellé par un anneau de clés, sans KMS (écart accepté)

Décision du porteur, DM `01M985VDHS3K4H731M0WV60XRA` (7 décembre 2026), qui remplace le DM `01M9857TG0AJNH630H5JSAZ1RC`
(clé de données KMS).

- **Statut** : Acceptée, 7 décembre 2026. **Écart qui affaiblit la sécurité** (règle 1 de `CLAUDE.md`), soumis au porteur
  avant d'être codé.
- **Contexte.** Le compte d'envoi des e-mails (OPE-11) demande de garder un mot de passe SMTP que l'API doit relire pour
  l'e-mail d'essai. Le processus public de l'API n'a aucun droit KMS, et lui en donner élargirait ses droits.
- **Décision.** `apps/api/src/operator-settings/smtp-vault.ts`, calqué sur `iban-vault.ts` : AES-256-GCM, anneau
  `SMTP_KEYRING` (`kid:base64(32 o)[,…]`) et `SMTP_ACTIVE_KID`, AAD `CASHLESS/SMTP/v1|<operator_id>` ; démarrage refusé en
  production sans anneau valide ni avec une clé de test ; **aucun import de `kms/`**, aucun droit KMS ajouté. Le mot de
  passe n'est ni rendu par l'API, ni journalisé, ni affiché par le back-office (seule la date d'enregistrement l'est).
- **Risque.** Les clés de l'anneau vivent dans l'environnement du processus public : qui lit cet environnement (ou une
  copie de la configuration) peut déchiffrer tous les mots de passe SMTP en base. Un KMS n'exposerait pas la clé au processus.
  Le kid n'est pas dans l'AAD ; le mot de passe passe en chaîne JavaScript pour nodemailer (non effaçable de la mémoire).
- **Raison.** Livrer l'écran sans élargir les droits du processus public, par un mécanisme déjà éprouvé pour les IBAN.
- **Mission qui le lève.** Mission d'hébergement (KMS réel, décision du porteur sur la région : OP-N11). **Condition de
  levée.** Mot de passe rescellé sous une clé de données KMS (`DataKeyPort`), `SMTP_KEYRING` retiré, test de borne retourné
  (le coffre importe `kms/`, l'anneau est refusé). **Bloque la production : Oui** (OP-N271).
- **Test de borne.** `smtp-vault.spec.ts` (aucun import de `kms/`, production sans anneau refusée) et le bloc 14f de
  `consignation.spec.ts` (le coffre n'importe rien de `kms/`).
- **Fichiers à faire relire par une personne (règle 4)** : `apps/api/src/operator-settings/smtp-vault.ts`,
  `packages/ledger-sql/migrations/0111_operator_email_settings.sql`, `packages/ledger-sql/post-roles.sql` (§19), le parseur
  `SMTP_KEYRING` de `apps/api/src/config/config.ts`, `apps/back-office/src/features/operator-preferences/email-settings-form.tsx`.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` : mission d'hébergement et mission 13. `docs/SERVICES-EXTERNES.md` :
  `SMTP_KEYRING`, `SMTP_ACTIVE_KID`.
- **Références.** ADR-321, ADR-323, OP-N271, OP-N280.

## ADR-323 — `nodemailer`, service externe `mail.smtp`, garde anti-SSRF et limite d'essais (écarts acceptés)

- **Statut** : Acceptée, 7 décembre 2026. Deux **écarts qui affaiblissent la sécurité**, consignés ici (règle 3).
- **Contexte.** L'e-mail d'essai (OPE-11) ouvre une connexion SMTP vers un hôte choisi par le prestataire.
- **Décisions.** (1) Dépendance `nodemailer` à version exacte (10.6.4, types livrés par le paquet), dans `apps/api/package.json`
  seulement (DM `01M98581WGBCSABW4DB0RB43B3`, chaîne d'approvisionnement : `docs/08-pile-logicielle.md`). (2) Service externe
  `mail.smtp` dans `EXTERNAL_SERVICES`, passé à `assertNoFakeInProduction` : le faux est refusé en production, le réel
  n'est pas dans `PRODUCTION_ENABLED_SERVICES` (liste vide), donc refusé aussi ; en développement, faux par défaut, réel si
  `MAIL_SMTP_REAL=1`. (3) `smtp-host-guard.ts` : résolution DNS, refus si **une** adresse est privée, de bouclage, lien
  local, CGNAT, multidiffusion, non spécifiée, ULA, IPv4 mappée vers une adresse refusée ; connexion à l'IP admise, nom
  gardé pour SNI. (4) Limite de 5 essais par fenêtre de 10 minutes et par prestataire (`429 RATE_LIMITED`).
- **Écart 1 : garde SSRF incomplète.** **Risque.** Ne sont pas refusés : IPv4 embarquée en SIIT (`::ffff:0:a.b.c.d`), le
  préfixe `64:ff9b:1::/48` et `fec0::/10` (site-local obsolète). Un prestataire malveillant qui obtient une réponse DNS
  vers l'une de ces formes pourrait faire ouvrir une connexion sortante vers un réseau interne via une passerelle de
  traduction. Seul `OPERATOR_ADMIN` peut y arriver, et le texte du serveur n'est jamais renvoyé (seul `failure_code`).
  **Raison.** Formes absentes de tout réseau d'hébergement courant ; la liste couvre les plages usuelles. **Mission qui le
  lève.** Mission d'hébergement (avant la première activation de `mail.smtp` en production). **Condition de levée.**
  Plages ajoutées à la constante de `smtp-host-guard.ts`, un cas de test par plage. **Test de borne.**
  `smtp-host-guard.spec.ts` (liste cas par cas) ; `consignation.spec.ts` échoue si ces trois plages sont ajoutées sans
  mettre ce document à jour. (OP-N278)
- **Écart 2 : limite d'essais en mémoire du processus.** **Risque.** Avec plusieurs instances de l'API chacune compte pour
  elle seule (limite multipliée par le nombre d'instances) et un redémarrage remet le compteur à zéro : le volume d'e-mails
  d'essai vers le serveur d'un tiers n'est pas borné strictement. **Raison.** V1, une instance, pas de compteur en base.
  **Mission qui le lève.** Mission d'hébergement (plusieurs instances). **Condition de levée.** Compteur partagé (base),
  test sur deux instances. **Test de borne.** `test-email.spec.ts` et `consignation.spec.ts` (le limiteur reste en
  mémoire : `test-email.limiter.ts` n'importe ni base ni dépôt). (OP-N275)
- **`mail.smtp` jamais essayé contre un vrai serveur** (OP-N279) : aucun compte rendu sous `docs/essais/` ; il reste hors
  `PRODUCTION_ENABLED_SERVICES` tant que le porteur n'a pas fait l'essai (`docs/SERVICES-EXTERNES.md` : `mail.smtp`,
  `MAIL_SMTP_REAL`). **Bloque la production : Oui.**
- **Fichiers à faire relire par une personne** : `apps/api/src/operator-settings/mail/smtp-host-guard.ts`,
  `apps/api/src/operator-settings/mail/smtp-mail-sender.ts`, `apps/api/src/operator-settings/mail/test-email.limiter.ts`.
- **Report.** Mission d'hébergement et mission 13 (`PROMPTS-A-ENVOYER.md`, `PRD.md`).
- **Références.** ADR-321, ADR-322, OP-N275, OP-N278, OP-N279, OP-N280.

## ADR-324 — `customer_app_mode` avancé de la mission H, `NONE` seul en production

Décision du porteur, DM `01M985VWF4Z94YNTKVV65W04TC` (7 décembre 2026).

- **Statut** : Acceptée, 7 décembre 2026. Aucun écart qui affaiblit la sécurité : en production, la valeur effective est
  `NONE` et toute autre valeur est refusée à l'écriture.
- **Contexte.** L'écran OPE-06 choisit le mode de l'app festivalier ; le réglage appartient à la mission H (grand livre
  de l'app et modes par pays, OP-B3 pour le régime réglementaire).
- **Décision.** Clé `customer_app_mode` au niveau du prestataire (`NONE`, `MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET`,
  défaut `NONE`), `allowedAppModes`, `effectiveAppMode` et `assertAppModeWritable` (`apps/api/src/configuration/
  customer-app-mode.ts`) ; en production, `422 VALIDATION_FAILED` avec la règle `APP_MODE_NOT_ALLOWED_IN_PRODUCTION`
  (le champ des violations s'appelle `rule`). L'écran envoie le contenu complet du niveau et affiche un bandeau « sans
  effet : les contrôles arrivent avec la mission H ».
- **Limite (OP-N272).** Aucun contrôle d'usage ne lit le mode ailleurs : choisir `APP_WALLET` hors production ne change
  rien au comportement. Une valeur inconnue en production est refusée par `catalog.enum` et non par la règle dédiée.
  **Mission qui le lève.** Mission H. **Condition de levée.** Contrôles d'usage du mode, test par mode. **Ne bloque pas la
  production** tant que `NONE` est seul admis.
- **Test de borne.** `customer-app-mode.spec.ts` (unitaire et intégration) : un mode autre que `NONE` est refusé en
  production.
- **Fichiers à faire relire par une personne** : `apps/api/src/configuration/customer-app-mode.ts`,
  `apps/api/src/organization/tenant/config-versions.service.ts` (câblage du drapeau de production),
  `apps/back-office/src/features/app-mode/app-mode-screen.tsx` (renvoi du contenu complet du niveau).
- **Report.** Mission H (`PROMPTS-A-ENVOYER.md`, `PRD.md`).
- **Références.** ADR-321, OP-N272, OP-B3.

## ADR-325 — Indicateurs approchés du tableau de bord, grand livre de l'app partiel

Décisions du porteur, DM `01M984QBD9NYPYJ7VZFWSHMKVZ`, `01M984QT7DRA6JYDFWG07BJFXF`, `01M985VN2K87QJVVQV7B0BMMCC`,
`01M985W3Z1309G6ZHEKQEPB4WK` (7 décembre 2026).

- **Statut** : Acceptée, 7 décembre 2026. Aucun écart qui affaiblit la sécurité : lectures seules, `OPERATOR_ADMIN`, par
  `TenantAccess.read` (RLS) et `WHERE operator_id` explicite ; numéros de téléphone masqués (`phone-mask.ts`).
- **Décision.** Le tableau de bord (OPE-01) calcule des indicateurs **approchés** : terminal en ligne = `ACTIVE` vu depuis
  3 fois `heartbeat_seconds` ; alertes limitées aux achats de l'app à rembourser et aux événements terminés encore `LIVE`
  (retard de règlement : mission G) ; le grand livre de l'app (OPE-12) se limite aux achats `psp_topup CUSTOMER`
  existants (par moyen, par événement, à rembourser), sans liaisons ni remboursements (mission H).
- **Limites connues (OP-N273, OP-N283).** `topups_today` sans déduction des annulations (`REVERSAL`) ni des
  remboursements du PSP ; `to_validate` sur tous les événements ; `by_event` limité à 500 sans signal ; `ends_at` nul rendu
  à `now` ; `failure_reason` du grand livre affiché tel que rendu (texte libre du PSP, à vérifier côté API) ; statut des
  événements du tableau de bord affiché en code brut. Performance mesurée : p95 de 23,8 ms.
- **Mission qui les lève.** Mission H (grand livre), mission G (alertes de retard : OP-N276), mission F (versements).
  **Condition de levée.** Indicateurs définis par la comptabilité de la spécification, test par indicateur.
- **Test de borne.** Tests d'intégration de `apps/api/test/integration/operator-console/` et isolation
  (`operator-console-isolation.spec.ts` : prestataire B reçoit `404` sur les cinq opérations).
- **Fichiers à faire relire par une personne** : `apps/api/src/operator-console/operator-console.sql.ts`,
  `apps/api/src/operator-console/phone-mask.ts`.
- **Report.** Missions H, G et F (`PROMPTS-A-ENVOYER.md`, `PRD.md`).
- **Références.** ADR-321, OP-N273, OP-N276, OP-N283.

## ADR-326 — `SUPERVISOR` en lecture seule sur `listDevices` et `getDevice`, bornée à son événement

Décision du porteur, 8 décembre 2026 (mission 14h `back-office-ajouts-contrat-01M99TK8`, WP01).

Décision du porteur : 08/12/2026 ADR-326

- **Statut** : Acceptée, 8 décembre 2026. **Écart qui élargit un droit** (règle 1 de `CLAUDE.md`), décidé par le porteur
  avant le code et nommé ici : un superviseur lit désormais les terminaux de l'événement de son rattachement `EVENT`.
- **Décision.** `x-roles` de `listDevices` et de `getDevice` passe à `[OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR]`
  (lecture seulement). Aucun autre `x-roles` existant ne change ; `suspendDevice`, `reactivateDevice` et `revokeDevice`
  gardent leurs rôles (jamais d'événement de superviseur en écriture). Quatre lectures nouvelles accompagnent ce lot :
  `listMerchantEvents`, `listEventBlockedVendors`, `listAuditEvents`, `getPlatformIdentitySettings`.
- **Risque.** Un superviseur voit série, statut, affectation, version de l'app et dernière présence des terminaux de son
  événement ; une erreur de portée (événement d'un autre prestataire ou d'un autre événement) exposerait ces données.
  Aucune clé, empreinte de certificat ni jeton n'est rendu (inchangé).
- **Raison.** La supervision d'un événement (SUP-03, SUP-04) exige de voir ses terminaux.
- **Mission qui le lève.** Aucune : écart accepté, suivi. **Condition de levée.** Sans objet ; à reconsidérer si le
  porteur retire la supervision des terminaux.
- **Test de borne.** Contrat : les tests figés (`apps/api/test/unit/contracts/mission-14h-strip.ts`) échouent si un autre
  `x-roles` change ou si `SUPERVISOR` est ajouté ailleurs ; base de stabilité : `contract-baseline.json` épingle ces deux
  `x-roles`. Code (WP03) : `deviceScope`, `devices/device-admin-supervisor.spec.ts` (autre événement : `404`) et le cas
  `terminals.cases.ts` de la matrice `x-roles`.
- **Fichiers à faire relire par une personne** : `tools/contract-stability/contract-baseline.json` ; `deviceScope` de
  `apps/api/src/devices/admin/device-admin.service.ts` (WP03).
- **Report.** Aucune mission héritière ; `PROMPTS-A-ENVOYER.md` et `PRD.md` : mission 14h.
- **Références.** ADR-327, OP-N289.

## ADR-327 — Journal d'audit de la plateforme limité aux lignes sans prestataire

Décision du porteur, DM `01M99W4RCQD91JYKEYFFJ2E096` (8 décembre 2026).

- **Statut** : Acceptée, 8 décembre 2026. Aucun écart qui affaiblit la sécurité : c'est une **limite** (moins de lecture,
  pas plus).
- **Décision.** `listAuditEvents` rend, pour `OPERATOR_ADMIN`, les lignes de son prestataire (RLS) et, pour
  `PLATFORM_ADMIN`, les seules lignes de la plateforme (`operator_id IS NULL`, politique existante du rôle
  `cashless_platform`). La chaîne d'intégrité (`chain_key`, `seq`, `prev_hash`, `row_hash`) n'est jamais lue.
- **Limite connue (OP-N286).** La plateforme ne lit pas les lignes d'audit des prestataires (lecture croisée).
- **Mission qui la lève.** Mission P (lecture croisée de l'audit par la plateforme). **Condition de levée.** Politique de
  lecture croisée décidée par le porteur, un test d'isolement par prestataire.
- **Test de borne.** `apps/api/test/integration/audit/audit-read.spec.ts` et l'isolement `backoffice-isolation-cases/audit` (WP04) :
  le prestataire B ne lit pas les lignes du prestataire A ; la plateforme ne lit que `operator_id IS NULL`.
- **Fichiers à faire relire par une personne** : `apps/api/src/audit/audit-read.service.ts` (choix du rôle de base).
- **Report.** Mission P (`PROMPTS-A-ENVOYER.md`, `PRD.md`).
- **Références.** ADR-326, OP-N286, OP-N289.

## ADR-328 — Appels des stands, redevance et jours fermés : première écriture du superviseur, droit de la plateforme sur le délai, redevance sans écriture

Décision du porteur, 8 décembre 2026 (mission 14i `back-office-appels-redevance-01M9ATR7`, WP01 ; DM `01M9AWA4NEG19K816FA7582SJ9`, `01M9AWABZTTYFEKC8KVDR5W1CE`, `01M9AY8MW90Y7ZWDY4995H2V4Y`).

Décision du porteur : 08/12/2026 ADR-328

- **Statut** : Acceptée, 8 décembre 2026. **Écarts qui élargissent un droit ou reportent un contrôle** (règle 1 de
  `CLAUDE.md`), décidés par le porteur avant le code et nommés ici.
- **Décision.** Dix-neuf opérations ajoutées au contrat (sept pour les appels des stands, neuf pour la redevance, trois pour
  les jours fermés), aucun code de problème nouveau. Quatre écarts acceptés :
  1. **Première écriture du `SUPERVISOR`** : `takeStandCall` et `closeStandCall` (prendre, clore un appel d'un stand de
     l'événement de son rattachement `EVENT`), avec une garde qui **renforce** : refus `403` si l'événement est `CLOSED`
     (la fin du rôle n'est aujourd'hui que `revoked_at`). Pas de réauthentification récente exigée (aucun argent, usage de
     terrain répété).
  2. **Nom du superviseur lu par le terminal** : `StandCallDeviceView.taken_by_name` (nom d'affichage seul, jamais un
     identifiant de personne).
  3. **Droit de la plateforme sur `royalty_contest_delay`** : `setRoyaltyContestDelay` (`PLATFORM_ADMIN` seul, 1 à 90 jours,
     réauthentification, audit), table par prestataire écrite par un rôle de base de la plateforme.
  4. **Redevance sans écriture comptable** : la ligne (`royalty_line`) suit le paiement hors système ; la créance
     `L-PLT-REDEV` / `PLT_TAX` reste **ouverte** au grand livre ; son **rapprochement** avec le versement `payout` au
     bénéficiaire `PLATFORM` est reporté à la mission F.
  Choix voisins consignés : la ligne naît à la transition `CLOSED` de l'événement (déclencheur SQL, une par événement,
  montant figé) ; contestation sans les modes `NONE` / `CONTEST` / `BLOCK` d'ADR-297 (**écart avec ADR-297** : la
  contestation suspend la validation au lieu de laisser partir un versement) ; `contract.platform_fee_mode` n'est lu par
  aucune étape de clôture, donc une ligne naît aussi pour un prestataire `INVOICED` (constat, non corrigé ici).
- **Risque.** (1) Un jeton `SUPERVISOR` volé ou une erreur de portée permet de prendre ou clore l'appel d'un autre événement
  (perturbation d'un poste de supervision, aucune donnée financière) ; (2) le nom d'un superviseur est visible d'un
  terminal de son événement ; (3) une erreur de la plateforme sur le délai allonge ou raccourcit la contestation des
  prestataires (aucun montant ne change) ; (4) **double paiement ou états divergents** entre `royalty_line` et `payout`
  jusqu'à la mission F.
- **Raison.** Décisions du porteur du 08/12/2026 : le poste de supervision doit agir sur les appels ; la plateforme règle le
  délai ; le paiement de la redevance se fait hors système et ne doit pas relâcher les contraintes de `payout`
  (`payout_tx_required`, `amount > 0`, deux personnes).
- **Mission qui le lève.** (1) à (3) : aucune, écarts acceptés, suivis ; (4) mission F (rapprochement de la redevance avec
  le versement). **Condition de levée.** (4) : rapprochement implémenté, un test qui refuse deux paiements de la même
  redevance.
- **Test de borne.** Contrat : tests figés `apps/api/test/unit/contracts/mission-14i-strip.ts` (un `x-roles` de plus ou un
  droit élargi ailleurs fait rougir) et base de stabilité `contract-baseline.json` ; code : `stand-calls.cases.ts`
  (superviseur d'un autre événement : `404`, événement `CLOSED` : `403`), matrice `x-roles` (`takeStandCall`,
  `closeStandCall`, `setRoyaltyContestDelay`), isolement `royalty.cases.ts` ; (4) sans écriture :
  `apps/api/test/integration/royalty/royalty.spec.ts` (« les six écritures … laissent posting et journal_transaction
  inchangés (NFR-002) »). [Corrigé à la revue post-fusion du 08/12/2026 : le bloc 14i annoncé dans
  `invariants-cloture/consignation.spec.ts` n'a pas été écrit.]
- **Fichiers à faire relire par une personne** : `tools/contract-stability/contract-baseline.json`,
  `tools/contract-stability/x-roles/roles.json` ; migrations 0112 à 0114 et `packages/ledger-sql/post-roles.sql` § 20
  (WP02) ; `stand-calls/` (périmètre du superviseur) et `royalty/` (transitions, délai) de l'API (WP03, WP04).
- **Report.** Mission F : `PROMPTS-A-ENVOYER.md` et `PRD.md` (rapprochement de la redevance, risque de double paiement).
- **Références.** ADR-295, ADR-297, ADR-326, OP-N290 à OP-N295.

## ADR-329 — CI : job court quand seuls le back-office, la doc ou les outils de démo changent

Décision du porteur, 9 décembre 2026 (question « Garde CI », option « Liste blanche + main complet »).

- **Statut** : Acceptée, 9 décembre 2026. **Écart qui affaiblit un contrôle** (règle 1) : le job complet `ledger` ne
  tourne plus sur chaque PR ; soumis au porteur avant d'être codé.
- **Décision.** Un job `changes` classe les fichiers modifiés (`tools/ci/classer.mjs`). Job court `leger` (lint, types,
  migrations, Jest du back-office, et toutes les suites de l'API et des outils qui lisent la doc ou le back-office,
  choisies automatiquement) si TOUS les fichiers sont sous `apps/back-office/`, `docs/`, `kitty-specs/`,
  `tools/demo-back-office/`, ou sont des `.md` de la racine. Sinon, et pour tout push sur `main`, tout diff vide ou
  illisible : CI complète. Raison : une PR de back-office ou de doc attendait ~50 min de CI sur 2 cœurs (dépôt privé,
  minutes limitées) pour des suites qu'elle ne peut pas toucher.
- **Risque (OP-N296).** Une PR classée « légère » qui casserait quand même une suite de l'API ou de la base sans la lire
  (dépendance indirecte non vue) ne serait détectée qu'au push sur `main`, après la fusion.
- **Mission qui le lève.** Aucune : écart accepté, revu si un échec de `main` lui est imputé. **Condition de levée.**
  Un échec de la CI de `main` causé par une PR passée en job court : revenir à la CI complète ou réduire la liste.
- **Test de borne.** `tools/ci/classer.test.mjs` (liste blanche exacte, push sur `main` toujours complet, chemin en
  `..` refusé, suites qui lisent la doc choisies) ; `apps/gateway/test/startup/ci-workflow.spec.ts` (seule condition
  admise sur `ledger`, `leger` au contraire exact, classement non tolérant, limites vérifiées par le job court ; mutations
  détectées).
- **Fichiers à faire relire par une personne** : `.github/workflows/ledger-tests.yml`, `tools/ci/classer.mjs`.
- **Report.** Aucune mission n'en hérite (outillage) ; tableau des règles de `CLAUDE.md` inchangé.
- **Références.** OP-N296.

## ADR-330 — Back-office, finition (14k) : lecture des identifications et des dépôts par l'administrateur du prestataire et de l'organisateur, liste et retrait des administrateurs de la plateforme

Décision du porteur, 9 décembre 2026 (mission 14k `back-office-finition-01M9DCFY`, WP02 ; DM `01M9DD8DCXEVPTDNM68BQWG8GN`).

Décision du porteur : 09/12/2026 ADR-330

- **Statut** : Acceptée, 9 décembre 2026. **Écart qui élargit un droit** (règle 1 de `CLAUDE.md`), décidé par le porteur
  avant le code et nommé ici ; un point qui renforce (retrait de la plateforme).
- **Décision.** Quatre opérations ajoutées au contrat, cinq schémas (`PlatformAdmin`, `PlatformAdminPage`,
  `KycVerificationPage`, `CashDeposit`, `CashDepositPage`), aucun code de problème nouveau :
  1. `listKycVerifications` (`GET /kyc-verifications`) : `OPERATOR_ADMIN` (son prestataire) et `ORGANIZER_ADMIN`
     (`event_id` obligatoire, événement de son organisateur seulement) lisent les identifications ; **4 derniers
     caractères de la pièce seulement** (`id_last4`), aucun champ ajouté à `KycVerification` ; ni superviseur, ni caissier,
     ni plateforme.
     Renforcement du 10/12/2026 (revue post-fusion, décision du porteur) : le motif de révocation (`revoked_reason`,
     texte libre de l'agent) n'est rendu qu'à `OPERATOR_ADMIN` ; `null` pour `ORGANIZER_ADMIN` (test
     `apps/api/test/integration/kyc/kyc-list.spec.ts`, cas `ORGANIZER_ADMIN`).
  2. `listCashDeposits` (`GET /ledgers/{ledger_id}/cash-deposits`) : `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` lisent les
     dépôts en banque (demandes `CASH_DEPOSIT`) du grand livre de leur portée.
  3. `listPlatformAdmins` (`GET /platform/admins`), `revokePlatformAdmin` (`POST /platform/admins/{assignment_id}/revoke`) :
     `PLATFORM_ADMIN` seul ; retrait avec réauthentification récente, refusé sur soi-même et sur le dernier administrateur
     (**renforce** : aucune lecture ni écriture élargie à un autre rôle), audit `PLATFORM_ADMIN_REVOKED`.
  Le relais du back-office ouvre en plus douze opérations déjà au contrat (écritures sous la même garde de
  réauthentification que les autres, droits jugés par l'API seule).
- **Risque (OP-N297).** (1) Un jeton `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` volé, ou une erreur de portée, expose les
  identifications (type, pays, 4 derniers caractères, date d'expiration) de festivaliers d'un autre prestataire ou d'un
  autre organisateur ; (2) idem pour les montants et références bancaires des dépôts d'un autre grand livre.
- **Raison.** Écrans OPE-15, ORG-21 (identifications), ORG-23 (dépôts) et PLT-10 (administrateurs) de la mission 14k.
- **Mission qui le lève.** Aucune : écart accepté, suivi. **Condition de levée.** Écran supprimé ou lecture retirée du
  contrat par décision du porteur.
- **Test de borne.** Contrat : base de stabilité `tools/contract-stability/contract-baseline.json` (ajouts épinglés un par
  un, ligne `Décision du porteur`), matrice `x-roles` (`roles.json`), tests figés `apps/api/test/unit/contracts/mission-14k-strip.ts` ;
  code (WP03, WP04) : balayages d'isolement `backoffice-isolation-cases/*.cases.ts` (autre prestataire, autre
  organisateur : `404` ; superviseur, caissier : `403`), `x-roles` des quatre opérations, pgTAP des droits.
- **Fichiers à faire relire par une personne** : voir OP-N299.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14k).
- **Références.** OP-N297, OP-N298, OP-N299.

## ADR-331 — Back-office, finition (14k) : plafond du relais relevé à 256 Kio pour la seule opération `importDeviceJournal` (SUP-04)

Décision du porteur, 9 décembre 2026 (mission 14k `back-office-finition-01M9DCFY`, WP09, écran SUP-04).

- **Statut** : Acceptée, 9 décembre 2026. **Écart qui affaiblit un contrôle** (règle 1 de `CLAUDE.md`) : le plafond de
  corps JSON du relais du back-office est de 16 Kio pour toutes les opérations ; il est relevé à 256 Kio pour la seule
  `importDeviceJournal`. Décidé par le porteur avant le code, consigné ici.
- **Décision.** Le relais (`apps/back-office/src/server/bff/`) accepte, pour `importDeviceJournal`, un corps JSON de
  256 Kio au plus (`maxBodyBytes` de l'opération, `MAX_JOURNAL_IMPORT_BYTES` de `validate.ts`) ; le corps est relayé tel
  quel, jamais modifié. Toutes les autres opérations gardent 16 Kio.
- **Risque (OP-N300).** Déni de service sur le relais du back-office : un jeton volé, ou une erreur, peut envoyer des
  corps seize fois plus gros sur cette opération, lus en mémoire avant relais. Borné par le plafond propre, par la
  réauthentification des écritures et par le droit de la seule opération.
- **Raison.** Le journal exporté d'un terminal révoqué, à importer au détail du terminal (SUP-04), dépasse 16 Kio.
- **Mission qui le lève.** À proposer : la mission de recette (13) ou la mission qui reprend le relais. **Condition de
  levée.** Import par flux (corps non lu en entier en mémoire) ou dépôt direct du journal vers l'API, sans passer par le
  relais ; le plafond propre est alors retiré.
- **Test de borne.** `apps/back-office/test/server/bff/route-write.test.ts` (bloc « plafonds de corps par opération ») :
  seule `importDeviceJournal` porte un plafond propre, à 256 Kio exactement ; 256 Kio accepté, 256 Kio + 1 refusé sans
  appel à l'API ; une autre opération JSON refuse 16 Kio + 1. Un élargissement du plafond ou à une autre opération fait
  échouer le test.
- **Fichiers à faire relire par une personne** : `apps/back-office/src/server/bff/operations.ts` et `validate.ts` (plafond
  propre).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 13, recette) et `PRD.md` (mission 14k).
- **Références.** OP-N300.

## ADR-332 — Back-office, écrans restants (14m) : dix-neuf opérations ajoutées au contrat, `requestWalletUnblock` réservée à `OPERATOR_ADMIN`

Décision du porteur, 10 décembre 2026 (mission 14m `back-office-ecrans-restants-01M9EW0F`, WP01).

Décision du porteur : 10/12/2026 ADR-332

- **Statut** : Acceptée, 10 décembre 2026. **Écart qui élargit des droits** (ajouts de lectures et d'écritures) et **qui en
  retire un** (`ORGANIZER_ADMIN` perd `requestWalletUnblock` : renforce). Décidés par le porteur avant le code (plan).
- **Décision.** Dix-neuf opérations ajoutées, en ajouts rétrocompatibles : `createSaleReversalRequest`,
  `listDeviceSaleReversalRequests` (terminal), `listEventSaleReversalRequests`, `validateSaleReversalRequest`,
  `refuseSaleReversalRequest`, `listBlockedAppWallets`, `listStaffNotifications`, `getStaffNotificationUnreadCount`,
  `markStaffNotificationRead`, `getOperatorSmsAccount`, `setOperatorSmsAccount`, `setOperatorSmsAccountState`,
  `testOperatorSmsAccount`, `listMerchantPayouts`, `listMerchantAdmins`, `getPlatformOverview`,
  `getEventSuspenseBalance`, `listOperatorAuditEvents`, `resendCashierAccess` ; vingt-cinq schémas ; codes
  `SMS_SECRET_MISSING` et `SMS_ACCOUNT_NOT_TESTED`. Première mission qui **modifie** un `x-roles` existant :
  `requestWalletUnblock` passe de `ORGANIZER_ADMIN` à `OPERATOR_ADMIN`, avec réauthentification récente (la SPEC 2.0 §3.4
  prime ici sur le contrat, par décision du porteur).
- **Risque.** Voir ADR-333 à ADR-339 et OP-N303 à OP-N312, un par écart. Le contrat lui-même ne porte pas de droit : l'API
  juge.
- **Raison.** Écrans sans opération ; contradiction contrat / SPEC 2.0 à lever.
- **Mission qui le lève.** Aucune (contrat). **Condition de levée.** Sans objet.
- **Test de borne.** Base de stabilité `tools/contract-stability/contract-baseline.json` (ajouts épinglés un par un, ligne
  `Décision du porteur`), matrice `x-roles` (`roles.json`), tests figés `apps/api/test/unit/contracts/mission-14m-strip.ts`
  (liste exacte des ajouts, `x-roles` de `requestWalletUnblock` restauré).
- **Fichiers à faire relire par une personne** : `tools/contract-stability/contract-baseline.json`, `x-roles/roles.json`.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14m).
- **Références.** OP-N303 à OP-N312.

## ADR-333 — Back-office, écrans restants (14m) : annulation hors délai décidée par un seul superviseur réauthentifié (SUP-08)

Décision du porteur, 10 décembre 2026 (DM `01M9EXA445NS1437Q9VD38E7YN`).

- **Statut** : Acceptée. **Écart qui affaiblit un contrôle** : la validation d'une annulation hors délai ne demande plus la
  présence du vendeur ni une seconde personne.
- **Décision.** Le `SUPERVISOR` de portée `EVENT`, réauthentifié (moins de 300 s), valide ou refuse, sans plafond de montant ;
  la demande vient du terminal de la vente, en ligne ; nouveau mode `SUPERVISOR_REQUEST` de `assert_reversible`.
- **Risque (OP-N303).** Un jeton de superviseur volé ou un superviseur malveillant annule des ventes anciennes sans
  contre-validation ; borné par la réauthentification, l'inverse exact, la portée `EVENT`, le refus hors `LIVE` et `CLOSING`,
  l'audit.
- **Raison.** Geste d'argent quotidien en événement. **Mission qui le lève.** Aucune : écart accepté. **Condition de levée.**
  Plafond ou seconde validation décidés par le porteur (décision du 09/12/2026 : une seule personne du personnel,
  réauthentifiée, confirmée le 10/12/2026).
- **Test de borne.** Intégration `apps/api/test/integration/sale-reversal-requests/sale-reversal-requests.spec.ts` (seul un
  `SUPERVISOR` de portée `EVENT`, réauthentifié, valide ; refus hors `LIVE` et `CLOSING`) ; pgTAP
  `packages/ledger-sql/tests/tests_14m_reversal_requests.sql` et `tests_14m_rights.sql`.
- **Fichiers à faire relire** : migration `0116`, `assert_reversible`, `post-roles.sql` § 22.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14m). **Références.** OP-N303.

## ADR-334 — Back-office, écrans restants (14m) : déblocage d'un portefeuille par deux `OPERATOR_ADMIN` (OPE-14)

Décision du porteur, 9 et 10 décembre 2026.

- **Statut** : Acceptée. **Retrait d'un droit (renforce)** ; contredit le contrat précédent, aligne la SPEC 2.0 §3.4.
- **Décision.** `WALLET_UNBLOCK` : demande et approbation par deux `OPERATOR_ADMIN` distincts ; `ORGANIZER_ADMIN` refusé
  (API et base) ; réauthentification sur la demande ; `unblock_wallet` révisée.
- **Risque (OP-N304).** Les tests et écrans figés sur `ORGANIZER_ADMIN` cassent ; règles recopiées par l'écran (garde de
  dérive WP14). Aucun droit élargi.
- **Mission qui le lève.** Sans objet (renforcement). **Test de borne.** `ORGANIZER_ADMIN` refusé (API et base), deux personnes
  distinctes : `apps/api/test/integration/chargebacks/wallet-unblock.spec.ts` et pgTAP `tests_14m_rights.sql`.
- **Fichiers à faire relire** : `unblock_wallet`, `post-roles.sql` § 22. **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`.
  **Références.** OP-N304.

## ADR-335 — Back-office, écrans restants (14m) : processus d'envoi `notifier`, anneau de clés copié, SMS comme canal (COM-08) ; modifie ADR-306

Décision du porteur, 10 décembre 2026 (DM `01M9EXABEQ3YXAM8KMXB6S9DAR`).

- **Statut** : Acceptée. **Secret plus exposé** (anneau de clés SMTP/SMS copié dans un second processus) et **écart à la
  SPEC 2.0** (le SMS n'est pas un canal des rappels dans ADR-306).
- **Décision.** Nouveau processus `notifier`, rôle de base `cashless_notifier` limité à `ops_claim_deliveries` et
  `ops_finish_delivery` ; livraison « au moins une fois », 5 tentatives ; canaux cloche, e-mail, SMS ; contenu minimal sans
  donnée de festivalier.
- **Risque (OP-N305, OP-N308).** Une compromission du processus `notifier` expose les secrets d'envoi (SMTP, SMS) de tous
  les prestataires ; le SMS sort vers des numéros du personnel.
- **Mission qui le lève.** À proposer (KMS pour les secrets d'envoi, comme ADR-322). **Condition de levée.** Secrets scellés
  par un KMS ; anneau retiré du processus.
- **Test de borne.** `notifier` n'importe ni `kms/` ni `PlatformTx` :
  `apps/api/test/unit/notifier/notifier-architecture.spec.ts` ; son rôle de base n'a que ses fonctions :
  `apps/api/test/integration/notifier/dispatch.spec.ts` ; contenu des messages sans donnée de festivalier :
  `apps/api/test/unit/notifier/messages.spec.ts`.
- **Complément (WP15, renforcement sans dette).** Le rôle `cashless_notifier` a un mot de passe géré
  (`CASHLESS_NOTIFIER_PASSWORD`, `migrate` refusé en production sans lui ; `DATABASE_URL_NOTIFIER` obligatoire en
  production) : `apps/api/test/integration/transverse/migrate-notifier-password.spec.ts`,
  `apps/api/test/unit/notifier/notifier-production.spec.ts`. Migration `0121` : le rappel suit toutes les conditions de
  `set_event_status`, un bail expiré à la 5e tentative passe en `FAILED`. Limites : livraison « au moins une fois »
  (OP-N312), lien vers l'écran des notifications et langue `fr` seule (OP-N315, ADR-340).
- **Fichiers à faire relire** : `notifier/`, `0119_notifier.sql`, `roles.sql`, `post-roles.sql` § 22. **Report.**
  `PROMPTS-A-ENVOYER.md`, `PRD.md`. **Références.** OP-N305, OP-N308, OP-N312.

## ADR-336 — Back-office, écrans restants (14m) : compte SMS réglé par la plateforme, secret scellé par l'anneau SMTP (PLT-09) ; modifie ADR-288

Décision du porteur, 10 décembre 2026.

- **Statut** : Acceptée, **modifiée par ADR-434** (mission AL : le prestataire règle son propre compte quand la plateforme l'autorise ; test `sms-operator.spec.ts`). **Écart à la SPEC** (ADR-288 : compte enregistré par le prestataire) et **même dette qu'ADR-322**
  (secret scellé par un anneau, pas de KMS).
- **Décision.** Seul `PLATFORM_ADMIN` écrit le compte SMS (fournisseur en liste fermée, URL fixe), réauthentifié ; activer
  exige un essai réussi sur la version courante ; secret scellé avec une AAD distincte de celle du SMTP.
- **Risque (OP-N306, OP-N307).** Anneau compromis : secrets SMS lisibles ; le prestataire ne contrôle pas son compte.
- **Mission qui le lève.** À proposer (KMS, adaptateur réel). **Condition de levée.** Secrets d'envoi scellés par un KMS ;
  adaptateur réel essayé (OP-N313).
- **Test de borne.** Enveloppe SMS refusée par le coffre SMTP et inversement ; aucun import `kms/` :
  `apps/api/test/unit/operator-settings/sms/sms-vault.spec.ts` ; seul `PLATFORM_ADMIN` écrit, réauthentifié, secret jamais
  rendu : `apps/api/test/integration/operator-settings/sms/sms-account.spec.ts`.
- **Complément (WP15).** Le renforcement prévu à WP02 (SELECT de `secret_sealed` restreint par colonnes pour
  `cashless_platform`) est **non applicable** : l'API relit le secret scellé pour l'essai. Le coffre SMS partage l'anneau
  `SMTP_KEYRING` (AAD distincte). Limites de l'essai (envoi sous verrou de ligne, `SmsVaultError` en 500) : OP-N314,
  ADR-340.
- **Fichiers à faire relire** : `operator-settings/sms/sms-vault.ts`. **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`.
  **Références.** OP-N306, OP-N307.

> Note du 26/12/2026 : ADR-434 ouvre le compte au prestataire quand la plateforme l'autorise. Statut : modifiée par ADR-434.

## ADR-337 — Back-office, écrans restants (14m) : lecture de l'audit d'un prestataire par la plateforme (COM-06)

Décision du porteur, 10 décembre 2026 (DM `01M9EXAT1K2B0NP4XG9ETFQ31Z`).

- **Statut** : Acceptée. **Élargit un droit** : la plateforme lit les lignes d'audit d'un prestataire.
- **Décision.** `listOperatorAuditEvents` : motif obligatoire en en-tête `X-Audit-Reason`, réauthentification, trace
  `AUDIT_READ_BY_PLATFORM` dans la chaîne du prestataire, libellé « Plateforme ».
- **Risque (OP-N309).** La trace est imposée par le code, non par la base ; une lecture directe par un autre chemin ne la
  produirait pas.
- **Mission qui le lève.** Aucune : écart accepté. **Condition de levée.** Trace imposée par la base (mission P).
- **Test de borne.** Sans motif `422`, sans réauthentification `401`, jamais sans trace (la lecture échoue si la trace ne
  s'écrit pas) : `apps/api/test/integration/audit/operator-audit-read.spec.ts`.
- **Fichiers à faire relire** : `audit/operator-audit-read.*`. **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`.
  **Références.** OP-N309.

## ADR-338 — Back-office, écrans restants (14m) : lectures du commerçant, de l'organisateur et file SUP-08

Décision du porteur, 9 et 10 décembre 2026.

- **Statut** : Acceptée. **Élargit des lectures.**
- **Décision.** `listMerchantPayouts` et `listMerchantAdmins` (`MERCHANT_ADMIN`, son commerçant, sans IBAN ni contact) ;
  `getEventSuspenseBalance` (`ORGANIZER_ADMIN`, `OPERATOR_ADMIN`) ; `listEventSaleReversalRequests` lue aussi par
  `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` ; `getPlatformOverview` (agrégats, sans donnée nominative).
- **Risque (OP-N310).** Une erreur de portée expose les versements, les administrateurs d'un autre commerçant ou le solde
  d'un autre événement.
- **Mission qui le lève.** Aucune. **Condition de levée.** Sans objet (lectures bornées).
- **Test de borne.** Autre commerçant `404` ; aucun IBAN, aucun contact :
  `apps/api/test/integration/merchants-14m/merchant-reads.spec.ts` ; solde et agrégats :
  `apps/api/test/integration/anomalies/suspense-balance.spec.ts`,
  `apps/api/test/integration/platform-overview/platform-overview.spec.ts` ; cas d'isolement par opération dans
  `apps/api/test/integration/end-to-end/backoffice-isolation-cases/lectures-14m.cases.ts` et
  `apps/api/test/integration/end-to-end/x-roles-cases/lectures-14m.cases.ts`.
- **Renforcement du 10 décembre 2026 (revue post-fusion de la 14m, constat M4 ; décision du porteur).** `listMerchantPayouts`
  ne rend plus `external_reference` : texte libre saisi par le personnel à la confirmation du versement, il pouvait porter
  un IBAN ou un contact, hors de FR-011 (montant, statut, date, événement). Champ retiré du schéma `MerchantPayout`
  (jamais publié dans `main`), empreinte de la référence du contrat recalculée. Test de borne : liste exacte des
  propriétés et absence de la référence semée dans `merchant-reads.spec.ts`.
- **Fichiers à faire relire** : `organization/platform/platform-overview.*`. **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`.
  **Références.** OP-N310.

## ADR-339 — Back-office, écrans restants (14m) : code d'activation du caissier, émission seule (ORG-12)

Décision du porteur, 10 décembre 2026 (DM `01M9EX9WSGANQ39G838PMAC0CB`).

- **Statut** : Acceptée. **Secret d'authentification nouveau.**
- **Décision.** `resendCashierAccess` : 8 chiffres (`crypto.randomInt`), 72 h, empreinte HMAC-SHA256 à clé dédiée
  `CASHIER_CODE_HMAC_KEY` hors base, route `transient`, réauthentification, `ORGANIZER_ADMIN` seul ; émettre annule le
  précédent. L'activation, le PIN et la session du personnel restent à la mission E.
- **Risque (OP-N311).** Code fuité (journaux, audit, réponse rejouée) ; clé HMAC mal gardée.
- **Mission qui le lève.** Mission E (activation). **Condition de levée.** Activation, PIN et session livrés avec recherche
  par `user_id`, comparaison à temps constant et limite d'essais en base.
- **Test de borne.** Code absent des journaux, de l'audit, des réponses rejouées ; garde de démarrage de la clé :
  `apps/api/test/integration/identity/cashier-access.spec.ts`.
- **Complément (WP15, renforcement sans dette).** L'empreinte est liée à la personne : HMAC-SHA256(clé, `<user_id>:<code>`),
  donc deux caissiers au même code ont des empreintes différentes (`identity/cashier-access/cashier-code.ts`). Aucune
  limite d'essais n'est codée en 14m (émission seule). **Reporté à la mission E** (`PROMPTS-A-ENVOYER.md`, `PRD.md`) :
  chercher le code ouvert par `user_id` (jamais par empreinte seule), comparer à temps constant, limiter les essais en base
  (`attempts`), un seul code ouvert de 72 h. Nouvelle variable `CASHIER_CODE_HMAC_KEY` : démarrage refusé en production si
  absente, de moins de 32 octets, égale à la clé de test ou à un autre secret HMAC.
- **Fichiers à faire relire** : `identity/cashier-access/*`. **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`.
  **Références.** OP-N311.

## ADR-340 — Back-office, écrans restants (14m) : adaptateur SMS réel absent, limites du coffre SMS, limites du `notifier`

Constats des relectures de WP06, WP07 et WP09, consignés par WP15 (10 décembre 2026) ; à soumettre au porteur avec le rapport
de la mission (OP-N313 bloque la production).

- **Statut** : Acceptée comme limite constatée (aucun droit élargi) ; **faux gardé plus longtemps que prévu** pour l'adaptateur
  SMS : il n'y en a pas de réel dans la mission (règle 2 : le faux est refusé en production, et un test le prouve).
- **Décision.** Pas d'adaptateur SMS réel dans la 14m ; le coffre SMS reste sur l'anneau `SMTP_KEYRING` ; l'essai SMS s'envoie
  dans la transaction qui tient le verrou de ligne ; `SmsVaultError` rend un 500 générique ; la livraison est « au moins
  une fois » ; le lien des messages mène à l'écran des notifications ; la langue est `fr`.
- **Risque (OP-N313, OP-N314, OP-N315).** Sans adaptateur réel, **tout processus qui charge `SmsModule`, API publique
  comprise, refuse de démarrer en production** : la mise en production est impossible tant que OP-N313 n'est pas levé. Le
  SELECT de `secret_sealed` n'est pas restreint par colonnes (secret seulement scellé, jamais rendu). L'envoi sous
  verrou peut tenir une ligne longtemps avec un fournisseur lent. Un doublon de message est possible (OP-N312).
- **Raison.** Fournisseur non choisi par le porteur ; l'essai doit ouvrir le secret pour l'envoyer.
- **Mission qui le lève.** Mission d'hébergement (KMS, adaptateur réel) pour OP-N313 et OP-N314 ; mission à proposer
  (événement sur la livraison, préférence de langue) pour OP-N315. **Condition de levée.** Fournisseur choisi, adaptateur
  essayé avec compte rendu consigné, `sms.operator` ajouté à `PRODUCTION_ENABLED_SERVICES` par une PR relue ; ouverture du
  secret par une fonction `SECURITY DEFINER` ; envoi hors verrou.
- **Test de borne.** Faux SMS refusé en production, adaptateur réel refusé sans essai consigné :
  `apps/api/test/unit/notifier/notifier-production.spec.ts` ; coffre :
  `apps/api/test/unit/operator-settings/sms/sms-vault.spec.ts` ; limites du dépôt (SELECT du secret, envoi sous verrou,
  aucun adaptateur réel, `sms.operator` hors liste) : `apps/api/test/integration/invariants-cloture/consignation-14m.spec.ts`.
- **Renforcements faits, sans dette** : mot de passe géré de `cashless_notifier` (ADR-335) ; migration `0121` ; empreinte du
  code du caissier liée à la personne (ADR-339).
- **Fichiers à faire relire** : `operator-settings/sms/sms-account.repository.ts`, `sms-account.service.ts`, `sms-vault.ts`,
  `migrations/0121_reminders_fixes.sql`, `packages/ledger-sql/src/migrate.ts`. **Report.** `PROMPTS-A-ENVOYER.md`,
  `PRD.md`. **Références.** OP-N313, OP-N314, OP-N315.

## ADR-341 — Mission W : WhatsApp par l'API Cloud de Meta (codes du festivalier et notifications) et webhook public signé

Décision du porteur : 10/12/2026 ADR-341.

- **Statut** : Acceptée. Ajout rétrocompatible au contrat : `/webhooks/whatsapp` (`verifyWhatsAppWebhook`,
  `receiveWhatsAppWebhook`, `x-roles` GATEWAY, `security: []` : l'authentification est le jeton de vérification ou la signature).
- **Décision.** Compte WhatsApp **unique de la plateforme** (variables d'environnement), pour les codes du festivalier (modèle
  d'authentification, place WhatsApp de la chaîne ADR-66 / ADR-229) et pour les notifications COM-08 (canal `WHATSAPP` du
  `notifier`, modèle « utility » à variables nommées). Webhook des statuts : GET de vérification, POST signé
  `X-Hub-Signature-256` (HMAC-SHA256 du corps brut, temps constant, refus avant toute lecture du corps), corps brut conservé,
  doublons ignorés, 64 Kio. Le SMS par prestataire (PLT-09) reste inchangé et factice.
- **Sécurité.** Aucun faux en production (règle 2) ; adaptateur réel refusé tant que `whatsapp` n'est pas dans
  `PRODUCTION_ENABLED_SERVICES` ; secrets jamais journalisés ni rendus ; aucun numéro ni code dans un journal.
- **Tests.** `apps/api/test/integration/whatsapp/webhook.spec.ts` (dont la sensibilité : signature non vérifiée = test rouge),
  `apps/api/test/unit/whatsapp/whatsapp-adapter.spec.ts`, `whatsapp-production.spec.ts`, `whatsapp-trial.spec.ts`.
- **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`. **Références.** OP-N316 à OP-N320.

## ADR-342 — Mission W : limites de WhatsApp (accusés en mémoire, jeton d'environnement, numéro de test, SMS toujours factice)

- **Statut** : Acceptée comme limites constatées (aucun droit élargi ; **secret plus exposé** : jeton d'accès en variable
  d'environnement, comme l'anneau SMTP, ADR-322).
- **Décision.** (a) La chaîne du code garde son état en mémoire (ADR-229) : un accusé reçu par un autre processus n'arrête pas
  la minuterie, la bascule SMS à 10 s se fait quand même ; (b) `WHATSAPP_ACCESS_TOKEN` en variable d'environnement, jeton
  d'utilisateur système à longue durée ; (c) numéro de test du compte développeur : destinataires déclarés chez Meta, modèles
  à faire approuver ; (d) OP-N313 reste ouvert : aucun SMS réel.
- **Risque.** (a) un SMS superflu ; (b) fuite du jeton avec l'environnement du processus ; (c) pas de message de production ;
  (d) mise en production impossible tant que le SMS factice est refusé par la garde.
- **Raison.** Chaîne ADR-229 à ne pas modifier ; pas de coffre de secrets avant la mission d'hébergement ; compte
  développeur fourni par le porteur.
- **Mission qui le lève.** Mission d'hébergement (coffre) pour (b) ; mission à proposer (accusés partagés) pour (a) ; essai réel
  consigné puis PR relue pour (c) ; choix d'un fournisseur SMS pour (d). **Condition de levée.** `whatsapp` listé dans
  `PRODUCTION_ENABLED_SERVICES` avec `docs/essais/whatsapp.json`.
- **Test de borne.** `apps/api/test/integration/invariants-cloture/consignation-w.spec.ts`,
  `apps/api/test/unit/whatsapp/whatsapp-production.spec.ts`, `apps/api/test/unit/external-services/production-enabled.spec.ts`.
- **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`. **Références.** OP-N316, OP-N317, OP-N318, OP-N320.

## ADR-343 — Mission W : migration 0122 (canal WhatsApp, registre des statuts)

- **Statut** : Acceptée. Aucun droit élargi : `cashless_notifier` n'obtient rien de nouveau (mêmes deux fonctions) ;
  `cashless_app` obtient `EXECUTE record_whatsapp_webhook(bytea)` seulement, sans droit sur la table (RLS forcée, sans politique).
- **Décision.** Canal `WHATSAPP` et code d'échec `WHATSAPP_ERROR` admis ; `ops_notify_recipients` crée trois livraisons ;
  `ops_claim_deliveries` rend le numéro de la personne pour ce canal ; `whatsapp_webhook_receipt` conserve le corps brut 30 jours
  (purge de 100 lignes au plus par réception).
- **Risque.** Le corps des statuts contient des numéros de destinataires : rétention courte. Livraison « au moins une fois »
  (OP-N319).
- **Mission qui le lève.** Mission à proposer (purge planifiée, envoi idempotent). **Condition de levée.** Tâche de purge ;
  idempotence côté fournisseur.
- **Test de borne.** `apps/api/test/integration/whatsapp/webhook.spec.ts` (droits et rétention),
  `apps/api/test/integration/notifier/dispatch.spec.ts`, `packages/ledger-sql/tests/tests_w_whatsapp.sql`.
- **Fichiers à faire relire.** `migrations/0122_whatsapp_channel.sql`, `post-roles.sql` § 23. **Références.** OP-N319.

## ADR-344 — CI allégée : une exécution par changement, Jest de l'API en 4 parts, mesure de capacité ciblée

- **Statut** : Acceptée (décision du porteur du 10/12/2026 : « la CI a duré trop longtemps », options A, B et C).
- **Contexte.** Une exécution du job `ledger` durait de 43 à 60 min (Jest complet en un processus 28 min, mesure de
  capacité des instantanés 14 min) et chaque push d'une branche avec PR en lançait deux (`on: [push, pull_request]`).
  Les suites de la passerelle et de tag-format tournaient deux fois par exécution.
- **Décision.** (A) `pull_request` pour les branches, `push` pour main seulement, `workflow_dispatch` à la main.
  (B) Étape « Latence des lots et des snapshots hors ligne » sous `needs.changes.outputs.hors_ligne == 'true'` : main,
  diff vide ou illisible, chemin `offline`/`snapshot`, workflow, migration qui en parle (`tools/ci/classer.mjs`,
  `horsLigne`). (C) Job `jest-api` : Jest de l'API en 4 parts (`--shard`, matrice 1 à 4, une base par part) ; le job
  `ledger` ne relance plus la passerelle ni tag-format dans sa passe Jest.
- **Risque.** Une régression de performance des instantanés introduite par une PR hors chemins hors ligne n'est vue
  qu'au push sur main, après fusion. Une branche sans PR n'a plus de CI. Les suites de l'API ne partagent plus leur base
  avec celles qui tournent seules ensuite dans `ledger` (chaque étape seule part de la base recréée par l'étape Jest
  des autres paquets).
- **Condition de révision.** Une régression de capacité découverte sur main : élargir `CHEMIN_HORS_LIGNE` ou rétablir
  l'étape sur toute PR.
- **Test de borne.** `apps/gateway/test/startup/ci-workflow.spec.ts` (push limité à main, tout paquet testé lancé, parts
  1..N complètes, condition unique de la mesure de capacité, avec mutations) ; `tools/ci/classer.test.mjs`
  (`horsLigne`) ; `tools/ci/local.test.mjs` (une part sur le poste).

## ADR-345 — Démo locale : Stripe et Wave en réel, test de connexion sans paiement

- **Statut** : Acceptée (décision du porteur du 10/12/2026). Écart de sécurité consigné : OP-N321.
- **Contexte.** Le porteur veut prouver dans la démo que les connexions aux PSP fonctionnent. Aucune clé de test n'existe
  (pas d'accès au tableau de bord Stripe ; Wave n'a pas de bac à sable utilisable) : seules les clés de production de Xaamga
  Ticket sont disponibles.
- **Décision.** API partagée de démonstration lancée avec `PSP_ADAPTER_MODES=STRIPE:real,WAVE:real,ORANGE_MONEY:fake,PAYDUNYA:fake`
  et le coffre « fichier » hors dépôt. Une recharge crée une vraie page de paiement, abandonnée lors des essais (aucun argent
  ne bouge). La route de simulation de paiement ne s'applique plus qu'aux PSP simulés.
- **Risque.** Clés de production sur un poste et une API de développement exposée par ngrok ; paiement réel possible par toute
  personne qui a l'adresse et un compte de démo ; remboursement hors plateforme.
- **Mission qui le lève.** Hébergement de la démo sur AWS avec des clés de test. **Condition de levée.** Plus aucune clé de
  production sur le poste ni dans l'API de démonstration.
- **Test de borne.** `apps/api/test/unit/psp-dev-simulation-real-adapter.spec.ts` ; refus en production :
  `apps/api/test/unit/psp/provider-modes.spec.ts`, `apps/api/test/unit/psp-dev-simulation.spec.ts`.
- **Fichiers à faire relire.** `apps/api/src/dev/psp-simulation.service.ts`. **Références.** OP-N321, ADR-313 (UV), mission 14n.

## ADR-346 — Création des comptes du personnel par le back-office : compte de service Keycloak « gérer les utilisateurs »

- **Statut** : Acceptée par le porteur le 10/12/2026 (hors mission, « pour aller plus vite »), **écart qui affaiblit la
  sécurité** (droit plus large et secret plus exposé), consigné avant le code (CLAUDE.md, règle 1).
- **Décision.** `POST /operators/{operator_id}/staff-accounts` (`createStaffAccount`, ajout rétrocompatible au contrat) :
  l'API crée le compte de connexion sur Keycloak (identifiant : l'e-mail en minuscules, à défaut le téléphone ; mot de
  passe provisoire de 16 caractères tiré au hasard, à changer à la première connexion), puis enregistre la personne sous
  l'émetteur de l'API (`OIDC_ISSUER`), sans rôle. Le mot de passe est rendu **une seule fois** : écriture idempotente
  `transient` (un renvoi de la même clé reçoit 409, jamais la réponse), ni audit, ni journal, ni registre. Compte déjà
  présent : 409 sans modification ; serveur injoignable : 503, rien créé ; enregistrement refusé ou transaction annulée
  après la création : le compte créé est supprimé (compensation, au mieux). Remise par WhatsApp quand un modèle dédié sera
  approuvé par Meta (le modèle des codes de vérification n'est pas détourné). Adaptateur :
  `apps/api/src/identity/staff-accounts/identity-accounts.ts` ; faux refusé en production (règle 2).
- **Risque.** (a) Le secret du compte de service (`IDENTITY_ADMIN_CLIENT_SECRET`, variable d'environnement) permet, à qui
  le vole, de créer, modifier, désactiver ou supprimer **tout** compte du royaume, administrateurs de la plateforme
  compris, et d'en changer le mot de passe : `manage-users` n'est pas restreint aux seuls comptes du personnel créés par
  l'API. (b) Un administrateur d'organisateur ou de prestataire peut créer des comptes dans le royaume sans plafond (les
  rôles restent donnés par l'API, `grantRole`). (c) Le mot de passe provisoire est montré à l'écran et transmis par la
  personne qui crée le compte, hors de tout canal sûr tant que WhatsApp n'est pas branché. (d) Compensation au mieux : une
  panne entre la création du compte et la suppression laisse un compte sans personne enregistrée (sans rôle, donc sans
  accès aux données). (e) Personne inscrite par téléphone seul : Keycloak peut lui demander un e-mail à la première
  connexion (profil utilisateur par défaut).
- **Raison.** Le porteur veut créer les comptes depuis le back-office sans passer par la console Keycloak ni saisir
  `iss`/`sub` (OP-N171) ; les permissions fines de Keycloak (FGAP v2) et un coffre de secrets dépassent ce travail.
- **Mission qui le lève.** Mission d'hébergement (coffre, rotation du secret) pour (a) ; mission « connexion du personnel »
  (mission E) pour (a) restreint par permissions fines à un groupe du personnel, (b) et (c) (invitation par lien ou
  WhatsApp, plus de mot de passe montré). **Condition de levée.** Secret dans le coffre ; compte de service limité au
  groupe du personnel ; `identity.keycloak-admin` listé dans `PRODUCTION_ENABLED_SERVICES` avec
  `docs/essais/identity.keycloak-admin.json` ; mot de passe provisoire remplacé par une invitation.
- **Test de borne.** `apps/api/test/unit/identity/staff-accounts.spec.ts` (l'adaptateur n'appelle que `POST users` et
  `DELETE users/<sujet créé>` : tout autre chemin ou méthode d'administration le fait échouer ; journaux sans secret ;
  faux et réel refusés en production), `apps/api/test/integration/identity/staff-accounts.spec.ts` (mot de passe absent
  de l'audit et du registre, rejeu 409, compensation, droits),
  `apps/api/test/unit/external-services/production-enabled.spec.ts`.
- **Fichiers à faire relire par une personne.** `apps/api/src/identity/staff-accounts/identity-accounts.ts` (secret,
  mot de passe, journaux), `apps/api/src/identity/users/users.controller.ts` (`createAccount`, compensation),
  `tools/keycloak/realm-cashless.json` (droits du compte de service),
  `apps/back-office/src/features/staff/new-member-dialog.tsx` (affichage et copie du mot de passe).
- **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`. **Références.** OP-N322, OP-N171, OP-N277.

## ADR-347 — Qui paie les frais PSP : choisi par le prestataire pour chaque organisateur

- **Statut** : Acceptée par le porteur le 11/12/2026 (« le prestataire choisit pour chaque orga »), hors mission.
- **Contexte.** `psp_fee_bearer` (SPECIFICATION §4.2) était réglé par `ORGANIZER_ADMIN` aux niveaux organisateur et
  événement, sans borne : un organisateur pouvait imputer seul les frais PSP au prestataire (`OPERATOR`, compte
  `L-OPE-FPSP`) ou aux festivaliers (`CUSTOMER`). La spécification ne disait pas qui décide ; le code avait tranché sans
  ADR. Relevé par le porteur dans le back-office (niveau organisateur vu par le prestataire : « aucun réglage »).
- **Décision.** `psp_fee_bearer` est réglé par **`OPERATOR_ADMIN`** à tous ses niveaux (prestataire, organisateur,
  événement) : `apps/api/src/configuration/settings-catalog.ts` et sa copie du back-office. Aucun changement du contrat :
  le prestataire publie déjà les versions de configuration d'un organisateur (`createOrganizerConfigVersion`) et les
  réglages prestataire d'un événement (`EVENT_OPERATOR_SETTINGS_CHANGE`). Chaque version portant le contenu complet du
  niveau, chacun recopie les clés de l'autre sans les changer (seules les clés modifiées sont contrôlées).
- **Effet sur les droits.** L'organisateur perd ce réglage (resserrement) ; le prestataire le gagne aux niveaux
  organisateur et événement. Les versions déjà écrites par des organisateurs restent valables ; les modifier exige le
  prestataire.
- **Back-office.** Quand il ne reste à un niveau que des réglages d'un autre rôle, « Ajouter un réglage » nomme ce rôle au
  lieu d'afficher « Aucun réglage à ajouter ».
- **Tests.** `apps/api/test/unit/configuration/settings-catalog.spec.ts` (qui règle quoi),
  `apps/api/test/integration/organization/tenant.spec.ts` (organisateur refusé, prestataire admis, contenu complet),
  `apps/back-office/test/ui/config/config.test.tsx`.
- **Report.** `SPECIFICATION.md` §4.2, `PRD.md`, `PROMPTS-A-ENVOYER.md`.

## ADR-348 — Identifiants PSP saisis dans le back-office et déposés par l'API dans le coffre

- **Statut** : Acceptée par le porteur le 11/12/2026 (choix « secret saisi, coffre écrit », « pour permettre quelque
  chose de fonctionnel »), hors mission, **écart qui affaiblit la sécurité** (secret plus exposé, droit plus large),
  soumis avant le code (CLAUDE.md, règle 1).
- **Contexte.** Une configuration PSP ne portait qu'une RÉFÉRENCE de coffre (`psp/<titulaire>/<nom>`), le secret étant
  posé hors de la plateforme (console AWS, fichier du poste en démo). Aucun secret ne passait par le navigateur ni
  par l'API.
- **Décision.** Nouvelle opération `storePspSecret` (`POST /organizers/{organizer_id}/psp-secrets`, OPERATOR_ADMIN,
  ajout rétrocompatible) : identifiants par fournisseur (Wave, Stripe, PayDunya ; Orange Money simulé, refusé) et secret
  de signature des notifications ; l'API contrôle le titulaire (le prestataire ou une de ses parties, jamais la
  plateforme), tire le nom au hasard, dépose dans le coffre (`store` du port : AWS `CreateSecret`, fichier `wx` 0600,
  faux en mémoire) et rend la référence seule. Écriture seule : aucune lecture, aucun écrasement. Le back-office
  enchaîne dépôt puis `createPspConfiguration` ; l'activation reste à deux personnes.
- **Risque.** (a) Le secret transite par le navigateur, le relais du back-office et l'API (TLS ; jamais journalisé, ni
  audité, ni gardé dans le registre d'idempotence : seule l'empreinte HMAC du corps y est) ; un poste compromis ou une
  session volée d'OPERATOR_ADMIN peut déposer des identifiants de son choix (sans effet tant que l'activation à deux
  n'a pas eu lieu). (b) L'API gagne le droit d'écrire dans le coffre (`secretsmanager:CreateSecret` sur `psp/*`) : une
  API compromise peut créer des secrets (pas en lire de nouveaux, pas en remplacer). (c) Secrets orphelins si la
  configuration n'est jamais créée (dépôt puis abandon) ; aucun nettoyage. (d) Pas de réauthentification récente exigée
  par l'API sur cette route (comme les autres écritures du personnel, OP-N277).
- **Raison.** Rendre la configuration PSP utilisable par le prestataire sans accès à AWS ni au poste.
- **Mission qui le lève.** Mission d'hébergement (droits IAM limités, journal CloudTrail des dépôts, nettoyage des
  orphelins) ; mission « connexion du personnel » pour (d). **Condition de levée.** Droit `CreateSecret` restreint et
  audité côté AWS ; réauthentification récente exigée ; `psp.secrets` essayé et listé dans `PRODUCTION_ENABLED_SERVICES`.
- **Test de borne.** `apps/api/test/unit/psp/psp-secret-store-write.spec.ts` (aucun coffre ne remplace, ne modifie ni ne
  supprime un secret ; aucune réponse du contrat ne rend d'identifiants ; fichier 0600 exclusif, aucun lien symbolique),
  `apps/api/test/integration/psp-configurations/psp-secrets.spec.ts` (secret absent de la réponse, de l'audit et du
  registre ; titulaires ; droits).
- **Fichiers à faire relire par une personne.** `apps/api/src/psp/file/file-psp-secret-store.ts`,
  `apps/api/src/psp/aws/secrets-manager-store.ts`, `apps/api/src/psp-configurations/psp-configurations.service.ts`
  (`storeSecret`), `apps/api/src/psp-configurations/psp-configurations.dto.ts` (`parsePspSecretCreate`),
  `apps/back-office/src/features/psp/create-psp-dialog.tsx`.
- **Report.** `PROMPTS-A-ENVOYER.md`, `PRD.md`, `docs/SERVICES-EXTERNES.md` § 2.4. **Références.** OP-N323, OP-N277.

## ADR-349 — La configuration du niveau organisateur est réglée par le prestataire seul

- **Statut** : Acceptée par le porteur le 11/12/2026 (« pour les configurations du prestataire et des orga, tout doit être
  contrôlé uniquement par le prestataire »), hors mission. Prolonge ADR-347 (frais PSP) à toutes les clés du niveau.
- **Décision.** `regulatingRole` rend `OPERATOR_ADMIN` aux niveaux `OPERATOR` **et** `ORGANIZER`, pour toute clé (API et
  copie du back-office) ; `createOrganizerConfigVersion` n'admet plus que `OPERATOR_ADMIN` (`x-roles` et description du
  contrat mis à jour, référence de stabilité ré-épinglée). L'`ORGANIZER_ADMIN` garde la lecture
  (`listOrganizerConfigVersions`) ; le back-office lui montre ce niveau en lecture seule.
- **Hors décision.** Le niveau **événement** ne change pas (choix du porteur du même jour) : l'organisateur y règle encore
  compte festivalier, modes d'activation, bracelet perdu, remboursement en espèces maximal (dans le plafond du
  prestataire), délai d'annulation, ordre de dépense et portée du portefeuille ; le prestataire, les réglages des terminaux
  et des cartes, et les frais PSP.
- **Effet sur les droits.** Resserrement pour l'organisateur ; aucun droit nouveau pour le prestataire hors de son
  périmètre (il publiait déjà ce niveau pour ses propres clés). Les versions déjà publiées par des organisateurs restent
  valables.
- **Tests.** `apps/api/test/unit/configuration/settings-catalog.spec.ts`, `apps/api/test/integration/organization/tenant.spec.ts`
  (organisateur : lecture oui, publication 403 ; prestataire : toutes les clés), matrice `x-roles`,
  `apps/back-office/test/ui/config/config.test.tsx`.
- **Report.** `SPECIFICATION.md` §4.1, `PRD.md`, `PROMPTS-A-ENVOYER.md`.

## ADR-350 — La plateforme lit la dette du guichet par le chemin du prestataire

- **Statut** : Acceptée par le porteur le 11/12/2026 (« la dette du guichet ne permet de rien afficher, donne l'accès »),
  hors mission. Lève en partie OP-N237 (ADR-315).
- **Contexte.** `getDeskDebt` (`/ledgers/{ledger_id}/desk-debt`) déclare `PLATFORM_ADMIN`, mais une personne de la
  plateforme n'a pas de prestataire : sans `{operator_id}` dans le chemin, `IdentityTenantContext` lui répond 403.
  L'écran PLT-11 restait vide.
- **Décision.** Ajout rétrocompatible `getOperatorDeskDebt` (`GET /operators/{operator_id}/ledgers/{ledger_id}/desk-debt`),
  même réponse, prestataire du chemin : la règle existante s'applique (la plateforme vise n'importe quel prestataire, un
  rôle de prestataire le sien seulement ; grand livre d'un autre prestataire que celui du chemin : 404, par le
  cloisonnement de la base). Aucun rôle ni droit de base nouveau : la plateforme lisait déjà les autres données d'un
  prestataire par ce même mécanisme (`listEvents`, etc.). Le back-office lit la dette par cette route.
- **Hors décision.** Le passage en créance (`requestDeskDebtWriteoff`, à deux `PLATFORM_ADMIN`) reste refusé par HTTP :
  la demande serait créée au niveau du prestataire, où une personne de la plateforme ne décide pas les approbations. Le
  back-office affiche une note au lieu du bouton (`WRITEOFF_FROM_BACK_OFFICE`, fermé) ; OP-N237 garde ce point.
- **Tests.** `apps/api/test/integration/platform-conversion/desk-debt.spec.ts` (lecture par la plateforme, 404 sur un autre
  chemin, refus des rôles sans droit ; 403 inchangé sur les routes sans prestataire), matrice `x-roles`, balayage
  `media-isolation.spec.ts`, `apps/back-office/test/ui/desk-debt/desk-debt.test.tsx`.
- **Report.** `PRD.md`, `PROMPTS-A-ENVOYER.md`, OP-N237.

## ADR-351 — Mission C : guichet « Autre » en modèle `PLATFORM`, sans deux détenteurs

- **Statut** : Acceptée par le porteur le 11/12/2026 (mission `guichet-deux-detenteurs-01M9K9KD`, specify :
  `DM-01M9K9MFB9FE6F3R14CFVF5XBD`, `DM-01M9K9MRC2437ZSY8FXRWRBFSP`, `DM-01M9K9N1C7V2V3CK1S5DA5XDX3` ; plan :
  `DM-01M9KAD8QBQ6P26BRX0YACFWSB`, `DM-01M9KADGB237T40QX8SC0RA4WK`). Précise ADR-292, ADR-293, ADR-298 et ADR-302 pour
  les grands livres `PLATFORM` ; suit ADR-313.
- **Contexte.** La SPEC 2.0 prévoyait pour la mission C deux détenteurs (`A-DETENTEUR-*`, `holder_position`, G9,
  compensation). ADR-313 les a remplacés pour tout grand livre ouvert après 0106.
- **Décision.**
  1. `A-DETENTEUR-*`, `holder_position`, G9 et compensation ne sont pas codés ; `LEGACY` inchangé, sans moyen « Autre ».
  2. `createDeskTopup` (moyens `CASH`, `OTHER`) remplace `createCashTopup`, retirée du contrat (ADR-307).
  3. `TOPUP_OTHER` : `A-AUTRE-<moyen>` → `C-CONVERSION` → `L-WAL-P`, en ligne seulement, plafonds sans découpage.
  4. Preuve au-delà de `other_payment_proof_threshold` (10 000), jeton d'un superviseur distinct au-delà de
     `other_payment_supervisor_threshold` (50 000), réglés par l'organisateur sous plafonds du prestataire ; garde en
     base en plus de la route.
  5. Le caissier déclare chaque moyen au comptage, à l'aveugle (plus strict que la réponse du plan, qui la plaçait à la
     fermeture) ; `CASH_CLOSE` met espèces et totaux « Autre » sur `A-TRANSIT` : une seule dette du guichet, soldée par
     `CASH_DEPOSIT`, dont les droits ne changent pas ; `desk_debt` et `DESK_DEBT_OPEN` comptent `A-AUTRE-*`.
  6. Rapprochement des relevés « Autre » par l'existant ; `listOtherPaymentGaps` ; perte confirmée par l'action à deux
     `OTHER_PAYMENT_LOSS` (`ADJUSTMENT`, payeur `cash_diff_bearer`, crédit `A-TRANSIT`).
- **Risques.** Un caissier valide un achat sans paiement reçu : borné par les seuils, la preuve, le superviseur et le
  rapprochement a posteriori. Production fermée par OP-B3.
- **Références.** SPEC 2.0 §5, §8.5, §11.2, §11.3 ; `kitty-specs/guichet-deux-detenteurs-01M9K9KD/plan.md`.

**Complément du 22/12/2026 (mission RS, WP08), confirmé par le porteur.** `createDeskTopup` entre dans la liste fermée des
opérations du jeton d'approbation (`ApprovalTokenCreate.operation_id`, `createApprovalToken`) : le contrat l'avait omis, et tout
achat « Autre » au-dessus de `other_payment_supervisor_threshold` était refusé. Règles du jeton inchangées (SPEC §3.4) : 5 min,
usage unique, lié à l'action et au terminal, valideur `SUPERVISOR` de l'événement distinct du caissier. Risque accepté : un
superviseur complice ou un code volé permet un gros achat « Autre » sans paiement réel ; le rapprochement avec le relevé (§11.3)
le fait apparaître après coup.

**Écarts constatés à l'implémentation (mission RS, 22/12/2026).** Migrations `0136` à `0138`, puis `0142` à `0144`. Renforcements :

- une opération en espèces n'est admise que sur la session de caisse de la personne elle-même, au central comme à la passerelle ;
- une perte n'est demandée et exécutée que si la session de caisse de l'achat est fermée ;
- une session ne se ferme pas sur un comptage périmé (ADR-421) ;
- le plafond mensuel compte `TOPUP_OTHER` dans le refus, la marge annoncée et la passerelle (ADR-423).

Limites consignées : comptage de la session d'un autre caissier refusé par l'API seule, pas par la base ; contre-passation partielle
admise par la base (ADR-419, OP-N379) ; argent reçu après une perte (OP-N384) ; comptage sans terminal (ADR-422, OP-N385).

## ADR-352 — Photo du reçu « Autre » chiffrée en base, clé dans la configuration du processus

- **Statut** : Acceptée par le porteur le 11/12/2026 (`DM-01M9KACSPWAK6D58NJFFC8YRGF`, `DM-01M9KAD17R70BH320981TVEEMS`).
  **Écart de sécurité accepté** (secret plus exposé : règle du 13/10/2026), OP-N324 ; durée de garde d'un achat jamais
  rapproché : OP-N325.
- **Contexte.** La preuve d'un achat « Autre » peut être une photo du reçu, donnée personnelle à effacer 90 jours après
  le rapprochement. Le stockage S3 du projet est en Object Lock COMPLIANCE (aucune suppression possible).
- **Décision.** Photo JPEG ou PNG (≤ 2 Mio) chiffrée par l'API en AES-256-GCM (anneau `RECEIPT_KEYRING`,
  `RECEIPT_ACTIVE_KID`, format et AAD sur le modèle d'`iban-vault.ts`), stockée dans `receipt_photo` ; lue seulement par
  `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` de l'événement, chaque lecture auditée ; effacée par `purge_receipt_photos`
  (processus de maintenance) 90 jours après le rapprochement ou la perte confirmée ; démarrage refusé en production sans
  anneau ; jamais dans un journal.
- **Risque.** La clé est dans la configuration du processus public (comme `IBAN_KEYRING`) : quiconque lit cette
  configuration et la base lit les photos.
- **Levée.** Mission d'hébergement : clé tenue par le KMS (chiffrement par enveloppe). Condition : aucune clé de photo en
  clair dans la configuration du processus public.
- **Tests de borne.** Lecture refusée à tout autre rôle ; démarrage refusé en production sans anneau ; aucun octet de
  photo dans les journaux des tests.
- **Alternatives écartées.** S3 chiffré par KMS (nouveau service externe, production fermée jusqu'à un essai réel).

**Livré par la mission RS (22/12/2026).** Lieu de stockage modifié par ADR-417 : le chiffré est dans un compartiment S3 privé,
`receipt_photo` n'en garde que la référence. Le chiffrement, les lecteurs, l'audit et les durées ne changent pas.

- L'anneau n'est lu que par le processus public (`receiptKeyringSettings()`, hors de `loadConfig`) : les autres processus démarrent
  sans lui et ne peuvent pas ouvrir une photo.
- Configuration de production du processus public : `RECEIPT_KEYRING`, `RECEIPT_ACTIVE_KID`, `PHOTO_STORE` (`real`, valeur par
  défaut en production ; `fake` y est refusé) et `PHOTO_STORE_BUCKET`, distinct du compartiment des scellements. Maintenance :
  `PHOTO_STORE`, `PHOTO_STORE_BUCKET` et `RECEIPT_PURGE_INTERVAL_SECONDS` (60 à 86 400, 86 400 par défaut), jamais l'anneau.
- Le vrai stockage reste refusé au démarrage tant que `photo-store` n'est pas dans `PRODUCTION_ENABLED_SERVICES`, liste vide aujourd'hui :
  il y entre après un essai réel (mission HE).
- `PHOTO_STORE_DIR` ne sert qu'au stockage factice, hors production.
- Stockage indisponible : `503`, rien n'est écrit. `device-keys-503.spec.ts` comptait les réponses `503` du contrat sans ces deux
  opérations ; il les compte désormais.

## ADR-353 — Profil de l'utilisateur : la minimisation de §13.5 est élargie

- **Statut** : Acceptée par le porteur le 12/12/2026 (mission `profil-utilisateur-01M9MNK0`, specify :
  `DM-01M9MNM4EDF35GMPPDCN1YPAJH`, `DM-01M9MNMKJV81XZP7QJYSHT2QGS`, `DM-01M9MNMTYNNMNAP5ZZY2ZHS9Y1`,
  `DM-01M9MP502QNFRGHDGPM6SWCJKB`, `DM-01M9MP5EZ4RYNY87FY8M6VC7D7`, `DM-01M9MP5PB923BAWVNF8Q677K1K` ; plan :
  `DM-01M9MQ01C2AS41P6YB0189THWA`). Amende SPECIFICATION §13.5 (minimisation).
- **Contexte.** §13.5 ne permet qu'un numéro de téléphone vérifié par compte. Le porteur veut un profil (besoin du
  02/12/2026) pour informer l'utilisateur, produire des statistiques anonymisées pour les organisateurs et, plus tard,
  contrôler l'âge à la vente.
- **Décision.**
  1. Champs : date de naissance, sexe (`FEMALE`, `MALE`, `UNDISCLOSED`), ville, quartier, photo facultative. Portée : le
     compte festivalier (`customer_identity`) et la personne du personnel (`app_user`, personne de la plateforme
     comprise). Un festivalier anonyme (bracelet sans compte) n'a aucun profil ni donnée personnelle.
  2. Finalité écrite de chaque champ. Date de naissance : information, statistiques anonymisées, contrôle d'âge (mission
     KA). Sexe : information et statistiques anonymisées. Ville et quartier : information et statistiques futures, à
     confirmer par le juriste (OP-N327). Photo : information de l'utilisateur seulement.
  3. Obligatoires : date de naissance et sexe (et, pour le personnel, numéro vérifié par code). Facultatifs : ville,
     quartier, photo. Profil demandé à chaque connexion, jamais bloquant ; le blocage viendra avec le contrôle d'âge (KA).
  4. Aucune condition d'âge à la création du compte dans cette version ; l'avis du juriste précède la production
     (OP-N327).
  5. Purge : le profil et la photo sont effacés à `rules.retention_days` (défaut 395 jours, OP-N12) après la dernière
     activité, par le processus de maintenance.
  6. Code à usage unique (changement de numéro du festivalier, vérification du numéro du personnel) : les constantes
     existantes de `customer-auth.service.ts` (code valable 300 s, 3 demandes par 15 minutes et par numéro, 5 essais,
     blocage 30 minutes), **plus strictes que NFR-004** (10 minutes, 5 demandes par heure). Renforcement, consigné ici.
- **Hors décision.** Anonymisation du **compte** festivalier (numéro, historique nominatif) : lacune antérieure, rendue
  visible par K, consignée OP-N328 (FR-013 range le téléphone dans le profil ; K n'anonymise que les champs du profil).
  Contrôle d'âge à la vente : mission KA.
- **Risques.** Données personnelles sensibles (sexe, photo, date de naissance de possibles mineurs) : production fermée
  jusqu'à l'avis du juriste (loi sénégalaise 2008-12, CDP), OP-N327.
- **Tests de borne (prévus).** `packages/ledger-sql/tests/tests_user_profile.sql`, `tests_user_profile_functions.sql`,
  `apps/api/test/integration/profile/**` : date future refusée, sexe hors liste refusé, bracelet anonyme sans profil,
  profil récent conservé et profil échu purgé, constantes du code à usage unique.
- **Report.** `SPECIFICATION.md` §13.5, `PRD.md` §2.11, `PROMPTS-A-ENVOYER.md` (missions K, KA). **Références.** OP-N12,
  OP-N327, OP-N328.

## ADR-354 — Photo du profil chiffrée en base, clé dans la configuration du processus

- **Statut** : Acceptée par le porteur le 12/12/2026 (`DM-01M9MPZJM0RFW5HTE0KDBZK0SD`). **Écart de sécurité accepté**
  (secret plus exposé : règle du 13/10/2026), OP-N326. Suit le modèle d'ADR-352.
- **Contexte.** La photo du profil est une donnée personnelle sensible, à effacer à la demande ou à la purge. Le stockage
  S3 du projet est en Object Lock COMPLIANCE (aucune suppression possible).
- **Décision.** Photo JPEG ou PNG (≤ 2 Mio, type reconnu par les octets magiques) chiffrée par l'API en AES-256-GCM
  (anneau `PROFILE_KEYRING`, clé active `PROFILE_ACTIVE_KID`, format sur le modèle d'`iban-vault.ts`), avec une AAD liée
  au propriétaire (une photo ne s'ouvre pas avec l'enveloppe d'un autre compte). Stockée dans `profile_photo`. Suppression
  à tout moment par l'utilisateur et par la purge. Démarrage refusé en production sans anneau. Jamais dans un journal.
- **Risque.** La clé est dans la configuration du processus public (comme `IBAN_KEYRING`, `RECEIPT_KEYRING`) : quiconque
  lit cette configuration et la base lit les photos. Les métadonnées EXIF ne sont pas retirées (research R-02).
- **Raison de l'écart.** Aucun KMS réel avant la mission d'hébergement ; un stockage externe ajouterait un service que
  la production fermée ne peut pas essayer.
- **Levée.** Mission d'hébergement : clé tenue par le KMS (chiffrement par enveloppe). Condition : aucune clé de photo en
  clair dans la configuration du processus public (OP-N326).
- **Portée resserrée (13/12/2026, revue post-fusion de K, constat M2).** Le code fusionné faisait lire et exiger
  l'anneau par `loadConfig`, donc par tous les processus de l'API (maintenance, notifier, psp-poller, snapshot…), au-delà
  de l'écart accepté. Corrigé sur choix du porteur : l'anneau est lu par `profileKeyringSettings`, appelé par le seul
  `ProfileVaultModule`, importé par le seul `AppModule` (processus public). Garde :
  `apps/api/test/unit/profile/vault/profile-keyring-scope.spec.ts` (échoue si `loadConfig` le relit ou si un autre
  module ou processus l'importe).
- **Tests de borne (prévus).** Démarrage refusé en production sans anneau ; photo lisible d'aucun autre compte ; photo
  illisible après suppression et après purge ; GIF, SVG ou HTML déguisé refusé ; plus de 2 Mio refusé ; aucun octet de
  photo dans les journaux.
- **Fichiers à faire relire par une personne.** Le coffre de la photo (`apps/api/src/profile/`) et la configuration de
  l'anneau, à la fusion.
- **Report.** `PRD.md`, `PROMPTS-A-ENVOYER.md` (mission d'hébergement). **Références.** OP-N326, OP-N324, ADR-352.

## ADR-355 — Lecture nominative du profil et statistiques d'audience

- **Statut** : Acceptée par le porteur le 12/12/2026 (specify : `DM-01M9MNMBXWEXFHMK5D08EV619H`,
  `DM-01M9MP57FW0ZKW1P19AHVQF5X7`, `DM-01M9MPRBKQES2GSCRQF989SAHF` ; plan : `DM-01M9MPZT07QR9XWVFEMEX54T5V`,
  `DM-01M9MQ08S21VQCBJQ9D0NP6RSR`). Suit ADR-350 pour le chemin de la plateforme.
- **Contexte.** Le profil est nominatif ; un organisateur n'a pas à le lire, mais veut connaître son public.
- **Décision.**
  1. Lecteurs du profil nominatif : l'utilisateur lui-même ; `OPERATOR_ADMIN` pour les festivaliers et le personnel de
     son prestataire ; `PLATFORM_ADMIN` par `/operators/{operator_id}/…` (prestataire désigné dans le chemin, modèle
     ADR-350). Le profil d'une personne de la plateforme n'est lu que par elle-même. Aucun autre rôle.
  2. Chaque lecture par un tiers ajoute une ligne à `audit_log` : identifiants seuls, aucune valeur du profil.
  3. Les identifiants de l'URL sont des UUID opaques ; jamais de donnée personnelle en chemin ou en requête.
  4. Statistiques par événement (`/events/{event_id}/audience-stats`) : grille tranche d'âge × sexe, **aucun total**,
     case de moins de 5 personnes masquée. Lecteurs : `ORGANIZER_ADMIN` **et** `OPERATOR_ADMIN` (liste validée par le
     porteur, `DM-01M9MQ08S21VQCBJQ9D0NP6RSR`). Population : comptes festivaliers ayant un portefeuille sur le grand
     livre de l'événement ; le personnel n'y entre pas.
  5. **E13 (porteur, 12/12/2026, après WP10).** `searchCustomerByPhone` rend `customer_id` à
     `OPERATOR_ADMIN` seul (lien « Profil » du back-office) ; `null` pour `ORGANIZER_ADMIN` et
     `SUPERVISOR`, qui ne voient que `customer_ref` masqué. Ajout rétrocompatible au contrat ;
     aucun rôle ne voit plus qu'il ne peut déjà lire.
- **Risques.** Un `OPERATOR_ADMIN` lit des profils nominatifs de son prestataire : borné par le cloisonnement du
  prestataire (autre prestataire : 404) et l'audit de chaque lecture. Recoupement d'une case masquée par différence :
  borné par l'absence de total et de marge.
- **Tests de borne (prévus).** Rôles exclus refusés (`ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`,
  `PERSONALIZER`) ; profil d'un autre prestataire : 404 ; `PLATFORM_ADMIN` sans prestataire dans le chemin : refusé ;
  profil d'une personne de la plateforme lu par un tiers : refusé ; ligne d'audit sans valeur du profil ; test « aucune
  donnée personnelle en chemin ou en requête » ; case de 1 à 4 masquée, aucun total, événement d'un autre organisateur
  refusé ; `customer_id` de la recherche `null` pour `ORGANIZER_ADMIN` et `SUPERVISOR` (E13).
- **Report.** `PRD.md` §2.11, `PROMPTS-A-ENVOYER.md`. **Références.** ADR-350, ADR-353.

## ADR-356 — Mission K : cinq routes du personnel hors de la garde d'idempotence RISK-2

- **Statut** : Acceptée par le porteur le 13/12/2026 (écart qui affaiblit un contrôle, règle 1 ; OP-N329).
- **Contexte.** La garde RISK-2 (`apps/api/test/unit/idempotency-guard.spec.ts`) exige que toute route
  `@Idempotent` écrive par la transaction d'idempotence (`@IdempotentTransaction()`). Cinq routes du personnel de K
  (`StaffPhoneController.request` et `.confirm`, `StaffUserProfileController.put`, `.putPhoto`, `.deletePhoto`)
  écrivent par les fonctions `staff_*` (EXECUTE à `cashless_app` seul). Pour une personne de la plateforme, la
  transaction d'idempotence est celle de `cashless_platform`, qui n'a pas ce droit, et l'intercepteur exige
  `PLATFORM_ADMIN` pour toute écriture de la plateforme.
- **Décision.** Les cinq routes gardent leur transaction propre ; elles sont listées nommément comme exception de la
  garde (`RISK2_EXCEPTIONS`, liste fermée et exacte : une sixième route, ou une route devenue conforme restée dans la
  liste, fait échouer la garde). Aucun droit n'est élargi. La sixième route fautive de K
  (`CustomerPhoneController.request`) est rendue conforme.
- **Risques.** Panne entre l'écriture métier et l'enregistrement d'idempotence : un rejeu peut rendre la réponse sans
  l'écriture, ou refaire l'écriture. Borné : le PUT et le DELETE du profil et de la photo sont idempotents par nature ;
  la demande de code est limitée (3 par 15 min, code de 5 min, 5 essais) ; la confirmation compte l'essai faux dans sa
  propre transaction.
- **Options écartées.** EXECUTE des `staff_*` à `cashless_platform` et contrainte `PLATFORM_ADMIN` adaptée (droit
  plus large) ; fonctions SQL dédiées (migration 0128, report de la PR).
- **Levée.** Mission à fixer par le porteur : fonctions dédiées appelables sous la transaction de la plateforme, sans
  élargir `staff_*` ; condition : les cinq routes conformes et `RISK2_EXCEPTIONS` vide.
- **Report.** `PRD.md` §2.11, `PROMPTS-A-ENVOYER.md`, `POINTS_OUVERTS.md` (OP-N329). **Références.** ADR-353, ADR-355.

## ADR-357 — Mission K : fonctions DEFINER du numéro et du personnel, identité fournie par l'API

- **Statut** : Acceptée par le porteur le 13/12/2026 (revue post-fusion de K, constats m1 et m2 ; OP-N330).
- **Contexte.** La revue post-fusion de K (`kitty-specs/profil-utilisateur-01M9MNK0/mission-review-report.md`) a relevé
  deux choix de droits sans ADR. (m1) `customer_phone_apply(operator_id, customer_id, phone)` (`0127`, § 7), choisie au
  cycle 2 de WP07 : `cashless_app` n'a aucun UPDATE sur `customer_identity` ; le numéro de connexion du festivalier ne
  change que par cette fonction, pour un seul compte, après la consommation du code contrôlée par l'API. (m2) Les
  fonctions `staff_*` (`0127`) reçoivent `(p_user_id, p_operator_id)` de l'API (tirés du jeton) et ne les relient à
  aucune identité de session dans la base ; elles vérifient seulement que la personne est ACTIVE et rattachée à ce
  prestataire. Leur propriétaire ignore la RLS forcée, comme les `ops_*` (post-roles § 12c).
- **Décision.** (m1) Droit accepté et consigné : **renforcement** par rapport à un UPDATE direct (une ligne, un numéro,
  codes CL084 et CL085), sans dette propre. (m2) Limite acceptée et consignée (OP-N330) : la base croit l'API sur
  l'identité de l'appelant, pour ces fonctions comme pour `customer_phone_apply`.
- **Risque.** Qui contrôle le processus public ou la connexion `cashless_app` peut lire ou écrire le profil, la photo et
  les défis de numéro de toute personne ACTIVE du personnel, et rediriger un compte festivalier vers un numéro de son
  choix ; rien de plus (pas d'autre table, pas d'autre rôle).
- **Bornes et tests.** EXECUTE à `cashless_app` seul, REVOKE de PUBLIC (`post-roles.sql`, section 24) ; échouent si un
  autre rôle obtient le droit : `packages/ledger-sql/tests/tests_execute_grants.sql` (liste des fonctions de K) et
  `tests_user_profile_functions.sql` (droits, `search_path`, personne d'un autre prestataire ou désactivée refusée,
  numéro déjà pris).
- **Options écartées.** Lier les fonctions à une identité de session de la base : chantier commun à tous les `ops_*`,
  sans gain tant que l'API pose elle-même cette identité.
- **Levée.** Mission à fixer par le porteur, avec les `ops_*` : identité de l'appelant prouvée à la base (jeton vérifié
  ou rôle par personne). Condition : aucune fonction DEFINER de K ne prend l'identité de l'appelant en paramètre.
- **Report.** `POINTS_OUVERTS.md` (OP-N330), `PRD.md` §2.11, `PROMPTS-A-ENVOYER.md`. **Références.** ADR-353 à ADR-356.

## ADR-358 — Mission E : portée `EVENT` de `SUPERVISOR` et `CASHIER` imposée par l'API, contrainte en base inchangée

- **Statut** : Acceptée par le porteur le 13/12/2026 (plan de la mission E, `personnel-droits-01M9R1ES`) ; écart de
  sécurité consigné : OP-N331.
- **Contexte.** La SPEC 2.0 §3.2 refuse la portée `ORGANIZER` pour `SUPERVISOR` et `CASHIER` ; la contrainte `role_assignment_role_scope` (`0003`) l'accepte encore. La resserrer casse fixtures et générateurs de `packages/ledger-sql`.
- **Décision.** `grantRole` refuse la portée `ORGANIZER` pour ces rôles (`422`, `ROLE_SCOPES` de `role-rules.ts`) ; la migration `0128` retire les lignes actives hors règle (auditées) ; la contrainte en base reste large (`DM-01M9R2FKBPZP6M5RMQT62VPVVN`).
- **Risque.** Une écriture qui contourne l'API (connexion `cashless_app` compromise, fonction future) peut encore poser une portée `ORGANIZER` ; la personne agirait alors sur tous les événements de l'organisateur.
- **Bornes et tests.** pgTAP `tests_role_scope_bound.sql` (aucune ligne active `ORGANIZER` pour ces rôles ; liste des portées figée) ; Jest : `grantRole` portée `ORGANIZER` → `422`.
- **Options écartées.** Contrainte en base resserrée avec fixtures corrigées.
- **Levée.** Mission à fixer par le porteur ; condition : `role_assignment_role_scope` n'accepte plus `ORGANIZER` pour ces rôles.
- **Report.** `POINTS_OUVERTS.md` (OP-N331), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-359 — Mission E : compte de service Keycloak élargi à la désactivation, la réactivation et au PIN du personnel

- **Statut** : Acceptée par le porteur le 13/12/2026 (plan de la mission E, `personnel-droits-01M9R1ES`) ; écart de
  sécurité consigné : OP-N332.
- **Contexte.** Désactiver un compte doit fermer l'accès au serveur d'identité ; poser le PIN d'un caissier se fait dans le royaume terminal. Le compte `cashless-staff-admin` n'appelle aujourd'hui que `POST users` et `DELETE users/<sub>`.
- **Décision.** Élargi à `PUT users/<sub>` (`enabled`) et `PUT users/<sub>/reset-password` (royaume `cashless-terminal`), bornés par permissions fines au groupe du personnel (`DM-01M9R2G1YS9ED6EVPQFCTD9DG2`). La base fait foi ; Keycloak est rattrapé par réessai.
- **Risque.** Le secret du compte de service permet de bloquer ou de réinitialiser le PIN de tout le personnel de la plateforme (pas des comptes d'administration de Keycloak).
- **Bornes et tests.** `staff-accounts.spec.ts` : liste fermée des chemins et méthodes ; essai du royaume : refus sur un compte hors du groupe du personnel.
- **Options écartées.** Ne pas élargir (désactivation côté plateforme seule).
- **Levée.** Mission à fixer par le porteur ; condition : un compte de service par prestataire, ou opérations portées par Keycloak lui-même.
- **Extension (porteur, 13/12/2026, `DM-01M9R3Y835642XRJSP512S325Q`).** Le royaume `cashless-terminal` a son propre compte
  de service, `cashless-terminal-admin`, au secret distinct, borné à une liste fermée testée (créer, activer et
  désactiver, poser le PIN à l'activation seulement, retirer le PIN, lire et lever le blocage de force brute) ; faux
  refusé en production. Risque propre : avec ce secret, poser un PIN connu puis ouvrir une session au nom d'un caissier.
- **Extension (porteur, 13/12/2026, WP06, `DM-01M9RMJG31W4Y0GK06YK2D8HX7`).** Pour retirer le PIN, Keycloak exige
  l'identifiant de l'authentifiant : `cashless-terminal-admin` lit `GET users/<id>/credentials` (métadonnées, aucun
  secret), pour cette seule cible, puis le supprime. La liste fermée gagne cette lecture ; `terminal-admin-bounds.spec.ts`
  la borne à ce chemin. Constaté au même lot : le rôle `manage-users` du compte vaut pour tout le royaume
  `cashless-terminal` (qui ne contient que les comptes miroirs du personnel) ; la borne est la liste fermée de l'API.
- **Report.** `POINTS_OUVERTS.md` (OP-N332), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-360 — Mission E : PIN des caissiers et superviseurs vérifié dans un royaume Keycloak dédié, par échange direct

- **Statut** : Acceptée par le porteur le 13/12/2026 (plan de la mission E, `personnel-droits-01M9R1ES`) ; écart de
  sécurité consigné : OP-N333.
- **Contexte.** La SPEC 2.0 §3.3 veut le PIN vérifié par le serveur d'identité, seul émetteur des jetons de personne. L'API reçoit le PIN du terminal.
- **Décision.** Royaume `cashless-terminal`, PIN = mot de passe ; seuls les clients confidentiels `cashless-terminal-session` et `cashless-terminal-approval` (durée de jeton propre à chacun) ont le *direct grant* (ROPC) ; l'API compte les essais en base avant l'appel ; Keycloak garde sa protection contre la force brute, à un seuil plus haut (`DM-01M9R2F4QRAX7TF3FYNDQARZW0`).
- **Risque.** Le PIN transite par l'API (jamais journalisé ni stocké) ; le *direct grant*, déconseillé par OAuth 2.1, est ouvert dans ce royaume.
- **Bornes et tests.** `terminal-realm.spec.ts` : `cashless-terminal-session` et `cashless-terminal-approval` seuls clients à *direct grant*, aucun autre flux ; Jest : essai compté avant l'appel, 0 dépassement sur 20 essais parallèles.
- **Options écartées.** PIN vérifié par un processus de l'API puis échange de jeton ; API signataire (contraire à ADR-289).
- **Levée.** Mission à fixer par le porteur ; condition : le terminal s'authentifie lui-même chez Keycloak.
- **Report.** `POINTS_OUVERTS.md` (OP-N333), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-361 — Mission E : jeton du caissier lié au terminal en base, et non par certificat (RFC 8705)

- **Statut** : Acceptée par le porteur le 13/12/2026 (plan de la mission E, `personnel-droits-01M9R1ES`) ; écart de
  sécurité consigné : OP-N334.
- **Contexte.** La SPEC 2.0 §3.2 et §3.3 veut un jeton lié au certificat du terminal. Quand l'API obtient le jeton pour le terminal, Keycloak ne voit pas ce certificat ; aucun vérificateur ne contrôlait cette liaison jusqu'ici.
- **Décision.** Table `staff_session` (`jti`, personne, terminal, fin ≤ 12 h) ; l'API et la passerelle (`edge_staff_session`, répliquée) refusent le jeton présenté par un autre terminal (`DM-01M9R3AMPG3NAB82S41Q6VV0QX`).
- **Risque.** La passerelle hors ligne s'appuie sur sa dernière réplication : un retrait fait pendant la coupure n'y vaut qu'à la réplication suivante (comme SPEC §3.3).
- **Bornes et tests.** Jest : jeton présenté par un autre terminal → `401` ; passerelle : idem sur `edge_staff_session`.
- **Options écartées.** Terminal en mTLS chez Keycloak (exposition de Keycloak aux terminaux, travail sur l'app).
- **Levée.** Mission à fixer par le porteur ; condition : jetons de personne émis avec `cnf.x5t#S256` et vérifiés.
- **Report.** `POINTS_OUVERTS.md` (OP-N334), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-362 — Mission E : jeton d'approbation signé par Keycloak, liaison à l'action tenue en base

- **Statut** : Acceptée par le porteur le 13/12/2026 (plan de la mission E, `personnel-droits-01M9R1ES`) ; écart de
  sécurité consigné : OP-N335.
- **Contexte.** La SPEC 2.0 §3.4 met `act` et `act_hash` dans le jeton. Keycloak ne sait pas les y mettre sans extension Java.
- **Décision.** `createApprovalToken` obtient un jeton Keycloak (5 min) et enregistre `approval_token_grant` (`jti`, valideur, terminal, opération, `act_hash`) ; `verifyApproval` lit la liaison en base ; `approval_token_use` reste l'usage unique (`DM-01M9R2FC1KK089E2XFWMMHR2PT`).
- **Risque.** La liaison à l'action dépend de la base de l'API et non de la signature ; qui écrit dans `approval_token_grant` peut lier un jeton valide à une autre action.
- **Bornes et tests.** Jest : jeton sans liaison, d'une autre action, d'un autre corps ou de la même personne → `403 APPROVAL_INVALID` ; pgTAP : écriture de `approval_token_grant` par fonction DEFINER seule.
- **Options écartées.** SPI Java maison dans Keycloak ; processus signeur séparé.
- **Levée.** Mission à fixer par le porteur ; condition : claims `act`/`act_hash` signés par le serveur d'identité.
- **Report.** `POINTS_OUVERTS.md` (OP-N335), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-363 — Mission E : déblocage d'un vendeur par tout `SUPERVISOR` d'un événement de l'organisateur

- **Statut** : Acceptée par le porteur le 14/12/2026 (relecture 1 de WP03) ; écart de sécurité consigné : OP-N337.
- **Contexte.** `interfaces.md` §1.1 donne `unlockVendor` au « `SUPERVISOR` de l'événement du vendeur ». La base n'a
  aucun lien vendeur → événement : seulement vendeur → commerçant → organisateur parent (`party.parent_id`).
- **Décision.** `vendor_unlock` accepte un `SUPERVISOR` actif, portée `EVENT`, d'un événement non clos de
  l'organisateur parent du commerçant du vendeur, du même prestataire, jamais la personne du vendeur ; revérifié en
  base. `staff_unlock` accepte un `SUPERVISOR` actif de l'événement d'un rôle `CASHIER` actif de la cible.
- **Risque.** Un superviseur d'un événement peut débloquer un vendeur qui travaille sur un autre événement du même
  organisateur (débloquer ne change pas le PIN ; chaque déblocage est audité).
- **Option écartée.** Restreindre aux vendeurs ayant une session ou un essai sur un terminal de l'événement.
- **Bornes et tests.** pgTAP : `SUPERVISOR` d'un autre organisateur, d'un autre prestataire, d'un événement clos, ou
  personne bloquée elle-même → refus.
- **Levée.** Mission à fixer par le porteur ; condition : lien commerçant → événement en base.
- **Report.** `POINTS_OUVERTS.md` (OP-N337), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-364 — Mission E : `staff_mirror_mark_synced` ajoutée hors de la liste fermée E12

- **Statut** : Acceptée par le porteur le 14/12/2026 (relecture 1 de WP03) ; consignée : OP-N338.
- **Contexte.** Le rapprochement des miroirs Keycloak doit noter l'état réellement appliqué ; `interfaces.md` E12 ne
  prévoyait pas de fonction pour cela.
- **Décision.** `staff_mirror_mark_synced` (DEFINER) ne pose que `synced_enabled` et `synced_at` ; EXECUTE à
  `cashless_maint` seul, sans contrôle de prestataire, comme `staff_mirror_reconcile`.
- **Risque.** Droit ajouté ; un compte `cashless_maint` compromis peut faire croire un miroir synchronisé.
- **Bornes et tests.** `tests_execute_grants.sql` échoue si un autre rôle reçoit EXECUTE.
- **Levée.** Aucune prévue (fonction de maintenance).
- **Report.** `POINTS_OUVERTS.md` (OP-N338), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-365 — Mission E : lecture du sujet Keycloak du miroir par l'API (`staff_mirror_subject`)

- **Statut** : Acceptée par le porteur le 14/12/2026 (blocage de WP07) ; consignée : OP-N339.
- **Contexte.** `TerminalIdentity.setPin`, `clearPin` et `setEnabled` prennent le sujet Keycloak ; aucune fonction de
  `interfaces.md` §3 (liste fermée E12) ne le rendait à l'API, et `staff_mirror_account` n'a aucun droit direct.
- **Décision.** `staff_mirror_subject(p_user) → text` (DEFINER, `search_path` figé), EXECUTE à `cashless_app` seul,
  ajoutée dans `0129` ; rend `NULL` hors prestataire de la session ou sans miroir (aucun oracle). Qui peut agir sur la
  personne reste décidé par l'API. `staff_mirror_reconcile` rend aussi `kc_subject` (processus de maintenance).
- **Risque.** Droit de lecture ajouté ; un identifiant interne du royaume, sans secret, lisible par l'API.
- **Option écartée.** Recherche du compte par nom chez Keycloak (`GET users?username=`), qui élargirait le compte de
  service `cashless-terminal-admin`.
- **Bornes et tests.** pgTAP `tests_staff_login.sql` (autre prestataire, sans session, inconnu → `NULL`) ;
  `tests_execute_grants.sql` échoue si un autre rôle reçoit EXECUTE.
- **Levée.** Aucune prévue.
- **Report.** `POINTS_OUVERTS.md` (OP-N339), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-366 — Mission E : code d'accès du caissier remis en personne seulement ; SMS et e-mail refusés en `409`

- **Statut** : Acceptée par le porteur le 14/12/2026 (blocage de WP07) ; consignée : OP-N340.
- **Contexte.** `interfaces.md` §1.2 : `SMS` ou `EMAIL`, code « envoyé, non rendu ». Le contrat `CashierAccessCode` exige
  `code` dans la réponse, `cashless_app` n'a pas accès au compte SMS du prestataire et l'envoi passe par le worker
  `notifier`.
- **Décision.** `resendCashierAccess` (et l'émission du code) ne fonctionne que pour `cashier_access_method = IN_PERSON` ;
  `SMS` ou `EMAIL` rendent `409 CONFLICT_STATE` **avant** toute émission ou retrait de PIN.
- **Risque.** Aucun affaiblissement : fonction en moins (envoi à distance du code).
- **Bornes et tests.** Jest : `SMS` et `EMAIL` → `409`, aucun code émis, PIN intact.
- **Levée.** Mission à fixer par le porteur (WP14 ou mission W) ; condition : `code` facultatif au contrat et file de
  notification lue par le worker `notifier`.
- **Report.** `POINTS_OUVERTS.md` (OP-N340), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-367 — Mission E : déblocage depuis un terminal sans session (`unlockVendor`, `unlockCashier`)

- **Statut** : Acceptée par le porteur le 14/12/2026 (fin de WP09) ; écart de sécurité consigné : OP-N341.
- **Contexte.** La consommation commune des jetons d'approbation (`approval_token_use`, 0033) exige qu'un appelant
  terminal présente une session de vendeur ouverte sur ce terminal. Le vendeur bloqué n'en a pas et un `SUPERVISOR`
  n'ouvre pas de session de terminal (`createStaffSession` réservé au `CASHIER`) : le déblocage par terminal exigeait
  qu'un autre vendeur soit connecté.
- **Décision.** Pour `unlockVendor` et `unlockCashier` **seulement**, l'appelant terminal est accepté sans session
  (terminal seul). Ce qui reste : jeton signé par Keycloak après le PIN du `SUPERVISOR` (valideur `SUPERVISOR` seul,
  OP-N336), lié en base à l'action, au corps et au terminal appelant (`approval_token_grant_check`, ADR-362), à usage
  unique ; la personne bloquée ne se débloque jamais elle-même ; débloquer ne change pas le PIN ; audit.
- **Risque.** Contrôle retiré : un terminal volé sans personne connectée peut servir à débloquer, mais seulement avec
  un PIN de `SUPERVISOR` valide, sur ce terminal, pour cette action.
- **Options écartées.** Session du superviseur (inexistante) ; toute session ouverte du terminal (déblocage impossible
  sur un terminal de vendeur seul) ; garder la limite.
- **Bornes et tests.** pgTAP : une autre opération (`reversePayment`, `releaseMedia`) sans session reste refusée ;
  Jest : déblocage par terminal sans session accepté, jeton d'un autre terminal ou d'une autre action refusé.
- **Levée.** Aucune prévue.
- **Report.** `POINTS_OUVERTS.md` (OP-N341), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-368 — Mission E : mode du PIN d'un vendeur quand son commerçant a plusieurs participations

- **Statut** : Acceptée par le porteur le 14/12/2026 (fin de WP09) ; consignée : OP-N342.
- **Contexte.** `vendor_pin_mode` se règle par participation (commerçant × événement, E13) alors qu'un vendeur
  appartient au commerçant entier.
- **Décision.** `SELF_CHOSEN` seulement si **toutes** les participations non closes du commerçant le demandent ; sinon
  `GENERATED` (PIN tiré par le serveur).
- **Risque.** Aucun affaiblissement : en cas de désaccord, le mode le plus contrôlé s'applique.
- **Bornes et tests.** Jest (WP09) : une participation `SELF_CHOSEN` et une `GENERATED` → `GENERATED`.
- **Levée.** Aucune prévue.
- **Report.** `POINTS_OUVERTS.md` (OP-N342), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-369 — Mission E : état de connexion du personnel lisible par l'API (`staff_login_state`)

- **Statut** : Acceptée par le porteur le 14/12/2026 (fin de WP08) ; consignée : OP-N343.
- **Contexte.** `DeviceConfig.cashiers` rend l'état (`LOCKED`, à activer) des caissiers et superviseurs, et l'API doit
  détecter le 5e essai faux pour l'audit `STAFF_LOCKED` ; `cashless_app` n'a aucun droit sur `staff_pin_lock` ni
  `staff_mirror_account`.
- **Décision.** `staff_login_state(p_users uuid[]) → (user_id, pin_set, locked_until)` (DEFINER, lecture seule,
  `search_path` figé), EXECUTE à `cashless_app` seul, dans `0129` ; aucune ligne hors prestataire de la session ;
  aucun compteur ni secret.
- **Risque.** Droit de lecture ajouté : l'API lit si un PIN est posé et la fin d'un blocage.
- **Bornes et tests.** pgTAP : autre prestataire ou session sans prestataire → aucune ligne ;
  `tests_execute_grants.sql` échoue si un autre rôle reçoit EXECUTE.
- **Levée.** Aucune prévue.
- **Report.** `POINTS_OUVERTS.md` (OP-N343), `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-370 — Mission E : réductions de droits (renforcements) : l'`OPERATOR_ADMIN` perd `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, la création de commerçants et de vendeurs

- **Statut** : Acceptée, 15/12/2026 (clôture de la mission E, WP14) ; **renforcement** : aucun écart de sécurité, donc
  aucun OP. Numéro 370 : le numéro 363, annoncé au plan, a été pris par la décision du porteur sur `unlockVendor`
  (OP-N337) pendant la mission.
- **Contexte.** La SPEC 2.0 §3.2 (ADR-280, ADR-284, ADR-291, décisions Q1 du 24/11/2026) retire à l'`OPERATOR_ADMIN` ce
  que le dépôt lui laissait : attribuer `SUPERVISOR`, `CASHIER` et `MERCHANT_ADMIN`, créer des commerçants et des
  vendeurs. `SUPERVISOR` et `CASHIER` ne s'attribuaient pas encore par événement seul.
- **Décision.** `grantRole`, `revokeRole`, `createMerchant`, `createVendor`, `setVendorPin`, `setVendorStatus` suivent la
  table « qui gère qui » de `interfaces.md` §2 (`role-rules.ts`, seule copie de la règle) : `OPERATOR_ADMIN` →
  `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `PERSONALIZER` ; `ORGANIZER_ADMIN` → `SUPERVISOR`, `CASHIER` (portée `EVENT`
  seule, `422` sinon), `MERCHANT_ADMIN`, vendeurs d'un commerçant interne ; `MERCHANT_ADMIN` → `MERCHANT_ADMIN` et
  vendeurs de son commerçant. La migration `0128` retire les rôles hors règle (auteur = la personne, audit `actor_id`
  NULL, origine `MIGRATION_0128`). Désactiver : qui gère tous les rôles de la personne, ou l'`OPERATOR_ADMIN` de son
  prestataire. Réauthentification ajoutée aux écritures sur le personnel (FR-017).
- **Risque.** Aucun droit élargi. Conséquence fonctionnelle : un `OPERATOR_ADMIN` qui gérait des caissiers doit passer
  par l'`ORGANIZER_ADMIN` ; les rôles hors règle disparaissent à la migration (retrait audité, réattribuables).
- **Bornes et tests.** `role-rules-bounds.spec.ts` ; matrice complète SC-001 (`staff-rights-matrix.spec.ts`, table de
  référence écrite dans le test) ; `staff-reauth.spec.ts` ; `x-roles-matrix.spec.ts` ; pgTAP `tests_staff_rights.sql`.
- **Levée.** Sans objet (renforcement).
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E), `SPECIFICATION.md` §3.2 à §3.4.

## ADR-371 — Mission E : réactivation d'une personne par un `PLATFORM_ADMIN`, bornée aux `OPERATOR_ADMIN`

- **Statut** : Acceptée par le porteur le 15/12/2026 (refus 1 de WP14) ; écart consigné : OP-N344.
- **Contexte.** Le contrat (`enableUser`) et `interfaces.md` §2 donnent la réactivation au `PLATFORM_ADMIN` pour les
  `OPERATOR_ADMIN` ; `user_reactivate` (`0128`) la refusait (`CL001`).
- **Décision.** `0131` : `user_reactivate` accepte un acteur ACTIF de la plateforme (sans prestataire, rôle
  `PLATFORM_ADMIN` actif) seulement pour une personne dont tous les rôles actifs, au moins un, sont `OPERATOR_ADMIN` ;
  tout le reste : `CL001`, même message que pour une cible inconnue.
- **Risque.** Un compte `PLATFORM_ADMIN` compromis peut réactiver un `OPERATOR_ADMIN` désactivé.
- **Options écartées.** Laisser le refus (la matrice SC-001 restait avec une lacune) ; réactivation de toute personne.
- **Bornes et tests.** pgTAP `tests_platform_reactivate.sql` (mixte, `ORGANIZER_ADMIN`, `CASHIER`, sans rôle, autre
  `PLATFORM_ADMIN`, rôle retiré : refusés) ; `staff-rights-matrix.spec.ts`.
- **Levée.** Sans objet (droit voulu) ; à revoir si un rôle de plateforme s'ajoute.
- **Précision de la mission AU (WP02, 16/12/2026 ; renforcement, DRIFT-1 levé).** La borne tient désormais **en base,
  sans session de prestataire** : `user_reactivate` (`0134`) n'accepte un acteur de la plateforme que pour une personne
  dont tous les rôles actifs, au moins un, sont `OPERATOR_ADMIN` ; le terme `user_scope_check(...) = 'MANAGES'` ne vaut
  plus que pour un acteur de prestataire. Tests : `packages/ledger-sql/tests/tests_au_corrections.sql` (profil mixte
  refusé sans `app.operator_id`) et `packages/ledger-sql/tests/tests_platform_reactivate.sql`.
- **Report.** `POINTS_OUVERTS.md` (OP-N344), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-372 — Mission E : contrainte `MERCHANT => parent_id` posée (migration `0131`)

- **Statut** : Acceptée par le porteur le 15/12/2026 (T071b, interfaces.md E15) ; **renforcement**, aucun OP : le
  contrôle reporté par WP02 est posé.
- **Décision.** `party_merchant_has_parent` : `kind <> 'MERCHANT' OR parent_id IS NOT NULL`. Les créations de commerçant
  des tests, fixtures, seeds de démonstration et générateurs pgTAP portent un organisateur parent.
- **Bornes et tests.** pgTAP `tests_platform_reactivate.sql` (INSERT d'un commerçant sans parent : `23514`).
- **Levée.** Sans objet.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission E).

## ADR-373 — Audit du back-office, AU-1 : règlement, clôture et plafonds hors ligne à deux personnes

- **Statut** : Acceptée. Décision du porteur : 14/12/2026 ADR-373.
- **Contexte.** ADR-305 (SPEC 2.0 §3.4) prévoit `EVENT_SETTLE`, `EVENT_CLOSE` et `OFFLINE_LIMITS_CHANGE`, « à ajouter
  par migration » : elles ne l'étaient pas. Une personne seule réglait, clôturait ou relevait un plafond hors ligne
  (audit UX-049, UX-050) et le prestataire changeait le statut à la place de l'organisateur (UX-063).
- **Décision.** `transitionEventStatus` vers `SETTLING` et `CLOSED`, `setOfflineCeiling`, `setOrganizerOfflinePolicy`
  et `setEventOfflinePolicy` répondent `202` : rien ne change avant l'approbation d'une seconde personne du même rôle.
  `transitionEventStatus` est réservé à `ORGANIZER_ADMIN` (renforcement : `OPERATOR_ADMIN` retiré). Migration `0132`.
- **Niveau terminal.** `setDeviceOfflinePolicy` reste immédiat : absent d'ADR-305, il ne peut que restreindre les
  niveaux supérieurs et sert de coupure d'urgence.
- **Limite.** Comme `EVENT_GO_LIVE`, la règle est tenue par l'API : `set_event_status` et `set_offline_policy` ne
  vérifient pas en base qu'une demande approuvée existe.
- **Conséquences.** Un organisateur avec un seul `ORGANIZER_ADMIN`, ou un prestataire avec un seul `OPERATOR_ADMIN`,
  ne peut plus clôturer ni changer son plafond : il faut un second compte avant le premier événement. Restreindre le
  hors ligne d'un événement demande aussi deux personnes (la coupure par terminal reste immédiate).
- **Risque.** Qui contrôle la connexion `cashless_app` (API compromise) peut régler, clôturer ou changer un plafond
  hors ligne seul : la base n'exige pas la demande approuvée (OP-N345).
- **Bornes et tests.** `apps/api/test/integration/events/status.spec.ts` et
  `apps/api/test/integration/offline/policy.spec.ts` échouent si l'API rouvre le passage à une seule personne.
- **Levée.** Garde dans la base exigeant la demande `APPROVED` ; condition : `set_event_status` et
  `set_offline_policy` refusent un appel sans elle.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU, reprise de la PR #68).
- **Références.** ADR-82, ADR-305 ; `docs/archive/SPECIFICATION-2.0-CIBLE.md` §3.4 (inchangée).

## ADR-374 — Audit AU-3 : l'organisateur désactive son personnel et tout administrateur le voit (15 décembre 2026)

- **Statut** : accepted (15/12/2026), puis **remplacée par la mission E à la reprise de la PR #68** (15/12/2026,
  décision du porteur : une seule désactivation, celle de E, avec réactivation). Plus d'écart ouvert : OP-N346 sans
  objet.
- **Reprise.** `disableUser` et `enableUser` sont ceux de la mission E (`user-lifecycle.*`, règle « qui gère qui » de
  `role-rules.ts`, ADR-358 à ADR-372) : l'`ORGANIZER_ADMIN` désactive et réactive qui il gère, jamais lui-même. Le code
  de la PR (`assertOwnStaff`, route et service propres) est retiré. La visibilité élargie (administrateurs des
  commerçants participants, comptes sans rôle d'un administrateur de l'organisateur) n'est pas reprise : elle
  dépasserait la descendance de E ; la visibilité reste celle de E.
- **Texte d'origine (conservé pour l'historique).**
- **Décision.** `disableUser` est ouvert à `ORGANIZER_ADMIN` pour une personne qu'il voit, autre que lui, dont chaque
  attribution active est un rôle qu'il peut retirer (superviseur, caissier, administrateur de commerçant) et dont aucun
  commerçant ne participe à l'événement d'un autre organisateur. Sinon `403` : il retire seulement ses rôles. Tout
  administrateur d'un organisateur voit tout son personnel (UX-059) : aussi les administrateurs des commerçants qui
  participent à ses événements et les comptes sans rôle créés par un de ses administrateurs.
- **Risque.** La désactivation est définitive et aucune opération ne la défait : un administrateur d'organisateur, ou
  qui vole sa session, peut fermer pour toujours les comptes de son personnel. Les adresses et téléphones des
  administrateurs d'un commerçant partagé sont visibles de chaque organisateur chez qui il participe. Un compte sans
  rôle créé par une personne qui administre deux organisateurs est visible, et désactivable, par les deux.
- **Levée.** Levée le 15/12/2026 par la reprise : la désactivation est celle de E, avec réactivation ; aucun test
  propre à cet ADR (les bornes sont celles de E, `apps/api/test/integration/identity/users.spec.ts`).
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU, reprise de la PR #68).
- **Non fait.** Le renvoi d'invitation (UX-012) attend l'invitation par lien (décision du porteur du 15/12, plan à
  présenter) ; l'administrateur de la plateforme par e-mail (UX-057) est reporté ; UX-004 abandonné (14/12).

## ADR-375 — Audit AU-3 : invitation par lien envoyée par e-mail (15 décembre 2026)

- **Statut** : accepted. Décision du porteur : 15/12/2026 ADR-375. **Écart qui élargit ADR-346**, consigné
  (CLAUDE.md, règle 1) ; suivi par OP-N347.
- **Décision.** Une personne créée avec un e-mail ne reçoit plus de mot de passe provisoire : Keycloak lui envoie un
  lien, valable 72 h, pour choisir son mot de passe (`createStaffInvitation`). « Renvoyer l'invitation »
  (`sendUserInvitation`) refait cet envoi à un compte actif, jamais à soi-même, et seulement pour une personne que
  l'appelant gère au sens de la mission E (même droit que `disableUser` : `can_disable`, `role-rules.ts` ; une personne
  encore sans rôle n'est atteinte que par l'`OPERATOR_ADMIN`) ; sinon `403`. Mêmes rôles d'administration que pour
  créer (prestataire, organisateur, plateforme), authentification récente exigée. Sans e-mail, le mot de passe provisoire reste (`createStaffAccount`) ;
  il sert aussi de repli quand l'envoi échoue. Deux opérations ajoutées, aucune réponse existante modifiée.
- **Élargissement.** Le compte de service de l'API (`manage-users`) appelle désormais aussi
  `execute-actions-email` avec la seule action `UPDATE_PASSWORD`.
- **Risque.** Le renvoi n'a **pas de limite de fréquence** (choix du porteur) : un administrateur, ou qui vole sa
  session, peut remplir la boîte d'une personne de son personnel. Le lien donne le compte à qui lit la boîte e-mail.
  Chaque envoi réussi est journalisé (`USER_INVITATION_SENT`).
- **Condition de mise en service.** Le royaume Keycloak doit avoir un serveur d'envoi (SMTP) configuré ; sans lui,
  l'envoi répond `503`, rien n'est créé, et l'écran propose le mot de passe provisoire.
- **Bornes et tests.** Seule l'action `UPDATE_PASSWORD`, lien de 72 h :
  `apps/api/test/unit/identity/staff-accounts.spec.ts` ; renvoi borné par `can_disable` (une personne sans rôle,
  par l'`OPERATOR_ADMIN` seul), compte désactivé refusé : `apps/api/test/integration/identity/users.spec.ts`.
- **Levée.** Envoi réel reçu avec le serveur SMTP du royaume, et limite de fréquence posée ou refusée à la recette.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU, reprise de la PR #68).
- **Références.** ADR-346, ADR-358 à ADR-372 (mission E), ADR-374.

## ADR-376 — Audit AU-4 : `cash_refund_single_max` devient `deposit_cash_return_single_max` (15 décembre 2026)

- **Statut** : accepted. Décision du porteur : 15/12/2026 ADR-376 (applique la décision Q11 du 07/12/2026 ; UX-044).
- **Contexte.** Le seuil ne porte plus sur un « remboursement » (retiré par ADR-307) mais sur la caution rendue en
  espèces au-delà de laquelle une seconde personne est obligatoire.
- **Décision.** La clé est renommée dans le contrat (`Event`, `EventCreate`, `EventUpdate`), l'API, le back-office et
  la colonne `event` (migration `0133`). Valeurs, défaut (50 000) et contrôle inchangés.
- **Conséquences.** Changement de contrat non compatible : un client qui envoie l'ancien nom est refusé. Dans `Event`,
  la nouvelle clé est facultative au schéma (le garde-fou de stabilité n'admet pas d'ajout à un `required`), bien que
  l'API la renvoie toujours. Une demande à deux encore en attente qui porte l'ancien nom est à refaire.
- **Plafond du prestataire** (porteur, 15/12/2026) : `cash_refund_single_max_cap` devient
  `deposit_cash_return_single_max_cap`, règle `operator.deposit_cash_return_single_max_cap`. Les versions de
  configuration déjà enregistrées ne sont pas réécrites (historique immuable) : l'API les lit sous le nouveau nom
  (`withCurrentKeys`). Un envoi avec l'ancien nom est refusé.
## ADR-377 — Mission AU : lecture des vendeurs par l'`ORGANIZER_ADMIN`

- **Statut** : Acceptée par le porteur le 15/12/2026 (revue post-fusion de la mission E, DRIFT-2 : « ouvrir la
  lecture ») ; **écart consigné : OP-N348** (droit de lecture plus large).
- **Contexte.** Depuis la mission E, l'`ORGANIZER_ADMIN` crée les vendeurs des commerçants internes de son
  organisateur, règle leur PIN et leur statut, mais `listVendors` et `getVendor` ne lui sont pas ouverts : il écrit
  sans pouvoir relire.
- **Décision.** `x-roles` de `listVendors` et `getVendor` : `[OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]`.
  Côté API, la borne de l'`ORGANIZER_ADMIN` est celle de ses écritures : le commerçant (celui de la route, ou celui du
  vendeur) a pour organisateur parent celui de la portée de l'administrateur ; sinon `404`, sans oracle.
- **Bornes et tests.** Balayages `x-roles-cases` et `backoffice-isolation-cases` (commerçant externe, autre
  organisateur, autre prestataire : `404`) ; test d'intégration `vendors.spec.ts`.
- **Risque.** Un compte `ORGANIZER_ADMIN` compromis voit les noms et états des vendeurs des commerçants internes de
  son organisateur (aucun PIN ni code).
- **Levée.** Sans objet (droit voulu).
- **Limite relevée par la relecture de WP05 (16/12/2026), acceptée.** La règle « commerçant interne » (au moins une
  participation `INTERNAL`, aucune `EXTERNAL`) est **recopiée** dans `apps/api/src/vendors/vendors.service.ts`, à
  l'identique de `vendor_admin_allowed` (`0128`) : la lecture n'a pas de seconde barrière en base. Risque : si l'une des
  deux copies change sans l'autre, la lecture et l'écriture des vendeurs divergent. **Levée** : mission qui factorise la
  règle en une fonction de base appelée par les deux ; condition : un test pgTAP qui compare la lecture et l'écriture.
  Bornes : balayage `vendors.cases.ts` (commerçant externe, autre organisateur : `404`) et `vendors.spec.ts`.
- **Report.** `PRD.md` §2.10 (puce « Mission AU »), `PROMPTS-A-ENVOYER.md` (mission AU).

## ADR-378 — Mission AU : recherche par identifiant dans le royaume des terminaux

- **Statut** : Acceptée par le porteur le 15/12/2026 (`DM-01M9XJYXK5V6FNVWPWXVESP5EW`) ; **écart consigné :
  OP-N349** (action ajoutée à une liste fermée).
- **Contexte.** Revue post-fusion de la mission E, RISK-1 : si Keycloak crée le compte miroir d'un caissier mais que
  l'enregistrement en base échoue, le compte devient orphelin. Chaque nouvel essai reçoit 409, et le caissier reste
  bloqué.
- **Décision.** La liste fermée du compte de service du royaume `cashless-terminal` (ADR-359, OP-N332) gagne une
  **recherche en lecture seule d'un compte par identifiant** (`username` = `app_user.id`, sans donnée personnelle).
  `bruteForceStatus`, sans aucun appelant, en sort : la liste garde le même nombre d'actions. L'API cherche le compte
  sur un 409 à la création, et le travailleur de rapprochement le fait pour une personne qui a un accès sans miroir.
- **Bornes et tests.** `terminal-admin-bounds.spec.ts` (liste exacte des chemins appelés, recherche limitée au
  royaume et à un `username` exact ; **délai réseau du royaume des terminaux** : le bloc « délai réseau (RISK-3,
  NFR-007) » du même fichier échoue si le délai est retiré) ; test d'intégration du rattrapage.
- **Risque.** Un secret du compte de service volé permettrait d'énumérer les comptes du royaume par identifiant
  (des UUID, sans donnée personnelle).
- **Levée.** Sans objet.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU).

## ADR-379 — Mission AU : rattrapage du compte miroir et audit du rattrapage par la maintenance

- **Statut** : Acceptée par le porteur le 16/12/2026 (question de WP03) ; **écart consigné : OP-N350** (droit
  nouveau de `cashless_maint`).
- **Contexte.** WP03 (RISK-1 et RISK-2 de la revue post-fusion de E) : le travailleur de rapprochement retrouve chez
  Keycloak le compte miroir d'une personne sans miroir en base, mais `cashless_maint` ne peut ni l'enregistrer
  (`staff_mirror_upsert` est à `cashless_app`) ni écrire l'audit `USER_KC_SYNC_RECOVERED` (aucun droit sur
  `audit_log`).
- **Décision.** (1) `staff_mirror_register_missing(personne, sujet)`, SECURITY DEFINER, EXECUTE à `cashless_maint`
  seul : n'accepte que les personnes que `staff_mirror_missing` rendrait (ACTIVE, rôle `CASHIER` ou `SUPERVISOR`
  actif, code d'activation émis, aucun miroir ; règle commune `staff_mirror_missing_op`), même refus `CL001` sinon,
  inexistante comprise. (2) `app_user_clear_kc_sync` écrit elle-même `USER_KC_SYNC_RECOVERED` (acteur NULL, origine
  `maintenance`) quand une marque est effectivement effacée ; aucun droit sur `audit_log`. (3) Renforcement validé le
  même jour : la marque « à synchroniser » est posée dans la transaction de chaque réactivation d'une personne de
  prestataire, avant l'appel Keycloak ; le travailleur rejoue `setEnabled(true)` (idempotent) puis efface.
- **Bornes et tests.** `tests_au_corrections.sql` (§5 bis : acceptée seulement si rendue par `staff_mirror_missing`,
  même message pour miroir présent, sans code, sans rôle, inexistante ; une seule ligne d'audit par marque
  effacée) ; `tests_execute_grants.sql` (liste fermée des fonctions de `cashless_maint`, échoue si elle s'élargit).
  Mutation vérifiée : garde retirée, 4 tests rouges.
- **Risque.** Un processus de maintenance compromis pourrait rattacher un sujet Keycloak arbitraire à une personne
  éligible sans miroir (compte miroir pointant vers un mauvais compte du royaume des terminaux).
- **Limite acceptée en relecture de WP02 (16/12/2026) : la pose de la marque ne reçoit pas l'acteur.**
  `app_user_mark_kc_sync_pending(p_user)` (à `cashless_app`) lit la session et non l'acteur : en session de prestataire
  elle accepte **toute personne `ACTIVE` du prestataire**, pas seulement une personne que l'acteur a le droit de
  réactiver. Effet borné : la marque ne fait que faire rejouer `setEnabled(true)` dans Keycloak pour une personne déjà
  active en base ; elle n'ouvre aucun accès. L'API ne l'appelle que depuis la réactivation (WP03). **Levée** :
  prochaine migration qui touche `user_reactivate` : passer `p_actor` à la fonction et reprendre la borne de
  `user_reactivate` ; condition : un test pgTAP qui échoue si une personne hors de la borne de l'acteur est marquée.
- **Question A8 (`interfaces.md`), tranchée par le porteur le 16/12/2026 : afficher la marque** (**ADR-381**, lot
  WP18). L'échec reste aussi visible par l'alerte d'exploitation `ops_alert` jusqu'au rattrapage, puis par l'audit
  `USER_KC_SYNC_RECOVERED` (libellé en cinq langues dans `apps/back-office/src/features/audit/messages.*.json`).
- **Levée.** Sans objet pour le droit de `cashless_maint`. **Relecture humaine** : `0134_audit_corrections.sql`,
  `post-roles.sql`, `staff-mirror-reconcile.worker.ts`.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU).

## ADR-380 — Mission AU : administrateurs du commerçant gérés par le `MERCHANT_ADMIN` (MCH-08)

- **Statut** : Acceptée par le porteur le 16/12/2026 (WP10, T047) ; **écart consigné : OP-N351** (droits élargis du
  `MERCHANT_ADMIN`, ajout rétrocompatible au contrat). Mise en œuvre : lot **WP16** de la mission AU.
- **Contexte.** FR-002 et FR-003 (spec AU) demandent qu'un `MERCHANT_ADMIN` invite, relance une invitation et retire
  les administrateurs de son commerçant depuis MCH-08. La décision Q4 de l'audit (UX-004) l'autorisait déjà, mais le
  contrat ne l'a reçue qu'en partie : `listMerchantAdmins` ne rend aucun identifiant ; `createStaffInvitation`,
  `sendUserInvitation` et `disableUser` excluent le `MERCHANT_ADMIN`. (Correction du 16/12/2026 : `grantRole` et
  `revokeRole` lui sont **déjà** ouverts depuis la mission E ; ils restent inchangés, sans garde du dernier
  administrateur.)
- **Décision.** Aucune opération générique de plus n'est ouverte. **Opérations dédiées** sous
  `/merchants/{merchant_id}/admins` (`inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin`),
  `x-roles: [MERCHANT_ADMIN]` seul ; `listMerchantAdmins` rend `assignment_id` et des indicateurs d'action (jamais
  d'identifiant de personne). Retirer = révoquer l'attribution `MERCHANT_ADMIN` de ce commerçant (le compte reste).
  L'invitation d'une adresse qui a déjà un compte rend `409` avec un message neutre (oracle d'existence accepté). Hors portée
  (autre commerçant, inexistant) : `404` identique. Retrait du dernier administrateur actif refusé. Écritures à
  réauthentification récente et clé d'idempotence ; audit de chaque action. Garde du dernier administrateur dans
  l'API (verrou de transaction par commerçant et décompte), sans migration.
- **Bornes et tests.** Balayages `x-roles-cases` et `backoffice-isolation-cases` (aucun autre rôle ni autre
  commerçant) ; test d'intégration qui échoue si un `MERCHANT_ADMIN` agit hors de son commerçant ou retire le dernier
  administrateur ; stabilité du contrat (`tools/contract-stability/check.mjs`) : seulement des ajouts.
- **Risque.** Un compte `MERCHANT_ADMIN` compromis peut inviter un complice comme administrateur de ce commerçant, en
  retirer les autres administrateurs (pas le dernier par les opérations dédiées ; `revokeRole`, déjà ouvert, n'a pas
  cette garde), ou tester si une adresse a déjà un compte sur la plateforme.
- **Levée.** Sans objet.
- **Note de consignation (analyse de la mission, N1).** `plan.md` date d'avant le lot WP16 et l'exception A15 de
  `interfaces.md` (trois opérations au contrat et au relais) : en cas d'écart, `interfaces.md` fait foi.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU, WP16).

## ADR-381 — Mission AU : marque « à synchroniser » affichée dans la fiche de la personne (question A8, exception A16)

- **Statut** : Acceptée par le porteur le 16/12/2026 (question A8 du rapport de WP15). Mise en œuvre : lot **WP18** de
  la mission AU. Aucun écart de sécurité nouveau, donc aucun OP : un ajout rétrocompatible au contrat, décidé.
- **Contexte.** ADR-379 pose `app_user.kc_sync_pending` à la réactivation quand Keycloak n'a pas suivi ; le travailleur
  de rapprochement l'efface. Sans champ au contrat, seuls l'alerte d'exploitation et l'audit la montraient.
- **Décision.** `StaffUser` gagne `kc_sync_pending` (booléen, `readOnly`), rendu par `describe` de `UsersService` pour
  toute personne que l'appelant lit déjà (fiche et liste), `false` pour une personne désactivée (garde de `0134`).
  Le champ n'est **pas** dans `StaffUser.required` : la garde de stabilité refuse un ajout à un `required` existant
  (comme `managed` et `can_disable`) ; l'API le rend toujours. La fiche du back-office affiche « À synchroniser » et la
  phrase « La réactivation sera répercutée automatiquement dans quelques minutes. » quand il vaut `true`. Aucune
  migration, aucun droit : `cashless_app` lisait déjà la colonne (`SELECT *`).
- **Bornes et tests.** `apps/api/test/integration/identity/kc-sync-pending-field.spec.ts` (valeur réelle, `false` si
  désactivée, `404` identique à l'inexistant hors portée, aucune autre clé de `StaffUser`) ;
  `apps/api/test/unit/contracts/audit-au-kc-sync-contract.spec.ts` (une seule propriété ajoutée, hors `required`) ;
  `tools/contract-stability/check.mjs` ; `apps/back-office/test/ui/kc-sync/kc-sync-badge.test.tsx`.
- **Risque.** Un administrateur apprend qu'un appel au serveur d'identité a échoué pour une personne qu'il gère déjà ;
  accepté, aucune donnée nouvelle sur la personne (ni sujet, ni émetteur, ni dates de synchronisation).
- **Levée.** Sans objet.
- **Report.** `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU, WP18).

## ADR-382 — Mission AU : `grantRole` attribue encore `MERCHANT_ADMIN` sur un commerçant interne (OP-N352)

- **Statut** : Écart accepté par le porteur le 16/12/2026 (décision du lot WP16), consigné par le lot WP19 (reprise de
  la relecture de WP15 : l'écart n'avait qu'une entrée OP, sans ADR propre, contre la règle 3 de `CLAUDE.md`).
- **Contexte.** ADR-284 : un commerçant interne (au moins une participation `INTERNAL`, aucune `EXTERNAL`) n'a pas
  d'administrateur propre ; l'`ORGANIZER_ADMIN` gère son catalogue et ses vendeurs. ADR-380 (WP16) fait refuser par les
  opérations dédiées MCH-08 ce commerçant (même `404` qu'un inconnu). Mais ni la base (`user_scope_check`, migration
  0128 : seule l'appartenance au prestataire est vérifiée) ni `grantRole` ne contrôlent le type du commerçant.
- **Décision.** Aucun changement de code dans AU : l'attribution par `grantRole` reste possible ; la définition
  d'« interne » diffère de `vendor_admin_allowed` (0128) pour un commerçant sans participation (écart à résorber à la
  levée).
- **Bornes et tests.** `apps/api/test/integration/merchant-admins/merchant-admins-write.spec.ts` : le test 12 (MCH-08
  refuse le commerçant interne, `404` identique) et le test 13 (l'attribution par `grantRole` passe aujourd'hui, mais la
  personne n'obtient aucun effet par MCH-08 : même `404`) ; le test 13 échoue dès que la limite change, soit par un
  refus, à inverser alors, soit par un effet élargi. Test de consignation : `consignation-au.spec.ts`.
- **Risque.** Un `ORGANIZER_ADMIN` peut poser un `MERCHANT_ADMIN` sur un commerçant interne : cette
  personne agit sur les vendeurs et le catalogue d'un commerçant dont les recettes vont à l'organisateur, hors du modèle
  d'ADR-284 (par les autres opérations ouvertes au `MERCHANT_ADMIN`, pas par MCH-08).
- **Levée.** Mission ultérieure : refus dans `grantRole` (même `404`) et/ou garde en base (migration nouvelle), puis
  inversion du test 13. **Bloque la production : non.**
- **Report.** `POINTS_OUVERTS.md` (OP-N352), `PRD.md` §2.10, `PROMPTS-A-ENVOYER.md` (mission AU, WP16 et WP19).

## ADR-383 — Revue spécification v3 : le profil de législation dépend du pays et n'est choisi par personne

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, branche `revue-specification-v3`).
- **Contexte.** `event.jurisdiction_id` était obligatoire et fourni à la création (ADR-81, SPEC §4.1). Un organisateur
  pouvait donc rattacher son événement au profil d'un autre pays que le sien.
- **Révisée** par l'ADR-388 : le lien n'est plus stocké ni figé ; l'événement suit à tout moment le profil actif de son pays.
- **Décision.** Le profil de législation dépend du pays et n'est choisi par personne. Les modalités du lien
  (profil actif à tout moment, sans rétroactivité) sont celles de l'ADR-388.
- **Conséquences.** SPEC §4.1 et tableau des statuts, PRD §2.2 et `openapi.yaml` (`EventCreate`, `EventUpdate`) mis à
  jour. À faire : migration (`event.jurisdiction_id` disparaît) et code.
- **Pays.** L'événement porte `country_code` (obligatoire ; modifiable avant publication, ADR-388).

## ADR-384 — Revue spécification v3 : négociation du contrat prestataire–organisateur

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, branche `revue-specification-v3`).
- **Contexte.** SPEC §4.3 disait seulement qu'un contrat est versionné et ne se modifie pas. Aucun statut, aucune
  acceptation, aucun lien avec le passage de l'événement à `LIVE`.
- **Décision.** `contract.status` : `PROPOSED`, `ACCEPTED`, `REFUSED`. Le prestataire propose (sa proposition vaut son
  acceptation) ; l'organisateur accepte ou refuse ; après un refus, le prestataire propose une version suivante. Pas de
  `LIVE` sans contrat `ACCEPTED`. Contrat figé dès que l'événement est `LIVE`. L'événement porte `country_code`.
- **Conséquences.** SPEC §4.1, §4.3 et tableau des statuts, PRD §2.2 mis à jour. À faire : migration (colonnes
  `contract.status`, `operator_accepted_at`, `organizer_accepted_at`, `event.country_code`, contrôle dans
  `set_event_status`, immutabilité à `LIVE`), opérations OpenAPI (proposer, accepter, refuser), droits des rôles.
- **Décisions du porteur (17/12/2026).** Le contrat `PLATFORM_OPERATOR` n'est pas négocié. Les contrats existants
  passent `ACCEPTED` à la migration. La proposition du prestataire vaut son acceptation.
- **Tranché le 18/12/2026** (ADR-398) : un seul `ORGANIZER_ADMIN`, réauthentifié, accepte ou refuse.

## ADR-385 — Revue spécification v3 : le détenteur des fonds fait partie du contrat

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, branche `revue-specification-v3`).
- **Contexte.** `event.funds_holder` était choisi à la création de l'événement (SPEC §4.4, ADR-81). C'est pourtant un
  enjeu entre prestataire et organisateur : titulaire des comptes d'argent et personne qui initie les versements.
- **Décision.** `contract.funds_holder` et `contract.funds_holder_party_id` (obligatoire si `THIRD_PARTY`) rejoignent le
  contrat `OPERATOR_ORGANIZER` : négociés comme lui (ADR-384), figés à `LIVE`. Rattaché à l'événement, ils sont
  recopiés dans `event.funds_holder` / `funds_holder_party_id`, qui restent la colonne de référence du grand livre.
  L'API de l'événement ne les reçoit plus.
- **Conséquences.** SPEC §4.2, §4.3, §4.4, PRD §2.2, `openapi.yaml` (`EventCreate`, `EventUpdate`) mis à jour. À faire :
  migration (colonnes du contrat ; `event.funds_holder` nul tant qu'aucun contrat n'est rattaché, ou recopie par
  déclencheur), reprise des contrats et événements existants, condition `FUNDS_HOLDER_SET` à rattacher au contrat.
- **Point ouvert levé par l'ADR-386** : un contrat par événement.
- **Précisée le 18/12/2026 (audit, D-013), avec l'ADR-313.** En modèle `PLATFORM`, `funds_holder` désigne le seul détenteur du guichet, titulaire de `A-CAISSE-*` et de `A-TRANSIT`. L'argent reçu en ligne, la banque et les UV restent à la plateforme, qui seule verse (SPEC §4.4).

## ADR-386 — Revue spécification v3 : un contrat par événement et modèles de contrat

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, branche `revue-specification-v3`).
- **Contexte.** Le contrat est négocié (ADR-384) et porte le détenteur des fonds (ADR-385). Le saisir à la main pour
  chaque événement est long, et un contrat partagé entre événements brouillerait la négociation et le gel à `LIVE`.
- **Décision.** Chaque événement a son contrat. Le prestataire tient des modèles de contrat (`contract_template`) par
  pays, avec un nom, créés de zéro ou par duplication puis édition d'un modèle existant. Appliquer un modèle à un
  événement du même pays copie ses valeurs dans un contrat `PROPOSED` ; le modèle et le contrat restent indépendants.
- **Conséquences.** SPEC §4.3 et PRD §2.2 mis à jour. À faire : table `contract_template` (isolée par prestataire),
  opérations OpenAPI (créer, dupliquer, modifier, lister, appliquer), droits d'`OPERATOR_ADMIN`.
- **Point ouvert.** « Demande d'événement » n'existe pas dans les documents : j'ai compris la création d'un événement
  (`DRAFT`). Un objet « demande » distinct serait à ajouter.

## ADR-387 — Revue spécification v3 : publication, acceptation et refus de l'événement

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décisions du porteur, branche `revue-specification-v3`).
- **Contexte.** Le contrat (ADR-384, ADR-386) et le profil de législation (ADR-383) relèvent du prestataire, mais
  l'événement est créé par l'organisateur. Il manquait l'étape qui les relie.
- **Décision.** L'organisateur crée l'événement (`DRAFT`) et le publie (`event.published_at`) ; le statut ne change pas.
  Le prestataire l'accepte (`event.accepted_at`) ou le refuse avec un motif obligatoire (`event.refusal_reason`) ; le
  refus retire la publication. Après publication, l'organisateur ne modifie plus l'identité de l'événement (nom, dates, pays,
  fuseau) ; ses réglages d'exploitation restent modifiables (décision du porteur, 17/12/2026). Il peut retirer la
  publication tant qu'il est `DRAFT`. Le retrait et le refus suppriment le contrat (toutes ses versions) et vident
  `contract_id`, `funds_holder` et `funds_holder_party_id` de l'événement. Un contrat jamais accepté est supprimé sans
  archive ; un contrat qui a été accepté est archivé en lecture seule (`contract_archive`). La suppression est
  journalisée. Pas de contrat proposé avant l'acceptation de l'événement ; pas de `LIVE` sans événement publié et
  accepté.
- **Conséquences.** SPEC §3.2, §4.1, §4.3 et tableau des statuts, PRD §2.2, `openapi.yaml` mis à jour. À faire :
  colonnes `event.published_at`, `accepted_at`, `refusal_reason`, opérations « publier », « retirer la publication »,
  « accepter » et « refuser » l'événement, table `contract_archive`.
- **Suite.** ADR-388 (pays, devise, fuseau, rôles). L'opération « renvoyer » d'une version précédente est remplacée
  par « refuser ».

## ADR-388 — Revue spécification v3 : pays, devise, fuseau et rôles

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décisions du porteur, branche `revue-specification-v3`).
- **Contexte.** Pays, devise et fuseau étaient saisis à la création et non modifiables ; le prestataire pouvait créer
  des événements ; l'organisateur n'avait aucun droit sur le contrat.
- **Décision.** La devise de l'événement est toujours celle du profil de son pays
  (`jurisdiction_profile.currency`), identique dans toutes les versions du profil : elle se déduit du pays, sans
  saisie. Le fuseau reçoit par défaut celui de la capitale (`default_timezone`) ; un changement de pays le réapplique.
  Pays et fuseau sont modifiables tant que l'événement est `DRAFT`, non publié et sans contrat accepté. Le profil actif est la
  version du pays la plus récente dont `valid_from` ≤ la date ; une version ne peut pas avoir un `valid_from` antérieur
  à sa création. À tout moment, un événement est soumis au profil actif de son pays d'organisation, retrouvé à la date
  de chaque opération (`occurred_at`) ; le lien n'est ni stocké ni figé, et une nouvelle version s'applique aussi aux
  événements `LIVE`, pour les opérations postérieures. Le prestataire ne crée pas d'événement et ne modifie pas son nom, ses dates, son pays ni son
  fuseau. L'organisateur lit le contrat soumis et l'accepte ou le refuse, sans en modifier les termes ; le prestataire
  le définit.
- **Conséquences.** `openapi.yaml` : `createEvent` réservé à `ORGANIZER_ADMIN`, `currency` retirée de la création et de la modification (déduite du pays), `timezone` facultatif à
  la création, `contract_id` retiré d'`EventCreate` et d'`EventUpdate`, `country_code`, `currency`, `timezone` dans
  `EventUpdate`. Le profil gagne `currency` et `default_timezone` ; le contrat gagne `event_id`, `status`, `funds_holder`, `funds_holder_party_id`, `operator_accepted_at`, `organizer_accepted_at`. `event.jurisdiction_id` disparaît (migration) ; `ledger_jurisdiction` retrouve le profil par pays et date. À faire :
  migration, droits, version du profil gardée par écriture.
- **Points ouverts.** (1) Le profil a un champ `currency` et ses plafonds sont dans cette devise : la devise de l'événement lui est égale (décision du porteur, 17/12/2026). (2) Levé par l'ADR-390.

## ADR-389 — Revue spécification v3 : plafonds en UV, date butoir des UV, profil et contrat

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décisions du porteur, branche `revue-specification-v3`).
- **Contexte.** Les plafonds du profil étaient sans unité (ADR-388). Les frais, le délai de versement et le détenteur
  des fonds n'avaient pas de place claire entre profil et contrat.
- **Décision.** (1) Tous les plafonds du profil (`max_wallet_balance`, `unidentified_max_balance`, limites mensuelles)
  sont en UV. (2) Les UV sont à consommer avant une date butoir (`uv_deadline`) fixée par un réglage de niveau
  plateforme ; les UV restantes passent en casse définitive. (3) Le profil porte la loi : devise, fuseau, plafonds,
  taxes, conservation, délai minimal de remboursement, destination de la casse, modes d'app permis, détenteurs de
  fonds permis (`funds_holders_allowed`), délai maximal de versement (`payout_delay_max`). (4) Le contrat porte
  l'accord : détenteur des fonds (dans la liste permise), qui supporte pertes hors ligne, écarts de caisse et
  contestations, part de casse, assiette des frais, délai de versement (`payout_delay`, `payout_day_type`) et les
  frais et commissions du prestataire (`fee_rule` de portée `OPERATOR_CONTRACT`). (5) Le délai de versement ne figure
  plus par défaut dans le profil.
- **Conséquences.** SPEC §4.2 (ligne `uv_deadline`), §4.3, §6.3 ; PRD §2.2. À faire : colonnes `funds_holders_allowed`
  et `payout_delay_max` du profil, `payout_delay` et `payout_day_type` du contrat, rattachement des `fee_rule` au
  contrat de l'événement, suppression du défaut de versement porté par le profil (ADR-306, question 4), migration.
- **Tranché le 18/12/2026 (audit, D-016).** `uv_deadline` est un jour et un mois, 31 janvier par défaut, avec un passage annuel. Les UV non dépensées passent d'abord en casse au règlement de l'événement ; la date annuelle balaie ce qui reste. Le réglage `inactivity_breakage_days`, qui faisait double emploi, est retiré.
- **Points ouverts.** (1) Tranché ci-dessus. (2) Le taux UV/devise
  (1 UV = 1 FCFA, base XOF, §5.7) est fixe : quel taux pour un pays dont la devise n'est pas le XOF ? (3) Un contrat
  accepté qui contredit une nouvelle version du profil.

## ADR-390 — Revue spécification v3 : pas d'écriture avant l'acceptation du contrat

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, branche `revue-specification-v3`).
- **Contexte.** `DRAFT` acceptait des écritures (`PROMO_CREDIT`, `DEPOSIT_*`) alors que pays et devise restent
  modifiables avant l'acceptation du contrat (ADR-388), et que le détenteur des fonds, titulaire des comptes `A-*`,
  ne vient que du contrat (ADR-385).
- **Décision.** Tant que le contrat de l'événement n'est pas `ACCEPTED`, la base refuse toute écriture sur son grand
  livre. Après l'acceptation, et jusqu'à `LIVE`, `PROMO_CREDIT` et `DEPOSIT_*` en mode D restent permis. Le détenteur
  des fonds est recopié dans l'événement, et les comptes `A-*` rattachés à leur titulaire, à l'acceptation.
- **Conséquences.** SPEC §4.1, §4.4 et tableau des statuts. À faire : garde dans `post_transaction`, rattachement des
  comptes `A-*` à l'acceptation, retrait d'un contrat accepté (le grand livre est alors vide ou doit le rester :
  décider du cas où des écritures existent déjà).
- **Point tranché le 18/12/2026 (audit, D-020).** Le retrait et le refus d'un événement accepté restent possibles avant
  `LIVE` si toutes ses écritures ont été annulées et tous ses soldes sont à zéro (SPEC §4.3).

## ADR-391 — Revue spécification v3 : `psp_fee_bearer` dans le contrat

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, branche `revue-specification-v3`). Révise l'ADR-347
  sur ce seul point.
- **Contexte.** `psp_fee_bearer` était réglé par le prestataire seul (ADR-347) pour empêcher l'organisateur de reporter
  les frais sur le prestataire ou les festivaliers. Les frais et commissions sont désormais dans le contrat (ADR-389),
  avec les autres choix « qui supporte » (`offline_loss_bearer`, `cash_diff_bearer`, `chargeback_bearer`).
- **Décision.** `psp_fee_bearer` (`ORGANIZER`, `OPERATOR`, `CUSTOMER`, défaut `ORGANIZER`) est un champ du contrat
  `OPERATOR_ORGANIZER`. Le prestataire le propose ; l'organisateur l'accepte ou le refuse sans le modifier, donc
  l'objectif de l'ADR-347 est conservé. Il est figé à `LIVE` avec le contrat.
- **Conséquences.** SPEC §4.2, §4.3 ; PRD. Le prestataire ne change plus ce choix en cours d'événement ; il réutilise
  un modèle de contrat pour l'appliquer à plusieurs événements. À faire : colonne `contract.psp_fee_bearer`, retrait
  de la clé de la cascade, migration.
- **Écarté.** Supprimer la portée `EVENT` de `fee_rule` : elle porte les frais de l'organisateur envers ses
  commerçants et les festivaliers, et ne fait pas doublon avec `OPERATOR_CONTRACT`.

## ADR-392 — Revue spécification v3 : cohérence profil, contrat et API

- **Statut** : Proposée, 17 décembre 2026 (revue de cohérence du 17/12/2026, branche `revue-specification-v3`).
- **Décision.** (1) Chaque écriture garde la version du profil de législation utilisée
  (`journal_transaction.jurisdiction_profile_id`), retrouvée à la date de `occurred_at` en UTC. (2) Les versions d'un
  profil ne sont jamais supprimées ni modifiées ; un pays sans profil n'accepte aucun événement. (3) Pour un contrat
  `OPERATOR_ORGANIZER`, `valid_from` est la date d'acceptation par l'organisateur, posée par le système
  (hypothèse à confirmer). (4) `event.contract_id` est renseigné à la proposition ; `funds_holder` et
  `funds_holder_party_id` sont recopiés à l'acceptation. (5) Les modèles de contrat portent aussi le délai de
  versement, `psp_fee_bearer` et les règles de frais. (6) L'API des contrats est par événement, plus par organisateur : le prestataire propose le contrat en une demande
  (termes, modèle éventuel, règles de frais), l'organisateur l'accepte ou le refuse ; l'événement se publie, se
  retire, s'accepte et se refuse par des routes dédiées. Les nouvelles versions après refus gardent l'approbation à deux
  personnes (ADR-74). Valeurs de `payout_day_type` (`BUSINESS_DAYS`, `CALENDAR_DAYS`) à confirmer.
- **Conséquences.** SPEC §4.1, §4.3 ; `openapi.yaml` ; annexe des plafonds en UV. À faire : colonne
  `journal_transaction.jurisdiction_profile_id`, droit de suppression retiré sur `jurisdiction_profile`, migration.

## ADR-393 — Revue spécification v3 : hors ligne autorisé par le prestataire, accepté par l'organisateur

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (décision du porteur, revue de cohérence sur les ventes, branche `revue-specification-v3`). Remplace la hiérarchie à trois niveaux de l'organisateur (général, événement, terminal) de la SPEC §9.3 ; touche ADR-305 (action `OFFLINE_LIMITS_CHANGE`).
- **Migration, tranchée le 18/12/2026 (audit, D-025, ex OP-N362).** Les plafonds en vigueur sont recopiés dans chaque événement non clos : pour chaque terminal, valeur effective avant = valeur effective après, vérifiée par un test.
- **Décision.** (1) Le prestataire autorise ou non le hors ligne **pour chaque événement** et fixe les plafonds maximaux de cet événement (niveau `OPERATOR_CEILING`, rattaché à l'événement, et non plus au prestataire en général). (2) L'organisateur accepte ou non de faire du hors ligne pour l'événement (`EVENT`, `offline_enabled`) ; il peut rabaisser les plafonds, jamais les augmenter ; un champ vide hérite de la valeur du prestataire pour l'événement. (3) L'organisateur peut fixer des plafonds propres à certains terminaux (`DEVICE`), au plus égaux à ceux de l'événement. (4) Le réglage général de l'organisateur (portée `ORGANIZER`) est retiré. (5) Hors ligne interdit tant que le prestataire n'a rien posé pour l'événement. (6) Les changements de plafond restent à deux personnes (`OFFLINE_LIMITS_CHANGE`, ADR-74). (7) Le prestataire peut toujours couper un terminal.
- **Raison.** Le prestataire porte le risque de perte hors ligne ; il décide donc le principe et les maximums, événement par événement, et l'organisateur ne peut que s'y tenir ou se restreindre.
- **Risque.** Renforce le contrôle (autorisation du prestataire ajoutée) ; aucun écart de sécurité. Une valeur supérieure refusée à l'écriture, et rabotée à la lecture si le prestataire baisse après coup.
- **Conséquences.** SPEC §4.2, §9.3 ; PRD §2.6 ; `openapi.yaml` : `getOfflineCeiling` et `setOfflineCeiling` passent à `/operators/{operator_id}/events/{event_id}/offline-ceiling`, `getOrganizerOfflinePolicy` et `setOrganizerOfflinePolicy` retirées. À faire : `offline_policy.scope_type` (`OPERATOR_CEILING` pointe l'événement, `ORGANIZER` retirée), `effective_offline_policy`, refus d'une valeur supérieure au niveau du dessus, migration des politiques existantes (OP-N362). Test à écrire : l'organisateur ne peut pas augmenter un plafond ni activer le hors ligne sans l'autorisation du prestataire.

## ADR-394 — Priorité des sources : un ADR accepté postérieur au schéma prime sur lui

- **Statut** : Acceptée, décision du porteur du 17/12/2026 (audit de la spécification, question Q-D00-01 = A, décision D-001). Modifie ADR-291 (décision Q4), ADR-305 (point 1, R1) et ADR-307 (point 1).
- **Contexte.** Trois règles de priorité coexistaient (constat C-D00-001, bloquant) : SPEC §0.3 et `CLAUDE.md` (tests > schéma, contrat, protocole > SPEC), ADR-305 R1 (SPEC au premier rang) et ADR-307 (R1 suspendue jusqu'à l'incorporation de la SPEC 2.0). Aucune ne disait quoi faire quand le schéma est en retard sur une décision acceptée.
- **Décision.**
  1. L'ordre de la SPEC §0.3 est conservé : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPEC > `PRD.md`.
  2. Un ADR « Acceptée » postérieur au schéma prime sur lui. Un schéma en retard est un défaut, corrigé par une migration qui cite l'ADR.
  3. Un ADR « Proposée » n'a aucun rang.
  4. La règle R1 d'ADR-305 (SPEC au premier rang) est remplacée et ne prendra pas effet.
- **Limites.**
  - Les ADR-243 à ADR-306 (SPEC 2.0) restent sans effet tant que leurs sections ne sont pas reportées dans `SPECIFICATION.md` (ADR-307, point 2, inchangé). La SPEC 2.0 cible est abandonnée (D-003) ; le tri de ces ADR est prévu au domaine D17 de l'audit.
  - La primauté porte sur le schéma seulement. Un écart entre un ADR accepté et `openapi.yaml`, `sync_protocol.md` ou un test se signale, sans choisir en silence.
  - Accepter ADR-383 à 391 et 393 (D-002) n'autorise pas à coder les points qui bloquent le code (OP-N354, N355, N357, N359, N362, N363, N364, N366) : ils se tranchent d'abord.
  - Un écart qui affaiblit la sécurité reste soumis au porteur avant d'être codé (`CLAUDE.md`).
- **Conséquences.** SPEC §0.3, `CLAUDE.md` (« Sources normatives ») et `README.md` mis à jour. Aucun code, aucune migration dans cette étape.
- **Alternatives écartées.** Garder §0.3 telle quelle, le schéma en retard primant jusqu'à la migration (B) ; appliquer ADR-305 R1 tout de suite (C).
- **Références.** ADR-291, ADR-305, ADR-307 ; `audit-spec/registre_decisions.csv` (D-001, D-002).

## ADR-395 — Contrôle automatique des failles connues des dépendances

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit de la spécification, question Q-D09-04, décision D-037). **Renforcement.** Modifie ADR-44 (« pas d'outils de sécurité imposés dans la CI ») et lève OP-N37 pour les dépendances.
- **Contexte.** Rien ne signalait une faille publiée dans une dépendance. Contrôle fait le 18/12/2026 : aucune faille connue en production, 25 modérées dans les outils de développement.
- **Décision.** (1) Les alertes de dépendances de GitHub sont actives sur le dépôt. (2) La CI lance `npm audit --omit=dev --audit-level=high` dans les jobs `ledger` et `leger` : une faille élevée ou critique d'une dépendance de production fait échouer la CI. Les outils de développement ne bloquent pas.
- **Conséquences.** Une PR sans rapport peut échouer le jour où une faille est publiée : la dépendance se met à jour dans une PR à part. La CI dépend du registre npm pour cette étape.
- **Alternatives écartées.** Alertes seules (rien n'est bloqué) ; aucun contrôle.
- **Reste ouvert.** Analyse statique du code (OP-N37). La détection des secrets est déjà active sur le dépôt public.
- **Test.** `tools/ci/classer.test.mjs` échoue si l'étape disparaît d'un des deux jobs ou si son seuil baisse.
- **Références.** SPEC §13.6 ; ADR-44 ; OP-N37.

## ADR-396 — Robustesse de l'API face à une coupure de PostgreSQL

- **Statut** : Acceptée, lot autorisé par le porteur le 18/12/2026 (mission CP, charte NODE-1 à NODE-3).
- **Contexte.** Aucun pool de `apps/api` n'écoutait `error`. La perte d'une connexion arrêtait le processus, au repos comme pendant une transaction (`pg-pool` retire alors son écouteur) : redémarrage ou bascule de la base, mais aussi délai `idle_in_transaction_session_timeout` (10 s) de nos propres rôles. L'attente d'une connexion n'avait pas de limite, et les délais HTTP étaient ceux de Node.
- **Décision.**
  1. `db/create-pool.ts` est la seule fabrique de pools de l'API ; un test d'architecture refuse tout autre `new Pool`.
  2. La coupure est journalisée (`DB_CONNECTION_LOST`, nom du pool et code, jamais la chaîne de connexion). La requête en cours échoue, la connexion n'est pas réutilisée et le processus continue.
  3. Attente d'une connexion : 3 s (`DB_CONNECT_TIMEOUT_MS`), car un terminal passe hors ligne après 3 s sans réponse (SPEC §9.8). Les verrous de session gardent leurs 10 s.
  4. HTTP : connexion gardée 65 s (au-delà des 60 s par défaut d'un ALB), en-têtes 20 s, requête 120 s. Node contrôle ces deux derniers toutes les 30 s.
- **Limites.**
  - Une requête coupée rend toujours `500 INTERNAL_ERROR` (hors `/health`), comme avant. La rendre en `503` réessayable toucherait le contrat : à décider par le porteur.
  - Une coupure pendant `COMMIT` laisse l'issue inconnue du client ; l'idempotence la résout au renvoi.
  - Un hôte qui disparaît sans fermer ses connexions n'a pas été essayé ; à vérifier par une vraie bascule à l'hébergement.
  - Les valeurs sont des points de départ, à revoir avec le banc de charge.
- **Alternatives écartées.** Laisser un superviseur relancer le processus (toutes les requêtes en cours sont perdues) ; `uncaughtException` global (masque d'autres défauts).
- **Références.** `docs/10-charte-performance-securite.md` ; `test/integration/transverse/connection-loss.spec.ts`.

## ADR-397 — Résultat d'un versement à deux personnes

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D01-01, décision D-009). **Renforcement.** Modifie ADR-214, qui laissait `PAYOUT_CONFIRMED` à une personne. **Codée** : par RS pour le versement unique, étendue à tout versement par MU (25/12/2026), qui retire l'ancien modèle : `settle_payout` refuse toujours (`0147`). Preuves : `tests_payout_schedule.sql` et `payout-schedule.spec.ts` (`CL099`), `tests_single_model_functions.sql` (`CL098`).
- **Contexte.** SPEC §3.4 et §11.4 se contredisaient (constat C-D01-002). Une personne seule pouvait déclarer payé un versement qui ne l'était pas.
- **Décision.** Le résultat d'un versement est saisi par une personne et validé par une autre, payé comme en échec. La règle propre à l'échec (personne distincte du préparateur et du valideur du lot) reste.
- **Conséquences.** `settle_payout` (migration), `confirmPayout` (contrat), écran du back-office. Portée par la mission v3 (D-030). D'ici là, le code suit l'ADR-214.
- **Test à écrire.** Une confirmation par une seule personne est refusée, par l'API et par la base.
- **Alternative écartée.** Garder l'ADR-214.
- **À faire relire par une personne** : `settle_payout`.

## ADR-398 — Une seule personne accepte le contrat ; avertissement si un seul administrateur

- **Statut** : Acceptée, décisions du porteur du 18/12/2026 (audit, Q-D01-03 et Q-D01-04, décisions D-011 et D-012). Clôt la réserve d'ADR-384. **Pas encore codée.**
- **Décision.** (1) Un seul `ORGANIZER_ADMIN`, réauthentifié depuis moins de 300 s, accepte ou refuse le contrat d'un événement ; la décision est journalisée. (2) Un organisateur ou un prestataire qui n'a qu'un administrateur actif voit un avertissement au back-office ; rien n'est bloqué avant `LIVE`.
- **Risques acceptés.** (1) Une personne seule, ou un compte volé, engage l'organisateur sur le détenteur des fonds, les pertes et les frais (OP-N371). (2) Le manque d'un second administrateur se découvre au règlement ou à la clôture (OP-N372).
- **Raison.** Choix du porteur ; la recommandation était deux personnes pour (1) et une condition avant `LIVE` pour (2).
- **Levée.** Aucune prévue. À revoir si un contrat est accepté à tort, ou avec la double authentification des administrateurs (D-036), qui réduit le risque du compte volé.
- **Tests à écrire (mission v3).** Refus sans réauthentification récente ; refus de tout autre rôle que `ORGANIZER_ADMIN` ; avertissement affiché avec un seul administrateur actif.

## ADR-399 — Événement annulé : soldes payés remboursés hors du système

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D04-01, décision D-022). Modifie ADR-302 (point 2) sur ce seul cas. **Pas encore codée ; relecture du juriste requise avant le premier événement réel.**
- **Contexte.** Aucun statut ne décrivait un événement annulé. Un événement `LIVE` ne pouvait qu'aller vers la clôture, où les UV achetées passent en casse : les festivaliers auraient perdu leur argent pour un événement qui n'a pas eu lieu (constat C-D04-001, bloquant).
- **Décision.** Un événement peut être annulé. Les soldes payés sont remboursés hors du système, à partir d'une liste produite par celui-ci.
- **À décider avant de coder** (OP-N373) : statuts de départ ; qui annule, à deux personnes ; qui paie ; type d'écriture qui solde les portefeuilles ; sort des crédits offerts, des cautions, des ventes déjà faites et des bracelets anonymes.
- **Conséquences.** Nouveau statut d'événement et nouvelle écriture (migration, contrat), dans la petite mission « annulation d'un événement », après la mission v3 (D-046).
- **Risque d'ici là.** Un événement annulé ne peut pas être traité par le système. Bloque le premier événement réel.
- **Alternative écartée.** Garder la casse, comme pour un événement terminé.

## ADR-400 — Le schéma réel est le résultat des migrations

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D05-01, décision D-026). Précise ADR-394 : au rang « schéma SQL » de la SPEC §0.3, on lit le schéma réel. **Codée par MU (25/12/2026)** : `schema_consolide.sql`, `scripts/check-schema.sh`, étape « Schéma consolidé à jour » de `ledger-tests.yml`. Limites du contrôle : OP-N404.
- **Contexte.** Le schéma réel est la somme de `schema_grand_livre_cashless.sql` et de plus de 120 migrations. Le fichier d'origine, resté « normatif », garde des types et des tables retirés et en ignore de nouveaux (constats C-D02-008 et C-D05-001).
- **Décision.** (1) Le fichier d'origine n'est plus une référence normative ; il reste le point de départ des migrations et ne se modifie pas. (2) Un schéma consolidé est produit depuis les migrations, en lecture seule. (3) La CI échoue s'il est périmé.
- **À écrire (mission « modèle unique »).** L'outil de production, le fichier et l'étape de CI. D'ici là, lire les migrations.
- **Alternative écartée.** Tenir le fichier d'origine à jour à la main.

## ADR-401 — Non-remboursement : information par les conditions générales seulement

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D07-01, décision D-031).
- **Contexte.** Plusieurs documents promettaient encore que le festivalier « récupère son solde à la fin », l'inverse de la règle en vigueur (ADR-302 ; constat C-D07-001, bloquant). Aucun n'exigeait de l'informer avant l'achat.
- **Décision.** (1) La promesse est retirée de tous les documents ; aucun écran ni message ne promet un remboursement. (2) L'information passe par les conditions générales, à accepter dans l'app.
- **Risque accepté.** Le festivalier peut découvrir la perte à la fin : litiges, risque au titre de l'information du consommateur. Un festivalier anonyme au guichet n'accepte aucune condition (OP-N374).
- **Raison.** Choix du porteur ; la recommandation était une mention avant chaque achat d'UV.
- **Levée.** Avis du juriste (`audit-spec/11_D10_vie-privee-legal/questions_juriste.md`), avant le premier événement réel ; conditions générales à rédiger.
- **Test à écrire (application festivalier).** Aucun achat d'UV sans conditions acceptées.

## ADR-402 — Reprise après panne et événements simultanés

- **Statut** : Acceptée, décisions du porteur du 18/12/2026 (audit, Q-D08-01 et Q-D08-02, décisions D-033 et D-034). Complète ADR-45 et ADR-65.
- **Contexte.** Ni la perte admise ni le délai de reprise n'étaient chiffrés, et la charge n'était fixée que pour un événement, sur une plateforme commune à tous les prestataires.
- **Décision.** (1) Pendant un événement `LIVE`, une panne grave fait perdre au plus 5 minutes de données et le service repart en 1 heure. (2) La V1 tient trois événements simultanés à la cible d'ADR-45 : 600 terminaux, 150 ventes par seconde.
- **Conséquences.** Sauvegarde continue et base de secours (mission d'hébergement) ; essai de restauration chronométré et test de charge avant le premier événement réel.
- **Reste à confirmer.** Le test « à deux fois la cible » devient 1 200 terminaux et 300 ventes par seconde : à confirmer avec son coût.

## ADR-403 — Double authentification obligatoire des administrateurs

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D09-02, décision D-036). **Renforcement.** Pas encore configurée.
- **Contexte.** Un mot de passe volé suffit pour un `PLATFORM_ADMIN`, qui voit tous les prestataires. La réauthentification récente redemande le même mot de passe.
- **Décision.** Second facteur obligatoire pour `PLATFORM_ADMIN`, `OPERATOR_ADMIN` et `ORGANIZER_ADMIN`, configuré à la première connexion dans Keycloak. La démo n'est pas concernée.
- **Conséquences.** Procédure de perte du téléphone, à deux personnes. Portée par la mission d'hébergement.
- **Test à écrire.** Pas de session d'administrateur sans second facteur, en configuration de production.

## ADR-404 — Fermeture du compte et copie des données par le support

- **Statut** : **Remplacée par ADR-453 (21/12/2026).** Acceptée, décision du porteur du 18/12/2026 (audit, Q-D10-02, décision D-039).
- **Décision.** Le festivalier demande au support la fermeture de son compte ou la copie de ses données ; l'app n'a pas d'écran pour cela.
- **Risque accepté (OP-N375).** Traitement manuel, demandes oubliées. Les magasins d'applications demandent en général une suppression de compte dans l'app : la publication peut être refusée.
- **Raison.** Choix du porteur ; la recommandation était un écran dans l'app.
- **Levée.** Vérifier les règles des magasins avant la publication (mission de l'app festivalier) ; ajouter l'écran si elles l'exigent ou si le juriste le demande.
- **À écrire.** Procédure de support (preuve d'identité, délai, trace), avec l'outil d'anonymisation (D-028).

## ADR-405 — Alertes critiques envoyées à une personne d'astreinte

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D12-01, décision D-041). **Renforcement.** Modifie ADR-198 ; lève OP-N132 une fois codée.
- **Contexte.** Les alertes s'écrivent dans un journal et n'atteignent personne. L'écart devait finir avec la mission 12b, close depuis.
- **Décision.** Les alertes critiques partent par WhatsApp et e-mail à la personne d'astreinte ; sans accusé de réception en 10 minutes, une seconde est prévenue.
- **Conséquences.** S'appuie sur le processus `notifier`. Deux personnes à désigner. Le test de borne d'OP-N132 est à inverser. Mission d'hébergement, ou petite mission avant elle.

## ADR-406 — Deux environnements : démo et production

- **Statut** : **Remplacée par ADR-451 (21/12/2026).** Acceptée, décision du porteur du 18/12/2026 (audit, Q-D12-02, décision D-042).
- **Décision.** Pas d'environnement de recette. La recette, le test de charge, le test d'intrusion et l'essai de restauration se font sur la production avant son ouverture, puis ses données sont effacées.
- **Risque accepté (OP-N376).** Le premier essai en configuration réelle se fait en production. Après l'ouverture, une correction n'est plus essayée nulle part en configuration de production.
- **Raison.** Choix du porteur ; la recommandation était trois environnements.
- **Levée.** À revoir après le premier événement réel, ou à la première correction urgente difficile à essayer.
- **Contrôles.** Les faux refusent le démarrage en production (`CLAUDE.md`, règle 2) ; aucune clé ni donnée partagée avec la démo ; effacement des données de recette vérifié avant l'ouverture.

## ADR-407 — Retrait du modèle `LEGACY`

- **Statut** : Acceptée, décision du porteur du 18/12/2026 (audit, Q-D14-01, décision D-043). Modifie ADR-313 (point 1 et précision E4). **Codée par MU (25/12/2026)** : migrations `0146`, `0147` et `0149`, scénario réécrit, démonstration régénérée depuis une base vide dans un conteneur d'essai (`preuves.md`, SC-007). Preuves : `tests_single_funds_model.sql`, `tests_single_funds_model_upgrade.sql`, `scenario_reference_test.sql`. La base de démonstration locale (`cashless_demo`) et celle en ligne (OP-N403) restent à refaire.
- **Contexte.** Le code et la SPEC portent deux modèles d'argent. `LEGACY` ne sert à aucun événement créé par l'API, et aucun événement réel n'a eu lieu. Le scénario de référence, au premier rang des sources, joue pourtant ce modèle et l'ancien ordre de clôture (constat C-D13-001, bloquant).
- **Décision.** (1) `LEGACY` est retiré du code, de la base et des documents. (2) `scenario_reference.json` est réécrit en `PLATFORM`, dans l'ordre de clôture d'ADR-309. (3) La production part d'une base neuve.
- **Conséquences.** Mission « modèle unique », avant toute règle d'argent nouvelle (D-046) : générateurs, gardes, vues, tests, base de démo régénérée. D'ici là, le scénario reste une référence pour les calculs, pas pour le détenteur des fonds ni pour l'ordre de clôture.
- **À faire relire par une personne** : tous les fichiers d'argent touchés.
- **Alternative écartée.** Garder les deux modèles : chaque règle s'écrit et se teste deux fois.

## ADR-408 — Tri des ADR de la SPEC 2.0

- **Statut** : Acceptée, décisions du porteur des 17 et 18/12/2026 (audit, D-003, D-044, D-045). Met fin à la réserve d'ADR-307 (point 2) : chaque ADR de 243 à 306 est désormais en vigueur, porté par une mission, ou abandonné.
- **En vigueur, déjà repris dans la SPEC (17)** : 265, 269, 270, 275, 277, 278, 279, 280, 281, 284, 285, 286, 287, 288, 289, 290, 291. Exception : ADR-285 garde un code d'enrôlement de 12 caractères tant que ses limites d'essais ne sont pas livrées (D-010).
- **En partie en vigueur, pour ce que la SPEC a repris (5)** : 293, 302, 304, 305, 306.
- **Gardés pour les applications mobiles (23)**, sans effet avant leur lancement : 243, 244, 245, 246, 247, 248, 249, 250, 251, 258, 259, 261, 262, 263, 264, 266, 267, 268, 271, 274, 276, 282, 283.
- **Portés par une mission (7)**, sans effet avant elle : 292, 295, 296, 297, 298, 299, 303.
- **Abandonnés (12)** : 252, 253, 254, 255, 256, 257, 260, 272, 273, 294, 300, 301.
- **Missions.** C gardée, après RV ; D et F réécrites ; G regroupée avec les alertes ; H suspendue jusqu'à l'avis du juriste ; I recadrée avec l'application festivalier. Détail : `audit-spec/18_D17_synthese/`.
- **En cas de doute**, la SPEC l'emporte sur ces ADR.

## ADR-409 — Graphes d'un événement au back-office, ouverts au commerçant pour ses propres ventes

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (mission 14o). Ne modifie aucun ADR ; reprend la portée d'ADR-235 (D6).
- **Contexte.** La fiche d'un événement n'avait que les ventes par heure, calculées par le navigateur sur 500 ventes au plus : faux sur un gros événement.
- **Décision.** (1) Quatre lectures ajoutées au contrat, sans rien changer d'autre : `getEventActivityChart`, `getEventRankingsChart`, `getEventTopupsChart`, `getEventFieldChart`. (2) Totaux calculés par l'API, dans le fuseau de l'événement, ventes annulées exclues et comptées à part. (3) `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` lisent les quatre. (4) **Droit nouveau** : `MERCHANT_ADMIN` lit les deux premières, bornées à ses commerçants qui participent à l'événement ; il ne lit ni les recharges, ni l'état du terrain.
- **Contrôles.** Portée dans la requête SQL, par une règle unique partagée avec la liste des ventes (`sales-scope.ts`) ; tests d'isolement entre commerçants, organisateurs et prestataires. Aucune donnée personnelle dans les réponses. Aucun droit de base ajouté, aucune migration.
- **Limites.** Mêmes ventes que `listEventSales` : une vente sans attribution n'y figure pas, mais ses UV comptent dans « dépensées », lues au grand livre. Le point de vente est celui du terminal aujourd'hui, comme dans la liste. Cinquante lignes par classement. Le superviseur n'a pas ces lectures.
- **Mesure.** 200 000 ventes, poste local, 21/12/2026 : ventes dans le temps 1,4 s sans filtre, 3,3 s pour un commerçant ; classements 3,5 s ; terrain 1,7 s ; recharges 25 ms (délai maximal d'une requête : 30 s). À refaire au banc de charge ; au-delà, prévoir des totaux tenus à jour.
- **Alternative écartée.** Une bibliothèque de graphes : le dessin SVG et l'export Excel existants suffisent, sans dépendance nouvelle (ADR-78).

## ADR-410 — Le nom du vendeur est rendu à tous ceux qui voient la vente

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (mission 14o). **Écart consigné : OP-N377** (lecture plus large). Complète ADR-377 sans l'abroger.
- **Contexte.** La liste des ventes affichait des identifiants : le navigateur cherchait les noms commerçant par commerçant, dix au plus, et ADR-377 refuse à l'organisateur les vendeurs des commerçants externes. Le superviseur n'en lit aucun.
- **Décision.** `SaleSummary` et `SaleDetail` portent quatre propriétés facultatives : `pos_name`, `merchant_name`, `vendor_name`, `device_name`. Qui lit une vente lit ces noms. Le back-office affiche le nom seul ; l'identifiant reste au survol.
- **Risque accepté (OP-N377).** L'organisateur et le superviseur voient le nom affiché des vendeurs de commerçants externes, pour les ventes de leurs événements. Donnée personnelle de personnel, sans statut, PIN ni contact.
- **Bornes et tests.** `getVendor` et `listVendors` gardent la borne d'ADR-377 (`404`). `sales.spec.ts` échoue si la vente rend un autre champ du vendeur, ou si la fiche s'ouvre.
- **Levée.** Avis du juriste sur l'affichage du nom des vendeurs (données du personnel), ou demande d'un commerçant externe : nom masqué hors de la borne d'ADR-377.

## ADR-411 — La SPEC passe au premier rang de la règle de priorité (R1 de la SPEC 2.0)

- **Statut** : Acceptée, décision du porteur du 21/12/2026, à la demande du collaborateur. Modifie ADR-307 (décision 1 : ordre gardé, R1 écarté) et ADR-394 ; met en vigueur le point 1 d'ADR-305 (R1 = C), jusqu'ici écarté.
- **Décision.** (1) Ordre en cas de contradiction : `SPECIFICATION.md`, puis les tests exécutables (pgTAP, cas du moteur, vecteurs), puis le schéma réel (ADR-400), `openapi.yaml` et `sync_protocol.md`, puis `PRD.md`. (2) Un test, une migration ou un contrat qui contredit la SPEC est en défaut : il est aligné sur elle par une modification qui cite l'ADR de la règle et ADR-411, jamais la SPEC sur lui en silence. (3) Une règle de la SPEC marquée « à coder » avec la mission qui la porte reste un écart connu jusqu'à cette mission ; ce n'est pas un défaut à corriger ailleurs. (4) Les tests restent le garde-fou de l'exécution : on n'en retire aucun sans le remplacer par un test de la règle de la SPEC.
- **Bornes de sécurité.** Un alignement qui affaiblit la sécurité (droit plus large, contrôle retiré, secret plus exposé) reste soumis au porteur avant d'être codé (règle du 13/10/2026), même si la SPEC le demande.
- **Risque accepté.** Une erreur de la SPEC n'est plus arrêtée par les tests : elle passe dans le code. Parade : toute contradiction constatée est signalée (issue ou PR) avant l'alignement, et une règle d'argent alignée entre par un test qui échoue d'abord.
- **Conséquences.** `CLAUDE.md`, SPEC §0.3 (version 1.4) et l'en-tête de `PRD.md` mis à jour. Les fiches de passation des missions closes gardent l'ancien ordre : historique. Inventaire des contradictions et alignement des tests : mission RS (ADR-412).

## ADR-412 — Mission RS : rattrapage de la SPEC 2.0 (C, D, F, G) en une mission, avant MU

- **Statut** : Acceptée, décision du porteur du 21/12/2026. Modifie l'ordre d'ADR-408 et de D-046 (C et F après RV ; aucune règle d'argent avant la fin de MU).
- **Décision.** (1) Les restes des missions C, D, F et G, tels que gardés par le tri du 18/12/2026 (ADR-408, D-045), sont faits en une seule mission Spec Kitty complète, RS, avec le code. (2) RS passe avant MU. (3) H et I restent hors de RS : H attend l'avis du juriste ; I est recadrée avec l'application festivalier. Les applications mobiles restent à part. (4) RS fait aussi l'alignement d'ADR-411 : inventaire des contradictions entre la SPEC 1.4 et les tests, le schéma et le contrat, hors règles « à coder » d'une autre mission, puis tests alignés.
- **Risque accepté.** Les règles d'argent de C, D et F sont écrites dans le modèle actuel, puis reprises par MU au retrait de `LEGACY` : une partie du travail est faite deux fois. Parade : RS n'écrit rien pour `LEGACY` (`PLATFORM` seul, ADR-313) ; MU garde les tests de RS comme critères.
- **Risque accepté.** C change le contrat avant RV, qui devait le négocier en une fois : RV repart du contrat après RS.
- **Référence.** `PROMPTS-A-ENVOYER.md`, mission RS ; `PRD.md` §8.

## ADR-413 — Versement unique préparé par le système et validé par une personne de la plateforme

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (mission RS, `DM-01MACGM8N84GRGKGH4F5FFHNKG`, `DM-01MACGMG3KAQS4EVB7ZMAAG4D0`, `DM-01MACGMQEFC7D4CC0YF2H06Y0Z`). Applique ADR-295 et ADR-296 au modèle `PLATFORM` (ADR-313). **Écart consigné : OP-N378** (contrôle humain réduit).
- **Contexte.** Le versement unique de la plateforme au prestataire était préparé par une personne et validé par une seconde (`create_payout_batch`), par le prestataire lui-même. ADR-295 veut une préparation par le système, à date connue ; ADR-296 une validation par celui qui paie.
- **Décision.** (1) Le système prépare le versement à `ends_at` + délai, jamais avant `SETTLING`, sans écriture au grand livre. (2) Un `PLATFORM_ADMIN` le valide ; la validation écrit `PAYOUT_INITIATED`, montant relu et borné au justificatif. (3) La plateforme bloque et débloque avec un motif visible du prestataire. (4) Le résultat (payé ou échec) est saisi par un `PLATFORM_ADMIN` et validé par un autre (ADR-397). (5) Le prestataire lit son versement, sa date et le motif ; il ne le prépare plus (réduction de droits). (6) Le justificatif est lisible par le `PLATFORM_ADMIN` (OP-N237 levé). (7) Une ligne de redevance ne passe `PAID` qu'avec un versement `CONFIRMED` au bénéficiaire `PLATFORM`, même événement et même montant ; un second paiement est refusé.
- **Risque.** Une seule personne de la plateforme engage l'argent à verser, contre deux avant.
- **Mission qui le lève.** HE (alertes et second facteur), ou demande du porteur : validation remise à deux personnes.
- **Condition de levée.** Second facteur obligatoire pour `PLATFORM_ADMIN` et alerte à chaque validation, ou retour à la validation à deux.
- **Test de borne.** La validation est refusée à toute personne qui n'est pas `PLATFORM_ADMIN`, à tout montant supérieur au justificatif et à tout bénéficiaire hors `OPERATOR`, `PLATFORM`, `LEGAL` ; la préparation est refusée à toute personne ; le résultat validé par la personne qui l'a saisi est refusé (mission RS, lot des versements).
- **À faire relire par une personne** : la fonction de préparation, `settle_payout`, les droits de `cashless_maint` et `cashless_platform`.

## ADR-414 — Rappels de clôture par e-mail et notification du back-office seulement

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (mission RS). **Modifie ADR-335** : le SMS n'est plus un canal des rappels de clôture ni de leur escalade ; WhatsApp non plus (mission W). Revient aux canaux de l'ADR-306, point 1.
- **Contexte.** ADR-335 (10/12/2026) avait ajouté le SMS à ces rappels, puis la mission W WhatsApp. Le cadrage de RS écrivait « aucun SMS » par hypothèse ; la contradiction a été soumise au porteur.
- **Décision.** Un rappel ou une escalade crée une notification du back-office et un e-mail, rien d'autre. Le processus `notifier`, les comptes SMS et WhatsApp et les codes à usage unique ne changent pas.
- **Risque.** Un organisateur qui ne lit ni ses e-mails ni le back-office ne voit pas le retard ; l'escalade aux `OPERATOR_ADMIN` après trois rappels le limite. Aucun affaiblissement de la sécurité.
- **Portée par** : mission RS, WP17. **Test** : un rappel et une escalade ne créent aucune livraison `SMS` ni `WHATSAPP`.

## ADR-415 — Pas de restitution d'un bracelet dont la caution est de mode C

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (mission RS, WP13). Complète ADR-302 (point 6) et ADR-412.
- **Contexte.** La SPEC (§7.9) dit qu'une caution de mode C (`FROM_BALANCE`) n'est jamais rendue, « c'est le prix du bracelet », et qu'elle s'acquiert à la clôture du lot (`DEPOSIT_FORFEITED`). Elle ne disait pas ce que devient la restitution d'un tel bracelet au guichet. WP13 a constaté qu'elle échouait sur `DEPOSIT_OUTSTANDING` : `release_media` (0105) exige une caution qui ne soit pas `HELD`.
- **Décision.** Le festivalier garde un bracelet dont la caution de mode C est `HELD`. Sa restitution est refusée par `409 DEPOSIT_NOT_REFUNDABLE`, sans rien écrire, quelle que soit la demande de rendu. La caution s'acquiert à la clôture du lot, comme avant. Aucune écriture au grand livre ne s'ajoute, et `release_media` ne change pas.
- **Options écartées.** Acquérir la caution à la restitution : cette écriture tomberait hors de la phase `SETTLING`. Délier le bracelet en gardant la caution `HELD` : il faudrait modifier `release_media` et interdire la réémission du bracelet.
- **Risque.** Un bracelet de mode C ne se réemploie pas pendant l'événement. Aucun affaiblissement de la sécurité.
- **Portée par** : mission RS, WP13. **Test** : la restitution d'un bracelet de mode C dont la caution est `HELD` rend `409 DEPOSIT_NOT_REFUNDABLE`, avec ou sans demande de rendu, et n'écrit rien.

## ADR-416 — Photo du reçu d'un achat « Autre » contre-passé : gardée, durée maximale à fixer

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS, WP05). Complète ADR-352.
- **Contexte.** L'effacement à 90 jours part du rapprochement ou de la perte confirmée. Un achat contre-passé ne connaît ni l'un ni l'autre, sauf s'il était déjà rapproché : sa photo n'a alors aucune échéance. Constat de l'implémentation de WP05.
- **Décision.** La photo est gardée et le cas rejoint OP-N325. Aucune échéance n'est posée à la contre-passation. Si une ligne de relevé est ensuite rapprochée de cet achat, l'échéance habituelle de 90 jours s'applique (ADR-352).
- **Options écartées.** Effacer 90 jours après la contre-passation (recommandation de l'agent) ; effacer dès la contre-passation, ce qui supprime la preuve en cas de contestation.
- **Risque.** Donnée personnelle gardée sans durée maximale. La photo reste chiffrée et lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` seulement.
- **Condition de levée** : durée maximale fixée par le porteur avec le juriste, avant la production, puis codée pour les achats jamais rapprochés et contre-passés. **Mission qui lève** : celle qui porte OP-N325 (mission d'hébergement).
- **Test** (WP19) : seuls ces deux cas laissent `purge_after` vide ; un achat rapproché ou en perte a toujours une échéance.

## ADR-417 — Photos dans un stockage S3 privé, chiffrées par l'API

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS). Modifie ADR-352 et ADR-354 sur le lieu de stockage seulement : chiffrement, lecteurs, audit et durées ne changent pas.
- **Contexte.** ADR-352 et ADR-354 rangent les photos chiffrées dans PostgreSQL, parce que le S3 du projet (scellements) est en Object Lock COMPLIANCE, sans suppression possible. Le porteur attendait un stockage S3.
- **Décision.** Un second compartiment S3, privé, sans Object Lock ni versions conservées, distinct de celui des scellements. L'API chiffre la photo (AES-256-GCM, anneau actuel) avant l'envoi : S3 ne reçoit jamais de clair. La base garde la clé d'objet (UUID aléatoire, sans donnée personnelle), l'empreinte du chiffré, le `kid`, le type, la taille, l'échéance et la date d'effacement.
- **Ordre des écritures.** Envoi déclaré en base et validé, objet envoyé, puis achat et référence écrits dans une même transaction. Un envoi jamais rattaché après 24 heures est effacé. L'effacement supprime l'objet d'abord, puis date `purged_at` : une panne se rejoue sans perte ni oubli.
- **Droits S3.** Processus public : écrire et lire, ni supprimer ni lister. Maintenance : supprimer seulement ; elle n'a pas la clé. Accès public bloqué, TLS exigé.
- **Hors production.** Stockage factice dans un dossier local. Il est refusé en production, avec un test ; le vrai est refusé aussi tant qu'il n'est pas essayé (`PRODUCTION_ENABLED_SERVICES`).
- **Risque.** L'effacement n'est plus dans la transaction de la base : entre l'échéance et la suppression de l'objet, la photo existe encore, mais l'API refuse de la servir dès l'échéance (410). Le guichet dépend de S3 pour une preuve par photo ; les 4 caractères de la référence restent possibles, et l'API répond `503` (décision du porteur du 22/12/2026 : `createDeskTopup` et `getOtherPaymentReceipt`), sans rien créditer. La clé reste dans la configuration du processus public (OP-N324, OP-N326, inchangés).
- **Portée par** : reçus, mission RS (WP05, WP07) ; photos de profil, mission PS ; compartiment réel, région et droits IAM, mission HE.
- **Tests.** Démarrage de production refusé avec le factice ; objet S3 illisible sans la clé ; envoi orphelin effacé, envoi rattaché jamais ; photo échue refusée avant même la suppression ; reprise après panne de S3.

## ADR-418 — Redevance et casse légale demandées à deux ; résultat d'un versement refusable

- **Statut** : Acceptée, décisions du porteur du 22/12/2026 (mission RS, relecture de WP14). Complète ADR-413 et ADR-397.
- **Contexte.** La SPEC refusait `requestPayoutBatch` en entier sur un grand livre `PLATFORM`, alors que le système ne prépare que le versement du prestataire : la redevance et la casse due au compte légal n'avaient plus de voie, et `CLOSED` devenait impossible. Par ailleurs, un résultat mal saisi ne pouvait être ni corrigé ni refusé.
- **Décision.** (1) Sur un grand livre `PLATFORM`, `requestPayoutBatch` reste ouvert aux bénéficiaires `PLATFORM` et `LEGAL`, avec les droits et les deux personnes d'aujourd'hui (`OPERATOR_ADMIN`, puis approbation). Il est refusé pour `OPERATOR` (`CL098`). (2) `rejectPayoutResult` : un `PLATFORM_ADMIN` refuse un résultat saisi et pas encore validé, avec un motif obligatoire ; l'action est tracée, rien n'est écrit au grand livre, le versement reste `INITIATED`, et un résultat peut être ressaisi. La validation exige toujours une autre personne que celle de la dernière saisie, et elle porte sur la saisie que cette personne a lue (numéro de saisie renvoyé avec la validation ou le refus).
- **Options écartées.** Demande par la plateforme à deux ; préparation par le système (aurait élargi OP-N378) ; laisser le résultat faux sans issue.
- **Risque.** Le prestataire peut retarder la demande de versement de la redevance : l'événement ne passe alors pas `CLOSED`. Aucun droit nouveau sur l'argent.
- **Portée par** : mission RS, WP14 (base), WP15 (contrat et API), WP16 (écran).
- **Test.** `OPERATOR` refusé, `PLATFORM` et `LEGAL` admis à deux personnes ; refus sans motif, sans saisie ou après validation rejeté ; après un refus, la personne qui ressaisit ne valide pas.

## ADR-419 — Contre-passation partielle d'un achat « Autre »

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS, WP05). OP-N379.
- **Contexte.** La base accepte de contre-passer une partie d'un `TOPUP_OTHER` ; le comptage par moyen (`0137`) et ses tests s'appuient dessus. L'achat sort alors des écarts et le reste ne peut plus être passé en perte (`CL082`).
- **Décision.** Garder ce comportement tant qu'aucune route de l'API ne contre-passe un achat « Autre ».
- **Risque.** Avec un accès SQL sous `cashless_app` seulement : un écart pourrait être masqué par une contre-passation de 1 XOF. Aucun chemin par l'API.
- **Condition de levée** : avant toute route qui contre-passe un achat « Autre ». Soit la contre-passation partielle est refusée, soit le reste demeure en écart et la perte se borne à ce reste. **Mission qui lève** : celle qui ajoute cette route.
- **Test de borne** : WP19 vérifie qu'aucune route de l'API n'écrit de `REVERSAL` sur un `TOPUP_OTHER`.

## ADR-420 — Décisions issues des relectures de WP09, WP10, WP15 et WP17

- **Statut** : Acceptée, décisions du porteur du 22/12/2026 (mission RS). Complète ADR-313, ADR-315, ADR-351, ADR-413, ADR-414 et ADR-418.
- **Note du 30/12/2026** : le point 3 est complété par l'ADR-477 (annulation d'une perte à deux personnes).
- **Décision.**
  1. **Essais d'enrôlement (écart accepté, OP-N382).** Le réglage de 3 à 10 vaut pour un code ouvert ; inconnu, utilisé ou expiré, le seuil reste à 6. Le moment du `429` peut donc révéler qu'un code est ouvert.
  2. **Versement `PREPARED`.** `Payout.approval_request_id` et `Payout.approved_by` restent présents et valent `null` tant que personne n'a validé.
  3. **Argent reçu après une perte (OP-N384).** Le rapprochement est refusé (`409 CONFLICT_STATE`), la ligne reste non rapprochée et visible. L'import d'un relevé n'échoue pas pour autant.
  4. **Rappels en `SETTLING`.** Mêmes échéances et même escalade que `CLOSING` et `RECONCILING`.
  5. **Langue des rappels (OP-N383).** Reportée à une mission suivante.
  6. **Moyen « Autre » sans achat.** Un total non nul déclaré est refusé ; la SPEC §11.2, qui en faisait un surplus, est corrigée.
  7. **Lectures de la plateforme.** Toute lecture d'un versement ou de son justificatif par une personne de la plateforme chez un prestataire est journalisée au nom de cette personne (condition d'ADR-315).
  8. **Compte légal.** `requestPayoutBatch` accepte une ligne `LEGAL`, sans titulaire, sur un grand livre `PLATFORM`, avec les droits et les deux personnes d'ADR-418. Sans cela, la casse due au compte légal n'a aucune voie par l'API et le grand livre reste `CLOSING` après la clôture (§12.1).
- **Risque.** (1) Un attaquant qui connaît le réglage distingue un code ouvert d'un code inconnu ; faible, les codes font environ 60 bits et la limite par adresse demeure. (3) La perte reste à la charge du payeur jusqu'à une annulation. (6) Un vrai surplus sur ce moyen se traite hors du comptage. (8) La destination du compte légal est saisie par le demandeur et contrôlée par la seconde personne. Ce contrôle porte sur le masque (quatre premiers et quatre derniers caractères d'un IBAN, trois derniers chiffres d'un numéro), à comparer au document officiel : décision du porteur du 22/12/2026, l'affichage complet avant l'approbation est écarté.
- **Portée par** : WP15 (2, 7, 8), WP19 (1 pour le test, 3, 4), WP09 (6, déjà codé).
- **Condition de levée** : OP-N382, mission HE ; OP-N383, mission sur le compte du personnel ; OP-N384, mission qui ajoute l'annulation d'une perte, avant le premier événement `PLATFORM` réel.
- **Tests de borne.** (1) Seuil refusé hors de 3 à 10 ; un code non ouvert est refusé après 6 échecs quel que soit le réglage, et les réponses avant le seuil sont identiques. (3) Un achat en perte n'est jamais rapproché, à la main ou à l'import. (7) Chaque lecture de la plateforme laisse une ligne au journal. (8) Une même personne ne demande et n'approuve pas ; jamais plus que le solde du compte légal.

## ADR-421 — Pas de fermeture de caisse sur un comptage périmé

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS, relecture de WP09). Complète ADR-351.
- **Contexte.** Une vente faite après le dernier comptage n'empêchait pas la fermeture : elle devenait un manque imputé au payeur, sans anomalie pour un moyen « Autre ». Sondé en relecture ; même comportement des espèces dans `main` (lecture du code).
- **Décision.** La fermeture est refusée (`409 CONFLICT_STATE`) si une opération a touché la session, en espèces ou par un moyen « Autre », après son dernier comptage. La base décide sous le verrou de la session ; l'API rend un message qui demande un nouveau comptage, sans montant. Le code d'erreur et la structure du contrat ne changent pas. La règle vaut pour les deux modèles (`LEGACY` et `PLATFORM`).
- **Borne de 10 comptages.** Un onzième comptage est admis seulement si le précédent est périmé ; sinon la session ne pourrait plus se fermer.
- **Options écartées.** Laisser fermer en signalant une anomalie ; garder le comportement.
- **Risque.** Le caissier recompte s'il a vendu après son comptage. Aucun affaiblissement : le comptage reste à l'aveugle et le fermeur reste étranger aux comptages.
- **Portée par** : mission RS, WP19. **Tests** : vente en espèces, vente « Autre », contre-passation et caution après le comptage refusent la fermeture ; un nouveau comptage la permet ; vente simultanée à la fermeture ; onzième comptage admis si le dixième est périmé, refusé sinon ; le refus ne révèle aucun montant.

## ADR-422 — Comptage au back-office quand le terminal de la caisse est révoqué

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS, relecture de WP19). Complète ADR-421 et ADR-351.
- **Contexte.** Un comptage périmé refuse la fermeture (ADR-421) et le recomptage exigeait le terminal de la session. Terminal révoqué : aucun recomptage possible, la session restait ouverte et bloquait la clôture de l'événement, alors que le contrat promettait qu'un terminal révoqué ne bloque pas la fermeture. Même impasse, plus ancienne, pour une session jamais comptée.
- **Décision.** Si, et seulement si, le terminal de la session est révoqué, un `SUPERVISOR` de l'événement saisit le comptage au back-office (`countCashSession`, `humanBearer`, sans terminal). Le comptage reste à l'aveugle et il est audité (`terminal_revoked`). Un autre superviseur ferme : il en faut donc deux. Terminal actif ou suspendu : `409 CONFLICT_STATE` ; un terminal suspendu se réactive.
- **Contrôle en base.** `count_cash_session` admettait un comptage sans terminal pour tout caissier, seule l'API l'empêchait ; la migration 0144 exige un terminal révoqué et un superviseur.
- **Options écartées.** Fermer avec une anomalie (qui peut révoquer un terminal ferait fermer sur un comptage périmé) ; garder le blocage.
- **Risque.** Un superviseur compte une caisse sans le terminal : sa saisie n'a que son compte comme preuve. Bornes : terminal révoqué (définitif, motivé, audité), deux superviseurs, audit. Un événement avec un seul superviseur doit en nommer un second.
- **Portée par** : mission RS, WP19 (base, API, contrat) ; écran du back-office (page de la session de caisse) dans le lot qui a suivi la fusion des lanes. **Condition de levée** : OP-N385, revue par la mission HE après le premier événement réel. **Tests** : `revoked-count.spec.ts`, `tests_cash_sessions.sql` §9, `cash-count-revoked.test.tsx`.

## ADR-423 — Le plafond mensuel compte les achats « Autre »

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS, relecture de WP19). Complète ADR-351 ; corrige SPEC §6.3.
- **Contexte.** SPEC §6.3 ne comptait que `TOPUP` et `TOPUP_CASH` ; §5.3 applique à `TOPUP_OTHER` les plafonds de `TOPUP_CASH`. La base refusait déjà en comptant les achats « Autre » (0136), mais la marge annoncée (`wallet_topup_headroom`) et le cumul envoyé à la passerelle (`topup_month_paid`) les oubliaient : un paiement PSP pouvait être accepté puis refusé (`CL009`).
- **Décision.** Le plafond mensuel compte `TOPUP`, `TOPUP_CASH` et `TOPUP_OTHER`, dans le refus, la marge et la passerelle (migration 0143).
- **Option écartée.** Ne pas les compter : le plafond réglementaire se contournerait au guichet.
- **Risque.** Aucun affaiblissement. Les montants des plafonds restent à confirmer par le juriste (ADR-48).
- **Portée par** : mission RS, WP19. **Tests** : `tests_desk_other_payment.sql` §2, `tests_edge_replication.sql` §5.

## ADR-424 — Connexion récente exigée pour exporter les versements

- **Statut** : Acceptée, décision du porteur du 22/12/2026 (mission RS). Complète ADR-420 (risque 8).
- **Contexte.** Le fichier de `exportPayoutBatch` contient les numéros de compte et de téléphone complets, nécessaires au paiement ; une session laissée ouverte suffisait à le télécharger.
- **Décision.** `exportPayoutBatch` exige une authentification de moins de 300 secondes (`401 REAUTH_REQUIRED` sinon), comme les autres actions sensibles. Le contenu du fichier ne change pas. La seconde personne continue de voir la destination masquée.
- **Risque.** Renforcement. Le fichier téléchargé reste en clair sur le poste de la personne.
- **Portée par** : lot séparé de la mission RS, après WP19 : garde de l'API et du relais du back-office, reconnexion proposée à l'écran, session conservée. **Tests** : `payout-export.spec.ts` (authentification ancienne ou absente refusée, ni contenu ni ligne d'audit ; récente acceptée), `reconciliation-export.test.tsx`.

## ADR-425 — Seuil d'essais d'enrôlement réglable de 3 à 10

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (mission RS, `DM-01MACH926V50BT9M2G62QKSQ82`). Modifie ADR-285 sur la borne haute seulement.
- **Contexte.** ADR-285 laissait le prestataire régler `enrollment_max_failures_per_hour` de 3 à 20, 6 par défaut. Vingt essais par heure et par code affaiblissaient la limite en place.
- **Décision.** Borne de 3 à 10, entiers seulement, 6 par défaut. `enrollment_alert_failures_per_hour` ne change pas.
- **Risque.** Renforcement. Le seuil révèle qu'un code est ouvert quand il est réglé ailleurs qu'à 6 : OP-N382 (ADR-420).
- **Limite connue, antérieure à la mission.** Le précontrôle des essais n'est pas atomique (ADR-117) : au seuil de 3, 40 essais simultanés ont donné 37 réponses `400` au lieu de `429`. ADR-285 l'accepte : le nombre de codes possibles et la limite par adresse demeurent.
- **Portée par** : mission RS, WP17 (migration `0141`). **Tests** : `tests_reminders_enrollment.sql` (3 et 10 acceptés ; 2, 11, 3,5 et un texte refusés), `enrollment-limits.spec.ts`.

## ADR-426 — Une perte « Autre » ne charge jamais deux fois le payeur

- **Statut** : Acceptée le 22/12/2026 (mission RS, correction d'un défaut bloquant trouvé par la revue de la mission, sous l'autonomie donnée par le porteur le même jour). Complète ADR-351 et ADR-420.
- **Note du 30/12/2026** : la limite connue (OP-N386) est traitée par les ADR-427 et ADR-477.
- **Contexte.** À la fermeture, `CASH_CLOSE` impute au payeur l'attendu moins le déclaré de chaque moyen « Autre ». Un achat jamais reçu et non déclaré restait un écart de rapprochement : la perte confirmée du même achat, couverte par l'argent en transit d'autres sessions, l'imputait une seconde fois. Aucune annulation de perte n'existe (OP-N384).
- **Décision.** Pour une session fermée et un moyen, la somme des pertes ne dépasse pas le total déclaré au dernier comptage (au plus l'attendu), moins les achats déjà rapprochés. Au-delà : `409 CONFLICT_STATE`, à la demande comme à l'exécution, et `CL082` en base (`other_payment_loss_room`, migration `0145`). La base refuse aussi (`CL082`) une perte dont la session n'est pas fermée, que l'API seule refusait. Le contrat ne change pas.
- **Risque.** Renforcement. Conséquence visible : un achat non déclaré à la fermeture reste dans la liste des écarts, sans perte à écrire, puisque le payeur l'a déjà supporté.
- **Limite connue.** Le plafond se calcule avec les rapprochements déjà faits. Si une session a un manque à la fermeture et que la perte est confirmée AVANT le rapprochement de ses autres achats du même moyen, le payeur peut encore être chargé en trop : OP-N386.
- **Portée par** : mission RS. **Tests** : `tests_cash_close_by_method.sql` (partie 7), `loss.spec.ts` (« manque déjà imputé à la fermeture »).

## ADR-427 — Une perte « Autre » attend le rapprochement des autres achats d'une caisse en manque

- **Statut** : Acceptée, décision du porteur du 23/12/2026 (OP-N386). **À coder.** Complète ADR-426.
- **Note du 30/12/2026** : portée par l'ADR-477 ; l'issue retenue par le porteur est la demande groupée.
- **Contexte.** Le plafond d'ADR-426 ne connaît que les rapprochements déjà faits. Si une caisse ferme avec un manque et que la perte est confirmée avant le rapprochement des autres achats du même moyen, le payeur peut être chargé en trop.
- **Décision.** Pour une session fermée avec un manque sur un moyen « Autre », une perte est refusée tant que les autres achats de cette session et de ce moyen ne sont pas rapprochés. La base porte le refus.
- **Option écartée.** Garder le jugement des deux personnes : rien ne corrigerait une perte écrite trop tôt, faute d'annulation (OP-N384).
- **Risque.** Renforcement. Une perte peut attendre plus longtemps.
- **À régler à la spécification.** Deux achats jamais reçus dans la même caisse s'attendraient l'un l'autre sans fin : prévoir une issue, par exemple traiter ensemble les achats restants, sans dépasser le plafond d'ADR-426. L'issue retenue est soumise au porteur.
- **Portée par** : mission PE, avant le premier événement `PLATFORM` réel. D'ici là, la limite d'ADR-426 demeure (borne testée : jamais plus que le total déclaré).

## ADR-428 — `funds_model` quitte le contrat d'API avec le modèle `LEGACY`

- **Statut** : Acceptée, décision du porteur du 24/12/2026 (mission MU, `DM-01MAMQDRXP5R5Z8P7PQYHJF8CY`). **Codée par MU (25/12/2026)** ; preuve : `mission-mu-contract.spec.ts`. Complète ADR-407.
- **Contexte.** Le contrat expose `funds_model` (`LEGACY`, `PLATFORM`) en lecture sur l'événement, et plusieurs textes décrivent l'ancien modèle. La fiche de MU n'annonçait aucun changement du contrat.
- **Décision.** MU retire le champ, son schéma et les textes de l'ancien modèle. `funds_holder` reste : il désigne le détenteur du guichet. La liste exacte est soumise au porteur avant le code et épinglée dans `contract-baseline.json`.
- **Option écartée.** Garder le contrat inchangé jusqu'à RV, qui publie une version unique : les équipes clientes n'auraient été prévenues qu'une fois.
- **Risque.** Rupture pour un client qui lit le champ. Une note est préparée ; le porteur décide de son envoi.
- **Portée par** : mission MU.

## ADR-429 — Virement d'un PSP vers la banque, enregistré à deux personnes de la plateforme

- **Statut** : Acceptée, décision du porteur du 24/12/2026 pour l'ajout à MU (`DM-01MAMQZ7JBNXZQ850872D8RYDP`). **Codée par MU (25/12/2026)** : migration `0148`, `psp-settlement-action.ts`. Preuves : `tests_psp_settlement.sql`, `psp-settlement.spec.ts`, `psp-settlement-concurrency.spec.ts`, `psp-settlement-journey.spec.ts`. Exception à la règle « aucune règle d'argent nouvelle avant la fin de MU » (D-046).
- **Contexte.** La SPEC §5.4 décrit `PSP_SETTLEMENT` et le moteur sait l'écrire, mais aucune opération ne l'appelle (OP-N387). L'argent d'une carte ne peut donc pas être versé.
- **Décision.** Un `PLATFORM_ADMIN` demande l'enregistrement (PSP, montant net, référence bancaire) ; un autre `PLATFORM_ADMIN` l'approuve, comme pour un dépôt d'espèces. Refus au-delà du solde du PSP, hors des statuts admis, ou si la même référence existe déjà pour ce PSP. Les statuts admis ne changent pas.
- **Rôles.** Choix de l'agent, le plus strict : l'argent est à la plateforme (ADR-313), donc ni le prestataire ni l'organisateur n'y ont accès.
- **Risque.** Nouvelle opération d'argent : à faire relire par une personne. Limite connue : un virement qui regroupe plusieurs événements se saisit événement par événement.
- **Portée par** : mission MU.

## ADR-430 — La plateforme atteint une demande de virement PSP rattachée à un prestataire, pour cette seule action

- **Statut** : Acceptée, décision du porteur du 24/12/2026 (mission MU, plan P10). **Codée par MU (25/12/2026)** ; test de limite : `psp-settlement-access.spec.ts`. Relecture par une personne déclarée par le porteur le 26/12/2026 (OP-N388 levé). Complète ADR-429 ; même procédé qu'ADR-413.
- **Contexte.** `/approval-requests` ne sert à une personne de la plateforme que les demandes de la plateforme (OP-N237). Une demande `PSP_SETTLEMENT` est rattachée au prestataire du grand livre : sans accès, le second `PLATFORM_ADMIN` ne pourrait pas l'approuver.
- **Décision.** Pour lire, approuver ou refuser une demande par son identifiant, le serveur retrouve le prestataire en base, seulement si l'action est `PSP_SETTLEMENT`. `PLATFORM_ADMIN` seul, connexion récente exigée. La liste `/approval-requests` et toutes les autres actions ne changent pas.
- **Option écartée.** Ne pas ouvrir l'accès : le virement resterait impossible par l'API.
- **Risque.** Droit plus large (OP-N388) : un défaut du filtre montrerait à la plateforme d'autres demandes d'un prestataire. Bornes : un test de refus par autre action, qui échoue si l'accès s'élargit ; relecture par une personne avant la fusion.
- **Portée par** : mission MU, lot WP10.

## ADR-431 — Le justificatif d'un versement refait après un échec garde le détail par partie

- **Statut** : Acceptée, décision du porteur du 24/12/2026 (mission MU, OP-N389). **Codée par MU (25/12/2026)** : vue `operator_payout_justification_detail` (`0147`). Preuve : `payout-justification-retry.spec.ts`. Précise SPEC §11.4.
- **Contexte.** Un versement en échec recrédite tout son montant sur `L-OPE-VERS`. Le justificatif du versement refait n'a donc plus qu'une ligne ; le détail ne se lit que sur le versement échoué.
- **Décision.** Le justificatif du versement refait reprend les lignes du versement échoué, à la place de la part recréditée, y compris après plusieurs échecs. Seule la vue de lecture change : ni écriture, ni montant, ni droit. Le total reste égal au montant du versement.
- **Option écartée.** Corriger dans AL, ou garder ainsi.
- **Risque.** `validate_payout` relit le montant dans cette vue : un total faux laisserait passer ou bloquerait un versement. Bornes : test d'égalité du total, avec zéro, un et deux échecs ; relecture par une personne.
- **Précision du porteur, 25/12/2026.** `validate_payout` écrit au grand livre les lignes de `operator_payout_justification` : changer cette
  vue changerait des écritures. Le détail passe donc par une **nouvelle vue de lecture**, distincte ; `operator_payout_justification` et
  `validate_payout` ne changent pas. Seul droit ajouté : `SELECT` sur la nouvelle vue au rôle `cashless_app`, avec le même cloisonnement
  et les mêmes lecteurs que la vue actuelle. Option écartée : faire calculer ses lignes à `validate_payout`. Risque : deux vues qui
  divergent ; un test exige le même total par versement.
- **Portée par** : mission MU, lot WP07 (T083, vue et lecture de la plateforme), lot WP09 (lecture par l'API).

## ADR-432 — Suspension d'une configuration PSP de la plateforme : ouverte par la mission HE

- **Statut** : Acceptée, décision du porteur du 24/12/2026 (OP-N392). **À coder.** Complète ADR-315.
- **Contexte.** Personne ne peut suspendre par l'API une configuration PSP dont la plateforme est titulaire : 403 au `OPERATOR_ADMIN` comme au `PLATFORM_ADMIN`, et la base refuse le cumul des deux rôles. Création et activation ont la même limite (OP-N237).
- **Décision.** La mission HE ouvre ensemble création, activation et suspension au `PLATFORM_ADMIN`. MU n'ouvre aucun droit de plus.
- **Options écartées.** Ouvrir la suspension seule dans MU, à deux personnes ou à une seule.
- **Risque.** D'ici là, un compte PSP compromis ne se coupe que par un accès direct à la base. Aucun argent réel ne circule avant HE.
- **Condition de levée.** Avant le premier événement réel : suspension par l'API prouvée par un test, refus au `OPERATOR_ADMIN` gardé. D'ici là, un test de refus aux deux rôles échoue si l'accès s'élargit.
- **Portée par** : mission HE.

## ADR-433 — Écritures manuelles sur anomalie : deux administrateurs du prestataire, dans des bornes tenues par la base

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL, `DM-01MAR4YEJVVHA37WPAWPAT9JER`, `DM-01MAR5KPXFG0S29XXYV0WD0E9T`). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §3.4, §5.3, §9.6, §12.1.
- **Contexte.** La clôture exige que le compte d'attente revienne à zéro, mais aucune opération n'écrit `ANOMALY_RESOLUTION` ni `ADJUSTMENT` sur une anomalie (OP-N185) : un seul écart peut bloquer la clôture.
- **Décision.**
  1. Deux `OPERATOR_ADMIN` distincts du prestataire, l'un demande, l'autre valide, tous deux reconnectés depuis moins de 5 minutes, motif obligatoire.
  2. Le serveur calcule le montant et la partie débitée depuis l'anomalie ; rien n'est saisi. Une seule écriture par anomalie.
  3. Trois types : `OFFLINE_SHORTFALL` (`ANOMALY_RESOLUTION`), `LATE_OFFLINE_SYNC` (vente arrivée trop tard, `ADJUSTMENT`), `NON_COMPLIANT_OPERATION` (indemnisation d'un commerçant, `ADJUSTMENT`). La perte « Autre » (ADR-351) ne change pas.
  4. Vente tardive (« on suit la SPEC sur tout », §12.1) : portefeuille de la vente débité selon `spend_order` dans la limite de son solde, reste à la partie désignée par `offline_loss_bearer` du contrat en vigueur à la date de l'opération. Elle est écrite comme une vente, avec sa commission (ADR-49, §5.3).
  5. Indemnisation : deux lignes, sans commission (§9.6). À la charge du commerçant sans défaut du logiciel : aucune écriture, l'anomalie est close avec la décision.
- **Précisions du porteur (27/12/2026, lot WP07).**
  1. Vente tardive avec un bracelet bloqué avant la vente (tolérance de 120 s), ou un portefeuille bloqué ou clos : rien n'est pris au festivalier, tout va à la partie désignée par `offline_loss_bearer`. Le porteur a demandé la pratique courante : dans les paiements, le porteur d'un moyen de paiement ne supporte plus l'usage frauduleux après l'avoir signalé (directive (UE) 2015/2366, article 74, paragraphe 3). C'est aussi le tableau de la SPEC §9.6. Aucune source trouvée ne dit qui paie le commerçant dans les systèmes de festival : ce point vient de la SPEC et du contrat.
  2. Vente annulée après la résolution de son manque : la vente et sa résolution sont contre-passées ensemble, dans la même transaction ; chacun récupère sa part. Une résolution ne se contre-passe jamais seule. Statuts, délais et personnes habilitées restent ceux d'une annulation ordinaire.
  3. Montant d'une vente tardive ou d'une indemnisation : la base ne peut pas le recalculer, il vient de l'API. Il est donc figé au registre dès la réception de l'opération, en écriture unique ; la base n'admet que l'anomalie désignée par le résultat de cette opération, pour ce montant exact.
  4. Plafond par règlement pour ces deux cas : 50 000 XOF, tenu par la base, réglable par le seul outil d'administration, hors de l'API (modèle `edge_platform_setting`, OP-N104). Une autre devise sans plafond réglé est refusée. Au-dessus : refus, l'anomalie reste ouverte. Le manque (`OFFLINE_SHORTFALL`), que la base recalcule, n'est pas plafonné.
- **Risque restant des points 3 et 4.** Une API compromise peut inventer l'opération entière et la régler, plusieurs fois, dans la limite du plafond à chaque fois. Ce n'est pas un pouvoir nouveau : le même rôle peut déjà écrire une fausse vente. La borne « montant différent de l'écart réel » vaut donc, pour ces deux cas, contre le montant reçu et non contre une API compromise.
- **Précision du porteur (27/12/2026, lot WP08).** Le point 2 ne vise que le manque. L'annulation d'une vente tardive déjà réglée est refusée et se corrige hors du système (OP-N419) ; l'écran avertit de ne régler qu'une fois le terminal entièrement synchronisé. Options écartées : bloquer la résolution avant la synchronisation complète ; annulation à deux.
- **Risque du point 2.** Une annulation ordinaire (vendeur dans le délai, superviseur, ou deux personnes au back-office) défait une écriture validée par deux administrateurs. Elle ne crédite que ceux qui ont payé, au débit du commerçant, et reste tracée. Option écartée : refuser l'annulation (recommandée par l'agent ; le festivalier n'était pas remboursé de sa part).
- **Options écartées.** Demande du prestataire avec accord de la plateforme ; deux `PLATFORM_ADMIN` ; pour la vente tardive, ne jamais débiter le festivalier (première réponse, remplacée).
- **Risque.** Nouveau droit d'écriture manuelle au grand livre, dont un débit de portefeuille : deux administrateurs de mèche peuvent déplacer de l'argent dans la limite de l'écart réel. Un prestataire à un seul administrateur ne peut rien résoudre.
- **Bornes.** La base refuse, même sans l'API : un crédit de portefeuille, un débit hors vente tardive ou au-delà du solde, un montant différent de l'écart réel, une seconde résolution, auteur égal au valideur.
- **Test de limite.** Suite pgTAP `tests_al_anomaly_resolution` et `apps/api/test/integration/anomalies/` (à écrire avec le code) : ils échouent si une borne s'élargit.
- **Portée par** : mission AL, lots WP07 à WP09. **Point ouvert** : OP-N407. OP-N185 levé en partie.
- **Condition de levée.** Aucune levée du droit prévue. Avant la fusion : relecture des fichiers d'argent par une personne.

## ADR-434 — Compte SMS du prestataire, si la plateforme l'autorise (modifie ADR-336)

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL, `DM-01MAR4ZVDAJ592E4WJ0YEED11S`). **Codée par la mission AL** (relue, non fusionnée dans `main`). **Modifie ADR-336** ; revient à ADR-288 sous condition. SPEC §3.2.
- **Contexte.** ADR-288 confie le mode SMS à l'`OPERATOR_ADMIN` ; ADR-336 réserve le compte au `PLATFORM_ADMIN` (OP-N307).
- **Décision.** Fermé par défaut (`PLATFORM_ONLY`). La plateforme ouvre (`OPERATOR_CHOICE`). L'`OPERATOR_ADMIN` reconnecté saisit ses identifiants, scellés, jamais réaffichés ; un SMS d'essai réussi active le compte. Retrait de l'autorisation : les envois repartent par la plateforme ; un bandeau d'avertissement s'affiche au back-office, aucun message n'est envoyé (porteur, 28/12/2026).
- **Option écartée.** Mode choisi par le prestataire, identifiants saisis par la plateforme.
- **Risque.** Droit plus large : un administrateur de prestataire écrit un secret de fournisseur, scellé par l'anneau SMTP et non par un KMS (dette d'ADR-336, OP-N314). Un compte d'administrateur volé détourne les SMS du prestataire.
- **Bornes.** `403 FORBIDDEN` tant que la plateforme n'a pas ouvert ; son seul prestataire ; reconnexion ; secret absent des réponses, journaux et audit ; aucun faux fournisseur en production.
- **Test de limite.** Suite pgTAP `tests_al_sms_policy` et `apps/api/test/integration/operator-settings/` (à écrire avec le code) : ils échouent si un autre rôle écrit ou si le réglage fermé laisse écrire.
- **Portée par** : mission AL, lot WP13. **Point ouvert** : OP-N408 ; OP-N307 à lever par AL.
- **Condition de levée.** Aucune levée du droit prévue. Secrets d'envoi scellés par un KMS : condition d'ADR-336, inchangée.
- **Codé (29/12/2026).** Retrait signalé au prestataire par un bandeau du back-office (porteur, 28/12/2026), sans canal de notification ni changement de contrat. Limites restantes : OP-N428.

## ADR-435 — Contenu des notifications refusées conservé 30 jours

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL, `DM-01MAR50AERZH8FZ8CXXZK35RYZ`), **contre la recommandation (16 Ko, 7 jours) : le porteur a retenu 64 Ko et 30 jours.** **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §11.1, §13.5.
- **Contexte.** La SPEC §11.1 demande de conserver un webhook invalide ; le code ne garde qu'un compteur, une empreinte et une alerte.
- **Décision.** Corps conservé jusqu'à 64 Ko, 30 jours, avec un plafond de lignes : 1 000 par jour et par compte de paiement, les comptes inconnus partageant un seul plafond (chiffre proposé par la spécification, confirmé par le porteur le 26/12/2026). La réponse à l'appelant ne change pas.
- **Risque.** Un appelant non authentifié fait écrire en base un contenu de son choix, qui peut porter des données personnelles : surface de stockage et donnée plus exposée.
- **Bornes.** Table à part ; l'application écrit sans lire ; aucun service par l'API ni le back-office ; en-têtes d'authentification jamais gardés ; purge quotidienne à 30 jours.
- **Test de limite.** Suite pgTAP `tests_al_rejected_body` (à écrire avec le code) : taille, durée, plafond et lecture ; il échoue si l'une s'élargit.
- **Précisions du porteur (28/12/2026).** (1) Rafales : les contenus attendent dans une file de taille bornée, avec une part réservée aux
  comptes connus, et chaque contenu abandonné est compté. (2) Un corps illisible (JSON invalide) ou trop gros est compté comme refusé, et
  son contenu gardé dans les mêmes limites (SPEC §11.1, « jamais ignoré en silence ») : lecture brute propre à la route des
  notifications, taille maximale stricte. Risque : mémoire bornée par la file ; entrée des notifications de paiement modifiée, donc
  relecture par une personne.
- **Droit accepté par le porteur (28/12/2026).** `cashless_app` exécute `record_rejected_body_drops`, qui ajoute un nombre au compteur des
  contenus abandonnés (motif `BODY_DROPPED`) et ne lit rien. Risque : une API compromise peut gonfler ce compteur. Codé avant d'être
  soumis, accepté avant toute fusion. Test de limite : `tests_execute_grants` et `tests_al_rejected_body`. Option écartée : compter dans
  les journaux seulement.
- **Portée par** : mission AL, lot WP14. **Point ouvert** : OP-N409.
- **Condition de levée.** Aucune levée prévue ; les bornes ne s'élargissent pas sans nouvelle décision du porteur.
- **Codé (29/12/2026).** La purge est horaire, plus stricte que « quotidienne ». Limites restantes : OP-N429.

## ADR-436 — Coupure des transactions de plus de 60 s, rôles applicatifs seulement

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL, `DM-01MAR50S78HTHR666PMB5HRXPN`). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §13.7.
- **Contexte.** La SPEC demande d'interrompre ces transactions ; la surveillance ne fait qu'alerter, en comptant sur `transaction_timeout` des rôles.
- **Décision.** Une fonction de base à liste fixe coupe les seules sessions des rôles applicatifs qui ont déjà la limite de 60 s. Les autres sont signalées.
- **Option écartée.** Couper toutes les sessions de la base.
- **Risque.** Droit plus large : la surveillance peut terminer la session d'un autre rôle. Une liste trop large couperait une migration ou un scellement. Si un droit de superutilisateur est nécessaire : arrêt et question au porteur.
- **Bornes.** Liste fixe de rôles ; durée minimale non réglable par l'appelant ; base courante seulement ; vérification refaite juste avant la coupure ; droit d'exécution au seul rôle de surveillance ; jamais le texte d'une requête dans l'alerte.
- **Test de limite.** Suite pgTAP `tests_al_terminate` (à écrire avec le code) : il compare la liste aux rôles à `transaction_timeout = 60s` et échoue si elle s'élargit.
- **Précision du porteur (28/12/2026), droit de couper.** Un rôle dédié, sans connexion possible, ni superutilisateur, ni `BYPASSRLS`, ni
  `pg_signal_backend`, ne possède que les fonctions de coupure et est seul membre des rôles de la liste : PostgreSQL refuse lui-même de
  couper une autre session. Le propriétaire du schéma n'hérite jamais de ces rôles. Remplace le réglage retenu plus tôt le même jour
  (propriétaire du schéma membre des 14 rôles), écarté par la relecture : il subissait leurs politiques RLS, et sans `BYPASSRLS` les
  validations à deux et des écritures d'audit étaient refusées.
- **Compte trop puissant (porteur, 28/12/2026).** Si le rôle qui coupe est superutilisateur, a le droit général de couper ou possède des
  tables : alerte de configuration et aucune coupure. Réglage absent ou incomplet : même réponse.
- **Options écartées.** `pg_signal_backend` ; alerte seule ; couper malgré un compte trop puissant.
- **Portée par** : mission AL, lot WP15. **Point ouvert** : OP-N410.
- **Condition de levée.** Aucune levée prévue ; relecture par une personne avant la fusion.

## ADR-437 — Pas de guichet de recharge sur iOS ; numéro de pièce complet hors de la mission AL

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL, `DM-01MAR4ZCGMK75396SPSE7Q6ZQS`, `DM-01MAR4YXF5ZQE9SDP4T87VB77V`). Revient sur le choix du 21/12/2026 pour AL-062 et AL-055. SPEC §8.1, §8.2.
- **Contexte.** La base interdit le mode `TOPUP_DESK` sur iOS sans que la SPEC le dise (AL-062). La SPEC admet un numéro de pièce complet si le profil l'exige, sans que le code le fasse (AL-055).
- **Décision.** L'interdiction iOS est gardée et la SPEC corrigée. AL-055 sort de la mission AL : laissé aux changements du collaborateur (PR #86, numéro complet chiffré, avis du juriste). Le serveur garde 4 caractères ; le texte du §6.3 ne change pas.
- **Risque.** Aucun affaiblissement. AL-055 reste un écart entre la SPEC et le code.
- **Portée par** : mission AL (texte) ; AL-055 : PR #86.

## ADR-438 — Casse destinée au prestataire partagée selon le contrat (modifie ADR-205)

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL, `DM-01MAR5186AYYTQXHKBYPP4MN3K`). **Codée par la mission AL** (relue, non fusionnée dans `main`). **Modifie ADR-205** (point 2) ; remplace la décision consignée par OP-N227. SPEC §4.2, §5.3.
- **Contexte.** Avec `breakage_destination = OPERATOR`, toute la casse va au prestataire et `breakage_organizer_bps` est ignoré, contre la SPEC §4.2.
- **Décision.** La casse est partagée selon le contrat pour `OPERATOR` comme pour `ORGANIZER`, à l'arrondi en vigueur, somme conservée.
- **Option écartée.** Tout au prestataire.
- **Risque.** Règle d'argent : part de chacun changée. Aucun événement réel, donc aucune reprise.
- **Portée par** : mission AL, lot WP06.

## ADR-439 — Destruction d'une clé programmée à 30 jours ; vues en `security_invoker`

- **Statut** : Acceptée, décisions du porteur des 21/12/2026 (AL-058, AL-089 : corriger le code) et 26/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). Précise ADR-24. SPEC §7.7, §13.1.
- **Contexte.** Une clé dédiée retirée est désactivée, jamais détruite. `vendor_public` et `edge_device_seq_acked` sont les seules vues sans `security_invoker`.
- **Décision.** `ScheduleKeyDeletion` à 30 jours après `DisableKey`, seulement si aucun bracelet en service ne dépend de la clé. Les deux vues passent en `security_invoker`, sans exposer `pin_hash` ; si c'est impossible, arrêt et question au porteur.
- **Risque.** Renforcement. La destruction est irréversible après 30 jours. Les droits par colonne demandés par `vendor_public` sont à faire relire par une personne.
- **Portée par** : mission AL, lots WP04 (vues) et WP12 (clés).
- **Complément (WP04).** `cashless_edge` perd sa lecture directe d'`edge_device_seq_acked`, inutilisée : droit en moins. SPEC §13.1.

## ADR-440 — Droit AWS `kms:DescribeKey` pour la seule administration des clés

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §7.7. Complète ADR-439.
- **Contexte.** Après une panne entre la programmation de la destruction d'une clé et son écriture en base, le travail repris doit savoir si la clé est déjà programmée. Le droit a été codé dans WP12 avant d'être soumis au porteur, contre la règle du 13/10/2026 ; il l'a accepté ensuite, avant toute fusion et sans qu'aucun droit ait été accordé dans AWS.
- **Décision.** Le rôle `key-admin`, et lui seul, reçoit `kms:DescribeKey` en plus de `kms:ScheduleKeyDeletion`.
- **Option écartée.** Ne rien accorder : le travail resterait en échec et une personne vérifierait la clé dans AWS.
- **Risque.** Droit plus large : ce processus lit l'état et la description d'une clé, jamais son contenu.
- **Bornes.** Lecture seule ; usage limité à la reprise d'une destruction ; aucun autre processus.
- **Test de limite.** Test unitaire du port KMS (à écrire avec le code) : il échoue si un autre processus que `key-admin` peut appeler cette lecture.
- **Portée par** : mission AL, lot WP12. **Point ouvert** : OP-N412.
- **Condition de levée.** Aucune levée prévue ; relecture par une personne avant la fusion.

## ADR-441 — Frais d'activation prélevés sur le premier crédit payé

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL). Codée par le lot WP20 (migration `0160`). SPEC §5.3, §5.4, §5.6, §7.9. Reprend le point 3 d'ADR-305, que la SPEC n'avait pas repris (ADR-408).
- **Contexte.** ADR-304 (P6) et ADR-305 (R3) gardent les frais d'activation et la SPEC §5.4 en donne l'écriture, mais aucune opération du central ne la produit (OP-N413) : une règle de frais acceptée restait sans effet.
- **Décision.**
  1. Les frais d'activation, puis une caution de mode C, sont prélevés sur le premier crédit payé du rattachement, dans la même transaction que ce crédit. Les crédits offerts ne les paient jamais.
  2. Ce crédit DOIT couvrir les deux ensemble. Sinon il est refusé, rien n'est écrit, et le refus donne le minimum.
  3. Le guichet affiche ce minimum avant la saisie.
  4. Un code d'erreur est ajouté au contrat d'API pour ce refus. Le détail des changements du contrat est soumis au porteur avant d'être codé.
- **Précisions du porteur (26/12/2026, note de conception de WP20).**
  1. Bracelet rattaché à un portefeuille déjà chargé : frais et caution pris au rattachement si le solde payé couvre les deux ; sinon rien n'est pris et la recharge suivante DOIT les couvrir. Complète le point 1.
  2. Cautions de mode C déjà `DUE` à la livraison : ancienne règle gardée pour elles seules (recharge acceptée, caution prise quand le solde suffit). Aucune nouvelle caution `DUE`.
  3. Règles de frais de portée `EVENT` enregistrées avant et jamais appliquées : toutes fermées à la livraison.
  4. Contrat accepté : `TOPUP_BELOW_MINIMUM` (422) avec `minimum_amount`, `minimum_first_credit`, `activation_fee` ; aucun retrait.
  5. Exception au point 1 : un crédit PSP confirmé en `CLOSING` est crédité en entier, sans frais ni caution. L'organisateur perd ces frais ; aucun droit d'écriture n'est ajouté à la SPEC §12.1.
  6. (27/12/2026) Paiement PSP encaissé mais trop faible, notifié de nouveau alors que le minimum est atteint ou déjà payé : il est crédité et son anomalie est fermée, dans la même transaction. Risque accepté : double paiement si l'argent a été rendu à la main sans fermer l'anomalie (OP-N416). Option écartée, recommandée par l'agent : ne plus jamais créditer.
  7. (27/12/2026) Un bracelet bloqué ou perdu, jamais crédité, ne compte pas dans le minimum ; ses frais redeviennent dus s'il est débloqué ou remplacé.
  8. (27/12/2026) Des frais et une caution qui dépassent ensemble le plafond anonyme de l'événement sont refusés à l'enregistrement, quel que soit le réglage changé en dernier.
- **Option écartée (point 5).** Autoriser frais et caution en `CLOSING` : droit d'écriture plus large.
- **Option écartée.** Frais laissés dus tant que le solde ne suffit pas : ils pourraient ne jamais être payés.
- **Portée par** : mission AL, lot WP20. **Point ouvert** : OP-N413, levé par ce lot.

## ADR-442 — Une clé de bracelets appartient à un seul prestataire

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §7.7. Complète ADR-439.
- **Contexte.** Avant la destruction d'une clé, le contrôle ne regarde que les bracelets du prestataire du travail. Une même référence du service de clés portée par deux prestataires permettrait de détruire, sans retour après 30 jours, une clé encore utile au second.
- **Décision.** La base refuse qu'une même référence de clé soit portée par deux prestataires. La migration contrôle d'abord les lignes existantes et échoue si elle trouve un partage, sans rien corriger seule.
- **Options écartées.** Chercher les bracelets de tous les prestataires (droit de lecture de plus, et révèle l'existence d'un autre prestataire) ; consigner sans coder.
- **Test de limite.** Suite pgTAP du lot (à écrire avec le code) : elle échoue si deux prestataires peuvent porter la même référence.
- **Portée par** : mission AL, lot WP21.

## ADR-443 — Garde du profil de législation : le propriétaire des tables n'est pas visé

- **Statut** : Acceptée, décision du porteur du 26/12/2026 (mission AL). SPEC §4.1, ADR-388.
- **Contexte.** Une version de profil ne peut pas prendre effet avant sa création. La garde a été codée dans WP06 plus étroite que la règle, avant d'être soumise au porteur ; il l'a acceptée ensuite, avant toute fusion.
- **Décision.** L'API et la base refusent une date passée à tous les rôles applicatifs. Le propriétaire des tables (migrations, jeux d'essai) n'est pas visé.
- **Option écartée.** Refuser à tous : environ 140 fichiers de test à reprendre, pour un rôle qui peut de toute façon retirer la garde.
- **Risque.** Une personne connectée avec le compte propriétaire peut poser un profil rétroactif.
- **Test de limite.** `tests_al_jurisdiction_psp` : il échoue si un rôle applicatif peut poser une date passée.
- **Portée par** : mission AL, lot WP06. **Point ouvert** : OP-N414.
- **Condition de levée.** Aucune levée prévue ; relecture de la migration `0153` par une personne avant la fusion.

## ADR-444 — Vente tardive ou indemnisation réglée après le versement unique : compensation à somme nulle

- **Statut** : Acceptée, décision du porteur du 27/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §5.3, §11.4, §12.1. Complète ADR-313 et ADR-433.
- **Contexte.** Le versement unique au prestataire solde les droits des commerçants, de l'organisateur et du prestataire. Une vente tardive réglée ensuite crédite le commerçant et charge le porteur de la perte : la somme signée reste nulle, aucun versement n'est préparé (`CL055`) et le droit du commerçant interdit `CLOSED` (`CL019`). Prouvé par les routes HTTP.
- **Décision.** Après ce versement, la résolution validée à deux écrit aussi une compensation à somme nulle : les droits nés de cette résolution reviennent à zéro et l'événement peut se clore. Aucun argent ne quitte le pool. Un justificatif dit au prestataire combien payer à quel commerçant, hors du système (ADR-313).
- **Précisions du porteur (27/12/2026).** L'indemnisation d'un commerçant (`INDEMNITY`, §9.6) réglée après le versement suit la même compensation, dans les mêmes bornes. Un événement où rien n'est à verser au prestataire n'est pas visé : il peut rester bloqué en `SETTLING` (OP-N418).
- **Bornes.** Montants calculés par le serveur ; au plus une compensation par résolution ; seulement les droits nés de cette résolution ; jamais avant le versement ; somme des lignes nulle.
- **Options écartées.** Refuser la résolution après le versement (commerçant non crédité) ; laisser l'événement bloqué.
- **Risque.** Le système ne prouve pas que le prestataire a payé le commerçant ; il en est déjà ainsi pour le versement unique.
- **Test de limite.** Suite pgTAP et test HTTP du lot (à écrire avec le code) : ils échouent si une borne s'élargit.
- **Portée par** : mission AL, lot WP08. Avant la fusion : relecture des fichiers d'argent par une personne.

## ADR-445 — Relevé par article : taxe extraite par ligne de vente

- **Statut** : Acceptée, décision du porteur du 28/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §5.5, §8.1. Complète ADR-09 et ADR-35.
- **Contexte.** Le relevé par article donne le taux, sans la taxe ni le hors taxe. L'ADR-09 fixe l'arrondi des frais, pas celui du détail
  par article.
- **Décision.** `taxe = arrondi(line_total × taux / (10 000 + taux))` pour chaque `sale_line`, arrondi de la SPEC §5.5, puis somme par
  article et par taux ; hors taxe = TTC − taxe. Une annulation retire exactement la taxe de la vente. Une vente sans détail d'article n'a
  pas de taux : taxe et hors taxe sont nuls (`null`), jamais 0. Champs ajoutés au contrat, au CSV et à l'écran : `net_tax_amount` et
  `net_amount_excl_tax`, sur le net seulement.
- **Options écartées.** Une fois par vente et par taux (arrondi à répartir entre les articles) ; sur le total de l'article (écarté par
  l'ADR-09, impossible à relier aux ventes).
- **Risque.** Quelques unités d'écart avec une taxe calculée sur le total : à faire accepter par l'expert-comptable (ADR-09). Aucune
  écriture au grand livre : la taxe des commerçants ne passe pas par le pool.
- **Portée par** : mission AL, lot WP16.

## ADR-446 — Gros relevés : deux calculs à la fois, attente bornée, CSV par morceaux

- **Statut** : Acceptée, décision du porteur du 28/12/2026 (mission AL), après recherche et mesure. **Codée par la mission AL** (relue, non fusionnée dans `main`).
- **Contexte.** Relevé par article (JSON et CSV) et CSV de `getPartyStatement` : 20 demandes simultanées sur 33 000 ventes donnaient des
  500, car elles prenaient toutes les connexions de l'API. Mesuré au calme sur 66 000 lignes : 0,2 s en base, 0,2 s pour fabriquer le CSV
  sur le fil principal. L'attente vient de l'empilement, pas d'un relevé isolé.
- **Décision.** (1) Deux calculs lourds à la fois par processus ; attente sans connexion. (2) Attente bornée à 10 s, puis
  `503 SERVICE_UNAVAILABLE` avec `Retry-After`, déclaré au contrat pour les deux opérations. (3) CSV fabriqué par morceaux, le fil principal
  rendu entre deux. (4) Demandes identiques simultanées : un seul calcul, droits vérifiés et export audité pour chacune. (5) L'écran
  réessaie seul, un nombre borné de fois, et affiche « préparation en cours ».
- **Options écartées.** Totaux tenus à jour à chaque vente : ligne partagée par les terminaux d'un commerçant, sur le chemin du paiement ;
  à reprendre si le banc de charge le justifie. Tâche de fond avec fichier à télécharger : stockage et routes nouvelles, pour un calcul de
  moins d'une seconde.
- **Risque.** En forte affluence, une demande peut être refusée ; aucune écriture n'est en jeu.
- **Références.** AWS Builders' Library, « Using load shedding to avoid overload » ; Node.js, « Don't block the event loop » ; RFC 9110
  §15.6.4.
- **Portée par** : mission AL, lot WP16.

## ADR-447 — La base exige l'inverse exact, et une liste fermée, pour toute annulation

- **Statut** : Acceptée, décision du porteur du 28/12/2026 (mission AL). Renforcement.
  SPEC §5.3, §5.4.
- **Note du 30/12/2026** : la liste fermée est modifiée par les ADR-475 (recharge en espèces) et ADR-477 (perte « Autre »), sous preuve seulement.
- **Contexte.** La SPEC §5.3 définit une annulation (`REVERSAL`) comme l'inverse exact des lignes d'origine, mais le §5.4 laissait ce contrôle
  à l'API. Une API compromise pouvait déplacer de l'argent sous le nom d'une annulation (OP-N417, prouvé sous le rôle applicatif). `0154`
  ne l'exige que pour une vente dont le manque est soldé.
- **Décision.** Au `COMMIT`, la base refuse toute annulation dont les lignes ne sont pas l'inverse exact de l'écriture annulée : mêmes
  comptes, montants opposés, même nombre de lignes, même grand livre. Le contrôle vaut pour toutes les voies d'écriture.
- **Liste fermée** (décision du porteur du 28/12/2026, renforcement ; SPEC §3.4, §5.3, §9.6). Au
  `COMMIT`, la base n'accepte que l'annulation d'une `PURCHASE`, d'un `TOPUP_OTHER` (refus actuels
  inchangés, `CL082`) et d'une `ANOMALY_RESOLUTION`, celle-ci seulement avec sa vente (`0154`). Tout
  autre type est refusé (`CL001`), `REVERSAL` compris : aucune annulation d'annulation. Un type
  futur est refusé par défaut, une origine invisible aussi.
- **Achat « Autre » et caisse.** Un `TOPUP_OTHER` ne s'annule que tant que sa session de caisse est
  `OPEN` (`CL029` sinon), sous verrou de la session : la fermeture et l'annulation s'attendent.
- **Motif.** Sous le rôle applicatif, un virement de PSP, une créance du guichet ou un versement
  s'annulaient sans seconde personne ; annuler l'annulation d'une vente en manque laissait le compte
  d'attente non soldé, ce qui bloquait la clôture.
- **Risque accepté.** Une erreur sur un autre type ne se corrige pas par une annulation : elle exige
  une voie dédiée. Vaut aussi pour l'annulation des préchargements et des cautions avant retrait
  d'un événement (SPEC §4.3, D-020, à coder) : la mission qui la porte devra la prévoir.
- **Options écartées.** Mission séparée après AL (recommandée par l'agent) ; consigner sans bloquer la production.
- **Risque.** Une voie légitime qui n'écrirait pas l'inverse exact serait refusée : toutes les voies sont inventoriées et testées. Coût ajouté
  à chaque annulation, à mesurer ; aucun sur une vente.
- **Test de limite.** Suite pgTAP `tests_al_reversal_mirror` et
  `tests_al_reversal_other_session` ; `stale-count.spec.ts` (deux sessions réelles).
- **Portée par** : mission AL, lot WP22. **Point ouvert** : OP-N417, levé quand le code est approuvé.
- **Avant la fusion** : relecture par une personne.

## ADR-448 — La base lie toute écriture de versement à son ordre

- **Statut** : Acceptée, décision du porteur du 28/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). Renforcement. SPEC §3.4, §5.4, §11.4.
- **Contexte.** La liste fermée des annulations (ADR-447) ferme la voie `REVERSAL`. La relecture de WP22 a prouvé, avec une connexion
  `cashless_app` et sans seconde personne, que les lignes inverses d'un `PAYOUT_INITIATED` passent encore sous un autre type
  (`PURCHASE`, `PAYOUT_FAILED`, `MERCHANT_DEBT_TRANSFER`).
- **Décision.** La base refuse une écriture `PAYOUT_*` qui ne correspond pas à un ordre de versement (montant, comptes, grand livre, statut,
  personnes), et toute écriture d'un autre type sur le compte des versements en cours.
- **Options écartées.** Tout reporter en mission dédiée (recommandée par l'agent) ; accepter la limite.
- **Risque restant.** La base n'authentifie pas les personnes (OP-N56) : une API compromise peut encore appeler les fonctions de versement au
  nom d'autrui. Les autres types relèvent de l'ADR-449.
- **Test de limite.** Suite pgTAP `tests_al_payout_entry` (à écrire avec le code).
- **Portée par** : mission AL, lot WP23. **Point ouvert** : OP-N420, levé quand le code est approuvé.
- **Avant la fusion** : relecture par une personne.

## ADR-449 — Forme des autres écritures : limite nommée, mission dédiée

- **Statut** : Acceptée, décision du porteur du 28/12/2026 (mission AL). **À coder** par la mission FE. SPEC §5.3, §5.4.
- **Contexte.** `post_transaction` contrôle l'équilibre, les soldes et quelques types, pas les comptes admis pour chaque type (SPEC §5.4,
  étape 5). Limite antérieure à AL, connue par morceaux (ADR-433 : « le même rôle peut déjà écrire une fausse vente »).
- **Risque.** Une API compromise peut déplacer de l'argent, sans seconde personne, sous un type dont la forme n'est pas contrôlée.
- **Décision.** AL ferme les seuls versements (ADR-448). Le reste va à une mission dédiée : la base contrôlera les comptes admis par type.
- **Limite qui restera.** Une vente inventée mais bien formée ne se distingue pas d'une vraie dans la base.
- **Test de limite.** Liste exacte des types sans contrôle de forme, écrite par WP23 : le test échoue si elle s'allonge.
- **Condition de levée.** Chaque type de la contrainte a sa forme contrôlée en base, ou une exception écrite et acceptée par le porteur.
- **Portée par** : mission FE (`PROMPTS-A-ENVOYER.md`). **Point ouvert** : OP-N421.

## ADR-450 — Relevés : la commission rendue par une annulation reste classée « Commissions »

- **Statut** : Acceptée, décision du porteur du 28/12/2026 (mission AL). **Codée par la mission AL** (relue, non fusionnée dans `main`). SPEC §11.4. Corrige un défaut antérieur à AL.
- **Contexte.** La commission rendue par l'annulation d'une vente apparaissait hors de la catégorie « Commissions » dans les relevés.
- **Décision.** La part de commission d'une annulation se classe comme la commission d'origine, avec le signe opposé. Aucune écriture
  ne change.
- **Limite.** Les pertes du prestataire (`OPE_PERTES`) restent en « Autres mouvements », faute de catégorie « Pertes » (OP-N425).
- **Test de limite.** `reversal-commission.spec.ts`.

## ADR-451 — Trois environnements : démo, recette et production

- **Statut** : Acceptée, décision du porteur du 21/12/2026. Remplace ADR-406 (décision du 18/12/2026, D-042). Lève OP-N376.
- **Décision.** Trois environnements : la démo (mode développement, données fictives), une **recette** identique à la production (mêmes services, clés et comptes de test, données fictives) et la production. La recette de la V1, le test de charge, le test d'intrusion, l'essai de restauration et chaque migration se font en recette.
- **Raison.** Une correction urgente après l'ouverture doit pouvoir être essayée en configuration réelle avant de partir en production ; ADR-406 laissait ce risque (OP-N376). La recommandation de l'audit était déjà trois environnements.
- **Conséquences.** Un second environnement à héberger et à tenir (coût, comptes distincts) ; la mission d'hébergement (HE) le crée. SPEC §15 (environnements), §16 critère 5. Aucune clé, compte ni donnée de la démo ou de la recette ne sert en production.
- **Références.** SPEC §15 ; ADR-406 ; OP-N376 ; décision D-047.

## ADR-452 — Accessibilité : WCAG 2.2 AA au back-office, règles propres aux terminaux

- **Statut** : Acceptée, décision du porteur du 21/12/2026. Modifie D-032 (18/12/2026) pour le back-office et pour l'app des terminaux.
- **Décision.** Back-office : WCAG 2.2 niveau AA. App festivalier : WCAG 2.1 niveau AA, inchangé. App des terminaux : WCAG 2.1 niveau AA, plus des règles de terrain : retour visuel et sonore, ou vibration, à chaque succès et chaque échec ; texte lisible en taille ; contraste lisible en plein soleil ; aucune information portée par la couleur seule.
- **Conséquences.** WCAG 2.2 ajoute des critères sur la taille des cibles et sur le focus : travail de plus au back-office, en plus des défauts OP-N251 et OP-N259. SPEC §15 (accessibilité), §16 critère 12.
- **Références.** SPEC §15 ; D-032 ; OP-N251 ; OP-N259 ; décision D-048.

## ADR-453 — Droits des personnes : copie des données et fermeture du compte par l'API

- **Statut** : Acceptée, décision du porteur du 21/12/2026. Remplace ADR-404 (D-039). Modifie OP-N375.
- **Décision.** Le contrat ajoute deux opérations pour le festivalier connecté : la copie de ses données, et la demande de fermeture du compte. Chacune exige un code à usage unique envoyé au numéro vérifié ; réponse dans les 30 jours. La fermeture s'appuie sur l'outil d'anonymisation (D-028). L'application a un écran pour chacune. Le support garde une procédure écrite pour les cas où l'application n'est pas utilisable.
- **Raison.** Les magasins d'applications exigent en général une suppression de compte dans l'application (risque d'OP-N375, accepté par ADR-404, levé ici).
- **Conséquences.** Deux opérations de plus au contrat, dans la mission v3 (D-030) ; mission AF (anonymisation) ; écrans dans l'application festivalier. Tant que le contrat n'est pas servi, la procédure du support s'applique.
- **Références.** SPEC §13.5 ; ADR-404 ; OP-N375 ; D-028 ; décision D-049.

## ADR-454 — Libellés du catalogue dans les cinq langues

- **Statut** : Acceptée, décision du porteur du 21/12/2026. Remplace ADR-274 (français obligatoire, traductions facultatives).
- **Décision.** Chaque libellé du catalogue est fourni dans les cinq langues (français, anglais, espagnol, italien, portugais). Tant qu'une traduction manque sur des données existantes, l'affichage se replie sur le français.
- **Conséquences.** `CatalogItem` du contrat reçoit les cinq libellés (mission v3, D-030) ; les écrans du catalogue du back-office demandent les cinq langues ; les anciennes données sont complétées.
- **Références.** SPEC §15 (langues) ; ADR-274 ; ADR-276 ; décision D-050.

## ADR-455 — Règles reprises de l'audit du 21/12/2026

- **Statut** : Acceptée, décision du porteur du 21/12/2026 (reprise des règles proposées pendant la comparaison de l'audit). Les règles décidées et pas encore codées portent « à coder » dans la SPEC.
- **Décision.** Entrent dans la SPEC 1.5 : (1) le journal d'audit est scellé comme le grand livre ; (2) liste fermée de données interdites dans les journaux techniques, avec test ; (3) registre de menaces par composant avant la revue de conception externe ; (4) registre des sous-traitants et des flux, validé par le juriste ; (5) durées de conservation provisoires, à valider par le juriste ; (6) aucune donnée identifiante dans les lignes scellées ni dans le journal d'audit ; (7) acceptation des conditions enregistrée, consentement WhatsApp aligné avec le contrat ; (8) date de naissance et sexe facultatifs, jamais bloquants, aucune collecte pour un mineur déclaré ; (9) exigences de sécurité iOS : Keychain ou Secure Enclave, App Attest, base chiffrée ; (10) durées de session de référence relevées dans le serveur d'identité ; (11) inventaire des secrets, tous dans Secrets Manager ; (12) règle de migration en deux temps, essai sur copie, retour arrière écrit ; (13) politique de versions de terminal : minimum du protocole, deux versions acceptées, gel pendant `LIVE` ; (14) « un jour » = jour calendaire du fuseau de l'événement ; (15) disponibilité mesurable (99,9 % par événement, indisponibilité définie, aucun déploiement pendant `LIVE`) ; (16) profils de charge au-delà des ventes ; (17) topologie de production écrite avant la mission 13 ; (18) panne d'un prestataire de paiement : espèces seulement au guichet ; (19) code stable par refus hors ligne et messages en cinq langues, langue des messages sortants selon le destinataire ; (20) vecteurs communs pour les règles partagées SQL, TypeScript et Dart ; (21) suites de test normatives listées ; (22) critères d'acceptation 20 à 22 et lien de chaque critère 1 à 8 avec une étape de CI ; (23) versions minimales d'Android et d'iOS à fixer par la campagne de mesure ; (24) registre des risques `docs/RISQUES.md`.
- **Gardés tels que sur `main`** (le porteur a choisi de ne pas les changer) : contrôle des dépendances dans la CI (ADR-395) ; seuil de 50 millions de lignes pour partitionner `posting` (SPEC §15).
- **Risque accepté.** Les durées provisoires de conservation sont des propositions : le juriste peut les changer. L'analyse statique du code reste hors CI (OP-N37).
- **Références.** SPEC §0.2, §2.1, §4.2, §13, §14, §15, §16 ; `docs/RISQUES.md` ; décisions D-051 à D-055.

## ADR-456 — Annulation d'un événement

- **Statut** : Acceptée, décision du porteur du 22/12/2026. Lève OP-N373 (règle de produit ; le code reste à faire).
- **Décision.** Un événement peut être annulé de `PUBLISHED` jusqu'à `LIVE`, par deux personnes. La plateforme rembourse hors système les soldes payés des festivaliers (liste produite par le système, ADR-399), puis se retourne contre l'organisateur selon le contrat. Les crédits offerts expirent sans remboursement. Les cautions de mode D (espèces) sont rendues ; celles de mode C ne le sont pas (ADR-302). Les ventes déjà faites sont conservées. Un bracelet anonyme est remboursé au guichet sur présentation, dans un délai à fixer (OP-N436). Un pilote arrêté suit la même règle.
- **Raison.** Les festivaliers ne perdent pas l'argent payé quand l'événement n'a pas lieu ; le recours contre l'organisateur relève du contrat.
- **Conséquences.** Un type d'écriture et un état d'annulation à écrire (SPEC §12, §18.1). Le remboursement hors système doit être rapproché : liste numérotée, référence de paiement et bracelet restitué pour chaque ligne, total rapproché du grand livre avant `CLOSED` (constat E6 de l'analyse du circuit de l'argent).
- **Références.** SPEC §18.1 ; ADR-302, ADR-309, ADR-399 ; OP-N373, OP-N436 ; décision D-056.
- **Vérifié contre `main` le 29/12/2026.** L'ADR-399 porte déjà le principe ; cette fiche en fixe les modalités.

## ADR-457 — Pays, devises et avis de non-remboursement

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** Le pays d'un événement doit figurer dans la liste des pays autorisés du prestataire ; l'organisateur peut venir de n'importe quel pays. Le profil de législation en vigueur à la mise en `LIVE` reste appliqué jusqu'à la fin de l'événement. D'autres devises que celle du profil sont permises avec un taux fixé par le prestataire pour chaque événement, figé à la première recharge (modifiable avant, par deux personnes). L'avis de non-remboursement est affiché au guichet dans la langue du festivalier et enregistré (version, date, langue), sans case à cocher.
- **Raison.** Le principe « pas de remboursement » (ADR-302) doit pouvoir être prouvé sans alourdir le guichet.
- **Conséquences.** Une liste de pays autorisés par prestataire ; un taux par événement ; un enregistrement de l'avis. Le choix de ne pas recueillir un consentement est à valider par le juriste (OP-N374).
- **Références.** SPEC §18.2 ; ADR-302 ; OP-N374 ; décision D-057.
- **Vérifié contre `main` le 29/12/2026.** **Contredit la SPEC en vigueur** : §4.1 (la devise de l'événement est toujours celle du profil) et §1.3 (aucune conversion). OP-N451. **Porteur, 29/12/2026 : reporté après la V1** ; la devise reste celle du profil.

## ADR-458 — Règles du festivalier

- **Statut** : Acceptée, décision du porteur du 22/12/2026. Précise D-015.
- **Décision.** (1) Aucun transfert de solde entre festivaliers ni entre bracelets, jamais : principe du système. (2) Un bracelet anonyme perdu sans son code imprimé n'ouvre aucun recours. (3) Aucune règle sur les mineurs ni sur l'alcool, pas même un affichage. (4) Les bracelets `PERSONAL` et le portefeuille commun sont gardés, mais limités à un seul organisateur. (5) Le solde s'affiche en total ; le détail payé et offert apparaît en un geste. (6) Un bracelet de remplacement est payant (prix = paramètre de l'événement, peut valoir 0, payé en espèces) ; un bracelet retrouvé après remplacement n'est jamais réactivé. (7) Le changement de numéro de téléphone se fait au guichet avec le bracelet et une pièce d'identité : le caissier demande, un superviseur approuve. Le risque d'un numéro réattribué est accepté, avec alerte de nouvel appareil. (8) Messages envoyés : reçu, confirmation de perte, solde bas (facultatif), jamais de marketing. (9) La langue du personnel se choisit par personne. (10) Aide : textes courts dans les cinq langues, pas de discussion en direct. (11) Sons et vibrations pour les personnes qui ne lisent pas ou ne voient pas, solde dit à l'oral. (12) Après l'événement : historique jusqu'à l'anonymisation (13 mois après la dernière activité), reçu par recharge, facture seulement si le pays l'exige.
- **Raison.** Un système cashless sans remboursement ni transfert est plus simple à tenir et à contrôler ; l'absence de règle sur les mineurs est un choix du porteur.
- **Conséquences.** Le prix du remplacement n'a pas de type d'écriture (OP-N437). L'absence de toute règle sur l'alcool et les mineurs est un risque juridique à connaître (OP-N438, avis du juriste).
- **Références.** SPEC §18.3 ; ADR-302 ; D-015 ; OP-N437, OP-N438 ; décision D-058.

## ADR-459 — Voir son solde

- **Statut** : Acceptée, décision du porteur du 22/12/2026. Modifie ADR-56.
- **Décision.** Trois moyens : (1) le terminal du vendeur affiche le solde restant après chaque paiement ; (2) le guichet consulte en lecture seule le bracelet présent ; (3) un code imprimé facultatif sur les lots `VIP` et `STAFF`, au choix de l'organisateur pour chaque lot (jusqu'ici, seuls les lots `PUBLIC` en portaient).
- **Raison.** Un porteur de bracelet `VIP` ou `STAFF` sans code ne pouvait pas consulter son solde seul.
- **Conséquences.** Hors ligne, l'affichage du solde suppose que le snapshot porte le solde du bracelet (OP-N439). La génération du code à la commande du lot s'étend aux lots où l'organisateur l'a demandé.
- **Références.** SPEC §7 (code de rattachement), §18.4 ; ADR-36, ADR-56 ; OP-N439 ; décision D-059.

## ADR-460 — Versements et commerçants

- **Statut** : Acceptée, décision du porteur du 22/12/2026. Modifie ADR-40 (droit de place) ; précise ADR-313 (versement unique).
- **Décision.** (1) L'organisateur choisit, pour chaque événement, un versement à la clôture seulement, ou un versement quotidien avec une réserve de 10 % gardée jusqu'à la clôture. Le prestataire prépare le versement, une seconde personne le valide, le virement se fait hors système puis est enregistré. (2) Le droit de place est par défaut payé d'avance hors système ; l'organisateur le marque payé, sinon la participation du commerçant n'est pas activée. (3) Entrée d'un commerçant : l'organisateur l'invite, le commerçant saisit son identité, son activité et son mode de paiement, l'organisateur valide ; une pièce d'identité est vérifiée par l'organisateur ou le prestataire avant le premier versement, avec trace. (4) Un changement de mode de paiement demande deux personnes et une alerte à l'ancien mode. (5) Un commerçant exclu ou retiré garde ses droits sur les ventes passées, payés à la clôture moins ses dettes. (6) Une vente se corrige pendant 15 minutes en ligne par son vendeur, puis par demande validée par un superviseur (`LIVE` et `CLOSING`) ; une erreur de saisie au guichet suit la même règle. (7) Pas de gestion de stock (un `MERCHANT_ADMIN` peut désactiver un article), pas d'horaires par stand. (8) Un vendeur est habilité par point de vente ; changer de stand ouvre une nouvelle session. (9) Une modification du catalogue prend effet à la prochaine synchronisation ; une vente hors ligne se fait au prix du snapshot. (10) Les frais sont figés à la mise en `LIVE`. (11) Le suivi en direct de l'organisateur donne des totaux, sans noms ni soldes. (12) Le modèle est gardé : un commerçant par organisateur, une participation par événement, un terminal enrôlé sur un seul événement à la fois.
- **Raison.** Le versement quotidien aide la trésorerie des commerçants ; la réserve couvre en partie les retours tardifs.
- **Conséquences.** Le versement quotidien contredit « un seul versement par événement » (SPEC §11.4) : base du droit exigible, taux et durée de la réserve et sort d'un versement trop élevé à écrire (OP-N440). Les confirmations de versement restent déclaratives tant que le rapprochement bancaire n'est pas exigé (constat C1).
- **Références.** SPEC §18.5 ; ADR-40, ADR-313, ADR-333 ; OP-N440 ; décision D-060.
- **Vérifié contre `main` le 29/12/2026.** **Contredit la SPEC en vigueur sur deux points.** Versement quotidien : §11.4, ADR-413 et ADR-448 (un seul versement, lié à son ordre) ; OP-N440. Annulation d'une recharge en espèces par le caissier seul : l'ADR-447 la refuse en base et OP-N430 demande deux personnes ; elle **affaiblirait un contrôle**, donc le porteur l'a remplacée le 29/12/2026 par une annulation à deux (ADR-471). Le versement quotidien est confirmé dès le pilote (ADR-472). L'habilitation d'un vendeur par point de vente est déjà codée (mission AL).

## ADR-461 — Pourboires et bonus de recharge

- **Statut** : Acceptée, décision du porteur du 22/12/2026. À coder après la mission v3.
- **Décision.** Pourboire : un champ de paiement vers le commerçant, qui le redistribue hors système ; le montant est tracé par vendeur ; frais et TVA suivent le profil du pays (expert-comptable, OP-N3). Bonus de recharge : paliers fixes par événement, configurés par l'organisateur ; le bonus est un crédit offert pris dans l'enveloppe de crédits offerts de l'événement ; annuler la recharge annule son bonus. Pour le pilote, les crédits offerts sont un préchargement fixe par lot.
- **Raison.** Besoin commercial constaté ; on garde les règles simples pour le pilote.
- **Conséquences.** Les schémas d'écriture manquent (OP-N441) : bonus déjà dépensé quand la recharge est annulée, fractionnement des recharges pour atteindre un palier, plafond du pourboire. Un pourboire peut servir à sortir de l'argent par un commerçant complice (constat E1).
- **Références.** SPEC §18.6 ; OP-N3 ; OP-N441 ; décision D-061.

## ADR-462 — Espèces au guichet

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** Le détenteur du guichet, selon le contrat, est responsable de l'espèce et la dépose à la banque de la plateforme à l'échéance convenue. Un seuil d'espèces par guichet déclenche une alerte au superviseur, sans blocage. Le caissier saisit le montant reçu ; le système affiche la monnaie à rendre ; seule la recharge est écrite. Les faux billets se traitent par la formation : la perte est un écart de caisse, décidé par deux personnes. L'écart de caisse est écrit comme une dette du caissier ou du guichet, par décision de deux personnes. Le moyen « Autre » reste régi par l'ADR-293.
- **Raison.** Décider qui est responsable de l'espèce tant qu'elle n'est pas à la banque.
- **Conséquences.** L'espèce détenue avant le dépôt n'est protégée par aucun compte séparé : question au juriste (OP-N442). Le comptage à l'aveugle, le comptage par deux personnes et la limite d'opérations par caissier sont proposés (constats A1, A2) mais non décidés.
- **Références.** SPEC §18.7 ; ADR-293 ; OP-N442 ; décision D-062.
- **Vérifié contre `main` le 29/12/2026.** **À concilier avec la SPEC en vigueur** : §11.2 passe l'écart de caisse au payeur du contrat (`cash_diff_bearer`) dès la fermeture, sans décision à deux ni dette nominative du caissier (OP-N453). Le comptage à l'aveugle est déjà la règle (ADR-351).

## ADR-463 — Clôture et crédits offerts

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** L'organisateur arrête les ventes. Le prestataire peut forcer l'arrêt après un délai (48 h proposé, par deux personnes). Les crédits offerts valent jusqu'à la clôture de l'événement, puis expirent. L'organisateur accorde des crédits offerts dans l'enveloppe de l'événement ; au-delà, deux personnes.
- **Raison.** Un événement ne doit pas rester ouvert faute d'un organisateur qui ne ferme pas.
- **Conséquences.** Le délai de 48 h est à confirmer (OP-N443). L'enveloppe doit être une limite imposée par la base, non un simple affichage (constat A3).
- **Références.** SPEC §18.8, §12.1 ; décision D-063.

## ADR-464 — Recharges et identification

- **Statut** : Acceptée, décision du porteur du 22/12/2026. Modifie ADR-77, ADR-38 et ADR-48. **Affaiblit la minimisation des données** (numéro de pièce complet au lieu des 4 derniers caractères) ; accepté en connaissance de cause par le porteur.
- **Décision.** (1) Le plafond de recharge par carte et par jour est fixé par le prestataire seul (l'organisateur le réglait). (2) Webhook du PSP manquant : demande en attente, interrogation du PSP, puis anomalie visible. (3) Contestation de carte selon le contrat (organisateur par défaut). (4) Recharge minimale de 500 UV, maximale selon les plafonds réglementaires, réglable par événement. (5) Frais du PSP : réglage du contrat, deux modes : A (supportés par les parties du contrat, le festivalier reçoit autant d'UV qu'il paie) et B (frais ajoutés au prix payé). (6) Identification au guichet : seuil du profil, le caissier choisit le type de pièce dans une liste et saisit le **numéro complet**, conservé chiffré (KMS), lisible par un rôle restreint, chaque lecture tracée, conservation légale, avis du juriste avant la production.
- **Raison.** Le numéro complet permet de détecter une même pièce utilisée pour plusieurs comptes.
- **Conséquences.** Le mode B diffère de `psp_fee_bearer = CUSTOMER` (les frais y sont retenus sur les UV) : à clarifier (OP-N444). Le stockage du numéro complet demande l'avis du juriste et un index aveugle contre les doublons (OP-N445).
- **Références.** SPEC §18.9, §6.3, §11.1 ; ADR-38, ADR-48, ADR-54, ADR-77 ; OP-N444, OP-N445 ; décision D-064.
- **Vérifié contre `main` le 29/12/2026.** **Numéro complet : rien n'est codé avant l'avis du juriste** (OP-N445). D'ici là, §6.3 reste en vigueur : 4 derniers caractères. Le porteur des frais du PSP dépend aussi d'OP-N431.

## ADR-465 — Terminaux

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** Un terminal perdu ou volé est révoqué tout de suite ; le risque est borné par les plafonds hors ligne. Parc en V1 : liste, affectation, révocation et origine (« apporté par » le prestataire, l'organisateur ou le commerçant) ; inventaire, prêt et lieu en V2. Un terminal apporté suit le même enrôlement sécurisé. Plafonds hors ligne par défaut pour le pilote : 5 000 UV par vente, 10 000 UV par bracelet et par terminal, 50 000 UV par terminal. « Tout téléphone avec un simple code » est écarté.
- **Raison.** Garder l'enrôlement sécurisé tout en permettant les terminaux des commerçants.
- **Conséquences.** L'exposition hors ligne d'un bracelet vaut le nombre de terminaux fois le plafond par bracelet (constat D1) : à borner pour le pilote.
- **Références.** SPEC §18.10, §8, §9.5 ; décision D-065.
- **Vérifié contre `main` le 29/12/2026.** Les plafonds hors ligne sont des valeurs à régler pour le pilote ; le défaut du système reste 0, donc hors ligne interdit (§9.3).

## ADR-466 — Personnel, double validation et sécurité

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** Une personne a un compte, plusieurs habilitations et une session active. Un seul `ORGANIZER_ADMIN` reste un risque gardé (OP-N371). Le passage `DRAFT` → `LIVE` exige un contrat accepté, un catalogue valide, au moins un terminal enrôlé et une vente de test réussie. Les alertes vont au superviseur de l'événement et au support du prestataire. Actions à deux personnes, sans seuil de montant : annulation d'événement, versements, résolution d'anomalie, ajustement, annulation tardive d'une vente, sortie de liste noire, arrêt forcé des ventes. L'expiration d'une demande à deux est un réglage de la plateforme (24 h par défaut). L'approbation à distance au back-office exige un second facteur et une connexion récente. Journal d'audit : le prestataire voit son périmètre, la plateforme tout, l'organisateur ses actions, 5 ans (provisoire). Un administrateur qui part est retiré tout de suite par un autre, ses sessions coupées. Le support voit le numéro masqué ; la révélation est tracée. Les exports sont sans donnée personnelle et journalisés. Une connexion depuis un nouvel appareil exige un second facteur et envoie un e-mail. La fraude interne se détecte par alertes de seuil au superviseur, sans blocage.
- **Raison.** Réduire les risques d'une seule personne qui touche à l'argent.
- **Conséquences.** `ADJUSTMENT` était libre au moment de la décision (constat A4, OP-N446).
- **Références.** SPEC §18.11, §3.4 ; ADR-333, OP-N371, OP-N446 ; décision D-066.
- **Vérifié contre `main` le 29/12/2026.** `ADJUSTMENT` n'est plus libre depuis la mission AL : cas fermés, montant calculé par le serveur, deux personnes (ADR-433 ; OP-N446 levé). « Versements à deux personnes » **renforce** l'ADR-413, où une seule personne de la plateforme valide le versement unique (OP-N378) : à coder. L'annulation tardive d'une vente reste demandée par le terminal et validée par un superviseur (ADR-333).

## ADR-467 — Prestataires, textes légaux et données

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** L'agrément d'un prestataire tiers exige un contrat signé, l'identité de la société vérifiée, deux administrateurs et une formation faite. Un prestataire qui se retire ne crée plus d'événement ; les événements en cours se terminent ; la plateforme reprend la main en cas de faute grave, par deux personnes. Les textes légaux sont écrits par la plateforme avec le juriste, un par pays et version ; l'organisateur n'ajoute que son nom. La responsabilité de la plateforme est plafonnée pour les fautes du système (le juriste rédige). La plateforme est responsable du traitement des données des festivaliers ; le prestataire y a un accès limité ; en fin de contrat, il reçoit un export de ses ventes et comptes ; le juriste valide les rôles RGPD. Un audit par un tiers passe par une demande écrite et un export sans donnée personnelle, validé par deux personnes. Rapports : rapport final de l'organisateur après `CLOSED`, relevé du commerçant. Archive : 12 mois actifs, puis lecture seule jusqu'à 5 ans, puis purge (le juriste confirme). Une configuration d'événement peut être copiée en brouillon, sans contrat, ventes ni données de festivaliers. Facturation et billetterie sont hors du produit, définitivement. Pas de plafond de solde propre à la plateforme au-delà des limites mensuelles du profil. Les coûts de WhatsApp et de SMS sont à la charge de la plateforme.
- **Raison.** Poser les responsabilités avant le pilote avec un tiers.
- **Conséquences.** Plusieurs points demandent l'avis du juriste (voir `questions_juriste.md`).
- **Références.** SPEC §18.12 ; décision D-067.

## ADR-468 — Bracelets : fourniture et commandes

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** Les bracelets font partie de la technologie de la plateforme, qui les fournit aux prestataires sur demande ; les organisateurs les commandent aux prestataires. Une commande par lot a un statut (demandée, acceptée, livrée) ; aucun paiement dans le système. Le poste de personnalisation (`PERSONALIZER`) est tenu par le prestataire avec les clés de la plateforme. Le système n'impose aucun délai (le guide en recommande un). Un lot inutilisé est clos ; seul un lot `POOL` se réutilise. Une alerte s'affiche sous 10 % de bracelets non affectés. Le caissier déclare un bracelet défectueux : il est retiré et tracé.
- **Raison.** Fixer la chaîne d'approvisionnement du pilote sans en faire un module de paiement.
- **Conséquences.** Une nouvelle mission « commandes de bracelets » (PROMPTS-A-ENVOYER.md, PRD.md).
- **Références.** SPEC §18.13, §7 ; décision D-068.

## ADR-469 — Pilote

- **Statut** : Acceptée, décision du porteur du 22/12/2026.
- **Décision.** Quelques centaines à 2 000 festivaliers, un seul organisateur. Une société tierce joue le rôle de prestataire (contrat, formation et astreinte avant le pilote). La plateforme forme les administrateurs du prestataire, qui forme le terrain. Support de niveau 1 par le prestataire, niveau 2 par la plateforme avec astreinte. Incident critique pris en compte en moins de 15 minutes, service rétabli en moins d'une heure. Tous les moyens de paiement de la V1 sont actifs (espèces, Wave, Orange Money, carte), contre la recommandation de l'audit d'en limiter le nombre ; le hors ligne est actif avec des plafonds bas sur quelques terminaux. Arrêt du pilote en cas d'écart comptable inexpliqué, de fuite de données ou d'indisponibilité au-delà de la définition pendant 15 minutes ; un pilote arrêté suit l'ADR-456. L'environnement de démo sert à la formation.
- **Raison.** Valider le fonctionnement avec un vrai tiers avant l'ouverture large.
- **Conséquences.** Tous les moyens de paiement actifs élargissent la surface à contrôler en pilote ; le contrat, la formation et l'astreinte du prestataire tiers sont à préparer avant (OP-N447).
- **Références.** SPEC §18.14, §15 ; ADR-451 (environnements) ; OP-N447 ; décision D-069.

## ADR-470 — Fonds des festivaliers : compte de cantonnement

- **Statut** : Acceptée en principe, décision du porteur du 22/12/2026 ; le détail dépend du juriste.
- **Décision.** En cas de faillite de la plateforme, les fonds des festivaliers sont protégés par un compte de cantonnement séparé. Le régime exact, le titulaire du compte, le sort de l'espèce détenue avant son dépôt, les intérêts éventuels et l'assurance sont précisés par le juriste avant l'argent réel.
- **Raison.** Les fonds des festivaliers ne doivent pas être saisissables par les créanciers de la plateforme.
- **Conséquences.** Tant que ce compte n'est pas écrit dans la SPEC, la protection repose sur le seul régime « réseau limité » (OP-B3) : constat bloquant E4 de l'analyse du circuit de l'argent.
- **Références.** SPEC §4.4, §6.5, §18.15 ; OP-B3 ; analyse du circuit de l'argent, tenue hors du dépôt (E4) ; décision D-070.
- **Vérifié contre `main` le 29/12/2026.** Aujourd'hui la SPEC §4.4 désigne la plateforme comme titulaire des fonds. Bloque l'argent réel (OP-N442).

## ADR-471 — Recharge en espèces saisie par erreur : annulation par le caissier et un superviseur

- **Statut** : Acceptée, décision du porteur du 29/12/2026. Remplace, sur ce seul point, l'ADR-460 (caissier seul pendant 15 minutes). À coder.
- **Décision.** Le caissier demande l'annulation ; un `SUPERVISOR` de l'événement, distinct et réauthentifié, la valide sur place. Le festivalier qui a un compte est prévenu par message. L'écriture est l'inverse exact de la recharge.
- **Raison.** Seul, un caissier peut annuler une recharge sans rendre l'argent et le garder sans écart de caisse (constat C4 de l'analyse du circuit de l'argent).
- **Conséquences.** Une entrée de plus dans la liste fermée des annulations (ADR-447) et dans les actions à deux personnes. À écrire dans la SPEC avant le code : session de caisse encore ouverte ou non, solde déjà dépensé (l'annulation ne doit jamais rendre un portefeuille négatif), frais d'activation et caution déjà prélevés sur ce crédit, bonus de recharge.
- **Références.** SPEC §5.3, §18.5 ; ADR-447, ADR-460 ; OP-N430, OP-N452.

## ADR-472 — Versement quotidien dès le pilote

- **Statut** : Acceptée, décision du porteur du 29/12/2026, sur le principe et le calendrier. Précise l'ADR-460. Règles d'argent : ADR-473. À coder.
- **Décision.** Le versement quotidien avec une réserve de 10 % est disponible dès le pilote, au choix de l'organisateur pour chaque événement.
- **Risque accepté.** Des annulations, des ventes remontées tard et des contestations de carte peuvent arriver après un versement et dépasser la réserve. Le porteur a choisi le pilote en connaissant ce risque.
- **Conséquences.** Travail de plus avant le pilote : règles d'argent (ADR-473), migration sur `payout` et sa garde (ADR-448), écrans, relecture par une personne. Tant que rien n'est livré, le versement unique (§11.4) reste la seule règle.
- **Références.** SPEC §11.4, §18.5 ; ADR-413, ADR-448, ADR-460 ; OP-N440.

## ADR-473 — Règles d'argent du versement quotidien

- **Statut** : Acceptée, décision du porteur du 29/12/2026. Modifiée par ADR-479 (point 6, versement final). Modifie l'ADR-413 pour les événements en versement quotidien, à la livraison de la mission VQ. À coder.
- **Décision.**
  1. **Circuit inchangé.** La plateforme verse au prestataire, qui paie les commerçants hors du système, avec un justificatif par commerçant (ADR-313). Le système prépare ; personne ne saisit de montant.
  2. **Base.** Le lendemain, pour chaque commerçant : ventes enregistrées du jour (fuseau de l'événement), moins les annulations, les commissions et taxes prévues et le droit de place restant dû. Une vente hors ligne compte le jour où elle est remontée ; un montant en attente (`S-ATTENTE`) ne compte pas.
  3. **Réserve.** 10 % de cette base sont gardés jusqu'au versement final. Les droits de l'organisateur et du prestataire ne sont versés qu'à la clôture.
  4. **Argent disponible.** Un versement ne dépasse jamais ce qui est réellement arrivé en banque (espèces déposées, virements des PSP reçus). Le reste passe au lendemain.
  5. **Trop-versé.** Un commerçant dont le droit devient négatif ne reçoit rien ; la différence est retenue sur ses versements suivants, puis sur sa réserve. Le reste à la clôture suit la règle actuelle de la dette d'un commerçant.
  6. **Deux personnes de la plateforme** valident chaque versement (ADR-466), et le résultat reste à deux (ADR-397).
  7. **Versement final** à la clôture : droits totaux, moins ce qui a déjà été versé.
- **Raison.** Verser plus tôt sans créer d'argent, sans payer de l'argent pas encore reçu et sans changer celui qui tient les fonds.
- **Conséquence acceptée.** Le point 4 peut réduire le versement du lendemain quand les espèces ne sont pas encore déposées ou que le PSP vire à plusieurs jours.
- **Références.** SPEC §5.3, §11.4, §12.1 ; ADR-313, ADR-397, ADR-413, ADR-448, ADR-466 ; OP-N440.

## ADR-474 — Vocabulaire : « prestataire » devient « partenaire »

- **Statut** : Acceptée, décision du porteur (PR #86), reprise le 29/12/2026. Écrans et contrat à faire.
- **Décision.** L'entreprise qui exploite le système pour ses organisateurs s'appelle « partenaire » dans la SPEC et les documents vivants. « Prestataire de paiement » (PSP) ne change pas.
- **Ce qui ne change pas.** Les identifiants techniques (`OPERATOR`, `OPERATOR_ADMIN`, `operator_id`, adresses, tables), les noms de missions et de branches, et toute règle.
- **Règle de lecture.** Dans les fiches d'ADR antérieures, les archives, les rapports de mission et les `kitty-specs`, « prestataire » employé seul veut dire « partenaire ». Ces textes ne sont pas réécrits : ils sont datés, et une fiche acceptée ne se réécrit pas.
- **Conséquences.** Les écrans du back-office (cinq langues), les descriptions du contrat d'API et les commentaires du code disent encore « prestataire » : à changer dans un lot de code séparé. D'ici là, les documents et les écrans n'emploient pas le même mot.
- **Références.** SPEC §2, annexe A ; décision D-074.

## ADR-475 — Correction ou annulation d'une recharge en espèces, à deux personnes

- **Statut** : Acceptée, décision du porteur du 29/12/2026. Exécute l'ADR-471 et modifie l'ADR-447. Codée (mission RE). SPEC §3.4, §5.3, §6.3, §8.5, §11.2, §13.5.
- **Contexte.** La base refuse d'annuler une recharge en espèces (ADR-447) : une saisie fausse n'a aucune correction (OP-N430, OP-N452). L'ADR-471 décide une annulation par le caissier et un superviseur. La première recharge d'un bracelet perd aussitôt frais d'activation et caution : une annulation seule y serait refusée.
- **Décision.**
  1. **Corriger ou annuler.** Correction : bonne recharge d'un montant strictement plus petit, puis inverse exact de la recharge erronée, en une seule transaction. Annulation totale : l'inverse seul. Motif en liste fermée (montant mal saisi, mauvais bracelet, argent non reçu).
  2. **Liste fermée.** Celle de l'ADR-447 gagne `TOPUP_CASH`, **sous preuve seulement** : une ligne de correction que l'application ne peut pas écrire elle-même, complète dans la même transaction. Aucun autre type, aucune annulation d'annulation.
  3. **Conditions**, tenues par la base : superviseur habilité et distinct, jeton consommé dans la même transaction ; session de caisse `OPEN`, du même caissier et du même terminal ; bracelet actif du portefeuille ; solde payé jamais négatif ; une seule correction par recharge. En ligne, au central seulement.
  4. **Effets.** Frais d'activation et caution restent. Une recharge annulée ne compte plus dans le plafond mensuel, l'assiette des frais du partenaire, les totaux des écrans ni les relevés de recharges nettes. Le comptage devient périmé (ADR-421).
  5. **Information.** Un message au festivalier au téléphone vérifié, sans solde, nom ni lien ; un échec d'envoi n'annule pas l'opération. L'historique montre les trois écritures liées.
  6. **Contrat** : `correctDeskTopup`, `listCashTopupCorrections`, et `correctDeskTopup` parmi les opérations validables sur place. Rien n'est retiré.
- **Limite de la preuve en base**, acceptée par le porteur le 29/12/2026 (OP-N456). Le PIN du superviseur est vérifié par l'API et le serveur d'identité ; la base enregistre la validation, elle ne peut pas vérifier le PIN. **Une API entièrement compromise pourrait fabriquer une validation**, et donc une correction que personne n'a validée. La base refuse tout de même une correction hors session ouverte, hors du terminal, sans superviseur habilité et distinct, au-delà du solde, inexacte ou répétée. Même niveau que les validations sur place existantes (ADR-362).
- **Autres limites.** Le message part en français : la base ne connaît pas la langue d'un festivalier (OP-N455). L'achat « Autre » ne change pas (OP-N454). L'annulation totale d'une première recharge est refusée quand les frais ou la caution pris laissent un solde payé trop petit : la correction reste la seule voie, avec un montant qui les couvre.
- **Options écartées.** Annuler d'abord, recharger ensuite (refusé dès que des frais ou un achat ont été pris) ; variable de session pour lever le plafond (l'application pourrait la poser elle-même) ; ajustement par différence (`ADJUSTMENT` est borné à des cas fermés, ADR-433, et l'historique serait moins lisible) ; demande au back-office avec seconde approbation (le festivalier attend).
- **Avant la fusion** : relecture par une personne des fichiers qui touchent l'argent et les droits de la base.
- **Références.** SPEC §11.2 ; ADR-362, ADR-421, ADR-447, ADR-471 ; OP-N430, OP-N452, OP-N454 à OP-N456.

## ADR-476 — Notification et alerte dans l'application du festivalier après une correction

- **Statut** : Acceptée, décision du porteur du 29/12/2026. Complète l'ADR-475 (point 5). Codée (mission RE). SPEC §13.5.
- **Contexte.** Le serveur ne notifie le festivalier que par WhatsApp ou SMS. Si le fournisseur ne répond pas, on ne sait pas si le message est parti.
- **Décision.**
  1. **Dans tous les cas**, une ligne est écrite dans la liste de notifications du compte, dans la même transaction que la correction.
  2. **Une alerte** part en plus vers les téléphones enregistrés (Firebase, qui sert Android et Apple). Texte général : ni montant, ni événement, ni nom, car il passe par un tiers.
  3. **WhatsApp ou SMS** reste envoyé. Issue inconnue : renvoi, 5 essais au plus. Un doublon rare est accepté ; « un seul message » se lit « un seul, sauf panne ».
  4. **Échec définitif** : ligne d'alerte technique, état gardé 30 jours, sans numéro ni jeton. Aucun écran.
  5. **Contrat** : `listMyNotifications`, `getMyNotificationUnreadCount`, `markMyNotificationRead`, `registerMyPushToken`, `deleteMyPushToken`, et le champ facultatif `corrects_id` de l'historique. Rien n'est retiré.
- **Production.** Sans clés Firebase, l'alerte est éteinte et la liste marche. Un envoi simulé fait refuser le démarrage de production.
- **Risque.** Un fournisseur de plus reçoit un identifiant de téléphone et sait que l'application y est installée ; à présenter au juriste.
- **Condition de levée** (OP-N457) : comptes Firebase et Apple du porteur, essai réel consigné, durée de conservation validée.
- **Références.** SPEC §13.5 ; ADR-335, ADR-475 ; OP-N312, OP-N455, OP-N457.

## ADR-477 — Perte « Autre » : demande groupée et annulation à deux personnes

- **Statut** : Acceptée, décisions du porteur du 23/12/2026 (ADR-427, annulation d'une perte) et du 29/12/2026 (demande groupée, ajouts limités au contrat). Écrite avant le code (mission PE). Exécute l'ADR-427, complète les ADR-420 et ADR-426, modifie l'ADR-447. SPEC §3.4, §5.3, §5.4, §8.5, §11.3, §12.1, §13.5.
- **Contexte.** Le plafond d'ADR-426 ne connaît que les rapprochements déjà faits : une perte écrite trop tôt fait payer deux fois le même manque (OP-N386). Une perte ne s'annule pas quand l'argent arrive (OP-N384). Refuser simplement la perte bloquerait deux achats jamais reçus dans la même caisse.
- **Décision.**
  1. **Perte simple** refusée, dans une session fermée avec un manque, tant qu'un autre achat du même moyen est restant.
  2. **Perte groupée** : une demande, une écriture, tous les achats restants, au moins deux. Montant égal au reste imputable d'ADR-426, sans dépasser la somme de ces achats, calculé par le serveur.
  3. **Annulation** entière d'une perte simple ou groupée, une seule fois, avec motif, en `LIVE` ou `RECONCILING`.
  4. **Deux personnes distinctes** pour les deux actions, avec les rôles d'une perte simple.
  5. **Liste fermée d'ADR-447** : elle gagne la perte « Autre », **sous preuve seulement**, écrite par la base dans la même transaction. Aucun autre `ADJUSTMENT`, aucune annulation d'annulation.
  6. **Contrat** : `requestOtherPaymentGroupLoss`, `requestOtherPaymentLossCancellation`, `listOtherPaymentLosses`, deux valeurs d'`ApprovalAction`, trois champs facultatifs d'`OtherPaymentGap`. Liste présentée au porteur avant toute fusion.
- **Risque.** Une annulation rend au payeur l'argent d'une perte sans vérifier que cet argent est arrivé : deux personnes en répondent, et l'achat revient dans les écarts, visible, jusqu'à son rapprochement ou une nouvelle perte. Un argent arrivé après `RECONCILING` laisse la perte au payeur (OP-N469). Un argent arrivé au-delà du total déclaré laisse au payeur la charge de la fermeture, que PE ne change pas (OP-N471, règle voulue : ADR-478). La perte simple n'est pas relue en base comme les deux nouvelles voies (antérieur, OP-N470).
- **Options écartées.** Répartir la perte groupée entre les achats (le montant n'appartient à aucun) ; annuler une part d'une perte groupée (même raison) ; annuler en `SETTLING` (l'argent en transit ne serait plus à zéro et aucun dépôt n'y est admis ; seule resterait la créance sur le partenaire) ; saisir le montant.
- **Tests de borne.** Charge du payeur jamais au-delà de l'argent non arrivé, dans tous les ordres joués où l'argent arrivé ne dépasse pas le total déclaré (au-delà : ADR-478) ; annulation d'un `ADJUSTMENT` d'anomalie refusée ; preuve incomplète ou d'une autre transaction refusée.
- **Avant la fusion** : relecture par une personne des fichiers qui touchent l'argent et les droits de la base.
- **Références.** ADR-351, ADR-420, ADR-426, ADR-427, ADR-444, ADR-447, ADR-475 ; OP-N384, OP-N386, OP-N468 à OP-N471.

## ADR-478 — Le total déclaré au comptage fait foi ; relecture en base d'une perte simple confiée à VQ

- **Statut** : Acceptée, décisions du porteur du 30/12/2026 (OP-N471, OP-N470). Complète les ADR-420, ADR-426 et ADR-477. SPEC §11.3.
- **Contexte.** À la fermeture, le payeur supporte l'attendu moins le déclaré de chaque moyen « Autre ». Il peut arriver plus d'argent que le total déclaré. Par ailleurs, la base ne relit pas la demande approuvée d'une perte simple.
- **Décision.**
  1. **Total déclaré (OP-N471).** Il fait foi. Un argent arrivé au-delà ne réduit pas la charge écrite à la fermeture. Exemple : trois achats de 100, déclaré 100, deux achats arrivés ; le payeur reste chargé de 200.
  2. **Perte simple (OP-N470).** La base relira la demande approuvée, les deux personnes et leurs rôles, comme pour une perte groupée. Porté par la mission VQ, avant le pilote.
- **Risque.** Point 1 : le payeur supporte plus que l'argent manquant quand le comptage déclare trop peu ; accepté. Point 2 : d'ici VQ, une API compromise pourrait écrire une perte simple sans approbation réelle, dans la limite du reste imputable que la base contrôle.
- **Tests de borne.** Point 1 : `other-loss-journey.spec.ts`, « deux arrivent pour 100 déclarés ». Point 2 : `tests_pe_other_loss.sql` et `loss.spec.ts` (montant, reste imputable et autre achat restant refusés en base ; rôles et approbation refusés par l'API).
- **Mission qui le lève.** Point 2 : VQ. **Condition de levée** : la base refuse une perte simple sans demande approuvée, avec un test.
- **Références.** ADR-351, ADR-420, ADR-426, ADR-427, ADR-477 ; OP-N470, OP-N471.

## ADR-479 — Versement quotidien : ordre de paiement, choix du mode, jours fermés et versement final

- **Statut** : Acceptée, décisions du porteur du 30/12/2026. Complète l'ADR-473 et modifie son point 6. SPEC §18.5. À coder (mission VQ).
- **Contexte.** Cinq points d'ADR-473 restaient ouverts avant la spécification de VQ. Deux points de PE et de RE attendaient aussi une mission.
- **Décision.**
  1. **Argent insuffisant** : les montants dus depuis le plus longtemps sont payés d'abord ; le reste passe au lendemain.
  2. **Choix du mode** : avant la mise en `LIVE` seulement ; il ne change plus ensuite.
  3. **Jours où les banques sont fermées** : le versement est préparé quand même, un par jour de ventes, et viré au jour ouvré suivant.
  4. **Versement final d'un événement en quotidien** : validé par **une seule** personne de la plateforme, comme le versement unique (ADR-413). Les versements quotidiens restent validés par deux personnes, et le résultat de tout versement reste à deux (ADR-397).
  5. **Droit de place restant dû** : retenu en entier dès les premiers jours, comme l'écrit ADR-473.
  6. **Repris par VQ** : numéros du terminal dans les routes de caisse (OP-N467), argent « Autre » arrivé après `RECONCILING` (OP-N469).
  7. **OP-N468** : un achat « Autre » dont le reste imputable est nul reste dans la liste des écarts ; aucun geste de classement.
- **Risque.** Point 4 : une seule personne engage la plus grosse somme (réserve, droits de l'organisateur et du partenaire). Le porteur l'a choisi, deux personnes lui étant recommandées. Point 1 : un commerçant peut ne rien recevoir un jour donné. Point 5 : un commerçant peut ne rien recevoir le premier jour.
- **Dette.** Point 4 : OP-N378, étendu au versement final d'un événement en quotidien.
- **Mission qui le lève.** Point 4 : HE. **Condition de levée** : celle d'ADR-413 (second facteur obligatoire et alerte à chaque validation, ou retour à deux personnes).
- **Test de borne, à écrire par VQ.** Un versement quotidien validé par une seule personne est refusé ; le versement final est refusé au-delà des droits totaux moins les versements réussis, et à toute personne qui n'est pas `PLATFORM_ADMIN`.
- **À préciser à la spécification.** L'ordre entre commerçants dont les montants ont le même âge ; la voie d'OP-N469, qui ne doit pas rouvrir de dette du guichet en `SETTLING` (ADR-477).
- **Références.** SPEC §11.3, §11.4, §18.5 ; ADR-397, ADR-413, ADR-472, ADR-473, ADR-477 ; OP-N378, OP-N440, OP-N467 à OP-N469.
