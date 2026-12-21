# D10 — Constats

Domaine : vie privée, conformité, aspects légaux. Niveau : appliquer. Code non lu. Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§3, §8.5, §11.1, §13, §15, §17), `docs/DECISIONS_ADR.md` (ADR-48, 65, 246, 249, 353, 354), `docs/POINTS_OUVERTS.md` (OP-N3, N12, N325 à N328, N358), `docs/ANALYSE-IMPACT-REGLEMENTAIRE.md` (§1 à §3), `PRD.md` (§2.11), `packages/contracts/openapi.yaml` (recherches ciblées). Le régime réglementaire de l'argent (OP-B3, monnaie électronique, réseau limité) est un élément gelé : il n'est pas réexaminé. Aucun avis juridique n'est donné ici ; les constats portent sur ce que les documents omettent ou contredisent.

Points sains : le festivalier anonyme n'a aucune donnée personnelle ; le profil a une finalité écrite par champ ; la lecture nominative est limitée à des rôles nommés et journalisée (PRD) ; les statistiques masquent les cases de moins de 5 personnes ; la photo est chiffrée et supprimable à tout moment ; des limites strictes protègent les codes à usage unique.

### C-D10-001
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/DECISIONS_ADR.md ADR-353 (décisions 3 et 4, « Risques ») ; docs/SPECIFICATION.md §13.5 ; docs/POINTS_OUVERTS.md OP-N327 ; PRD.md §2.11
- critère_violé: Cohérente
- description: ADR-353 dit que la date de naissance et le sexe sont « obligatoires » et que le profil est « demandé à chaque connexion, jamais bloquant » : un champ ne peut pas être à la fois obligatoire et sans conséquence s'il manque. Aucune condition d'âge n'est posée à la création du compte, et l'ADR reconnaît collecter la date de naissance, le sexe et une photo de « possibles mineurs », production fermée jusqu'à l'avis du juriste (OP-N327). La SPEC §13.5 cite l'ADR sans cette réserve et sans règle provisoire pour les mineurs.
- impact: Une IA code le champ obligatoire (compte refusé) ou facultatif (autre contrainte en base) ; des données de mineurs sont collectées sans base légale établie.
- recommandation: Écrire la règle exacte (requis à l'écran, en base, ou ni l'un ni l'autre) et une règle provisoire pour les mineurs, reprise dans la SPEC §13.5.
- question_liée: Q-D10-01
- statut: EN_ATTENTE_RÉPONSE

### C-D10-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5 ; packages/contracts/openapi.yaml (recherche d'opérations d'export, de suppression ou d'anonymisation du compte : seules `deleteMyProfilePhoto` et `deleteMyStaffProfilePhoto` existent)
- critère_violé: Complète
- description: Aucun des droits des personnes n'est écrit : accès à ses données, rectification, effacement, portabilité, opposition. La SPEC ne les nomme pas, le contrat n'a aucune opération d'export ou de suppression de compte (seule la photo se supprime), et aucun processus de support n'est décrit, ni délai de réponse ni vérification de l'identité du demandeur.
- impact: Une demande d'effacement ou d'accès d'un festivalier n'a aucun chemin ; la loi 2008-12 citée par le PRD est invoquée sans le processus qui la rend applicable.
- recommandation: Décrire le processus, ses délais, et les opérations de contrat à ajouter dans la mission de la revue v3 (D-030).
- question_liée: Q-D10-02
- statut: EN_ATTENTE_RÉPONSE

### C-D10-003
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5 ; docs/DECISIONS_ADR.md ADR-353 (« Hors décision ») ; docs/POINTS_OUVERTS.md OP-N328
- critère_violé: Cohérente
- description: §13.5 dit qu'à l'échéance de conservation les données personnelles sont anonymisées. ADR-353 et OP-N328 reconnaissent que ce n'est vrai que pour les champs du profil et la photo : le numéro de téléphone et l'historique nominatif du compte festivalier restent, parce que le numéro est aussi l'identité du compte (l'effacer ferme le compte). OP-N328 « bloque la production » et n'a ni mission ni échéance. La SPEC ne porte aucune trace de cette lacune.
- impact: Le lecteur de la SPEC croit à une anonymisation complète ; des données personnelles sont gardées sans limite, ce que §13.5 interdit.
- recommandation: Corriger §13.5 pour dire ce qui est réellement anonymisé, et fixer la mission qui lève OP-N328.
- question_liée: Q-D10-03
- statut: EN_ATTENTE_RÉPONSE

### C-D10-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §13.3, §13.5, §13.7 (ligne canonique : `memo`, `created_by`, `approved_by`, `metadata`)
- critère_violé: Complète
- description: §13.5 dit que les écritures comptables sont conservées « sans lien nominatif ». Mais le scellement (§13.7) porte sur la ligne entière, dont `memo`, `created_by`, `approved_by` et `metadata` en texte libre, et le journal d'audit est en ajout seul avec adresse IP (§13.3). Rien n'interdit d'y mettre une donnée directement identifiante, et rien ne dit si l'anonymisation touche seulement les tables d'identité (les lignes ne gardant que des identifiants opaques) ou aussi ces lignes. Réécrire une ligne scellée fait échouer la vérification quotidienne.
- impact: Soit l'anonymisation ne peut pas être menée sur les lignes sans casser le scellement, soit des données personnelles restent à vie dans le grand livre.
- recommandation: Interdire toute donnée directement identifiante dans les lignes scellées et le journal d'audit (identifiants opaques seulement), et limiter l'anonymisation aux tables d'identité, avec un test.
- question_liée: Q-D10-04
- statut: EN_ATTENTE_RÉPONSE

