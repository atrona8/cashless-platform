# D08 — Constats

Domaine : exigences non fonctionnelles. Niveau : appliquer. Code non lu. Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§2.2, §9.8, §12.2, §15, §16, §17), `docs/sync_protocol.md` (§4.1, §5.2, §10), `docs/DECISIONS_ADR.md` (ADR-45, 46, 60, 65), `docs/POINTS_OUVERTS.md` (OP-N11, OP-N12, OP-N13). Les chiffres tirés d'un calcul (C-D08-003, C-D08-005) sont des estimations de l'audit à partir de la SPEC, pas des mesures.

Points sains : la latence est découpée en trois tranches mesurables (ADR-60) ; le test de charge exige deux fois la cible ; le délai de bascule hors ligne (3 s) est cohérent avec la latence de bout en bout (p99 2 s) ; les valeurs de fonctionnement des terminaux ont des défauts et des bornes (§9.8).

### C-D08-001
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2.2 règle 6, §15 (« Sauvegardes »), §16 ; docs/DECISIONS_ADR.md ADR-65, ADR-46
- critère_violé: Complète
- description: Aucun objectif de perte de données ni de durée de reprise après sinistre (RPO, RTO) n'est écrit. §15 dit seulement : sauvegardes chiffrées, copiées dans une seconde région, restauration testée. Ni fréquence, ni durée de conservation des sauvegardes, ni cadence du test de restauration, ni durée de reprise visée pendant un événement `LIVE`. ADR-65 laisse « à fixer » la seconde région et le compte AWS distinct des copies de scellement. Le journal est la source de vérité de l'argent du festivalier.
- impact: Une IA configure la sauvegarde avec ses valeurs par défaut ; le jour d'un incident en plein festival, personne ne sait combien de minutes de ventes peuvent être perdues ni en combien de temps il faut repartir.
- recommandation: Écrire un RPO et un RTO pour les événements `LIVE` et pour le reste du temps, la fréquence et la conservation des sauvegardes, la cadence du test de restauration, et la seconde région.
- question_liée: Q-D08-01
- statut: EN_ATTENTE_RÉPONSE

### C-D08-002
- type: NON_VÉRIFIABLE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (« Disponibilité », « Observabilité »), §12.2
- critère_violé: Vérifiable
- description: « L'API centrale DEVRAIT viser 99,9 % pendant les événements `LIVE` » : pas de fenêtre de mesure (événement, mois), pas de définition d'« indisponible » (erreurs, délai, périmètre), pas d'exclusion de maintenance. Sur un mois, 99,9 % laisse environ 43 minutes ; sur un événement de trois jours, environ 4 minutes. La formule « DEVRAIT viser » n'est pas une exigence, et rien n'est dit sur le guichet (recharge en espèces) et le paiement par QR, qui s'arrêtent avec l'API (§15). Les alertes du §12.2 n'ont ni destinataire ni délai de réaction.
- impact: L'objectif ne peut ni être testé ni servir de critère de recette ; chacun le lit à sa façon.
- recommandation: Définir la fenêtre (par événement `LIVE`), ce qui compte comme indisponible, les exclusions, l'interdiction de déployer pendant un événement `LIVE`, et un délai de réaction aux alertes (à finir en D12).
- question_liée: Q-D08-02
- statut: EN_ATTENTE_RÉPONSE

### C-D08-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §15 (« Charge »), §16 critère 6 ; docs/DECISIONS_ADR.md ADR-45 ; docs/sync_protocol.md §4.1, §9.8
- critère_violé: Complète
- description: La cible de charge ne couvre que les ventes (50 par seconde sur le site, 200 terminaux). Rien sur les pointes qui suivent une coupure : 200 terminaux qui renvoient leurs lots (500 opérations ou 1 Mio chacun) et rechargent leur snapshot (environ 6 Mo pour 50 000 bracelets) en même temps, alors que le serveur produit un snapshot par minute (§9.8). Rien non plus sur la pointe de recharges au guichet à l'ouverture. Le test de coupure du critère 6 porte sur 10 terminaux seulement. Le serveur doit pourtant tenir le test de charge « serveur seul » p95 ≤ 200 ms pendant ce rattrapage, ce que la SPEC ne dit pas.
- impact: La première vraie coupure fait tomber le serveur au moment où les terminaux reviennent, c'est-à-dire quand le festival en a le plus besoin.
- recommandation: Ajouter au test de charge un profil de reconnexion massive (200 terminaux après 30 minutes de coupure), un profil de snapshots et un profil de recharges, avec des seuils chiffrés.
- question_liée: Q-D08-03
- statut: EN_ATTENTE_RÉPONSE

