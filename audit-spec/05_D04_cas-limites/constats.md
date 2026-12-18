# D04 — Constats

Domaine : cas limites. Niveau : appliquer. Code non lu. Date : 18/12/2026. Sources comparées : `sync_protocol.md` §11 (40 cas), SPEC §4, §7, §9, §12, ADR, points ouverts, suites de D-017, D-020 et D-021.

### C-D04-001
- type: ANGLE_MORT
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §12.1 (statuts), §6.5 règle 3, §8.5 ; docs/sync_protocol.md §11 ; ADR-302
- critère_violé: Complète
- description: Aucun document ne décrit un événement annulé. Il n'y a pas de statut pour cela, et un événement `LIVE` ne peut qu'aller vers la clôture : les UV achetées passent alors en casse, car aucun solde ne se rembourse.
- impact: Des festivaliers perdent leur argent pour un événement qui n'a pas eu lieu, au profit de l'organisateur ou du prestataire. Risque juridique et de réputation.
- recommandation: Décider du sort de l'argent avant le premier événement réel, et le faire relire par le juriste (D10).
- question_liée: Q-D04-01
- statut: EN_ATTENTE_APPLICATION

### C-D04-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.3 (identité figée à la publication), §4.2 (`sync_deadline_hours`), §12.1
- critère_violé: Complète
- description: Les dates ne changent plus après la publication. Reporter un événement oblige à retirer la publication, donc à supprimer un contrat accepté. Prolonger un événement `LIVE` n'est pas prévu, alors que la date limite de synchronisation se calcule depuis `ends_at`.
- impact: Report coûteux ; en cas de prolongation, une date limite trop courte fait rejeter des ventes hors ligne valides.
- recommandation: Permettre un changement de dates accepté par les deux parties, sans refaire le contrat.
- question_liée: Q-D04-02
- statut: EN_ATTENTE_APPLICATION

### C-D04-003
- type: AMBIGUÏTÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.2, §12.1 ; D-021
- critère_violé: Non ambiguë
- description: D-021 partage la casse d'un portefeuille commun selon le « dernier événement fréquenté », sans le définir. Un festivalier peut avoir rechargé sans jamais dépenser, ou passé son bracelet sans acheter.
- impact: Deux calculs possibles de la part de chacun.
- recommandation: Dernière vente ; à défaut, dernière recharge.
- question_liée: Q-D04-03
- statut: EN_ATTENTE_APPLICATION

### C-D04-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §9.3 ; ADR-393 ; OP-N362
- critère_violé: Complète
- description: Les plafonds hors ligne actuels sont posés par prestataire et par organisateur. ADR-393 les pose par événement et interdit le hors ligne tant que rien n'est réglé. Le passage des politiques existantes n'est pas décidé.
- impact: Selon le choix, un événement en cours perd son hors ligne, ou garde une autorisation que le prestataire n'a pas redonnée.
- recommandation: Recopier les valeurs en vigueur dans chaque événement non clos.
- question_liée: Q-D04-04
- statut: EN_ATTENTE_APPLICATION

### C-D04-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.3, §7.7, §7.9, §12.1 ; D-014 ; D-020
- critère_violé: Complète
- description: D-020 permet de retirer un événement une fois ses écritures annulées. Le grand livre est en ajout seul : il garde ces écritures. Rien ne dit s'il resservira, ni ce que deviennent les bracelets déjà activés et les cautions prises en espèces.
- impact: Grand livre d'un ancien détenteur réutilisé par un nouveau contrat ; cautions non rendues.
- recommandation: Règle proposée, sans question : retrait refusé tant qu'un solde, une caution ou une caisse n'est pas à zéro ; le grand livre est verrouillé et un nouveau est créé à l'acceptation suivante ; les bracelets activés sont rendus au stock ou retirés.
- question_liée: aucune
- statut: OUVERT

### C-D04-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/sync_protocol.md §7.2, §11 ; docs/SPECIFICATION.md §3.3 ; D-017 ; D-019
- critère_violé: Complète
- description: D-017 rejette certaines annulations hors ligne à la synchronisation, mais le client est déjà parti avec l'accord du vendeur. La suite n'est pas décrite, et un superviseur ne peut rien approuver sans réseau.
- impact: Client débité pour une vente que le stand croit annulée.
- recommandation: Règle proposée, sans question : la vente reste écrite, une anomalie est ouverte, et un superviseur peut annuler en ligne jusqu'à `CLOSING` (D-019).
- question_liée: aucune
- statut: OUVERT

### C-D04-007
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §7.9 (mode C) ; ADR-302 point 6 ; docs/comportement-utilisateurs.md
- critère_violé: Cohérente
- description: Une caution prise sur le solde (mode C) est recréditée au retour du bracelet, puis passe aussitôt en casse : le festivalier ne récupère rien. L'ADR-302 l'avait vu et n'autorise le mode C que pour une caution jamais rendue, mais la SPEC ne l'a pas repris et la mission D qui devait le faire n'est pas lancée.
- impact: Caution annoncée comme rendue et jamais rendue.
- recommandation: Reporter l'ADR-302, point 6, dans la SPEC : une caution rendue se paie et se rend en espèces. Décision déjà prise ; à rattacher au tri de D17.
- question_liée: aucune
- statut: OUVERT

### C-D04-008
- type: AMBIGUÏTÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.1, §4.3, §12.1 ; ADR-388 ; OP-N358
- critère_violé: Non ambiguë
- description: Une nouvelle version du profil s'applique tout de suite, même à un événement `LIVE`, et peut contredire un contrat accepté (détenteur interdit, délai de versement trop long). Rien ne dit qui cède.
- impact: Événement en cours hors la loi, ou bloqué.
- recommandation: La loi l'emporte : signaler les contrats touchés et faire renégocier avant `LIVE`. Cas d'un événement déjà `LIVE` à relayer au juriste (D10).
- question_liée: aucune
- statut: OUVERT

### C-D04-009
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/sync_protocol.md §11 (cas 2, 22, 32, 35, 38, 39) ; docs/SPECIFICATION.md §7.7
- critère_violé: Cohérente
- description: Restes groupés : (1) cas 32, « remboursement demandé », alors qu'il n'y en a plus. (2) Cas 22, 38 et 39 ne valent qu'en V2 ; seuls 22 et 39 le disent. (3) Cas 35, bracelet multi-devises, en attente de C-D03-008. (4) Cas 2, annulation « validée par un superviseur », sans dire qu'elle exige le réseau. (5) §7.7, « les portefeuilles restent remboursables » après la clôture d'un lot.
- impact: Cas périmés codés ou testés à tort.
- recommandation: Corriger à la phase 3 ; séparer les cas V1 et V2.
- question_liée: aucune
- statut: OUVERT
