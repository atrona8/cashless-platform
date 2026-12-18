# D14 — Constats

Domaine : migration. Niveau : appliquer. Code et tests non lus : constats tirés des documents. Date : 18/12/2026.

### C-D14-001
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.4, §5.3, §11.4, §12.1 ; docs/DECISIONS_ADR.md ADR-309, ADR-313 ; docs/POINTS_OUVERTS.md OP-N224
- critère_violé: Cohérente
- description: Le code et la SPEC portent deux modèles d'argent. `LEGACY` ne sert qu'aux événements d'avant la migration 0106. Aucun événement réel n'a jamais eu lieu : il n'y a pas de donnée à reprendre.
- impact: Chaque règle d'argent s'écrit et se teste deux fois, pour rien ; source d'erreurs.
- recommandation: Retirer `LEGACY` et repartir d'une base neuve avant la production.
- question_liée: Q-D14-01
- statut: EN_ATTENTE_APPLICATION

### C-D14-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: PROMPTS-A-ENVOYER.md (missions C, D, F, G, H, I) ; D-003 ; ADR-307
- critère_violé: Cohérente
- description: La SPEC 2.0 est abandonnée (D-003), mais ses missions restantes sont toujours au programme : C planifiée, D, F, G, H et I non commencées. Elles contiennent des règles encore utiles : caution, versements, rappels de clôture, contestation tardive, serveur de l'app.
- impact: Missions lancées sur une cible abandonnée, ou règles utiles perdues.
- recommandation: Trier règle par règle, avec les ADR-243 à 306 (D17).
- question_liée: Q-D14-02
- statut: EN_ATTENTE_APPLICATION

### C-D14-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.3 ; ADR-384, ADR-386 ; D-025
- critère_violé: Complète
- description: La revue v3 donne un contrat à chaque événement. Aujourd'hui, plusieurs événements partagent le même contrat. La reprise dit seulement que les contrats existants passent `ACCEPTED`.
- impact: Migration impossible à écrire sans choix.
- recommandation: Règle proposée, sans question : copier le contrat en vigueur pour chaque événement non clos. Sans objet si la base repart à neuf ; utile à la démo.
- question_liée: aucune
- statut: OUVERT
