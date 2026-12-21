# D16 — Constats

Domaine : préparation pour une IA. Niveau : appliquer. Code non lu. Date : 18/12/2026.

### C-D16-001
- type: NON_LISIBLE_PAR_IA
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/DECISIONS_ADR.md (844 Ko) ; docs/POINTS_OUVERTS.md (567 Ko) ; docs/SPECIFICATION.md (205 Ko) ; openapi.yaml (1011 Ko) ; docs/06 (248 Ko)
- critère_violé: Atomique
- description: Aucun des documents de référence ne se lit en une fois. Une IA travaille donc par recherche de mots, et rate ce qui est écrit autrement. Cet audit l'a subi : un ADR manqué en D01 a fait reposer une question.
- impact: Règles manquées, questions déjà tranchées reposées, code contraire à une décision.
- recommandation: Découper : ADR par plage de 50, points ouverts limités à ce qui est ouvert, SPEC par domaine, avec un index court.
- question_liée: aucune
- statut: OUVERT

### C-D16-002
- type: NON_LISIBLE_PAR_IA
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md ; docs/01 à 09 ; PROMPTS-A-ENVOYER.md
- critère_violé: Atomique
- description: Les documents mêlent règle en vigueur, historique et détail de mission. Une même règle y est souvent écrite trois fois, dans des états différents.
- impact: L'IA suit la version la plus proche, pas la bonne.
- recommandation: Une règle, un endroit. L'historique va dans les ADR et dans docs/06.
- question_liée: aucune
- statut: OUVERT

### C-D16-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: D-007 ; C-D00-007 ; C-D13-003
- critère_violé: Traçable
- description: Il manque la carte qui relie règle, module et test. Le code n'ayant pas été lu, l'audit ne peut pas la produire.
- impact: Chaque mission refait l'enquête.
- recommandation: La construire avec le registre d'exigences, domaine par domaine, en commençant par l'argent.
- question_liée: aucune
- statut: OUVERT

### C-D16-004
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: CLAUDE.md
- critère_violé: Atomique
- description: Les consignes à l'IA sont claires, mais cinq des neuf lignes du tableau des erreurs répétées portent sur des outils du poste ou sur des missions closes.
- impact: Consignes importantes noyées.
- recommandation: Garder les règles durables ; déplacer le reste.
- question_liée: aucune
- statut: OUVERT
