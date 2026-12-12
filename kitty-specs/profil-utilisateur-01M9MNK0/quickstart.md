# Quickstart — essai de la mission K

Prérequis : base de développement recréée avec `0126_user_profile.sql` et `0127_user_profile_functions.sql`, API lancée avec `PROFILE_KEYRING` et
`PROFILE_ACTIVE_KID` de test, back-office sur 3100.

1. **Festivalier** : se connecter par code (`requestCustomerOtp` / `exchangeCustomerOtp`), `GET /me/profile` →
   `complete: false`. `PUT /me/profile` (`birth_date`, `sex: UNDISCLOSED`) → `complete: true`. Date future → `422
   PROFILE_BIRTH_DATE_INVALID`, profil inchangé.
2. **Photo** : `PUT /me/profile/photo` (PNG de 100 Kio) → `has_photo: true` ; GIF → `422 PROFILE_PHOTO_INVALID` ;
   3 Mio → `413`. `DELETE /me/profile/photo` → `GET` rend 404.
3. **Changement de numéro** : `POST /me/phone-change` → code reçu (fournisseur de test) ; mauvais code → numéro
   inchangé ; bon code → nouveau numéro. Numéro d'un autre compte → `PHONE_UNAVAILABLE`.
4. **Personnel** : au back-office, « Mon profil » → vérifier le numéro par code, saisir date et sexe ; l'invitation
   disparaît ; ignorer l'invitation ne bloque aucun écran.
5. **Support** : `OPERATOR_ADMIN` du prestataire A lit `/customers/{id}/profile` (200, une ligne `PROFILE_READ` dans
   `listAuditEvents`) ; profil de B → 404 ; `PLATFORM_ADMIN` sur `/operators/{A}/customers/{id}/profile` → 200
   journalisé ; `ORGANIZER_ADMIN`, `CASHIER`, `SUPERVISOR` → 403.
6. **Statistiques** : `GET /events/{id}/audience-stats` en `ORGANIZER_ADMIN` → grille, cases de 1 à 4 `masked: true`,
   aucun total ; organisateur d'un autre événement → 404.
7. **Purge** : régler `rules.retention_days` à 1 sur un profil de législation de test, vieillir la dernière activité,
   lancer `maintenance --once` → profil anonymisé, photo supprimée ; un profil récent est intact.
8. **Production** : démarrer l'API en `NODE_ENV=production` sans `PROFILE_KEYRING` → refus de démarrage.
9. **Journaux** : `grep` des journaux de l'essai : aucune date de naissance, aucun sexe, aucun octet de photo.
