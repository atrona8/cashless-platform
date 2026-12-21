# D14 — Constats

Domaine : évolution, migration, compatibilité. Niveau : appliquer. Code non lu. Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§0, §13.5, §14), `docs/DECISIONS_ADR.md` (ADR-307 et décisions de contraintes `NOT VALID`), `docs/POINTS_OUVERTS.md` (§7), `docs/sync_protocol.md` (début).

Points sains : les décisions sur les retraits du contrat sont tracées (ADR-307) ; les contraintes sont posées `NOT VALID` pour garder les lignes passées lisibles ; les changements de contrat sont regroupés en une seule version (D-030).

### C-D14-001
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.2, §14 ; docs/DECISIONS_ADR.md ADR-307 (retraits du contrat) ; D-030 ; liste des migrations (123, noms seulement)
- critère_violé: Complète
- description: La SPEC ne fixe pas de règle de migration : ordre, compatibilité avec la version précédente de l'API, retour arrière, essai sur une copie. Les ADR citent des contraintes posées `NOT VALID` pour laisser lisibles les lignes passées, ce qui est une bonne pratique mais n'est écrit nulle part comme règle générale. La revue v3 (ADR-383 à 393) prévoit une migration du schéma et des changements de contrat en une seule version (D-030).
- impact: Une IA écrit une migration qui supprime ou resserre une colonne ; les lignes déjà posées ou une app encore en circulation cassent.
- recommandation: Ajouter à §14 une règle de migration : changement en deux temps (ajouter puis retirer), contraintes `NOT VALID` puis validation, essai sur copie, retour arrière écrit ou raison de son impossibilité.
- question_liée: Q-D14-01
- statut: EN_ATTENTE_RÉPONSE

### C-D14-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/sync_protocol.md §3, §5 (journal local, snapshot signé) ; docs/DECISIONS_ADR.md ADR-307 ; D-030 (une seule version annoncée aux équipes clientes)
- critère_violé: Complète
- description: Aucune règle ne dit ce qui arrive quand le serveur change de version alors que des terminaux ont un journal local et un snapshot signé d'une ancienne version : version minimale du protocole, refus ou lecture des anciens lots, mise à jour forcée de l'app, durée de support des anciennes versions, comportement d'un terminal hors ligne pendant un événement. `sync_protocol.md` porte un numéro de version mais pas de politique de compatibilité (hypothèse : à vérifier dans le fichier, lu en partie).
- impact: Une mise à jour du serveur rend illisibles les ventes hors ligne d'un terminal resté sur l'ancienne version : argent non synchronisé.
- recommandation: Écrire dans `sync_protocol.md` la politique : versions acceptées, fenêtre de support, gel des changements pendant un événement `LIVE`, comportement en cas de version inconnue.
- question_liée: Q-D14-02
- statut: EN_ATTENTE_RÉPONSE

### C-D14-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5 (anonymisation) ; docs/DECISIONS_ADR.md ADR-302, ADR-309, D-022 ; D-013
- critère_violé: Complète
- description: Plusieurs décisions du porteur changent le sens de données existantes (retrait des remboursements de solde, remboursement des UV d'un événement annulé, anomalies historiques `CASH_TOPUP_OVER_LIMIT` encore ouvertes, OP-N224). Rien ne dit si la production contient déjà des données réelles ou si seules des données de démonstration existent. Sans cette information, on ne sait pas si une reprise de données est à écrire.
- impact: Une IA écrit une reprise de données inutile, ou n'en écrit pas alors que des lignes réelles existent.
- recommandation: Établir l'état des données : démonstration seule, ou pilote avec lignes réelles. Si démonstration seule, le dire dans §14 et supprimer les contraintes de reprise.
- question_liée: Q-D14-03
- statut: EN_ATTENTE_RÉPONSE

### C-D14-004
- type: ANGLE_MORT
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.4, §16 ; docs/POINTS_OUVERTS.md §7 (actions 1 à 11)
- critère_violé: Complète
- description: Groupés : (1) pas de politique de dépréciation d'une route ou d'un champ du contrat. (2) pas de politique de montée des dépendances (Node, PostgreSQL 17, Flutter, Keycloak). (3) pas de plan de fin de vie d'une version d'app. (4) §7 des points ouverts liste onze actions du porteur sans rattachement à une date de mise en production.
- impact: Retards de mise en production non visibles ; dépendances qui vieillissent.
- recommandation: Phase 3 : trois paragraphes courts dans §14 ; rattacher les actions de §7 à un jalon.
- question_liée: aucune
- statut: OUVERT
