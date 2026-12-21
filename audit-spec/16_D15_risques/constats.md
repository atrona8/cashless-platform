# D15 — Constats

Domaine : risques, hypothèses, dépendances. Niveau : allégé. Code non lu. Date : 19/12/2026. Sources lues : `docs/POINTS_OUVERTS.md` (§7, OP-N11, N231, N315, N324 à N329), `CLAUDE.md`.

Points sains : les écarts de sécurité acceptés sont consignés avec ADR et OP ; les actions préalables à la production sont listées avec responsable et échéance.

### C-D15-001
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md §7 (actions 1 à 11, échéances « avant le code de l'app terminal », « avant le premier événement pilote »)
- critère_violé: Complète
- description: Les actions préalables à la production sont dans les points ouverts : test de la puce sur de vrais bracelets, mesure sur téléphones, avis du juriste, avis de l'expert-comptable, test d'intrusion, devis SMS et WhatsApp, comptes de paiement. Il n'y a pas de registre des risques : probabilité, impact, propriétaire, réponse, date de revue. Les hypothèses (taille du plus grand événement, réseau, téléphones) sont dispersées.
- impact: Le premier événement réel bute sur une action que personne ne suit (avis du juriste absent, puce non validée).
- recommandation: Créer un registre des risques et hypothèses (`docs/RISQUES.md`), repris des actions de §7, avec propriétaire et jalon.
- question_liée: Q-D15-01
- statut: EN_ATTENTE_RÉPONSE

### C-D15-002
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md OP-N324, OP-N326 (clés des photos hors KMS), OP-N329 (cinq routes hors garde RISK-2), OP-N231 (Keycloak de démonstration) ; CLAUDE.md « Écarts qui affaiblissent la sécurité »
- critère_violé: Cohérente
- description: Des écarts de sécurité acceptés par le porteur (clés des photos non sous KMS, routes du personnel hors garde RISK-2, Keycloak en mode développement) restent ouverts sans date limite ni condition de mise en production. Ils sont acceptés « pour la démonstration » mais rien ne les fait devenir bloquants avant un événement réel.
- impact: Un écart accepté pour la démonstration part en production par oubli.
- recommandation: Donner à chaque écart accepté une échéance et le classer « bloquant avant événement réel » ou non ; le porteur décide (règle du 13/10/2026).
- question_liée: Q-D15-02
- statut: EN_ATTENTE_RÉPONSE

### C-D15-003
- type: RISQUE
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/POINTS_OUVERTS.md OP-N11 (région AWS), OP-N327, OP-N328 ; docs/SERVICES-EXTERNES.md (non lu : permission demandée)
- critère_violé: Complète
- description: Dépendances externes sans plan de repli décrit : fournisseurs SMS et WhatsApp (OP-N315), prestataires de paiement (Wave, Orange Money, PayDunya, Stripe), fournisseur de bracelets, région AWS provisoire. Que devient une vente en cas de panne d'un prestataire de paiement pendant un événement ? Le contenu de `docs/SERVICES-EXTERNES.md` n'a pas été lu.
- impact: Une panne d'un seul fournisseur arrête des recharges sans consigne pour le guichet.
- recommandation: Après lecture autorisée de `SERVICES-EXTERNES.md` : tableau fournisseur, rôle, repli, contact, échéance de décision.
- question_liée: Q-D15-03
- statut: EN_ATTENTE_RÉPONSE

### C-D15-004
- type: RISQUE
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md §7 ; D-006 (revue v3)
- critère_violé: Cohérente
- description: Groupés : (1) la revue v3 et les décisions de l'audit créent une charge de missions à ordonnancer ; aucun ordre n'est fixé. (2) La dépendance au juriste est transverse (D04, D10, OP-N325, OP-N327) sans propriétaire unique.
- impact: Retard en chaîne sur le chemin critique.
- recommandation: Phase 3 : ordre des missions dans `PROMPTS-A-ENVOYER.md` ; dossier unique pour le juriste (Q-D10-08).
- question_liée: aucune
- statut: OUVERT
