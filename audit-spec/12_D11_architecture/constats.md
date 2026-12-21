# D11 — Constats

Domaine : architecture et contraintes techniques. Niveau : allégé. Code non lu (seuls les noms de dossiers et de fichiers de workflows ont été listés). Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§1.2, §2, §14), `docs/08-pile-logicielle.md`, `CLAUDE.md`, `docs/ANALYSE-IMPACT-REGLEMENTAIRE.md` (§3), `docs/POINTS_OUVERTS.md` (OP-N45, N213, N231).

Points sains : la base impose les règles d'écriture (`post_transaction` seul point d'écriture, RLS forcée) ; les types partagés sont générés depuis le contrat ; les consignes de `CLAUDE.md` interdisent de modifier les `.sql` générés et exigent un ADR pour tout écart de sécurité.

### C-D11-001
- type: ÉCART_DOC_CODE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2.1 (arborescence que le dépôt « DOIT suivre ») ; arborescence réelle des dossiers (noms seulement, contenu non lu) ; PRD.md (`apps/back-office`)
- critère_violé: Cohérente
- description: §2.1 impose `/apps/backoffice`, `/apps/terminal` et `/apps/customer`. Le dépôt a `apps/back-office` (avec un tiret), `apps/api`, `apps/gateway`, et aucun dossier `apps/terminal` ni `apps/customer`. Il a aussi `packages/shared-rules` et onze dossiers sous `tools/` que §2.1 ne cite pas (seul `tools/nfc-bench` y figure). Aucun document lu ne dit où vivent ou vivront les deux apps Flutter, ni qu'elles n'existent pas encore.
- impact: Une IA recrée `apps/backoffice` à côté de `apps/back-office`, ou cherche des apps mobiles absentes du dépôt ; la règle « DOIT suivre cette arborescence » est fausse dès le premier jour.
- recommandation: Remplacer §2.1 par l'arborescence réelle, avec une colonne « état » (existe, à créer, V2, autre dépôt).
- question_liée: Q-D11-01
- statut: EN_ATTENTE_RÉPONSE

### C-D11-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §1.2 ; docs/08-pile-logicielle.md ; docs/POINTS_OUVERTS.md OP-N45, OP-N213, OP-N231 ; docs/DECISIONS_ADR.md ADR-217, ADR-317 ; docs/DOSSIER-DESIGN-BACKOFFICE.md
- critère_violé: Complète
- description: §1.2 liste sept composants. Les documents en citent d'autres qui s'exécutent en production : le serveur d'identité (Keycloak, aujourd'hui « de démonstration en mode développement », OP-N231), une seconde base pour les sessions du back-office (`cashless_bo`, ADR-317), un « processus public » et un processus de plateforme distincts avec aiguillage par chemin (OP-N45, OP-N213), le processus `vendor-pin` (ADR-217), le poste de personnalisation, le `notifier`, le pare-feu applicatif (WAF) et le stockage en écriture unique du scellement. Aucun document ne les réunit avec leur rôle, leurs droits et leurs dépendances.
- impact: Une IA qui déploie ou modifie un composant ne sait pas qu'il y en a d'autres qui en dépendent ; le jeu de droits IAM et de rôles de base ne se déduit pas.
- recommandation: Un tableau des composants d'exécution : rôle, technologie, droits, base ou clé utilisée, état (en place, cible, V2).
- question_liée: Q-D11-02
- statut: EN_ATTENTE_RÉPONSE

### C-D11-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §2.2 règle 2, §5.4 ; docs/ANALYSE-IMPACT-REGLEMENTAIRE.md §3 (`shared-rules/money/spend.ts`, `effective-balance.ts`, `offline-rules`) ; recherche de `shared-rules` sans résultat dans la SPEC, `sync_protocol.md`, `CLAUDE.md` et le PRD
- critère_violé: Cohérente
- description: Le paquet `packages/shared-rules` (règles de dépense, solde effectif, règles hors ligne en TypeScript) n'apparaît dans aucun document normatif lu, alors que §2.2 règle 2 dit que les règles métier vivent en base et que NestJS ne les réimplémente pas. La règle d'autorisation hors ligne (§9.3) doit en plus tourner sur le terminal, en Dart. Les mêmes règles existent donc en SQL, en TypeScript et en Dart, sans document qui dise laquelle fait foi ni vecteurs de test communs (le format du bracelet, lui, a ses vecteurs TypeScript et Dart, §16 critère 4). Contenu du paquet non lu : INDÉTERMINÉ.
- impact: Les trois implémentations divergent à la première modification d'une règle ; un terminal refuse ou accepte un paiement autrement que le serveur.
- recommandation: Décrire le rôle de `shared-rules` dans §2.1, et exiger des vecteurs de test communs pour les règles de dépense et d'autorisation hors ligne, rejoués en SQL, TypeScript et Dart.
- question_liée: Q-D11-03
- statut: EN_ATTENTE_RÉPONSE

### C-D11-004
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/08-pile-logicielle.md ; docs/POINTS_OUVERTS.md OP-N231 ; CLAUDE.md ; liste des fichiers de `.github/workflows/`
- critère_violé: Cohérente
- description: Groupés : (1) la limitation de débit de l'API par route repose sur des compteurs en mémoire, « stockage partagé à décider avec le déploiement multi-instance » (pile logicielle) : avec plusieurs instances, la limite se multiplie (voir C-D06-004). (2) La liste des versions de la pile mélange « en place » et « cible » dans une seule colonne d'état sans date. (3) Les écarts de sécurité acceptés sont répartis entre POINTS_OUVERTS, les ADR et CLAUDE.md sans index.
- impact: Limite de débit contournable en production ; état de la pile difficile à lire.
- recommandation: Phase 3 : stockage partagé des compteurs décidé en D12 ; date de relevé de la pile ; index des écarts acceptés.
- question_liée: aucune
- statut: OUVERT
