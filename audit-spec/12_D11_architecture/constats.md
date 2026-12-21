# D11 — Constats

Domaine : architecture. Niveau : allégé. Code non lu ; liste des dossiers du dépôt vérifiée. Date : 18/12/2026.

### C-D11-001
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2.1 ; PROMPTS-A-ENVOYER.md (missions 10, 11, 12) ; dépôt (`apps/`, `packages/`)
- critère_violé: Cohérente
- description: La SPEC impose un dépôt unique avec les deux applications mobiles Flutter. Elles n'y sont pas : elles sont confiées à une équipe cliente depuis le 29/10/2026. Aucun document ne dit où est leur code, quelle version du contrat elles suivent, ni où elles en sont.
- impact: Impossible de dire si la V1 est complète, ni de vérifier les règles qui ne vivent que dans le terminal : hors ligne, NFC, perte affichée au guichet.
- recommandation: Écrire où vit chaque application, qui la tient, la version du contrat suivie, et les règles à prouver à la recette.
- question_liée: Q-D11-01
- statut: EN_ATTENTE_APPLICATION

### C-D11-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2 ; README.md (11 commandes de démarrage) ; docs/04-architecture-diagram.md ; OP-N45
- critère_violé: Complète
- description: L'API est découpée en une dizaine de processus aux droits séparés. La SPEC n'en donne pas la liste. L'aiguillage des requêtes vers le bon processus n'est décrit nulle part et bloque la production (OP-N45).
- impact: Déploiement incomplet : un processus oublié arrête les snapshots, les notifications ou la maintenance, sans erreur visible.
- recommandation: Un tableau processus, rôle de base, routes, secrets, fréquence, et un schéma de déploiement.
- question_liée: aucune
- statut: OUVERT

### C-D11-003
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2.1 ; docs/04-architecture-diagram.md
- critère_violé: Cohérente
- description: La SPEC nomme `/apps/backoffice`, le dépôt `apps/back-office` ; `packages/shared-rules` n'est pas cité. docs/04 empile des compléments datés en tête, comme docs/09.
- impact: Lecture confuse.
- recommandation: Corriger à la phase 3 ; l'historique va dans le journal de docs/06.
- question_liée: aucune
- statut: OUVERT
