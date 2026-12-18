# D07 — Constats

Domaine : UX et langues. Niveau : allégé. Code et écrans non lus. Date : 18/12/2026. L'audit UI/UX du back-office (`docs/audit-ui-ux/`) est clos par la mission AU ; il n'est pas refait ici.

### C-D07-001
- type: INCOHÉRENCE
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §1 (ligne 75), §5.2, §6.1 ; PRD.md §1, §2 ; docs/01-product-overview.md ; docs/03-context-diagram.md ; docs/comportement-utilisateurs.md ; ADR-302
- critère_violé: Cohérente
- description: La présentation du produit dit encore que le festivalier « récupère son solde à la fin ». C'est l'inverse de la règle en vigueur : aucun solde ne se rembourse, hors événement annulé (D-022). Aucun document n'exige de le dire au festivalier avant qu'il paie ; seul le guichet de retour affiche la perte, une fois l'argent dépensé.
- impact: Textes, écrans et messages écrits à partir d'une promesse fausse ; litiges et risque juridique (information du consommateur).
- recommandation: Corriger la présentation du produit, et exiger l'information avant chaque achat d'UV.
- question_liée: Q-D07-01
- statut: EN_ATTENTE_APPLICATION

### C-D07-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15 ; ADR-249 ; OP-N251 ; OP-N259
- critère_violé: Complète
- description: La SPEC n'a aucune exigence d'accessibilité. Le niveau WCAG 2.1 AA n'est écrit que pour l'app festivalier ; le back-office y est contrôlé par ses tests, l'app des terminaux n'a rien. Deux défauts du back-office attendent une décision (contraste, focus des dialogues).
- impact: Niveau différent selon l'application, non vérifiable à la recette.
- recommandation: Un niveau unique dans la SPEC.
- question_liée: Q-D07-02
- statut: EN_ATTENTE_APPLICATION

### C-D07-003
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md en-tête, §10.1, §15 (Langues) ; ADR-249 ; ADR-276 ; docs/i18n/glossaire.md
- critère_violé: Cohérente
- description: La SPEC demande deux langues. Les ADR-249 et 276 en décident cinq pour les deux applications mobiles, et le back-office en sert déjà cinq. Ces ADR font partie de ceux que l'ADR-307 laisse sans effet tant qu'ils ne sont pas reportés.
- impact: Une IA livre deux langues, ou traite cinq langues comme un écart.
- recommandation: Écrire cinq langues au §15 (français par défaut et en repli), avec la relecture native déjà exigée avant la production (OP-N298).
- question_liée: aucune
- statut: OUVERT

### C-D07-004
- type: ANGLE_MORT
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §8.5, §15 ; ADR-276 ; OP-N315
- critère_violé: Complète
- description: La langue des messages envoyés (SMS, WhatsApp, e-mail) n'est pas fixée quand la personne n'a pas choisi de langue ; les notifications du personnel partent en français seulement.
- impact: Message incompris, surtout pour un code à usage unique.
- recommandation: Langue de l'application au moment de la demande, sinon celle de l'événement, sinon le français.
- question_liée: aucune
- statut: OUVERT
