# D02 — Constats

Domaine : glossaire et modèle de domaine. Niveau : appliquer. Code non lu. Date : 18/12/2026. Sources comparées : annexe A et quatre autres glossaires, SPEC §3 à §6 et §11 à §14, `openapi.yaml` (211 énumérations), schéma de référence (46 tables), docs/09, ADR-302, 307, 313, 383 à 393.

### C-D02-001
- type: INCOHÉRENCE
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.2 (`funds_holder`), §4.3, §4.4 (tableau et premier paragraphe) contre §4.4 « Modèle `PLATFORM` », §11.2 ; annexe A ; ADR-313, ADR-385, ADR-390
- critère_violé: Cohérente
- description: « Détenteur des fonds » a deux sens. La revue v3 en fait le titulaire de tous les comptes d'argent `A-*`, choisi par contrat, qui verse. Le modèle `PLATFORM`, seul posé à la création d'un événement, donne `A-BANQUE` et `A-PSP-*` à la plateforme : `funds_holder` n'y désigne que le détenteur du guichet, dont la caisse est une dette. Aucun ADR de la revue v3 ne cite l'ADR-313.
- impact: La mission v3 rattacherait l'argent des événements à la mauvaise partie, ou annulerait l'ADR-313 sans décision.
- recommandation: Choisir un sens, l'écrire au glossaire et corriger les passages de la revue v3 avant toute mission.
- question_liée: Q-D02-01
- statut: EN_ATTENTE_APPLICATION

### C-D02-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.1 (organisateur « émetteur des crédits par défaut »), §6.5 règle 1 (« organisateur émetteur ») contre §4.4 et §6.5 « Modèle `PLATFORM` » ; PRD.md §2.1 (`issuer`)
- critère_violé: Cohérente
- description: L'émetteur est l'organisateur dans une partie de la SPEC, la plateforme dans l'autre. Le PRD liste encore le paramètre `issuer`, retiré par l'ADR-307. La règle 1 du réseau limité borne un portefeuille au réseau de l'organisateur émetteur : sa portée n'est pas réécrite pour un émetteur unique.
- impact: Règle qui fonde la qualification juridique, écrite avec un acteur qui n'est plus le bon.
- recommandation: Écrire « émetteur = plateforme » pour les grands livres `PLATFORM`, et borner le réseau à l'organisateur de l'événement et non à l'émetteur ; à relayer au juriste (D10).
- question_liée: aucune
- statut: OUVERT

### C-D02-003
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.4 (`PAYOUT`), §4.3 (`payout_delay`), §4.4 (« qui peut initier un versement ») contre §11.4 « Versement unique »
- critère_violé: Cohérente
- description: En modèle `PLATFORM`, la base refuse tout versement à un commerçant ou à l'organisateur : un seul versement va au prestataire, qui les paie hors du système. Le tableau des approbations, le délai de versement du contrat v3 et le tableau §4.4 décrivent encore des versements par bénéficiaire.
- impact: Termes de contrat que le système ne peut ni exécuter ni contrôler ; rôles d'approbation sans objet.
- recommandation: Dire pour chaque règle si elle vaut en `LEGACY`, en `PLATFORM`, ou hors système.
- question_liée: Q-D02-01
- statut: EN_ATTENTE_APPLICATION

### C-D02-004
- type: AMBIGUÏTÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §6.1, §6.3, §6.5, annexe A ; PRD.md §2.1 ; docs/comportement-utilisateurs.md
- critère_violé: Non ambiguë
- description: L'UV n'est définie dans aucun glossaire. La SPEC emploie « crédits » (49 fois) et « UV » (19 fois) pour la même valeur, et « recharge » à côté d'« achat d'UV ». Les plafonds sont en UV, les écritures en devise (base XOF).
- impact: Confusion entre unité, solde et argent réel, surtout hors XOF (OP-N360).
- recommandation: Définir UV, crédits payés, crédits offerts et achat d'UV dans l'annexe A ; garder « recharge » pour les noms techniques (`TOPUP`).
- question_liée: aucune
- statut: OUVERT

### C-D02-005
- type: DUPLIQUÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md annexe A ; PRD.md §7 ; docs/01-product-overview.md (glossaire) ; docs/comportement-utilisateurs.md ; docs/i18n/glossaire.md
- critère_violé: Cohérente
- description: Cinq glossaires. docs/01 définit encore la casse par « l'échéance du délai de remboursement », et garde comme le PRD « espèces dues », terme retiré de l'annexe A. docs/comportement-utilisateurs.md dit les crédits payés remboursables, ce que l'ADR-302 a supprimé. Le PRD et docs/01 disent pourtant que l'annexe A fait foi.
- impact: Une IA reprend une règle de remboursement abandonnée.
- recommandation: Annexe A seule référence ; ailleurs, un lien. Le glossaire i18n reste la table des traductions, reliée aux mêmes termes.
- question_liée: aucune
- statut: OUVERT

