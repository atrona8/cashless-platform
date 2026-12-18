# D01 — Constats

Domaine : rôles et droits. Niveau : allégé. Code non lu. Date : 18/12/2026. Sources comparées : SPEC §3, `openapi.yaml` (318 opérations, `x-roles`), ADR, points ouverts, PRD, PROMPTS-A-ENVOYER.md.

### C-D01-001
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.4 (liste et tableau des actions) ; packages/contracts/openapi.yaml `ApprovalAction` ; ADR-373
- critère_violé: Complète
- description: Le tableau des actions à deux personnes en nomme 11 ; le contrat en déclare 29. Manquent : `WALLET_UNBLOCK`, `CASH_DEPOSIT`, `EVENT_GO_LIVE`, `EVENT_SETTLE`, `EVENT_CLOSE`, `EVENT_SETTINGS_CHANGE`, `EVENT_OPERATOR_SETTINGS_CHANGE`, `PARTICIPATION_CHANGE`, `FEE_RULE_CHANGE`, `CONTRACT_VERSION`, `PLATFORM_CONTRACT_VERSION`, `JURISDICTION_LIMITS_CHANGE`, `TAG_KEY_CREATE`, `TAG_DEK_ROTATE`, `TAG_KEY_RETIRE`, `DESK_DEBT_WRITEOFF`, `APP_PSP_SELECTION`, `OFFLINE_LIMITS_CHANGE`.
- impact: Une IA qui suit la SPEC code ces actions à une seule personne, ou ignore le rôle exigé.
- recommandation: Reprendre les 29 actions au tableau, avec l'opération et le rôle de l'auteur et du valideur.
- question_liée: aucune
- statut: OUVERT

