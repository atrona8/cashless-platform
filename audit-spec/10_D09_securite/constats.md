# D09 — Constats

Domaine : sécurité. Niveau : appliquer. Code non lu, hors fichiers cités par les alertes GitHub. Date : 18/12/2026. Sources comparées : SPEC §13, 328 points ouverts, ADR, réglages de sécurité du dépôt, `npm audit`. Points sains : isolement par prestataire, séparation des clés, journal d'audit et refus des faux en production sont écrits et testables.

### C-D09-001
- type: ANGLE_MORT
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: PROMPTS-A-ENVOYER.md (aucune section) ; docs/POINTS_OUVERTS.md OP-N271, N278, N321 à N324, N326 ; PRD.md §2
- critère_violé: Traçable
- description: Une « mission d'hébergement » est citée 40 fois comme celle qui lèvera des dettes de sécurité : clés tenues par le KMS, droits IAM, coffre, compte de service Keycloak, anti-SSRF. Elle n'a ni fiche, ni périmètre, ni date.
- impact: Des écarts acceptés « en attendant » n'ont pas de fin. Plusieurs bloquent la production.
- recommandation: Écrire la mission, avec la liste des dettes qu'elle lève et leur test de levée.
- question_liée: Q-D09-01
- statut: EN_ATTENTE_APPLICATION

### C-D09-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.3, §13 ; tools/keycloak/realm-cashless.json ; PRD.md (Mon compte)
- critère_violé: Complète
- description: Aucun texte n'exige une double authentification des administrateurs, et le royaume de démonstration n'en configure pas. Un mot de passe suffit pour un `PLATFORM_ADMIN`, qui voit tous les prestataires. La réauthentification récente redemande le même mot de passe.
- impact: Un mot de passe volé ouvre la plateforme. Les actions à deux personnes réduisent l'effet, sans protéger les lectures ni les réglages à une personne.
- recommandation: Second facteur obligatoire pour les rôles d'administration.
- question_liée: Q-D09-02
- statut: EN_ATTENTE_APPLICATION

### C-D09-003
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.6 ; ADR-44 ; docs/POINTS_OUVERTS.md §7 (action 6)
- critère_violé: Vérifiable
- description: La revue de conception par un auditeur externe était à faire « maintenant » le 30/09/2026. Aucun document ne dit qu'elle a eu lieu ou qu'un auditeur est choisi. Depuis, la passerelle, les paiements, les bracelets et la connexion du personnel ont été codés.
- impact: Défaut de conception découvert après le code, au prix fort.
- recommandation: Lancer la revue sur les documents, une fois l'audit et la phase 3 finis, avant la mission v3.
- question_liée: Q-D09-03
- statut: OUVERT

### C-D09-004
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.6 ; ADR-44 ; OP-N37 ; réglages GitHub du dépôt
- critère_violé: Cohérente
- description: Les contrôles automatiques de sécurité sont reportés depuis septembre. Le dépôt est public : la détection des secrets est active, mais les alertes de dépendances sont désactivées et la CI n'en contrôle aucune. Contrôle fait le 18/12/2026 : 0 vulnérabilité connue en production, 25 modérées dans les outils de développement.
- impact: Une faille publiée dans une dépendance passe inaperçue.
- recommandation: Alertes de dépendances activées, et une étape de CI qui échoue sur une faille élevée ou critique en production.
- question_liée: Q-D09-04
- statut: EN_ATTENTE_APPLICATION

### C-D09-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13
- critère_violé: Complète
- description: Aucune procédure d'incident : qui coupe un prestataire, un terminal ou une clé, qui prévient, dans quel délai, quoi garder comme preuve. Le délai légal de déclaration d'une fuite de données n'est pas mentionné.
- impact: Réaction improvisée pendant un événement.
- recommandation: Une fiche d'une page par type d'incident, avec D12 ; délai légal à demander au juriste (D10).
- question_liée: aucune
- statut: OUVERT

### C-D09-006
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md (tableau)
- critère_violé: Traçable
- description: 61 points sont marqués « bloque la production » et non levés, dont 12 pour la passerelle V2, reportée, et 10 de la revue v3, presque tous tranchés par l'audit. Aucune liste ne dit ce qui reste vraiment avant le premier événement réel.
- impact: Feu vert donné sur une liste fausse, ou jamais donné.
- recommandation: Une liste unique « avant le premier événement réel », produite en D17 depuis le tableau.
- question_liée: aucune
- statut: OUVERT

### C-D09-007
- type: RISQUE
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md ; dépôt GitHub public
- critère_violé: —
- description: Le dépôt est public par choix du porteur (18/12/2026). Il contient la liste détaillée des écarts de sécurité ouverts et le nom des fichiers concernés.
- impact: Aide un attaquant dès qu'un service réel est en ligne.
- recommandation: À revoir avant la mise en production : dépôt privé, ou points de sécurité ouverts gardés ailleurs.
- question_liée: aucune
- statut: OUVERT

### C-D09-008
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: INFO
- confiance: FAIT
- localisation: apps/api/test (2 fichiers) ; alertes GitHub 1 et 2
- critère_violé: —
- description: Les deux alertes de secrets de GitHub sont de fausses alertes : une valeur inventée pour un test, déjà classée, et la clé d'exemple publique de la documentation Stripe, encore ouverte.
- impact: Une vraie alerte se perdrait au milieu.
- recommandation: Classer l'alerte 2 « utilisée dans un test ».
- question_liée: aucune
- statut: OUVERT
