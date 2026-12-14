---
affected_files: []
cycle_number: 1
mission_slug: personnel-droits-01M9R1ES
reproduction_command:
reviewed_at: '2026-12-14T10:47:51Z'
reviewer_agent: claude
wp_id: WP07
---

# WP07, relecture 1 : rejet (deux motifs, tout le reste est vert)

Constat bloquant 1. Aucun test Jest ne prouve l'émission du code pour un SUPERVISOR par `resendCashierAccess`.
Depuis feed2069d (E9 dans `cashier_activation_code_issue`, déjà reçu par `merge-deps.sh g`), la fonction accepte le
SUPERVISOR. `cashier-activation.spec.ts` l. 173 « un superviseur s'active de même » amorce encore le code par un
INSERT du propriétaire, avec un commentaire qui décrit une lacune désormais comblée. A faire : remplacer cet amorçage
par `issued('SUPERVISOR')` (POST cashier-access par l'ORGANIZER_ADMIN, 201), supprimer le commentaire obsolète, et
vérifier dans le même test : miroir créé à l'émission, activation 204, puis un renvoi retire le PIN du superviseur
(`pin_set = false`) et ferme ses sessions. Mutation à noter : retirer 'SUPERVISOR' de la requête de
`cashier-access.service.ts` (l. 36) doit faire échouer le test.

Constat mineur 2. Lignes de plus de 100 caractères (comptées en caractères) ajoutées par le lot, environ 40 :
pin-rules.ts (l. 1, 2, 8, 54), activate.service.ts (l. 1, 3, 4, 6, 7, 137), cashier-activation.controller.ts (l. 1, 2),
staff-mirror.ts (l. 1, 2, 21), cashier-access.service.ts (l. 36, 61, 77, 97 et l'en-tête), cashier-code.ts l. 38,
pin-rules.spec.ts l. 56, cashier-activation.spec.ts (l. 90, 131, 148, 174, 175, 238, 261, 274, 284, 398, ...),
cashier-access.spec.ts (lignes ajoutées). Rewrapper (prettier ne coupe pas les commentaires ni les titres de `it`).
Vérifier : aucune ligne ajoutée par `git diff` > 100 caractères.

Remarque non bloquante (a consigner ou corriger si simple) : deux activations concurrentes avec le BON code passent
toutes deux la comparaison ; la perdante échoue à `cashier_code_consume` (CL087) puis `clearPin(subject)` efface le PIN
que la gagnante vient de poser (miroir `pin_set = true` sans identifiant). Se produit seulement pour le détenteur du
code ; a corriger en ne retirant le PIN que si le code n'a pas été consommé par un autre, ou a consigner.
