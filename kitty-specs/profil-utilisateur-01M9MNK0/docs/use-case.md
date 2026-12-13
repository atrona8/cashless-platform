# Cas d'usage : mission profil-utilisateur-01M9MNK0

> État : **mergée dans `main` le 13/12/2026** (PR #66, `37a96ea3c` ; revue post-fusion PASS WITH NOTES, `mission-review-report.md` ; clé des photos resserrée au processus public, ADR-357 et OP-N330). Avant la fusion : **implémentée, relue (WP01 à WP10 approuvés le 12/12/2026), review terminée, en attente d'accept/merge** ; code dans les lanes a à j, pas encore fusionné dans `feat/profil-utilisateur`. Mission K : profil de l'utilisateur, festivaliers et personnel. ADR-353 à ADR-355 et OP-N326 à OP-N328 écrits par WP01 (lane a). Diagramme de cas d'usage en Mermaid (repli du routage) ; un diagramme `/illustre` de séquence dans `sequence.md`.

## Cas d'usage propres à cette mission (implémentés dans les lanes, non mergés)

```mermaid
flowchart LR
    U([Festivalier ou personnel])
    S([Administrateur du prestataire])
    PA([Administrateur de la plateforme])
    O([Organisateur])
    UC1((Compléter son profil))
    UC2((Gérer sa photo))
    UC3((Vérifier ou changer son numéro))
    UC4((Lire un profil pour le support))
    UC5((Voir les statistiques d'audience))
    UC6((Anonymiser les profils échus))
    U --> UC1
    U --> UC2
    U --> UC3
    S --> UC4
    PA --> UC4
    O --> UC5
    M([Maintenance]) --> UC6
```

| Cas d'usage | Acteur | Règle | Opération ou fonction concernée |
|---|---|---|---|
| Compléter et modifier son profil | Festivalier avec compte, membre du personnel | Date de naissance et sexe (Femme, Homme, Ne souhaite pas répondre) obligatoires pour un profil complet, ville et quartier facultatifs ; invitation à chaque connexion, jamais bloquante (FR-001 à FR-004) | `getMyProfile`, `putMyProfile`, `getMyStaffUserProfile`, `putMyStaffUserProfile` ; les deux `PUT` rendent 204 sans corps (E11), `updated_at` ne change que si un champ change (E12) ; back-office : écran `account/profile` et bandeau d'invitation « Plus tard » |
| Gérer sa photo | Festivalier, personnel | Photo facultative chiffrée en base (AES-256-GCM, `PROFILE_KEYRING`), JPEG ou PNG reconnus par signature, 2 Mio au plus, suppression à tout moment (FR-006, NFR-002) | `putMyProfilePhoto`, `getMyProfilePhoto`, `deleteMyProfilePhoto` et leurs jumelles `staff` |
| Vérifier ou changer son numéro | Festivalier (changement), personnel (vérification) | Code à usage unique par la chaîne `OtpProvider`, constantes existantes plus strictes que NFR-004 (300 s, 3 demandes par 15 min, 5 essais, E2) ; le numéro ne change qu'après confirmation, par la fonction `customer_phone_apply` ; la demande ne révèle pas si le numéro est pris, `PHONE_UNAVAILABLE` (409) n'est rendu qu'à la confirmation (E9, FR-005) | `requestMyPhoneChange`, `confirmMyPhoneChange`, `requestStaffPhoneVerification`, `confirmStaffPhoneVerification` (confirmations en 204 sans corps, E11) |
| Lire un profil nominatif pour une réclamation | Administrateur du prestataire ; administrateur de la plateforme sous `/operators/{operator_id}/…` | Droit nouveau sur des données sensibles (ADR-355) ; autre prestataire : 404 ; organisateur, caissier, superviseur : 403 ; chaque lecture ajoute une ligne `PROFILE_VIEWED` ou `PROFILE_PHOTO_VIEWED` sans valeur du profil ; le back-office affiche la mention d'audit avant la lecture, qui ne part qu'au clic ; lien « Profil » de la fiche festivalier pour `OPERATOR_ADMIN` seul, grâce à `customer_id` rendu par `searchCustomerByPhone` (`null` pour les autres rôles, E13, ADR-355 point 5) (FR-007 à FR-010) | 8 opérations de lecture (profil et photo, festivalier et personnel, deux acteurs), écran `profiles/[kind]/[id]` |
| Consulter les statistiques d'audience | Organisateur de l'événement (et administrateur du prestataire) | Grille tranche d'âge × sexe, cases de moins de 5 personnes masquées, aucun total ni marge, âge calculé à la date de début de l'événement (FR-011, FR-012) | `getEventAudienceStats`, fonction `event_audience_stats` ; écran `events/[eventId]/audience` |
| Anonymiser les profils échus | Processus de maintenance | Champs du profil et photo effacés quand la dernière activité dépasse `rules.retention_days` (défaut 395 jours, OP-N12) ; écritures comptables intactes (FR-013) | `purge_expired_profiles()` appelée toutes les heures par le travailleur `profile-purge` du processus `maintenance` |
| Bracelet anonyme sans profil | (garde, pas d'acteur) | Aucune table de profil n'a de colonne de média ou de bracelet (FR-014, ratchet) | test de non-régression |

Hors périmètre : contrôle d'âge à la vente (mission KA, C-006), âge minimal de création de compte (juriste), lecture nominative par l'organisateur, export de profils, anonymisation du compte et du numéro (lacune antérieure, OP-N328).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « App festivalier » (profil, photo, changement de numéro) et « Administration et exploitation » (profil du personnel, lecture nominative journalisée, statistiques d'audience, anonymisation) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Écarts plan/implémentation constatés au review (12/12/2026)

Voir `architecture-notes.md` pour la liste complète ; côté cas d'usage : la demande de changement de numéro ne révèle plus si le numéro est pris (E9) ; la lecture du support est déclenchée au clic ; la recherche par numéro rend `customer_id` à `OPERATOR_ADMIN` seul (E13, décision du porteur) ; les écritures ne rendent aucun corps (E11).

## Nécessaire pour cette mission ? Oui : six cas qui changent ce que le compte contient, qui peut le lire et ce que l'organisateur voit, tous réalisés (proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur).
## Complet ? Oui sur le code des lanes a à j (review du 12/12/2026) ; à recaler après merge (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur.
