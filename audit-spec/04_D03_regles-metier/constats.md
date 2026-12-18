# D03 — Constats

Domaine : règles métier. Niveau : appliquer. Code non lu. Date : 18/12/2026. Sources comparées : SPEC §4 à §6, §9, §12, `sync_protocol.md` §5 et §7, `openapi.yaml`, ADR, points ouverts OP-N354 à N366. Chaque constat a été cherché dans les ADR et les points ouverts avant d'être écrit.

### C-D03-001
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.2 (`uv_deadline`, `inactivity_breakage_days`), §6.5 règle 5, §12.1 (casse) ; ADR-389 ; OP-N359
- critère_violé: Cohérente
- description: Trois règles décident de la casse : le règlement de l'événement (§6.5, §12.1), l'inactivité pour un portefeuille commun, et une date butoir fixée par la plateforme pour tous les événements. Rien ne dit laquelle l'emporte, et la nature de la date butoir n'est pas fixée.
- impact: De l'argent de festivaliers peut être perdu trop tôt ou jamais. Un délai compté depuis chaque émission obligerait à suivre les UV par lot d'achat, ce que le grand livre ne fait pas.
- recommandation: Une seule règle par type de portefeuille.
- question_liée: Q-D03-01
- statut: EN_ATTENTE_APPLICATION

### C-D03-002
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/sync_protocol.md §5.4, §7.2 ; docs/SPECIFICATION.md §9.8 ; OP-N363
- critère_violé: Complète
- description: Hors ligne, le terminal limite l'annulation à ses propres ventes et à 15 minutes. À la synchronisation, le serveur contrôle que la vente existe et vient du même terminal (§11, cas 24 : `REVERSAL_TARGET_NOT_FOUND`), mais ni la fenêtre ni le vendeur. (Corrigé le 18/12/2026 : la première version disait le terminal non contrôlé.)
- impact: Écart de contrôle : un terminal modifié peut annuler d'anciennes ventes, au détriment du commerçant, en contournant le superviseur exigé en ligne.
- recommandation: Ajouter le contrôle de la fenêtre (heure corrigée du terminal) et du vendeur.
- question_liée: Q-D03-02
- statut: EN_ATTENTE_APPLICATION

### C-D03-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §5.7 (`CL034`), §9.6 ; docs/sync_protocol.md §7.2 ; OP-N364
- critère_violé: Complète
- description: Une vente hors ligne dont le prix ou la taxe ne correspond plus au catalogue, ou dont les lignes ne font pas le total, n'a pas de traitement écrit. En ligne, elle est refusée.
- impact: Le commerçant perd une vente déjà faite, ou le détail par article devient faux.
- recommandation: Accepter la vente et ses lignes, avec une anomalie.
- question_liée: Q-D03-03
- statut: EN_ATTENTE_APPLICATION

### C-D03-004
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §3.4 (ADR-333), §12.1 (types acceptés) ; docs/sync_protocol.md §7.2 ; OP-N366
- critère_violé: Cohérente
- description: Les statuts où une vente s'annule diffèrent selon la voie : demande du terminal en `LIVE`, validation en `LIVE` et `CLOSING`, back-office sans règle, synchronisation jusqu'à `RECONCILING`.
- impact: Une demande valide peut rester sans issue après la fin des ventes ; une annulation tardive fausserait les montants à verser.
- recommandation: Même règle pour toutes les voies en ligne.
- question_liée: Q-D03-04
- statut: EN_ATTENTE_APPLICATION

### C-D03-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.3 (publication et acceptation), §12.1 (`DRAFT`) ; ADR-387, ADR-390 ; OP-N357
- critère_violé: Complète
- description: Après l'acceptation du contrat, des crédits offerts et des cautions peuvent être écrits en `DRAFT`. Le retrait de la publication ou le refus supprime pourtant le contrat à tout moment avant `LIVE`.
- impact: Un grand livre avec des écritures, sans contrat ni détenteur du guichet.
- recommandation: Fermer le retrait et le refus dès la première écriture.
- question_liée: Q-D03-05
- statut: EN_ATTENTE_APPLICATION

