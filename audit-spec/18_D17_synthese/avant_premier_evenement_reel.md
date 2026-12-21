# Avant le premier événement réel

Liste unique au 18/12/2026. Elle remplace la lecture des 61 points marqués « bloque la production » dans
`docs/POINTS_OUVERTS.md`. Aucun argent réel avant que les parties 1 et 2 soient closes.

## 1. Ce qui n'est pas un point ouvert mais bloque aussi

| Sujet | Source | État |
|---|---|---|
| Applications mobiles (terminal et festivalier) | D-040 | Non commencées ; à vérifier avec l'équipe cliente |
| Scénario de référence sur le modèle en service, ancien modèle retiré | D-043 | À coder |
| Remboursement d'un événement annulé | D-022 | À préciser, puis à coder ; avis du juriste |
| Double authentification des administrateurs | D-036 | À configurer |
| Reprise en 1 heure, essai de restauration | D-033 | À prouver |
| Charge de trois événements simultanés | D-034 | À mesurer |
| Revue de conception et test d'intrusion par un auditeur | ADR-44, Q-D09-03 | Auditeur à choisir |
| Conditions générales, contrats, politique de confidentialité | D-031, questions au juriste | À rédiger |
| Guide d'exploitation et personnes d'astreinte | D-041, C-D12-002 | À écrire et à désigner |

## 2. Points ouverts qui bloquent la production

### Avis d'experts (juriste, comptable) (7)

Juriste et comptable à choisir (D-038).

