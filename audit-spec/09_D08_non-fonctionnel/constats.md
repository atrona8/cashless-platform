# D08 — Constats

Domaine : exigences non fonctionnelles. Niveau : appliquer. Code non lu, aucune mesure faite. Date : 18/12/2026. Sources comparées : SPEC §12.2, §15, §16, ADR-33, 45, 60, 65, points ouverts de performance. Points sains : charge par événement et latence sont chiffrées, découpées et testables.

### C-D08-001
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (Sauvegardes, Disponibilité) ; ADR-33, ADR-65 ; C-D05-006
- critère_violé: Vérifiable
- description: Ni la perte de données admise ni le délai de reprise après une panne grave ne sont chiffrés. La disponibilité de 99,9 % est un souhait (« DEVRAIT »), limité aux événements `LIVE`.
- impact: Aucune architecture ni aucun essai de restauration ne peut être jugé ; des ventes payées peuvent disparaître.
- recommandation: Deux chiffres pendant `LIVE`, et un essai de restauration avant le premier événement réel.
- question_liée: Q-D08-01
- statut: EN_ATTENTE_APPLICATION

### C-D08-002
- type: AMBIGUÏTÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (Charge) ; ADR-45
- critère_violé: Vérifiable
- description: La charge est fixée pour un seul événement : 200 terminaux, 50 ventes par seconde. La plateforme est unique pour tous les prestataires, mais le nombre d'événements simultanés n'est écrit nulle part. L'ADR-45 demande une nouvelle mesure dans ce cas.
- impact: Deux festivals le même week-end dépassent la charge prouvée.
- recommandation: Fixer le nombre d'événements simultanés de la V1 et l'inclure dans le test de charge.
- question_liée: Q-D08-02
- statut: EN_ATTENTE_APPLICATION

### C-D08-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §10, §15 ; C-D06-004
- critère_violé: Vérifiable
- description: La limite de débit générale proposée en D06 n'a pas de valeur. Le plus gros besoin légitime connu est celui d'un terminal en vente et d'un back-office qui se rafraîchit toutes les cinq secondes.
- impact: Limite trop basse : ventes refusées ; trop haute : inutile.
- recommandation: Partir de 300 requêtes par minute et par personne, 600 par terminal, jamais de limite sur les lots hors ligne ; valeurs réglables, à confirmer au test de charge.
- question_liée: aucune
- statut: OUVERT

### C-D08-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (Observabilité), §12.2
- critère_violé: Complète
- description: Les alertes sont exigées, mais sans seuil, sans destinataire ni délai de réponse. Rien ne dit qui est prévenu pendant un événement.
- impact: Alerte émise et vue par personne.
- recommandation: Un tableau alerte, seuil, destinataire, délai ; à traiter avec D12.
- question_liée: aucune
- statut: OUVERT

### C-D08-005
- type: RISQUE
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15, §16 ; OP-N11, OP-N61, OP-N66, OP-N80, OP-N193, OP-N195, OP-N205
- critère_violé: Vérifiable
- description: Beaucoup de mesures de performance sont renvoyées à la recette (mission 13) : latence depuis Dakar, lots de 5 000 bracelets, plusieurs instances, recherches. Elles sont éparses dans les points ouverts.
- impact: Découverte tardive d'un problème d'architecture.
- recommandation: Une liste unique des mesures pour la mission 13 ; faire la mesure de latence depuis Dakar dès maintenant, car elle peut changer la région.
- question_liée: aucune
- statut: OUVERT

### C-D08-006
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (Lecture NFC, Volumétrie)
- critère_violé: Atomique
- description: La ligne « Lecture NFC » mêle une exigence, sa mise en œuvre et le détail d'une mission. Le partitionnement se déclenche à « quelques millions de lignes », sans chiffre.
- impact: Exigence difficile à citer et à tester.
- recommandation: Séparer exigence et réalisation ; fixer un seuil.
- question_liée: aucune
- statut: OUVERT
