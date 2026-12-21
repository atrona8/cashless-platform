# D08 — Questions

### Q-D08-01
- question: Quels objectifs de perte de données (RPO) et de reprise (RTO) pour le grand livre ? (C-D08-001)
- options: A. RPO 5 minutes au plus, RTO 1 heure au plus pendant un événement `LIVE` ; restauration testée avant chaque événement | B. RPO 15 minutes, RTO 4 heures ; restauration testée chaque trimestre | C. Valeurs à fixer avec l'hébergeur avant la mission de déploiement (point ouvert) | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-001
- statut: EN_ATTENTE

### Q-D08-02
- question: Comment mesurer la disponibilité ? (C-D08-002)
- options: A. 99,9 % par événement `LIVE`, indisponible = plus de 5 % de requêtes en erreur 5xx ou paiements plus lents que 3 s pendant 1 minute ; aucun déploiement pendant un événement `LIVE` | B. 99,9 % par mois, mêmes définitions, sans règle de déploiement | C. Garder « DEVRAIT viser » sans définition | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-002
- statut: EN_ATTENTE

### Q-D08-03
- question: Ajoute-t-on des profils de charge au-delà des ventes ? (C-D08-003)
- options: A. Oui : reconnexion massive de 200 terminaux après 30 minutes de coupure, rafale de snapshots, pointe de recharges au guichet ; seuils fixés en D13 | B. Seulement la reconnexion massive | C. Non, ventes seules | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-003
- statut: EN_ATTENTE

### Q-D08-04
- question: Quelles versions minimales et quelles ressources pour les terminaux ? (C-D08-004)
- options: A. Je les relève dans les fichiers de configuration des apps (manifestes et fichiers de version, lecture seule de ces seuls fichiers) puis je vous les soumets | B. Je vous les donne moi-même (versions d'Android et d'iOS, mémoire, autonomie hors ligne visée) | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-004
- statut: EN_ATTENTE

### Q-D08-05
- question: Le partitionnement de `posting` devient-il une exigence de la V1 ? (C-D08-005)
- options: A. Oui, sans condition, avant la mission de schéma de la revue v3 ; clé à choisir par l'équipe technique | B. Non : garder « DEVRAIT » mais fixer un seuil chiffré (par exemple 5 millions de lignes) | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-005
- statut: EN_ATTENTE

### Q-D08-06
- question: Ajoute-t-on à §16 les critères qui manquent ? (C-D08-006)
- options: A. Oui : latence de bout en bout mesurée depuis Dakar sur les trois opérateurs, niveaux NFC par modèle, restauration chronométrée, disponibilité mesurée sur un pilote ; la région n'est confirmée qu'après ces mesures | B. Seulement la restauration et la latence | C. Non | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-006
- statut: EN_ATTENTE

### Q-D08-07
- question: Quelle est la taille du plus grand événement visé en V1 ? (ADR-45, C-D08-007)
- options: A. 30 000 festivaliers et 200 terminaux, comme dans ADR-45 | B. Plus grand (indiquez le nombre de festivaliers, de terminaux et de bracelets) | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D08-007
- statut: EN_ATTENTE