### C-D01-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.4 et §11.4 point 5 ; ADR-214 ; packages/contracts/openapi.yaml `confirmPayout`
- critère_violé: Cohérente
- description: La SPEC se contredit. §3.4 exige deux personnes pour la confirmation manuelle d'un versement. §11.4, amendé par l'ADR-214 (17/11/2026), laisse `PAYOUT_CONFIRMED` à une personne et exige pour `PAYOUT_FAILED` une personne distincte du préparateur et du valideur. Le contrat suit l'ADR-214, mais ne décrit pas la règle de l'échec. (Constat corrigé le 18/12/2026 : sa première version disait à tort qu'aucun ADR ne couvrait ce point.)
- impact: Une IA peut coder l'une ou l'autre règle. Une personne seule peut déclarer payé un versement qui ne l'est pas.
- recommandation: Confirmer l'ADR-214 ou le remplacer, puis aligner §3.4, §11.4 et la description du contrat.
- question_liée: Q-D01-01
- statut: EN_ATTENTE_APPLICATION

### C-D01-003
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.2 (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`) ; ADR-285 ; packages/contracts/openapi.yaml `createDeviceEnrollmentCode`
- critère_violé: Cohérente
- description: La SPEC réserve la création des codes d'enrôlement à l'`ORGANIZER_ADMIN` (`403` pour le prestataire). Le contrat l'ouvre aussi à l'`OPERATOR_ADMIN` et décrit un code de 12 caractères, contre 8 dans l'ADR-285. Aucun point ouvert trouvé.
- impact: Écart de sécurité : droit plus large que la décision, sur l'opération qui fait entrer un terminal dans un événement.
- recommandation: Trancher le rôle ; garder 12 caractères tant que les limites d'essais d'ADR-285 ne sont pas livrées (mission G).
- question_liée: Q-D01-02
- statut: EN_ATTENTE_APPLICATION

### C-D01-004
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.3 (superviseur : jamais de session) et §3.4 ; ADR-286 point 9 ; packages/contracts/openapi.yaml `closeCashSession`, `createApprovalToken`
- critère_violé: Cohérente
- description: Au guichet, la SPEC fait fermer une caisse par un jeton d'approbation du superviseur. Le contrat demande un jeton de session du personnel (`staffBearer`) de rôle `SUPERVISOR`, que la SPEC interdit, et `closeCashSession` n'est pas dans la liste fermée de `createApprovalToken`.
- impact: D'après les documents, un superviseur ne peut pas fermer une caisse sur le terminal ; seule reste la voie du back-office.
- recommandation: Aligner le contrat sur la SPEC : `X-Approval-Token` sur `closeCashSession` et opération ajoutée à la liste fermée.
- question_liée: aucune
- statut: OUVERT

### C-D01-005
- type: AMBIGUÏTÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.2 (`ORGANIZER_ADMIN`) ; ADR-384 « Reste à décider » ; OP-N361
- critère_violé: Non ambiguë
- description: La SPEC donne à l'`ORGANIZER_ADMIN` le droit d'accepter le contrat ; l'ADR-384 le range encore dans « reste à décider ». Aucun texte ne dit si une ou deux personnes l'acceptent, alors que le prestataire publie une nouvelle version à deux (`CONTRACT_VERSION`).
- impact: Une seule personne pourrait engager l'organisateur sur le détenteur des fonds, les pertes et les frais.
- recommandation: Fixer le nombre de personnes et la réauthentification, puis clore la réserve de l'ADR-384.
- question_liée: Q-D01-03
- statut: EN_ATTENTE_APPLICATION

### C-D01-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.4, §12.1 ; ADR-373 (« Conséquences »)
- critère_violé: Complète
- description: Les actions à deux personnes supposent deux comptes actifs du même rôle. La SPEC ne l'exige nulle part ; l'ADR-373 le signale seulement en conséquence. Rien ne dit que faire si le second compte manque.
- impact: Un organisateur avec un seul administrateur peut être bloqué (règlement, clôture, versements), ou créer un second compte fictif, ce qui vide le contrôle de son sens.
- recommandation: Écrire la règle et le moment où elle est contrôlée.
- question_liée: Q-D01-04
- statut: EN_ATTENTE_APPLICATION

### C-D01-007
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.2 ; ADR-388, ADR-393 ; packages/contracts/openapi.yaml `createEvent`, `updateEvent`, `setOrganizerOfflinePolicy`, `setOfflineCeiling`
- critère_violé: Cohérente
- description: La revue v3 retire au prestataire la création d'événements et retire la politique hors ligne générale de l'organisateur. Le contrat garde les deux. Le report du contrat est volontaire (PR #73), mais aucun document ne liste ces droits en attente.
- impact: Jusqu'à la mission v3, le contrat l'emporte sur la SPEC (§0.3 ; ADR-394 ne prime que sur le schéma) : le droit retiré reste ouvert.
- recommandation: Lister ces réductions de droits dans la mission de la revue v3 (D-006), avec un test de refus par droit retiré.
- question_liée: aucune
- statut: OUVERT

### C-D01-008
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.1, §3.2, §3.4, §4.2, §7.9, §17 ; PRD.md §4
- critère_violé: Cohérente
- description: Passages en retard, groupés : (1) `cash_refund_single_max` encore écrit, renommé `deposit_cash_return_single_max` (ADR-376) ; les deux noms coexistent dans §3.4. (2) « Qui attribue quoi » omet `MERCHANT_ADMIN` vers `MERCHANT_ADMIN` (contrat, ADR-380). (3) §3.1 rattache le commerçant au prestataire, alors qu'il dépend de l'organisateur (ADR-284, ADR-372). (4) §3.4 dit « à créer » pour des tables d'utilisateurs et de rôles déjà livrées. (5) Le PRD §4 omet `PERSONALIZER`.
- impact: Noms et rattachements faux repris par une IA.
- recommandation: Corriger à la phase 3.
- question_liée: aucune
- statut: OUVERT

### C-D01-009
- type: ANGLE_MORT
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.2, §4.4 ; packages/contracts/openapi.yaml `x-roles` (`DEVICE`, `GATEWAY`, `PUBLIC`) ; PROMPTS-A-ENVOYER.md mission 10c
- critère_violé: Complète
- description: Acteurs sans définition dans le tableau des rôles : le détenteur des fonds `THIRD_PARTY` (aucun accès décrit dans la SPEC en vigueur), l'application cliente de la mission 10c, et les appelants techniques `DEVICE`, `GATEWAY` et `PUBLIC` du contrat.
- impact: Droits déduits au cas par cas.
- recommandation: Ajouter un tableau des acteurs non humains ; écrire que le tiers n'a pas d'accès en V1 si c'est bien le cas.
- question_liée: aucune
- statut: OUVERT
