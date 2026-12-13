# Research — Profil de l'utilisateur (mission K)

## R-01 Stockage de la photo

- **Decision**: photo chiffrée en base par l'API (AES-256-GCM, anneau `PROFILE_KEYRING`, `PROFILE_ACTIVE_KID`),
  enveloppe et AAD sur le modèle de `apps/api/src/common/iban-vault.ts` (AAD `CASHLESS/PROFILE-PHOTO/v1|<operator_id
  ou platform>|<owner_id>`), table `profile_photo` séparée du profil.
- **Rationale**: le stockage S3 du projet est en Object Lock COMPLIANCE (aucune suppression possible), or la photo doit
  pouvoir être supprimée à tout moment ; même choix que la mission C (ADR-352), accepté par le porteur
  (`DM-01M9MPZJM0RFW5HTE0KDBZK0SD`).
- **Alternatives considered**: KMS par enveloppe (aucun KMS réel en service, production fermée jusqu'à un essai) ;
  S3 sans verrou (nouveau seau, nouveau service externe).
- **Risk accepted**: clé dans la configuration du processus public (OP-N326, ADR-354) ; levée au KMS.

## R-02 Format et taille de la photo

- **Decision**: JPEG ou PNG, reconnus par leur signature d'octets (`FF D8 FF`, `89 50 4E 47 0D 0A 1A 0A`), jamais
  par l'en-tête `Content-Type` seul ; ≤ 2 Mio décodés ; corps ≤ 3 Mio (base64). Aucun recadrage côté serveur.
- **Rationale**: mêmes bornes que la photo du reçu (ADR-352) ; aucune bibliothèque d'image ajoutée (pas de décodage,
  pas de surface d'attaque nouvelle).
- **Alternatives considered**: réencodage pour retirer les métadonnées EXIF (localisation) : utile pour la vie privée,
  mais exige une dépendance ; noté dans OP-N326 comme amélioration, l'app festivalier peut retirer l'EXIF avant envoi.

## R-03 Lecture par la plateforme

- **Decision**: routes sous `/operators/{operator_id}/…` (ADR-350) ; le prestataire du chemin fixe le contexte de la
  base, un profil d'un autre prestataire rend 404.
- **Rationale**: mécanisme déjà en service (`listEvents`, `getOperatorDeskDebt`), aucun droit de base nouveau ; aucune
  dépendance à la mission P (`DM-01M9MPZT07QR9XWVFEMEX54T5V`).
- **URL**: les identifiants sont des UUID v4 opaques ; la sécurité ne repose pas sur leur secret (rôle, jeton,
  cloisonnement) ; aucune donnée personnelle n'est acceptée dans un chemin ou une requête (test sur le contrat :
  aucun paramètre `phone`, `birth_date`, `sex`, `city`, `district` en `in: path|query`).

## R-04 Personne de la plateforme

- **Decision**: profil de la personne de la plateforme (`operator_id` NULL) lu et écrit par elle seule, par fonctions
  `SECURITY DEFINER` liées à l'identifiant authentifié (comme `identify_person`) ; aucun tiers ne le lit.
- **Rationale**: ces lignes sont invisibles sous RLS (0003) ; élargir la politique les ouvrirait au rôle applicatif.

## R-05 Code à usage unique

- **Decision**: réutiliser la chaîne `OtpProvider` (WhatsApp puis SMS) ; festivalier : `otp_challenge` existant avec un
  objet « changement de numéro » ; personnel : table `staff_phone_challenge` (empreinte HMAC du code, 5 essais,
  10 min) ; limite de 5 demandes par heure et par compte en plus de la limite existante par adresse.
- **Rationale**: aucun canal nouveau, gardes de production des fournisseurs déjà en place (mission W, 12b).
- **Alternatives considered**: vérification par Keycloak (pas de canal SMS/WhatsApp configuré dans le royaume).

## R-06 Statistiques

- **Decision**: population = comptes festivaliers du prestataire qui ont un bracelet rattaché à l'événement ou une
  transaction sur un portefeuille du grand livre de l'événement ; âge à la date de début de l'événement ; tranches
  < 18, 18-24, 25-34, 35-44, 45-54, ≥ 55 ; sexe : 3 valeurs ; profil incomplet exclu ; case < 5 rendue `null` avec
  `masked: true` ; **ni total ni marge**.
- **Rationale**: sans total, aucune case masquée ne se déduit (FR-012) ; seuil de 5 décidé au specify.
- **Alternatives considered**: suppression complémentaire (masquer une seconde case) : plus complexe, inutile sans
  total. Personnel exclu des statistiques (le besoin vise le public de l'événement).

## R-07 Anonymisation à l'échéance

- **Decision**: `purge_expired_profiles()` (rôle de maintenance) efface les champs du profil et la photo quand la
  dernière activité est plus ancienne que `rules.retention_days` du profil de législation du pays du prestataire
  (défaut 395 jours, OP-N12) ; dernière activité = plus récent de : mise à jour du profil, dernière connexion ou
  renouvellement de jeton (`customer_refresh_token`), dernière écriture sur un portefeuille du compte ; personnel :
  dernière connexion connue ou désactivation du compte.
- **Rationale**: `DM-01M9MQ01C2AS41P6YB0189THWA` ; anonymiser = supprimer les valeurs (aucune valeur de profil n'est
  utile sans la personne ; les statistiques passées ne sont pas stockées).
- **Hors K**: anonymisation du compte (numéro, historique nominatif) : lacune antérieure, OP-N328.

## R-08 Journal des lectures

- **Decision**: `audit_log` existant, actions `PROFILE_READ` et `PROFILE_PHOTO_READ`, `object_type` `CUSTOMER` ou
  `APP_USER`, `object_id` = identifiant, `operator_id` = prestataire du chemin, `before`/`after` NULL.
- **Rationale**: journal chaîné et scellé, lisible par `listAuditEvents` ; aucune valeur sensible dans le journal
  (NFR-001).
