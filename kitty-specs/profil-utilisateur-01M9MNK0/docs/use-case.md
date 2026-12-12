# Cas d'usage : mission profil-utilisateur-01M9MNK0

> État : **planifiée** (plan finalisé le 12/12/2026, commits `910cdacd9` et `5a0dada02` ; rien n'est codé). Mission K : profil de l'utilisateur, festivaliers et personnel. Décisions : 13 Decision Moments (9 au specify, 4 au plan) ; ADR-353 (amendement de la SPEC 2.0 §13.5), ADR-354 (photo chiffrée en base, écart de sécurité accepté, OP-N326) et ADR-355 (lecture nominative) à écrire par le premier lot ; OP-N326, OP-N327 et OP-N328 à consigner. Diagramme de cas d'usage en Mermaid (repli du routage, les cas sont courts) ; un diagramme `/illustre` de séquence dans `sequence.md`.

## Cas d'usage propres à cette mission (prévus, non implémentés)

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
| Compléter et modifier son profil | Festivalier avec compte, membre du personnel | Date de naissance et sexe (Femme, Homme, Ne souhaite pas répondre) obligatoires pour un profil complet, ville et quartier facultatifs ; invitation à chaque connexion, jamais bloquante (FR-001 à FR-004) | `getMyProfile`, `putMyProfile`, `getMyStaffUserProfile`, `putMyStaffUserProfile` |
| Gérer sa photo | Festivalier, personnel | Photo facultative chiffrée en base (AES-256-GCM, `PROFILE_KEYRING`), JPEG ou PNG reconnus par signature, 2 Mio au plus, suppression à tout moment (FR-006, NFR-002) | `putMyProfilePhoto`, `getMyProfilePhoto`, `deleteMyProfilePhoto` et leurs jumelles `staff` |
| Vérifier ou changer son numéro | Festivalier (changement), personnel (vérification) | Code à usage unique par la chaîne `OtpProvider` : 10 minutes, 5 essais, 5 demandes par heure et par compte ; le numéro ne change qu'après confirmation ; numéro déjà pris refusé sans révéler le titulaire (FR-005, NFR-004) | `requestMyPhoneChange`, `confirmMyPhoneChange`, `requestStaffPhoneVerification`, `confirmStaffPhoneVerification` |
| Lire un profil nominatif pour une réclamation | Administrateur du prestataire ; administrateur de la plateforme sous `/operators/{operator_id}/…` | Droit nouveau sur des données sensibles (ADR-355) ; autre prestataire : 404 ; organisateur, caissier, superviseur : 403 ; chaque lecture ajoute une ligne `PROFILE_READ` ou `PROFILE_PHOTO_READ` sans valeur du profil (FR-007 à FR-010) | 8 opérations de lecture (profil et photo, festivalier et personnel, deux acteurs) |
| Consulter les statistiques d'audience | Organisateur de l'événement (et administrateur du prestataire) | Grille tranche d'âge × sexe, cases de moins de 5 personnes masquées, aucun total ni marge, âge calculé à la date de début de l'événement (FR-011, FR-012) | `getEventAudienceStats`, fonction `event_audience_stats` |
| Anonymiser les profils échus | Processus de maintenance | Champs du profil et photo effacés quand la dernière activité dépasse `rules.retention_days` (défaut 395 jours, OP-N12) ; écritures comptables intactes (FR-013) | `purge_expired_profiles()` |
| Bracelet anonyme sans profil | (garde, pas d'acteur) | Aucune table de profil n'a de colonne de média ou de bracelet (FR-014, ratchet) | test de non-régression |

Hors périmètre : contrôle d'âge à la vente (mission KA, C-006), âge minimal de création de compte (juriste), lecture nominative par l'organisateur, export de profils, anonymisation du compte et du numéro (lacune antérieure, OP-N328).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « App festivalier » (profil, photo, changement de numéro) et « Administration et exploitation » (profil du personnel, lecture nominative journalisée, statistiques d'audience, anonymisation) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : six cas qui changent ce que le compte contient, qui peut le lire et ce que l'organisateur voit (proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (12/12/2026) ; sera recalé à la review sur le code réalisé (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur.