- **OP-B3** : Régime réglementaire de l'argent (monnaie électronique) : specs en refonte, mission 11c en pause (30/11/2026)
- **OP-N3** : Taxes, caution acquise, correspondance SYSCOHADA (la casse est tranchée : ADR-67)
- **OP-N11** : Région d'hébergement AWS : Paris (eu-west-3) retenue à titre provisoire (ADR-65)
- **OP-N12** : Durées de conservation des données
- **OP-N236** : Mission J : la plateforme détient l'argent de tous les événements, de tous les prestataires (concentration) ; séparation par grand livre d'événement et contrôle de…
- **OP-N325** : Mission C : photo d'un achat « Autre » jamais rapproché ni passé en perte gardée sans limite (la preuve d'un écart ouvert n'est pas effacée, ADR-352)
- **OP-N327** : Mission K : avis écrit du juriste sur le profil (loi sénégalaise 2008-12, CDP) : sexe et photo, mineurs (aucune condition d'âge à la création), finalité de la ville et…

### Mission d'hébergement (D-035) (15)

Mission à écrire.

- **OP-N41** : Service de clés des bracelets : faux seulement, adaptateur AWS KMS à écrire
- **OP-N43** : Identité du festivalier : jeton d'accès réel disponible depuis le 10/11/2026 (/customer-auth/*, TokenCustomerIdentity, hors Spec Kitty, ADR-180) ; en production le jeton…
- **OP-N45** : Aiguillage par chemin devant les processus de l'API
- **OP-N73** : Autorité des terminaux (DEVICE_CA) et signataire des jetons d'appareil (TOKEN_SIGNER) : faux seulement, aucun adaptateur réel (C-004 de la mission 5a, ADR-119)
- **OP-N89** : Signature des snapshots hors ligne et clés de contenu par un faux KMS (SignPort, DataKeyPort simulés) : aucun snapshot servi en production avant la mission 12b (plan de…
- **OP-N131** : Copie externe des scellements simulée jusqu'à la 12b : un scellement et sa copie sont dans la même base (mission 9b, WP12, décision du porteur du 17/11/2026, ADR-197)
- **OP-N133** : Propriétaire des fonctions ops_* : superutilisateur ou BYPASSRLS exigé ; pg_read_all_stats à lui accorder (mission 9b, WP05 et WP06, ADR-199)
- **OP-N155** : CHECK d'IBAN NOT VALID (une ancienne ligne en clair ne change plus d'état) ; superutilisateurs hors de la garde d'insertion (mission 11a, ADR-224)
- **OP-N271** : Back-office 14f : mot de passe SMTP du prestataire scellé par l'anneau SMTP_KEYRING (AES-256-GCM, AAD par prestataire), sans KMS : les clés vivent dans l'environnement…
- **OP-N278** : Back-office 14f : garde anti-SSRF de l'e-mail d'essai incomplète : ni ::ffff:0:a.b.c.d (SIIT), ni 64:ff9b:1::/48, ni fec0::/10 ; hôte IP littéral ou localhost accepté à…
- **OP-N321** : Démo locale : Stripe et Wave réels avec les clés de production de Xaamga Ticket (coffre fichier ~/.cashless-secrets/coffre-psp, hors dépôt) sur l'API de démo exposée par…
- **OP-N322** : Comptes du personnel créés par le back-office (ADR-346) : compte de service Keycloak manage-users sur tout le royaume, secret en variable d'environnement ; mot de passe…
- **OP-N323** : Identifiants PSP saisis dans le back-office et déposés par l'API dans le coffre (ADR-348) : le secret transite par le navigateur et l'API, l'API gagne le droit de créer…
- **OP-N324** : Mission C : clé de chiffrement des photos de reçus « Autre » dans la configuration du processus public (RECEIPT_KEYRING, ADR-352), comme les IBAN ; quiconque lit cette…
- **OP-N326** : Mission K : clé de chiffrement des photos de profil dans la configuration du processus public (PROFILE_KEYRING, ADR-354), comme les IBAN et les reçus ; quiconque lit…

### Essais réels des fournisseurs (7)

Comptes marchands, SMS, WhatsApp, e-mail : accès à ouvrir par le porteur.

- **OP-N81** : Adaptateurs PSP réels (Wave, Orange Money, PayDunya, Stripe) et coffre des secrets AWS non livrés : la mission 6 ne livre que l'interface commune, un faux par…
- **OP-N206** : Points « à confirmer à l'essai » de la mission 12b-1 (liste au §16) : levés ou consignés par la commande d'essai de chaque service avant d'ajouter le service à…
- **OP-N209** : Aucun service réel de la 12b-1 ne tourne en production : PRODUCTION_ENABLED_SERVICES est vide (D3, D6) ; PSP et coffre : indisponibles (démarrage permis) ; KMS et copie…
- **OP-N212** : PayDunya : la page developers.paydunya.com/doc/FR/http_json publie une clé principale d'exemple et des hash d'exemple (réponse confirm, IPN) ; sha512(clé) ne redonne…
- **OP-N279** : Back-office 14f : service externe mail.smtp jamais essayé contre un vrai serveur ; hors PRODUCTION_ENABLED_SERVICES (liste vide, refus en production) ; SMTP_KEYRING,…
- **OP-N313** : Back-office 14m : aucun adaptateur SMS réel : en production, tout processus qui charge SmsModule (le notifier et l'API publique) refuse de démarrer tant qu'aucun…
- **OP-N318** : Mission W : numéro de test du compte développeur Meta : destinataires à déclarer chez Meta, modèles à faire approuver, débit limité ; aucun message de production tant…

### Code à écrire dans de petites missions (7)

Alertes (D-041), résolutions d'anomalies, clé retirée, contestation tardive, confirmation de casse, accès de la plateforme, anonymisation (D-028).

- **OP-N132** : Alertes d'exploitation sans envoi à une personne : audit, pg_notify et journal seulement (mission 9b, WP12, C-010, ADR-198)
- **OP-N185** : Résolutions d'anomalie qui écrivent de l'argent : seuls 10 types sont classables sans écriture ; les 13 autres (dont PSP_TOPUP_NOT_CREDITED, CASH_TOPUP_OVER_LIMIT,…
- **OP-N217** : Clé retirée parce que compromise : le code n'impose aucune durée à une clé retirée, qui reste acceptée (certificats et jetons qu'elle a signés) tant qu'elle figure dans…
- **OP-N222** : Contestation carte reçue après le verrouillage : écrite nulle part jusqu'à la mission H (mission B, ADR-309)
- **OP-N225** : Casse au guichet de retour sans confirmation vérifiée par le serveur : l'appel vaut confirmation (mission B, ADR-309, décision du porteur du 02/12/2026)
- **OP-N237** : Mission J : aucun accès HTTP d'un PLATFORM_ADMIN aux prestataires (passage en créance, justificatif de versement, configuration PSP plateforme) : droit prévu, non servi…
- **OP-N328** : Mission K : anonymisation du compte festivalier (numéro, historique nominatif) à l'échéance de rules.retention_days : lacune antérieure à K, rendue visible par elle ; K…

### Revue v3 : tranché, à coder (7)

Mission v3 (D-006, D-030).

- **OP-N354** : Revue de la spécification v3 : grand livre créé avec l'événement, alors que le détenteur des fonds n'est connu qu'à l'acceptation du contrat (ledger.funds_holder_id non…
- **OP-N355** : Revue v3 : wallet_scope = ORGANIZER (un grand livre pour plusieurs événements) face à un contrat, un détenteur et une devise par événement ; conseil : même pays et même…
- **OP-N357** : Revue v3 : retrait ou refus d'un événement déjà accepté qui a des écritures (préchargements après l'acceptation du contrat) ; jusqu'à quand le prestataire peut refuser…
- **OP-N359** : Revue v3 : nature de uv_deadline : date fixe ou délai depuis l'émission (ADR-389)
- **OP-N362** : Revue v3 (ADR-393) : migration des politiques hors ligne existantes vers le plafond du prestataire par événement (le plafond posé aujourd'hui par prestataire, et le…
- **OP-N363** : Revue des ventes : annulation hors ligne, le serveur doit-il contrôler la fenêtre de 15 min et le vendeur à la synchronisation ? (sync_protocol.md §5.4 et §7.2 ne…
- **OP-N364** : Revue des ventes : vente hors ligne dont les lignes de catalogue sont invalides (prix ou taux périmé, somme différente du montant) : accepter avec anomalie, rejeter…

### Revue v3 : encore ouvert (3)

Pays de l'organisateur ; loi nouvelle contre contrat (juriste) ; taux hors zone CFA (refusé d'ici là, C-D05-007).

- **OP-N356** : Revue v3 : pays de l'organisateur et pays de l'événement (party.country_code, event.country_code) sans règle entre eux ; un prestataire peut-il opérer dans tous les pays…
- **OP-N358** : Revue v3 : contrat accepté contredit par une nouvelle version du profil de législation (ADR-388)
- **OP-N360** : Revue v3 : taux UV/devise hors XOF : 1 UV = 1 FCFA n'est posé que pour la base XOF ; plafonds du profil en UV (ADR-389)

### Recette (2)

Mesures sur 5 000 bracelets ; fichiers à faire relire par une personne.

- **OP-N61** : Traitements par tranches (NFR-008) : clôture, rattrapage du préchargement et rechiffrement non prouvés sur un lot de 5 000 bracelets (ADR-98)
- **OP-N249** : Back-office 14c : fichiers à faire relire par une personne : tools/keycloak/themes/cashless/login/template.ftl et tools/keycloak/realm-cashless.json (règle 4 ; l'agent…

### Sans objet en V1 : passerelle (12)

Reportés en V2 ; à retirer de la liste des blocages.

- **OP-N100** : Clés de la passerelle (stockage matériel, autorité des passerelles) simulées par des faux jusqu'à la mission 12b ; la passerelle n'est pas utilisable en production avant…
- **OP-N101** : Jetons d'appareil de la passerelle signés par une clé propre, valables sur elle seule (mission 8, décision 2, ADR-156)
- **OP-N102** : Renouvellement du jeton d'appareil sans rotation du jeton de rafraîchissement sur la passerelle (mission 8, décision 11, ADR-157)
- **OP-N103** : Jeton de personne expiré toléré au guichet de la passerelle, 12 h après la bascule, avec exp >= activated_at ajouté (mission 8, décision 3, ADR-158)
- **OP-N104** : Ventes EDGE_ONLINE sans signature du terminal : perte maximale min(soldes ; T × H × plafond horaire ; passages réels × plafond par vente), valeurs des plafonds à…
- **OP-N105** : Inscription d'une passerelle par une seule personne, alerte et délai avant les mots de passe (mission 8, décision 16, ADR-160)
- **OP-N106** : Purge des secrets du site : mini-PC volé avant la purge (mission 8, décision 17, ADR-161)
- **OP-N108** : Recharge espèces au rejeu : dépassement temporaire d'un plafond réglementaire, à signaler au juriste (mission 8, décision 14, ADR-163)
- **OP-N111** : Base locale de la passerelle : le rôle unique edge_app peut couper les déclencheurs ou supprimer les tables d'autorité, de file et d'audit (mission 8, décision 19,…
- **OP-N113** : Clé TLS client de la passerelle vers le central en fichier, jusqu'à la mission 12b (mission 8, décision 32, ADR-168)
- **OP-N118** : Purge des secrets de la passerelle : WAL et blocs libres non effacés, tables d'ajout seul non vidées, purge hors de la transaction de la file (mission 8, WP24, décision…
- **OP-N122** : Ventes relayées par la passerelle : le central croit pack_verified sans pouvoir le vérifier, seule la passerelle détient la clé des colis (mission 8, revue post-fusion…

### Déjà levé, à fermer (1)

Levé le 25/11/2026 par la mission 11b.

- **OP-N170** : Back-office : routes de lecture absentes du contrat (profil « qui suis-je » du personnel avec rôles et portées, liste des ventes et paiements, liste et résolution des…

Total : 61 points marqués, dont **48 réels** pour la V1.