### C-D03-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.2 (`wallet_scope`), §4.3 (« Un contrat par événement »), §12.1 (positions soldées, `S-ATTENTE`, `DESK_DEBT_OPEN`) ; D-014 ; D-015
- critère_violé: Complète
- description: La clôture d'un événement vérifie des soldes du grand livre entier. Sur un grand livre commun, l'activité d'un autre événement empêche donc de clore. La casse d'un solde inactif se partage selon un contrat, mais il y en a un par événement, avec des parts qui peuvent différer. La création du grand livre commun n'est pas décrite.
- impact: D-015 ne peut pas être codé sans ces règles.
- recommandation: Grand livre commun créé à la première acceptation ; mêmes termes de casse exigés ; contrôles de clôture limités aux écritures de l'événement.
- question_liée: Q-D03-06
- statut: EN_ATTENTE_APPLICATION

### C-D03-007
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.3 (frais figés à `LIVE`, contrat non modifiable) ; packages/contracts/openapi.yaml `createFeeRule`, `replaceFeeRule`, `ApprovalAction` (`FEE_RULE_CHANGE`)
- critère_violé: Cohérente
- description: La revue v3 fige à `LIVE` les frais du prestataire (`OPERATOR_CONTRACT`). Le contrat d'API permet encore de les créer ou de les remplacer pendant `LIVE`, à deux personnes du seul prestataire.
- impact: Le prestataire peut changer ses frais en plein événement sans l'accord de l'organisateur.
- recommandation: Refuser `OPERATOR_CONTRACT` dès `LIVE` ; garder `FEE_RULE_CHANGE` pour les frais de l'organisateur. À ajouter à la mission v3 (D-006).
- question_liée: aucune
- statut: OUVERT

### C-D03-008
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §6.4, §7 (`attach_wallet`) ; ADR-304 point 1 ; D-003 ; D-015
- critère_violé: Cohérente
- description: La SPEC en vigueur permet un bracelet avec un portefeuille par devise. L'ADR-304 pose « un bracelet = un événement », mais reste sans effet tant qu'il n'est pas reporté (ADR-307), et la SPEC 2.0 qui devait le reporter est abandonnée (D-003). D-015 garde des portefeuilles communs à plusieurs événements.
- impact: Trois modèles possibles pour le bracelet.
- recommandation: Trancher avec le tri des ADR-243 à 306 (D17) ; ne rien coder sur ce point d'ici là.
- question_liée: aucune
- statut: OUVERT

### C-D03-009
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.2, §4.2, §4.3, §5.8, §6.1, §6.3, §12.1 ; ADR-389
- critère_violé: Cohérente
- description: Restes groupés : (1) `issuer` toujours dans la table des réglages, alors qu'il est retiré (§4.4). (2) Solde payé dit « remboursable » (§6.1). (3) « Délai minimal de remboursement » dans le profil, sans remboursement. (4) §6.3 applique le profil « de l'événement » ou « du pays de l'émetteur », §4.1 celui du pays à la date de l'opération. (5) Le diagramme exige les terminaux synchronisés avant `RECONCILING`, la table avant `SETTLING`. (6) Deux ordres de clôture se suivent, casse à la fin puis casse en premier. (7) Le scénario compte 48 transactions au §0.2 et 46 au §5.8, et `L-ORG-VERS` vaut +49 825 ou +39 225.
- impact: Une IA peut reprendre la valeur ou la règle périmée.
- recommandation: Corriger à la phase 3 ; l'ordre à retenir est celui d'ADR-309.
- question_liée: aucune
- statut: OUVERT

### C-D03-010
- type: INCOHÉRENCE
- sévérité: MINEUR
- confiance: FAIT
- localisation: packages/contracts/openapi.yaml `createSaleReversalRequest`, `validateSaleReversalRequest` ; docs/SPECIFICATION.md §5.7 ; ADR-123 ; OP-N365
- critère_violé: Cohérente
- description: `REVERSAL_NOT_ALLOWED` est rendu en 409 par deux opérations et en 422 ailleurs. ADR-123 a déjà choisi 422.
- impact: Deux traitements d'erreur pour le même code.
- recommandation: Appliquer ADR-123 (422 partout) et fermer OP-N365.
- question_liée: aucune
- statut: OUVERT