### C-D08-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (aucune ligne « Compatibilité »), §8.2 ; docs/sync_protocol.md §10 ; docs/DECISIONS_ADR.md ADR-290, ADR-39
- critère_violé: Complète
- description: §15 n'a aucune ligne sur la compatibilité ni sur les ressources du terminal : versions minimales d'Android et d'iOS, téléphones admis (la liste des modèles NFC est « toléré ou non testé » sans seuil d'exclusion), taille du stockage local, capacité du journal (« plein à 80 % » et « 95 % » de quoi ?), consommation de batterie sur une journée d'événement, durée maximale hors ligne que le journal doit tenir. La sécurité du terminal (§10 de `sync_protocol.md`) parle d'Android Keystore ; ADR-290 demande des apps Flutter sur iOS et Android. L'exigence de version minimale de l'application (D-029) n'a aucune version à comparer.
- impact: Une IA choisit une version d'Android au hasard ; un téléphone entré en service ne tient pas une soirée ; le journal est dimensionné sans chiffre.
- recommandation: Une ligne « Compatibilité et ressources » dans §15 : versions minimales de chaque plateforme, taille du journal en nombre d'opérations pour une durée hors ligne cible, batterie.
- question_liée: Q-D08-04
- statut: EN_ATTENTE_RÉPONSE

### C-D08-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §15 (« Volumétrie »), §5.1 ; docs/DECISIONS_ADR.md ADR-45
- critère_violé: Non ambiguë
- description: « `posting` DEVRAIT être partitionné par grand livre ou par mois au-delà de quelques millions de lignes » : ni seuil, ni choix entre les deux clés. À la cible (50 ventes par seconde, au moins deux lignes par transaction), une seule soirée de six heures dépasse deux millions de lignes (calcul de l'audit à partir du §15). La condition « au-delà de quelques millions » est donc remplie dès le premier grand événement, et changer de partition plus tard exige une migration d'un journal en ajout seul.
- impact: Une IA ne partitionne pas (« DEVRAIT »), et la migration sur des données de production devient risquée.
- recommandation: Trancher le partitionnement avant la mission de schéma de la revue v3 : clé, seuil, ou exigence sans condition.
- question_liée: Q-D08-05
- statut: EN_ATTENTE_RÉPONSE

### C-D08-006
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 (« Latence », « Lecture NFC »), §16 ; docs/DECISIONS_ADR.md ADR-60 ; docs/POINTS_OUVERTS.md OP-N11
- critère_violé: Vérifiable
- description: §15 fixe cinq exigences : latence de bout en bout (p95 1,2 s), niveaux de lecture NFC par modèle, disponibilité, restauration testée, reconnexion. §16 n'en reprend que la charge « serveur seul » (critère 5) et la coupure de 10 terminaux (critère 6). Pas de critère d'acceptation pour : latence de bout en bout (la SPEC dit qu'elle sera confirmée par une mesure depuis Dakar, OP-N11, sans la rendre obligatoire), niveaux NFC, restauration, disponibilité. Les mesures du terrain dépendent d'une région qui n'est que provisoire (ADR-65).
- impact: La V1 peut être déclarée acceptée sans que la latence ressentie au stand, la lecture NFC ni la reprise après sinistre aient été mesurées.
- recommandation: Ajouter à §16 un critère par exigence de §15, avec la méthode de mesure et le seuil, et une condition de sortie pour la région (OP-N11).
- question_liée: Q-D08-06
- statut: EN_ATTENTE_RÉPONSE

### C-D08-007
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 ; docs/DECISIONS_ADR.md ADR-45 ; docs/POINTS_OUVERTS.md OP-N11
- critère_violé: Non ambiguë
- description: Groupés : (1) ADR-45 laisse « à confirmer par le porteur » la taille du plus grand événement visé ; la cible (5 000 à 30 000 personnes, 200 terminaux) en dépend (Q-D08-07). (2) La ligne « Lecture NFC » mêle exigence, mise en œuvre (mission 11b) et liste de modèles dans une seule cellule de tableau, illisible pour une IA. (3) Les lignes de §15 n'ont ni identifiant ni lien vers le test qui les vérifie. (4) La ligne « Langues » de §15 est traitée en D07. (5) Rien sur la maintenabilité, l'accessibilité en tant qu'exigence non fonctionnelle (D07) et la portabilité.
- impact: Pas de critère de complétude de la section.
- recommandation: Phase 3 : identifiants (`NFR-001`…), une exigence par ligne, lien vers le critère de §16.
- question_liée: Q-D08-07
- statut: EN_ATTENTE_RÉPONSE