### C-D10-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5, §13.3, §15, §17.2 (OP-N12) ; docs/DECISIONS_ADR.md ADR-353, ADR-354 ; docs/POINTS_OUVERTS.md OP-N12, OP-N325
- critère_violé: Complète
- description: Seules deux durées sont écrites : 5 ans pour les écritures et 13 mois (395 jours) pour l'anonymisation, toutes deux provisoires (OP-N12, avis du juriste attendu). Aucune durée pour les journaux applicatifs, les sauvegardes copiées dans une seconde région (qui gardent les données après anonymisation), le journal d'audit (adresse IP, auteur), les photos de preuve d'écart de caisse (OP-N325), ni pour les messages sortants stockés (`customer_notification`).
- impact: Les données effacées de la base vivent encore dans les sauvegardes et les journaux ; chaque IA fixe sa propre durée.
- recommandation: Tableau des durées par catégorie de données, chaque ligne avec sa base légale et le point de départ du délai ; les durées en attente restent marquées « à valider par le juriste ».
- question_liée: Q-D10-05
- statut: EN_ATTENTE_RÉPONSE

### C-D10-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §8.5, §13.5 ; docs/DECISIONS_ADR.md ADR-246, ADR-249 ; packages/contracts/openapi.yaml (recherches « conditions », « consentement », `whatsapp_opt_in`, `locale` sans résultat)
- critère_violé: Complète
- description: Aucune acceptation des conditions d'utilisation ni de la politique de confidentialité n'est prévue (ni opération, ni version acceptée, ni date, ni langue). ADR-249 annonce des textes juridiques en cinq langues sans règle de version ni de preuve. Pour le bracelet anonyme, rien ne dit quelles conditions s'appliquent (caution, perte, plafonds) ni où elles sont montrées au guichet. ADR-246 annonce les champs `whatsapp_opt_in` et `locale` du profil et une opération `updateMe` : le contrat n'a ni l'un ni l'autre champ.
- impact: Un litige sur une caution, un plafond ou un message WhatsApp sans consentement n'a aucune preuve d'acceptation.
- recommandation: Opération d'acceptation versionnée, affichage des conditions au guichet pour le bracelet anonyme, champs de consentement alignés avec le contrat dans la mission de la revue v3.
- question_liée: Q-D10-06
- statut: EN_ATTENTE_RÉPONSE

### C-D10-007
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §11.1, §13.5, §17.1 (OP-B1, OP-B2) ; docs/DECISIONS_ADR.md ADR-65, ADR-66, ADR-70
- critère_violé: Complète
- description: Plusieurs tiers reçoivent des données personnelles : hébergeur (Paris à titre provisoire), WhatsApp et deux fournisseurs de SMS (numéros de téléphone, contenu des messages), prestataires de paiement (Wave, Orange Money, Stripe, PayDunya), serveur d'identité. Aucun registre ne dit quel tiers reçoit quelles données, où, sous quel contrat, avec quelle conservation. ADR-65 pose des conditions juridiques sur l'hébergement hors du Sénégal et aucune pièce ne montre qu'elles sont levées.
- impact: Le dossier de production et l'avis du juriste n'ont pas de liste à examiner ; une IA ajoute un fournisseur sans que personne n'en soit informé.
- recommandation: Un registre des sous-traitants et des flux de données, tenu avec la SPEC ; règle : tout nouveau tiers qui reçoit des données personnelles passe par une décision écrite.
- question_liée: Q-D10-07
- statut: EN_ATTENTE_RÉPONSE

### C-D10-008
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md OP-N3, N12, N108, N236, N325, N326, N327, N358 ; docs/DECISIONS_ADR.md ADR-48, ADR-65 ; docs/SPECIFICATION.md §17.2
- critère_violé: Traçable
- description: Groupés : (1) une trentaine de mentions du juriste dans POINTS_OUVERTS, dont sept points qui bloquent la production, sans dossier unique ni échéance. (2) Aucune politique sur les licences des dépendances (recherche textuelle sans résultat), alors que des IA ajouteront du code. (3) La photo de profil est chiffrée par une clé dans la configuration du processus public (OP-N326, écart accepté le 12/12/2026) : exposé en D09. (4) Le régime réglementaire de l'argent (OP-B3, « réseau limité ») est un élément gelé et n'est pas réexaminé ici.
- impact: Le juriste reçoit les questions en ordre dispersé ; une licence incompatible entre dans le dépôt.
- recommandation: Phase 3 : un dossier unique pour le juriste, avec propriétaire et échéance de chaque avis ; règle de licences dans CLAUDE.md.
- question_liée: Q-D10-08
- statut: EN_ATTENTE_RÉPONSE
