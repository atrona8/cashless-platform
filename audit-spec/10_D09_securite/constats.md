# D09 — Constats

Domaine : sécurité. Niveau : appliquer. Code non lu. Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§1.2, §3.2 à §3.4, §7.10, §8.2, §10.3, §13, §15, §16), `docs/sync_protocol.md` (§10), `docs/DECISIONS_ADR.md` (ADR-44, 46, 289, 290), `docs/POINTS_OUVERTS.md` (OP-N18, OP-N213), `packages/contracts/openapi.yaml` (schémas d'authentification).

Points sains : cloisonnement par prestataire (RLS forcée, test qui échoue si la garde est neutralisée) ; clés maîtres dans KMS avec rôles IAM séparés ; scellement du grand livre toutes les 5 minutes avec copie en écriture unique ; limites contre le brute force sur les OTP, les codes de rattachement et les PIN ; jeton d'approbation lié à l'action par empreinte, usage unique, 5 minutes.

### C-D09-001
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.2, §3.3 (serveur d'identité), §13 ; docs/DECISIONS_ADR.md ADR-289, ADR-290 ; recherche de « MFA », « 2FA », « TOTP », « double facteur » sans résultat dans la SPEC, les ADR, le PRD et POINTS_OUVERTS
- critère_violé: Complète
- description: Aucun second facteur n'est exigé pour les comptes qui configurent les contrats, les profils de législation, les versements et les approbations (`PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`). Le serveur d'identité doit permettre un compte sans e-mail, un code d'activation, un PIN, un blocage après 5 PIN faux et une révocation immédiate, mais pas de second facteur. La double validation ne couvre que les actions listées (§3.4) ; le valideur est lui-même authentifié au même niveau.
- impact: Un mot de passe volé ou un téléphone compromis suffit à modifier un contrat ou à lancer un versement pour toute action hors double validation.
- recommandation: Exiger un second facteur pour les rôles d'administration, et dire pour quelles actions il est redemandé.
- question_liée: Q-D09-01
- statut: EN_ATTENTE_RÉPONSE

### C-D09-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §3.3, §10.3 ; packages/contracts/openapi.yaml (`deviceToken` 15 min) ; docs/DOSSIER-DESIGN-BACKOFFICE.md « Accessibilité » (session qui prévient avant d'expirer)
- critère_violé: Complète
- description: Pour les personnes, la SPEC dit « JWT court + jeton de rafraîchissement » sans durée de l'un ni de l'autre, sans rotation du jeton de rafraîchissement, sans durée maximale d'une session de back-office, et sans règle de révocation quand une personne perd un rôle, quitte l'organisation ou perd son téléphone. Seuls le jeton d'appareil (15 min) et la session vendeur (12 h au plus, §3.3) ont une durée. Le serveur d'identité émet ces jetons ; sa configuration n'est pas lue : les valeurs réelles sont INDÉTERMINÉES.
- impact: Des jetons trop longs survivent au retrait d'un rôle ; une IA invente des durées en écrivant le client.
- recommandation: Écrire les durées (accès, rafraîchissement, inactivité, durée maximale), la rotation, et la révocation immédiate sur retrait de rôle ou perte d'appareil.
- question_liée: Q-D09-02
- statut: EN_ATTENTE_RÉPONSE

### C-D09-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §1.2, §8.2, §13.2, §13.4 ; docs/sync_protocol.md §10 ; docs/DECISIONS_ADR.md ADR-290
- critère_violé: Cohérente
- description: L'app terminal est une app Flutter sur Android et sur iOS (QR seulement sur iOS), mais tout le texte de sécurité des terminaux est écrit pour Android : clé dans l'Android Keystore, SQLCipher, mode lecteur NFC Android. L'équivalent iOS (Keychain, Secure Enclave) n'est pas écrit. « Attestation invalide » (§13.4) ne dit ni quel mécanisme (Play Integrity, App Attest) ni ce qui se passe quand l'attestation est indisponible. Le jeton d'appareil est lié « à la clé du Keystore, ou mTLS » : rien pour iOS.
- impact: Un terminal iOS fonctionne sans liaison à l'appareil ni détection d'altération, ou le code iOS invente sa propre règle.
- recommandation: Écrire les exigences de sécurité de chaque plateforme, ou retirer iOS comme terminal d'encaissement en V1.
- question_liée: Q-D09-03
- statut: EN_ATTENTE_RÉPONSE

### C-D09-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.6, §16 ; docs/DECISIONS_ADR.md ADR-44 ; docs/POINTS_OUVERTS.md OP-N18 (actions 6 et 7)
- critère_violé: Vérifiable
- description: §13.6 et ADR-44 n'exigent aucun outil de sécurité automatique en CI « pour l'instant » (dépendances vulnérables, analyse statique, détection de secrets), alors que le dépôt compte plusieurs milliers de fichiers de code (comptage du cadrage) et que des IA modifieront ce code. Le test d'intrusion exigé avant le premier pilote n'est pas dans les critères d'acceptation de §16, qui ne retient pour la sécurité que le test de cloisonnement (critère 8). L'état de la revue de conception externe, prévue « dès maintenant » en septembre, n'est consigné dans aucun document lu.
- impact: Une dépendance vulnérable ou un secret commis passe sans alerte ; la V1 peut être déclarée acceptée sans test d'intrusion.
- recommandation: Ajouter des contrôles automatiques bloquants en CI et le test d'intrusion aux critères d'acceptation, et consigner l'état de la revue de conception.
- question_liée: Q-D09-04
- statut: EN_ATTENTE_RÉPONSE

### C-D09-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §13.3, §13.7, §14.2 (S3 `audit_log`) ; docs/DECISIONS_ADR.md ADR-46
- critère_violé: Complète
- description: Le scellement (§13.7, ADR-46) protège les lignes du grand livre (`posting`). Le journal d'audit (`audit_log`), qui prouve qui a fait quoi et qui a validé, est « en ajout seul » sans scellement ni copie hors de la base ; la SPEC ne dit pas qui peut le modifier. Un administrateur de base de données peut réécrire les preuves des approbations sans que le contrôle quotidien le voie.
- impact: Les actions d'administration et de double validation ne sont pas opposables en cas de litige.
- recommandation: Faire sceller `audit_log` par le même mécanisme, ou écrire les droits qui rendent sa réécriture impossible.
- question_liée: Q-D09-05
- statut: EN_ATTENTE_RÉPONSE

### C-D09-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §15 (« Observabilité »), §13.5 ; docs/sync_protocol.md §10 règle 4
- critère_violé: Complète
- description: Les journaux applicatifs sont « structurés avec `X-Request-Id` ». Seule règle d'interdiction : les mots de passe de bracelets (`PWD`) ne sont jamais journalisés (`sync_protocol.md` §10). Rien pour les numéros de téléphone, PIN, codes à usage unique, codes de rattachement, jetons, IBAN, nom et date de naissance (recherche textuelle sans résultat), ni pour la durée de conservation des journaux.
- impact: Les données personnelles et les secrets fuient dans les journaux, copiés dans des outils tiers ; la minimisation de §13.5 est contournée.
- recommandation: Liste fermée de champs interdits ou masqués dans les journaux, avec un test automatique, et durée de conservation des journaux.
- question_liée: Q-D09-06
- statut: EN_ATTENTE_RÉPONSE

### C-D09-007
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §7.10, §13 ; docs/DECISIONS_ADR.md ADR-44
- critère_violé: Complète
- description: Le seul tableau de menaces est celui des bracelets (§7.10). Il n'y en a pas pour l'API (abus, énumération), le back-office, les codes à usage unique, les webhooks de paiement, les terminaux volés, ni pour l'abus par un administrateur de prestataire. La revue de conception externe a besoin d'un registre à examiner, et une IA qui modifie le code n'a aucune liste de menaces à ne pas rouvrir.
- impact: Les protections existantes sont éparses (ADR, SPEC, OP) et rien ne dit qu'elles couvrent l'ensemble.
- recommandation: Un registre de menaces par composant (menace, protection, preuve, risque résiduel), en annexe de la SPEC.
- question_liée: Q-D09-07
- statut: EN_ATTENTE_RÉPONSE

### C-D09-008
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.2, §9.4 ; docs/POINTS_OUVERTS.md OP-N213
- critère_violé: Cohérente
- description: Groupés : (1) l'écart accepté d'OP-N213 (l'API publique détient `kms:Sign` sur les clés des terminaux) n'est pas dans le §13.2 de la SPEC, qui décrit seulement ce que l'API ne détient pas. (2) L'exception de §13.2 sur la clé de signature de la passerelle n'est pas marquée V2 alors que la passerelle est reportée (ADR-304). (3) La limite de débit générale de l'API est traitée par C-D06-004.
- impact: Une IA qui lit §13.2 croit que l'API n'a aucun droit de signature.
- recommandation: Phase 3 : reporter OP-N213 dans §13.2, marquer l'exception V2.
- question_liée: aucune
- statut: OUVERT