### C-D02-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md annexe A, §4.3, §9, §11, §12
- critère_violé: Complète
- description: Termes structurants sans définition au glossaire : contrat (et ses statuts), modèle de contrat, profil de législation, UV, modèle `PLATFORM` et `LEGACY`, dette du guichet, détenteur du guichet, participation, lot de bracelets, liste noire, part non couverte, garantie du commerçant, demande d'approbation, publication.
- impact: Sens déduit du contexte.
- recommandation: Compléter l'annexe A à la phase 3.
- question_liée: aucune
- statut: OUVERT

### C-D02-007
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §7.7, §7.8, §12.1 (seuls diagrammes d'états) ; packages/contracts/openapi.yaml `RoyaltyLineStatus`, `StandCallStatus`, `SaleReversalRequestStatus`, `ClosingStepState`, `Handover.state`
- critère_violé: Complète
- description: Trois cycles de vie sont dessinés : lot, bracelet, événement. Les états de la ligne de redevance (`TO_VALIDATE`, `TO_PAY`, `PAID`, `CONTESTED`), de l'appel de stand, de la demande d'annulation et des étapes de clôture sont au contrat mais absents de la SPEC. Le contrat prestataire–organisateur a ses statuts en texte, sans diagramme.
- impact: Transitions interdites non écrites, donc non testables depuis la SPEC ; la redevance touche l'argent.
- recommandation: Un tableau états et transitions par objet, en commençant par le contrat et la redevance (D03).
- question_liée: aucune
- statut: OUVERT

### C-D02-008
- type: ÉCART_DOC_CODE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: packages/ledger-sql/schema_grand_livre_cashless.sql ; packages/contracts/openapi.yaml `ApprovalAction`, `TransactionType`, `Anomaly.kind` ; docs/SPECIFICATION.md §0.2
- critère_violé: Cohérente
- description: Le schéma de référence est en retard sur le contrat et les ADR. Il garde `WALLET_REFUND`, `BREAKAGE_REVERSAL`, `REFUND_WINDOW`, `LATE_CLAIM` ; il ignore `funds_model`, `DESK_DEBT_TO_OPERATOR`, `ISSUANCE_COVERAGE_GAP` et 19 des 29 actions d'approbation. Il reste « normatif » au §0.2. État réel des migrations : INDÉTERMINÉ.
- impact: Un modèle de domaine tiré de ce fichier est faux. D-001 donne la priorité aux ADR, mais ne dit pas où lire le schéma à jour.
- recommandation: Produire depuis les migrations un schéma consolidé en lecture seule ; détail en D05.
- question_liée: aucune
- statut: EN_ATTENTE_APPLICATION

### C-D02-009
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.4, §12.1, §4.2 (`wallet_scope`) ; OP-N354 ; OP-N355 ; ADR-386, ADR-390
- critère_violé: Cohérente
- description: Le lien entre événement, contrat et grand livre n'est pas fixé. Le grand livre naît avec l'événement alors que son détenteur n'est connu qu'à l'acceptation du contrat. Et `wallet_scope = ORGANIZER` met plusieurs événements dans un grand livre, alors que la revue v3 pose un contrat, un détenteur et une devise par événement.
- impact: Deux points bloquent le code de la mission v3.
- recommandation: Trancher OP-N354 et OP-N355.
- question_liée: Q-D02-02 ; Q-D02-03
- statut: EN_ATTENTE_APPLICATION

### C-D02-010
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.1, §11.2, §14.2 ; docs/09-class-diagram.md ; docs/i18n/glossaire.md
- critère_violé: Non ambiguë
- description: Groupés : (1) le type de partie `THIRD_PARTY` existe au schéma et au contrat, mais manque au §3.1 et à docs/09. (2) « Agent » désigne tantôt le caissier, tantôt l'IA qui code. (3) « Terminal » et « appareil » sont deux notions dans l'i18n, une seule dans la SPEC. (4) « Profil de législation » s'appelle « juridiction » dans l'i18n. (5) docs/09 empile des compléments datés en tête au lieu de décrire l'état courant. (6) Le §11.2 dit la table des sessions de caisse « à créer ».
- impact: Vocabulaire instable pour une IA.
- recommandation: Un terme par notion, corrigé à la phase 3.
- question_liée: aucune
- statut: OUVERT
