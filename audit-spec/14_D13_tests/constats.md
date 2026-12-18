# D13 — Constats

Domaine : tests. Niveau : appliquer. Code et tests non lus : constats tirés des documents. Date : 18/12/2026.

### C-D13-001
- type: INCOHÉRENCE
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.2, §0.3, §5.8, §16 (critères 1 et 3) ; docs/DECISIONS_ADR.md ADR-313 (précision E4) ; scenario_reference.json
- critère_violé: Cohérente
- description: Les tests exécutables ont le premier rang (§0.3), et le scénario de référence en est le cœur. Or il joue le modèle `LEGACY`, qu'aucun événement créé par l'API n'utilise plus. Le modèle `PLATFORM`, le seul en service, est prouvé par des scénarios à part, que la SPEC ne cite pas. Le scénario garde aussi l'ancien ordre de clôture.
- impact: La référence de plus haut rang donne tort au comportement voulu ; la recette peut passer sans prouver le modèle réel.
- recommandation: Réécrire le scénario en modèle `PLATFORM`.
- question_liée: Q-D14-01
- statut: EN_ATTENTE_APPLICATION

### C-D13-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §16
- critère_violé: Complète
- description: Huit critères d'acceptation, tous techniques. Rien sur la clôture d'un événement en modèle `PLATFORM`, le contrat négocié, le personnel, le back-office, les paiements réels, la restauration, la sécurité ou l'avis du juriste. Le critère 4 dépend d'applications non commencées, le critère 7 cite des bascules de la passerelle, reportée en V2.
- impact: V1 déclarée bonne sans ses parcours principaux.
- recommandation: Une liste de critères par parcours, chacun avec sa preuve, produite en D17 avec la liste « avant le premier événement réel ».
- question_liée: aucune
- statut: OUVERT

### C-D13-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §16 ; D-007 ; D-017 à D-039
- critère_violé: Traçable
- description: Aucune règle de la SPEC ne renvoie au test qui la prouve. Les décisions de l'audit demandent une vingtaine de tests nouveaux, notés dans les registres seulement.
- impact: Règle retirée ou affaiblie sans qu'un test tombe.
- recommandation: Le registre d'exigences (D-007) porte, pour chaque règle, le test qui échoue si elle est violée.
- question_liée: aucune
- statut: OUVERT

### C-D13-004
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §16 ; docs/sync_protocol.md §13 (points 4 et 5)
- critère_violé: Cohérente
- description: Les critères répètent des nombres d'assertions périmés (D-005). Deux tests minimaux du protocole ne valent qu'en V2.
- impact: Recette bloquée sur un critère sans objet.
- recommandation: Corriger à la phase 3 ; critères V2 à part.
- question_liée: aucune
- statut: OUVERT
