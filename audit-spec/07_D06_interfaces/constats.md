# D06 — Constats

Domaine : interfaces. Niveau : appliquer. Code non lu. Date : 18/12/2026. Contrôle mécanique d'`openapi.yaml` (318 opérations, 178 écritures ou envois, 109 codes d'erreur) comparé à la SPEC §10. Points sains : tous les codes d'erreur sont employés, la clé d'idempotence est toujours obligatoire là où elle existe, et les listes longues ont un curseur.

### C-D06-001
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §8, §10.1 ; packages/contracts/openapi.yaml `HeartbeatRequest.app_version`, `DeviceConfig`
- critère_violé: Complète
- description: Le terminal envoie la version de son application, mais aucune règle ne dit ce que le serveur en fait : ni version minimale, ni refus, ni délai de support d'une ancienne version. Le projet n'a pas d'outil de gestion de flotte (ADR-69) : la mise à jour dépend de chaque magasin d'applications.
- impact: Le jour où le contrat change, des terminaux anciens échouent en plein événement, ou gardent une faille corrigée.
- recommandation: Une version minimale servie par l'API et contrôlée avant l'ouverture d'une session.
- question_liée: Q-D06-01
- statut: EN_ATTENTE_APPLICATION

### C-D06-002
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: packages/contracts/openapi.yaml ; ADR-307 ; D-006, D-009, D-010, D-014, D-017 à D-019, D-022, D-023, D-025, D-027 ; C-D01-004, C-D03-007
- critère_violé: Cohérente
- description: Le contrat est tenu pour stable depuis le 05/11/2026, retraits de la SPEC 2.0 exceptés. Les décisions de l'audit et la revue v3 demandent des ajouts, mais aussi des changements qui cassent : droits retirés, `ledger_id` facultatif, réponse `202` au lieu de `200` pour `confirmPayout`, jeton d'approbation pour fermer une caisse, routes hors ligne déplacées.
- impact: Livrés en ordre dispersé, ils cassent les applications clientes plusieurs fois.
- recommandation: Une liste unique des changements, livrée en une seule mission de contrat, annoncée aux équipes clientes.
- question_liée: Q-D06-02
- statut: EN_ATTENTE_APPLICATION

### C-D06-003
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §10.2 ; packages/contracts/openapi.yaml (16 opérations sans `Idempotency-Key` sur 178 écritures ou envois)
- critère_violé: Cohérente
- description: La SPEC rend la clé obligatoire sur toute opération qui écrit. 16 opérations du contrat n'en ont pas. La plupart sont justifiées (lectures par `POST`, webhooks, jetons, code à usage unique), mais la SPEC n'admet aucune exception. `createPlatformAdmin`, `upsertPhoneModel` et `deletePhoneModel` écrivent sans clé, faute de prestataire auquel la rattacher.
- impact: Une IA ajoute une clé là où elle est impossible, ou en oublie une ailleurs en s'appuyant sur ces cas.
- recommandation: Écrire la liste fermée des exceptions et leur raison, avec un test qui échoue si elle s'allonge.
- question_liée: aucune
- statut: OUVERT

### C-D06-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §10, §13 ; packages/contracts/openapi.yaml (19 opérations avec `429`) ; OP-N189
- critère_violé: Complète
- description: Les limites de débit ne sont écrites que cas par cas (codes, connexions, recherche). Aucune limite générale par personne, par terminal ou par adresse n'est exigée, et le contrat n'annonce `429` que sur 19 opérations sur 318.
- impact: Un client en boucle ou un compte volé peut charger l'API pendant un événement.
- recommandation: Une limite générale large, répondue par `429` avec `Retry-After`, déclarée une fois pour toutes les opérations. Valeurs en D08.
- question_liée: aucune
- statut: OUVERT

### C-D06-005
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §5.7, §10.1 ; packages/contracts/openapi.yaml `ProblemCode`
- critère_violé: Complète
- description: 49 des 109 codes d'erreur du contrat n'apparaissent nulle part dans la SPEC. Les codes du moteur ont un tableau (§5.7) ; ceux des connexions, des profils et des réglages n'en ont pas. Les erreurs `500` ne sont pas annoncées.
- impact: Codes réinventés ; messages d'erreur incohérents.
- recommandation: Le contrat reste la liste de référence ; produire le tableau des codes depuis le contrat.
- question_liée: aucune
- statut: OUVERT

### C-D06-006
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: packages/contracts/openapi.yaml `info.version`, `servers`, `VendorPinChange` ; docs/SPECIFICATION.md §10.1, §10.4
- critère_violé: Cohérente
- description: Groupés : (1) la version du contrat est restée à 1.0.0 malgré des centaines d'ajouts. (2) Les serveurs annoncés sont des adresses de test. (3) Le schéma `VendorPinChange` n'est utilisé par aucune opération. (4) Le §10.4 dit que les routes du back-office manquent ; elles sont livrées. (5) Le §10.1 prévoit deux langues, le back-office en sert cinq. (6) Huit opérations de la V2 n'ont pas de rôle déclaré (OP-N188, déjà consigné).
- impact: Impossible de dire quelle version du contrat un client utilise.
- recommandation: Numéro de version mineur à chaque ajout, majeur à chaque rupture ; le reste à la phase 3.
- question_liée: aucune
- statut: OUVERT
