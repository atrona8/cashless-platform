# D16 — Constats

Domaine : préparation des documents pour une IA de développement. Niveau : appliquer. Code non lu. Date : 19/12/2026. Sources : tailles et comptages des documents, `CLAUDE.md`, `PROMPTS-A-ENVOYER.md` (titres), `docs/SPECIFICATION.md` §0.

Points sains : `CLAUDE.md` est court et donne l'ordre des sources ; les missions suivent un gabarit.

### C-D16-001
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md (302 renvois à des ADR, 22 à des missions, 37 à des OP-N) ; docs/DECISIONS_ADR.md (389 ADR) ; PRD.md (environ 121 Ko) ; CLAUDE.md
- critère_violé: Lisible par une IA
- description: La SPEC en vigueur est saturée de renvois : 302 mentions d'ADR et 37 d'OP-N. Une IA doit ouvrir un ADR de 389 pour comprendre une règle, et plusieurs ADR se modifient entre eux. Aucun document ne donne l'état courant « à lire en premier » pour une tâche : la règle finale est éparpillée entre SPEC, ADR, schéma et contrat.
- impact: L'IA applique une règle remplacée, ou manque une exception qui se trouve dans un ADR plus récent.
- recommandation: Phase 3 : table des ADR remplacés ou modifiés, SPEC sans renvoi nécessaire à la compréhension (la règle y est écrite en entier), index « tâche → documents à lire ».
- question_liée: Q-D16-01
- statut: EN_ATTENTE_RÉPONSE

### C-D16-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.3 ; docs/DECISIONS_ADR.md ADR-305, ADR-307 ; CLAUDE.md « Sources normatives » ; C-D00-001 ; D-001
- critère_violé: Cohérente
- description: Ordre de priorité des sources : D-001 l'a tranché pour les ADR acceptés, mais SPEC 2.0 cible et SPEC en vigueur coexistent (`docs/SPECIFICATION-2.0-CIBLE.md`). Une IA peut lire la cible comme la norme. Le fichier cible porte « sans valeur normative » dans un ADR, pas en tête du fichier (à vérifier).
- impact: Une IA code selon la cible alors que le code et les tests suivent la SPEC en vigueur.
- recommandation: Mettre en tête de chaque document non normatif (cible, archives, revues) un bandeau « non normatif » et la date de péremption.
- question_liée: Q-D16-02
- statut: EN_ATTENTE_RÉPONSE

### C-D16-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.4, §16 ; packages/contracts ; CLAUDE.md « Erreurs répétées des agents »
- critère_violé: Complète
- description: Une IA qui modifiera le code plus tard a besoin de consignes qui ne sont pas dans la SPEC : ce qu'elle ne doit jamais toucher (fichiers `.sql` générés, `contract-baseline.json`), comment lancer les tests, quand demander au porteur. `CLAUDE.md` en porte une partie (8 641 octets), mais le prompt de mission type (`PROMPTS-A-ENVOYER.md`, 2 574 lignes) mêle consignes permanentes et missions closes.
- impact: Une IA lit 2 500 lignes de missions passées ; les consignes permanentes se perdent.
- recommandation: Séparer les consignes permanentes (gabarit de mission, interdits, commandes de test) des missions closes, archivées.
- question_liée: Q-D16-03
- statut: EN_ATTENTE_RÉPONSE

### C-D16-004
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/*.docx (12 fichiers) ; docs/spec-index.json ; PROMPTS-A-ENVOYER.md
- critère_violé: Lisible par une IA
- description: Groupés : (1) douze fichiers `.docx` dans `docs/` : format difficile à comparer et à relire par une IA, à côté d'un dépôt en Markdown. (2) `docs/spec-index.json` : statut et rôle non documentés dans les fichiers lus. (3) pas de glossaire unique lu (voir D02).
- impact: Contenu hors Markdown non pris en compte.
- recommandation: Phase 3 : dire si les `.docx` sont des archives ; documenter `spec-index.json`.
- question_liée: aucune
- statut: OUVERT
