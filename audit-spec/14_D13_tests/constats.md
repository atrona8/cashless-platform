# D13 — Constats

Domaine : qualité, tests et critères d'acceptation. Niveau : appliquer. Code non lu. Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§0.2, §0.3, §1.3, §9.3, §15, §16, §17), `docs/sync_protocol.md` (§10, §13), `CLAUDE.md`, `docs/ANALYSE-IMPACT-REGLEMENTAIRE.md` (§2), noms des fichiers de `.github/workflows/`. Les scripts de CI et les tests eux-mêmes ne sont pas lus.

Points sains : deux suites de référence normatives (400 et 64 assertions) ; scénario de référence rejoué par l'API avec second rejeu sans écriture ; test qui échoue si la garde d'isolement est neutralisée ; hooks et tests qui rendent certaines erreurs d'agent impossibles (tableau de CLAUDE.md) ; cliquet de traduction sans dette.

### C-D13-001
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §16 critère 7, §1.3, §9.7 ; docs/sync_protocol.md §13 (tests 4 et 5) ; docs/DECISIONS_ADR.md ADR-304, ADR-308
- critère_violé: Cohérente
- description: Le critère d'acceptation 7 de la V1 exige les tests minimaux de `sync_protocol.md` §13, en citant « bascules sous charge ». Or deux des sept tests de §13 (la bascule du central vers la passerelle et le retour) sont marqués V2, et la passerelle est désactivée en V1 (garde `CL070`, ADR-308). Le critère de la V1 contient donc un test impossible à faire passer sur une V1 conforme.
- impact: La V1 ne peut jamais être déclarée acceptée, ou une IA réactive la passerelle pour faire passer le test.
- recommandation: Réécrire le critère 7 en séparant les tests V1 (1, 2, 3, 6, 7) des tests V2 (4, 5).
- question_liée: Q-D13-01
- statut: EN_ATTENTE_RÉPONSE

### C-D13-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2.1 (`/.github/workflows`), §16 ; CLAUDE.md (« CI locale », `tools/ci/local.mjs`) ; fichiers de `.github/workflows/` (nom seul : `ledger-tests.yml`)
- critère_violé: Vérifiable
- description: §16 dit que les tests « passent en CI », mais le seul workflow distant visible est `ledger-tests.yml` (suites du grand livre). CLAUDE.md décrit une « CI locale » (`tools/ci/local.mjs`) qui rejoue les suites des autres paquets. Aucun document ne dit quelles étapes exécutent les critères 2 à 8 (tests TypeScript du moteur, rejeu du scénario par l'API, vecteurs Flutter, charge, coupure, protocole, isolation), ni lesquelles bloquent une fusion. Contenu des scripts de CI non lu : INDÉTERMINÉ.
- impact: Un critère d'acceptation sans exécuteur n'est vérifié par personne ; une IA déclare « terminé » après le seul workflow distant.
- recommandation: Écrire, pour chaque critère de §16, l'étape de CI qui l'exécute et son statut (bloque la fusion ou non).
- question_liée: Q-D13-02
- statut: EN_ATTENTE_RÉPONSE

### C-D13-003
- type: NON_LISIBLE_PAR_IA
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.2, §0.3 (« tests exécutables » au premier rang) ; CLAUDE.md
- critère_violé: Non ambiguë
- description: La règle de priorité met les « tests exécutables » au-dessus du schéma, du contrat et de la SPEC, mais seules deux suites sont nommées comme normatives (`tests_grand_livre_cashless.sql` et `scenario_reference_test.sql`, §0.2). Le dépôt compte des centaines de fichiers de test (plus de 90 fichiers SQL selon l'analyse d'impact). Rien ne dit lesquels expriment une exigence et lesquels décrivent un comportement accidentel : une IA qui modifie le code ne sait pas quel test peut être corrigé et lequel est un garde-fou.
- impact: Un test jugé gênant est modifié pour « faire passer » un changement qui viole une règle.
- recommandation: Liste fermée des suites normatives, plus une règle : un test hors liste n'a pas de rang et peut être modifié avec justification écrite.
- question_liée: Q-D13-03
- statut: EN_ATTENTE_RÉPONSE

### C-D13-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §16 critère 4, §7.6, §15 ; docs/sync_protocol.md §10 ; docs/08-pile-logicielle.md (Flutter, SQLCipher « cible »)
- critère_violé: Complète
- description: Pour les apps mobiles, §16 ne retient que les vecteurs du format de bracelet (critère 4). Aucun critère pour : le parcours d'encaissement sur un appareil réel, la durabilité du journal local à une coupure de courant (écriture durable avant l'affichage du succès, §9.3), la lecture NFC par modèle (niveaux de §15), le comportement du QR sur iOS, les écrans d'erreur et d'état. Comme les apps ne sont pas dans le dépôt (C-D11-001), les « tests exécutables » qui font foi n'existent pas pour elles.
- impact: L'un des points les plus risqués du système (ne jamais perdre une vente hors ligne) n'a aucune preuve prévue.
- recommandation: Critères et scénarios d'acceptation pour les apps : appareil réel, coupure de courant, modèles NFC, iOS en QR.
- question_liée: Q-D13-04
- statut: EN_ATTENTE_RÉPONSE

### C-D13-005
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §16, §17.1 ; CLAUDE.md ; docs/POINTS_OUVERTS.md
- critère_violé: Complète
- description: Groupés : (1) CLAUDE.md note que les balayages d'isolement dépendent de listes d'exclusion tenues à la main (« consigne seule ») : un test qui oublie une route donne un faux vert au critère 8. (2) Aucune règle sur les données de test (aucune donnée réelle dans les tests, comptes de test, bac à sable des prestataires de paiement). (3) Le test de stabilité du contrat (`contract-baseline.json`) sert à D-030 mais n'est pas dans §16. (4) Aucune « définition de terminé » écrite pour une IA : CLAUDE.md décrit des règles de processus, pas la liste des vérifications à passer avant de rendre une modification.
- impact: Faux vert sur l'isolation ; définition de « terminé » laissée à chaque IA.
- recommandation: Phase 3 : source unique pour les listes d'exclusion ; règles de données de test ; critère de stabilité du contrat ; section « terminé » dans CLAUDE.md.
- question_liée: aucune
- statut: OUVERT
