# Séquences : mission profil-utilisateur-01M9MNK0

> État : **planifiée** (plan finalisé le 12/12/2026, rien n'est codé). Diagramme `/illustre`, police sans empattement, généré le 12/12/2026 par `diagrams/generate.py` (bandeau « Plan, non implémenté ») et relu en image. Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Saisie du profil, lecture par le support, refus d'un autre prestataire

![Profil : saisie et lecture journalisée](diagrams/sequence-profil-lecture-support.png)

Sources : [`sequence-profil-lecture-support.excalidraw`](diagrams/sequence-profil-lecture-support.excalidraw), [`sequence-profil-lecture-support.svg`](diagrams/sequence-profil-lecture-support.svg).

L'utilisateur enregistre date de naissance et sexe ; l'API refuse une date future ou un sexe hors des trois valeurs, écrit sous le contexte de son prestataire et rend `complete: true`. L'administrateur du prestataire lit le profil d'un de ses festivaliers : l'API écrit une ligne `PROFILE_READ` dans `audit_log` (lecteur, profil, prestataire, jamais de valeur) puis rend le profil ; un profil d'un autre prestataire rend 404. Le processus de maintenance anonymise les profils échus et efface leur photo.

Restent en texte :
- **Code à usage unique** : le personnel demande un code (`requestStaffPhoneVerification`), reçu par la chaîne `OtpProvider` (WhatsApp puis SMS) ; la confirmation pose `app_user.phone_verified_at` ; le festivalier change de numéro par `otp_challenge` (objet `PHONE_CHANGE`), l'ancien numéro reste tant que le code n'est pas confirmé ; un numéro déjà pris rend `PHONE_UNAVAILABLE` sans révéler le titulaire.
- **Photo** : dépôt `{media_type, data_base64}`, signature d'octets vérifiée, chiffrement AES-256-GCM avec AAD `CASHLESS/PROFILE-PHOTO/v1|<prestataire>|<propriétaire>`, `DELETE` effectif ; lecture par le support journalisée `PROFILE_PHOTO_READ`.
- **Plateforme** : mêmes lectures sous `/operators/{operator_id}/…`, le prestataire du chemin fixe le contexte de la base.
- **Statistiques** : `event_audience_stats` agrège par tranche d'âge et sexe, masque les cases de moins de 5 et ne publie aucun total.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Connexion du personnel et relais du back-office vers l'API » (`/staff/me`, inchangé). Aucun flux global ne décrit la connexion du festivalier par code (mission 10a) : le changement de numéro en réutilise la chaîne, sans la modifier.

## Nécessaire pour cette mission ? Oui : la lecture journalisée par un tiers, le code du personnel et la purge ajoutent des échanges entre navigateur ou app, API, base et maintenance (proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (12/12/2026) : 1 diagramme `/illustre`, code, photo, plateforme et statistiques en texte ; à recaler à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur.
