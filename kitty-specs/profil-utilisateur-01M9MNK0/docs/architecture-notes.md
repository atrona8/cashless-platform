# Notes d'architecture : mission profil-utilisateur-01M9MNK0

> État : **mergée dans `main` le 13/12/2026** (PR #66, `37a96ea3c` ; revue post-fusion PASS WITH NOTES, `mission-review-report.md` ; clé des photos resserrée au processus public, ADR-357 et OP-N330). Avant la fusion : **implémentée, relue (WP01 à WP10 approuvés le 12/12/2026), review terminée, en attente d'accept/merge** ; code dans les lanes `.worktrees/profil-utilisateur-01M9MNK0-lane-{a..j}`, pas encore fusionné dans `feat/profil-utilisateur`. Aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (réalisés)

- **Base** (PostgreSQL 17) : `0126_user_profile.sql` (tables `customer_profile`, `staff_profile`, `profile_photo`, `staff_phone_challenge`, colonne `app_user.phone_verified_at`, usage `PHONE_CHANGE` d'`otp_challenge`, gardes `CL083` et `CL085`) et `0127_user_profile_functions.sql` (fonctions `SECURITY DEFINER` du personnel `staff_profile_*`, `staff_photo_*`, `staff_phone_challenge_*`, `customer_phone_apply`, `event_audience_stats`, `purge_expired_profiles`, `CL084`, index `wallet_ledger_customer_idx`). Droits dans `post-roles.sql` section 24. Le plan disait `0124` et `CL082` : la mission C a pris `0123` à `0125` (E1).
- **API centrale** (NestJS) : module `profile/` (`self/` : `/me/profile` et `/staff/me/profile` ; `phone/` ; `support/` ; `stats/` ; `vault/profile-photo-vault.ts` et `profile-photo-format.ts` ; `purge/profile-purge.worker.ts`), `config.ts` (`PROFILE_KEYRING`, `PROFILE_ACTIVE_KID` ; démarrage refusé en production sans anneau ou avec la clé de test), `customer-auth.service.ts` étendu (`PHONE_CHANGE`, `subjectId`), actions d'audit `PROFILE_VIEWED` et `PROFILE_PHOTO_VIEWED`, messages fr et en, `search.service.ts` (`customer_id`, E13).
- **Processus de maintenance** : travailleur `profile-purge` (`PROFILE_PURGE_INTERVAL_SECONDS`, 3 600 s par défaut), via `cashless_maint` ; aucun conteneur nouveau.
- **Contrat** : 23 opérations ajoutées ; `searchCustomerByPhone` gagne `customer_id` (nullable, ajout rétrocompatible, E13).
- **Back-office** : relais (`operations.ts`, 16 des 23 opérations, les 7 du festivalier `/me/*` ne sont pas relayées ; 177 passe à 193) et écrans `account/profile`, `profiles/[kind]/[id]`, `events/[eventId]/audience`, bandeau d'invitation, lien « Profil », en fr, en, es, it, pt ; l'app festivalier est hors dépôt.
- **Dépendances** : aucune ajoutée.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| **Photo chiffrée en base par l'API, clé dans la configuration (écart accepté, OP-N326, ADR-354)** | Object Lock COMPLIANCE interdit la suppression ; KMS reporté à l'hébergement ; anneau refusé vide ou de test en production | KMS par enveloppe ; S3 sans verrou |
| JPEG ou PNG par signature d'octets, 2 Mio, aucune bibliothèque d'image | Aucune surface d'attaque nouvelle ; EXIF non retiré (OP-N326) | Réencodage côté serveur |
| `PLATFORM_ADMIN` lit sous `/operators/{operator_id}/…` (ADR-355) | Mécanisme d'ADR-350 | Mécanisme de la mission P |
| Deux tables de profil (festivalier, personnel) | Deux identités, deux cloisonnements | Table polymorphe |
| Personne du personnel : fonctions `SECURITY DEFINER` liées à l'identifiant du jeton, y compris pour un membre d'un prestataire (E4, E5) | Un seul chemin de code ; aucune RLS élargie aux lignes `operator_id` NULL | Élargir la RLS |
| Changement de numéro du festivalier par `customer_phone_apply` (WP07 cycle 2) | `cashless_app` n'a aucun UPDATE sur `customer_identity` | UPDATE direct (rejeté en review) |
| Code à usage unique par `OtpProvider` existant, constantes de `customer-auth.service.ts` (E2) | Plus strictes que NFR-004 ; aucun canal nouveau | Constantes de NFR-004 |
| Statistiques sans total ni marge, cases de moins de 5 à `null` | Aucune case masquée ne se déduit | Suppression complémentaire |
| Anonymisation : `purge_expired_profiles` en base, travailleur horaire | Toute la logique est testable en pgTAP ; seul un nombre sort | Logique dans l'API |
| Journal par `audit_log` existant, identifiants seuls | Journal chaîné, aucune valeur sensible | Table de journal propre |

## Écarts plan/implémentation constatés au review

1. **Migrations `0126` et `0127`** (plan : `0124`), codes `CL083` à `CL085` (plan : `CL082` et suivants), deux fichiers au lieu d'un (E1).
2. **E2** : constantes du code à usage unique : 300 s, 3 demandes par 15 min, 5 essais, blocage 30 min ; plan et NFR-004 : 10 min, 5 par heure. Renforcement, consigné dans ADR-353.
3. **E3** : la photo se lit en JSON `{ media_type, data_base64 }`, pas en octets bruts (le relais ne relaie que du JSON).
4. **E4, E5** : le personnel passe uniquement par des fonctions `SECURITY DEFINER`, sans élargir la RLS ; `PlatformTx` non utilisée.
5. **E6** : « numéro déjà pris » = vérifié par un autre compte du même prestataire.
6. **E7** : la population des statistiques est celle des comptes ayant un portefeuille sur le grand livre de l'événement.
7. **E8** : colonne `last_activity_at` sur les deux tables ; la purge prend en plus l'activité des portefeuilles et des jetons de rafraîchissement.
8. **E9** : la demande de code ne révèle pas si le numéro est pris ; `PHONE_UNAVAILABLE` (409) seulement à la confirmation. Renforce (le plan le refusait « sans révéler le titulaire »).
9. **E10** : déposer une photo crée ou réactive la ligne de profil (une photo sans profil échapperait à la purge).
10. **E11** : toutes les écritures répondent 204 sans corps, pour ne rien laisser de personnel dans `api_idempotency` ; l'absence de purge de ce registre (lacune antérieure) est signalée au porteur.
11. **E12** : `updated_at` ne bouge que si un champ du profil change.
12. **WP07 cycle 2** : fonction `customer_phone_apply` (0127 section 7), `EXECUTE` à `cashless_app` seul, au lieu d'un UPDATE direct de `customer_identity`.
13. **WP09** : travailleur `profile-purge` toutes les heures ; `purge_expired_profiles` s'exécute sous son propriétaire et traverse la RLS (limite héritée des `ops_*`, consignée dans l'en-tête de `0127`, pas encore dans `POINTS_OUVERTS.md`) ; `EXECUTE` à `cashless_maint` seul.
14. **WP08, WP10** : actions d'audit nommées `PROFILE_VIEWED` et `PROFILE_PHOTO_VIEWED` (plan : `PROFILE_READ`, `PROFILE_PHOTO_READ`) ; lecture du support au clic après la mention d'audit.
15. **E13** (décision du porteur après WP10) : `searchCustomerByPhone` rend `customer_id` à `OPERATOR_ADMIN` seul, `null` pour `ORGANIZER_ADMIN` et `SUPERVISOR` ; modifie une opération existante (ajout rétrocompatible), alors que le plan disait « aucune modifiée » ; ADR-355 point 5.
16. **Relais** : 16 opérations relayées sur 23 ; plafond du corps à 3 Mio pour le seul dépôt relayé (`putMyStaffProfilePhoto` ; les `/me/*` du festivalier ne sont pas relayés) (écart de plafond du relais, qui était de 16 Kio sauf `importDeviceJournal`).

## Écarts de sécurité et dettes ouverts

OP-N326 (clé de la photo dans la configuration du processus, levée au KMS ; bloque la production), OP-N327 (avis du juriste ; bloque la production), OP-N328 (anonymisation du compte et du numéro ; bloque la production). Droit de lecture nominative : ADR-355 avec test de borne. Non consignés dans `POINTS_OUVERTS.md` à ce stade : l'absence de purge d'`api_idempotency` (E11) et la traversée de la RLS par `purge_expired_profiles` (à décider par le porteur, constat bloquant si omis à la revue post-fusion).

**Fichiers à faire relire par une personne** : `post-roles.sql` (section Mission K, dont section 24), `0127_user_profile_functions.sql` (fonctions DEFINER dont `customer_phone_apply`, `staff_profile_put`, purge), gardes de `0126_user_profile.sql`, `profile-support.service.ts`, `profile-purge.worker.ts`, `operations.ts` du relais du back-office, ainsi que `profile-photo-vault.ts` et la configuration de `PROFILE_KEYRING`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et tableau « Détail par mission ».

## Nécessaire pour cette mission ? Oui : un stockage chiffré nouveau, deux migrations sensibles, un droit de lecture nouveau sur des données personnelles et un écart de sécurité consigné (proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur).
## Complet ? Oui sur le code des lanes a à j (review du 12/12/2026) ; à recaler après merge (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 12/12/2026, en attente de confirmation du porteur.
