# Notes d'architecture : mission profil-utilisateur-01M9MNK0

> État : **planifiée** (plan finalisé le 12/12/2026, rien n'est codé). Aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (prévus)

- **Base** (PostgreSQL 17) : une migration `0124_user_profile.sql` (tables `customer_profile`, `staff_profile`, `profile_photo`, `staff_phone_challenge`, colonne `app_user.phone_verified_at`, colonne `purpose` de `otp_challenge`, fonctions `SECURITY DEFINER` de la personne de la plateforme, `event_audience_stats`, `purge_expired_profiles`, codes `CL082` et suivants), droits au plus juste dans `post-roles.sql`. Renuméroter à la consolidation si la mission C prend d'autres numéros. Aucun `.sql` généré modifié à la main.
- **API centrale** (NestJS) : nouveau module `profile/` (contrôleurs `/me`, `/staff/me`, lecture du support, statistiques ; `profile-photo-vault.ts` sur le modèle d'`iban-vault.ts` ; `staff-phone-verification.service.ts` qui réutilise `OtpProvider`), `config.ts` (`PROFILE_KEYRING`, `PROFILE_ACTIVE_KID`, démarrage refusé en production sans anneau), actions d'audit `PROFILE_READ` et `PROFILE_PHOTO_READ`, messages fr et en des codes d'erreur nouveaux.
- **Processus de maintenance** : travail `profile-purge.worker.ts` ; aucun conteneur nouveau.
- **Contrat** : 23 opérations ajoutées, aucune modifiée (`getMe` et `getStaffProfile` inchangées) ; schémas `UserProfile`, `AudienceStats`.
- **Back-office** : trois écrans (« Mon profil » du personnel, fiche lue par le support, statistiques d'audience) en fr, en, es, it, pt ; l'app festivalier est hors dépôt.
- **Dépendances** : aucune ajoutée.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| **Photo chiffrée en base par l'API, clé dans la configuration (écart de sécurité accepté, OP-N326, ADR-354)** (R-01) | Le stockage objet est en Object Lock COMPLIANCE (suppression impossible) ; KMS reporté à l'hébergement | KMS par enveloppe ; S3 sans verrou |
| JPEG ou PNG par signature d'octets, 2 Mio, aucune bibliothèque d'image (R-02) | Aucune surface d'attaque nouvelle ; EXIF non retiré (noté OP-N326) | Réencodage côté serveur |
| `PLATFORM_ADMIN` lit sous `/operators/{operator_id}/…` (R-03, ADR-355) | Mécanisme déjà en service (ADR-350), aucune dépendance à la mission P | Mécanisme de la mission P |
| Deux tables de profil (festivalier, personnel) | Deux identités, deux cloisonnements | Table polymorphe |
| Personne de la plateforme : fonctions `SECURITY DEFINER` liées à l'identifiant authentifié, lecture par elle seule (R-04) | Lignes invisibles sous RLS ; élargir la politique les ouvrirait au rôle applicatif | Élargir la RLS |
| Code à usage unique par `OtpProvider` existant ; table dédiée pour le personnel, `otp_challenge` étendu pour le festivalier (R-05) | Aucun canal nouveau, gardes de production déjà en place | Vérification par Keycloak |
| Statistiques sans total ni marge, cases de moins de 5 à `null` (R-06) | Aucune case masquée ne se déduit | Suppression complémentaire |
| Anonymisation construite dans K : `purge_expired_profiles()` (R-07) | Décision du porteur au plan | Report à une mission suivante |
| Journal par `audit_log` existant, identifiants seuls (R-08) | Journal chaîné et scellé, aucune valeur sensible | Table de journal propre |

## Écarts de sécurité et dettes ouverts à ce stade

OP-N326 (clé de la photo dans la configuration du processus, levée au KMS par la mission d'hébergement), OP-N327 (avis écrit du juriste, mineurs, sexe, photo ; bloque la production), OP-N328 (anonymisation du compte et du numéro, lacune antérieure à K). Le droit de lecture nominative par `OPERATOR_ADMIN` et `PLATFORM_ADMIN` est un droit nouveau, ADR-355 avec un test de borne. Fichiers à faire relire par une personne : `0124_user_profile.sql`, `post-roles.sql` (section K), `profile-photo-vault.ts`, configuration de `PROFILE_KEYRING`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et tableau « Détail par mission ».

## Nécessaire pour cette mission ? Oui : un stockage chiffré nouveau, une migration sensible, un droit de lecture nouveau sur des données personnelles et un écart de sécurité consigné (proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (12/12/2026) ; à recaler à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur.
