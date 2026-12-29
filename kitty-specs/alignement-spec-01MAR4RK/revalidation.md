# Revérification des 49 lignes à décider (mission AL)

- **Date** : 26/12/2026. **Code lu** : `main` à `9dc17e226` (après RS et MU). **Migrations** : `0001` à `0149`.
- **Sources** : `kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md` (constats, décisions) et `alignment-plan.md` (lots `L0` à `L20`).
- **Méthode** : lecture du code, des migrations et d'une base migrée. Aucun test joué. « À faire » : l'écart est encore là.
- **Issues, 29/12/2026** : les lignes « à faire » sont passées à « faite » ou « faite (texte) » après la relecture de WP19. La colonne de
  droite garde le constat du 26/12/2026. Règle, section et test de chaque ligne : `docs/registre-regles-tests.md`.
- « Non relu » : ligne reprise de l'inventaire sans nouvelle lecture ; le lot la confirme par son premier test, avant de coder.

## Décisions du porteur du 26/12/2026

| Ligne | Décision |
|---|---|
| AL-046, AL-057 | Deux `OPERATOR_ADMIN` distincts du prestataire, reconnectés depuis moins de 5 min, motif obligatoire. Montant calculé par le serveur depuis l'anomalie, jamais saisi. `ADJUSTMENT` limité à deux cas : vente arrivée trop tard, indemnisation d'un commerçant. Une seule écriture par anomalie |
| AL-046, vente tardive | Seconde réponse du 26/12/2026, « on suit la SPEC sur tout », qui remplace « aucun portefeuille touché » pour ce seul cas : débit du portefeuille de la vente dans la limite de son solde, reste à la partie désignée par `offline_loss_bearer` (§12.1) |
| Commission | Question restée sans choix ; règle tirée de la SPEC : la vente tardive est écrite comme une vente, avec sa commission (ADR-49, §5.3) ; l'indemnisation n'a que deux lignes, sans commission (§9.6) |
| Contrat | Liste de `contracts/contract-delta.md` acceptée en entier, QR fixé à 60 s compris |
| AL-055 | Sort de AL : laissé aux changements du collaborateur (PR #86, numéro complet chiffré, avis du juriste). Le serveur garde 4 caractères |
| AL-062 | Interdiction du guichet de recharge sur iOS gardée ; la SPEC est corrigée. Revient sur le choix du 21/12/2026 |
| AL-009 | Compte SMS du prestataire fermé par défaut ; ouvert par la plateforme ; identifiants saisis par l'`OPERATOR_ADMIN` reconnecté, scellés, jamais réaffichés ; activé par un SMS d'essai réussi |
| AL-074 | Corps des notifications refusées conservé jusqu'à 64 Ko, 30 jours, avec un plafond de lignes (contre la recommandation de 16 Ko et 7 jours) |
| AL-097 | Coupure des seules sessions des rôles applicatifs qui ont déjà la limite de 60 s (liste fixe) ; les autres sont signalées |
| AL-047 | Partage selon le contrat aussi quand la destination est le prestataire ; remplace la décision d'OP-N227 |

## Questions du découpage déjà tranchées par la SPEC ou un ADR

- **Vendeurs existants (L4)** : un vendeur sans habilitation précise a accès à tous les points de vente de son commerçant (ADR-277, point 2). Aucune reprise.
- **Vendeur retiré, opérations hors ligne en attente (L4)** : acceptées si la session a été ouverte avant le retrait (ADR-277, point 7).
- **Portée de L5, L6, L7 sur `LEGACY`** : sans objet, ce modèle n'existe plus (MU).

## État par ligne

| Ligne | État | Constat |
|---|---|---|
| AL-002 | faite | `eu-west-3` par défaut : `config.ts:1142, 1868`, `kms.module.ts:42, 74`, `psp.providers.ts:139`, `sealing.module.ts:38` |
| AL-005 | faite | L'API donne le bon parent au commerçant ; la base ne contrôle pas le type du parent |
| AL-008 | faite | Aucune table d'habilitation ; `VENDOR_NOT_ALLOWED` au contrat, jamais levé |
| AL-009 | faite | Ni `sms_mode` ni `sms_operator_choice` |
| AL-010 | faite | `listForTerminal` sans `LIMIT` |
| AL-011 | **faite (RS)** | `lock_own_cash_session` (`0136`) : recharge, caution prise, caution rendue |
| AL-014 | faite | `APP_PSP_SELECTION` au contrat, absente du `CHECK` (`0148`) |
| AL-018 | faite | `GATEWAY` encore sur les trois webhooks et `getDebitAuthority` |
| AL-021 | renvoyée | Mission RV |
| AL-022 | faite | Comparée à la version précédente seulement (`jurisdiction.service.ts:157`) |
| AL-026 | faite | `configVersionId ?? null` (`ledger-queries.ts:211`) |
| AL-032 | faite (texte) | Niveaux de `spend_order` |
| AL-040 | faite | MU n'a pas retiré `event.issuer` ; `ledger.issuer_id` n'est pas gardé (OP-N405) |
| AL-042 | faite | Des comptes `A-PSP-*` ont encore `allow_negative = true` |
| AL-043 | **faite (MU), à relire** | Titulaire « Plateforme » vrai depuis le modèle unique |
| AL-044 | faite (texte) | Phrase de §5.2 sur `account_merchant_hot` |
| AL-045 | faite (texte) | §5.3, valeurs historiques de la contrainte ; non relu |
| AL-046, AL-057 | faite | Constructeurs présents ; aucune route. `ADJUSTMENT` sert déjà à la perte « Autre » (RS), à ne pas casser |
| AL-047 | faite | `OPERATOR` : tout à `OPE_CASSE` (`backoffice.ts`) |
| AL-049 | faite | Fonction récrite par `0143` ; non relu |
| AL-050 | faite (texte) | Gardes avant l'étape 1 ; non relu |
| AL-051 | faite | Bases non appliquées encore acceptées, chez le prestataire (`platform.dto.ts`) **et** chez l'organisateur (`fee-rules.service.ts`) |
| AL-052 | à consigner | Montants lus en `Number` : point ouvert à créer |
| AL-053, AL-054 | faite | Fonctions inchangées depuis `0096` |
| AL-055 | **sortie de AL** | Changements du collaborateur |
| AL-058 | faite | Aucun `ScheduleKeyDeletion` dans le port KMS |
| AL-059 | faite | Le canal `FIRST_TOPUP` n'est qu'un paramètre d'`activateMedia` ; une recharge refuse un bracelet non actif |
| AL-060 | faite (RS) | À confirmer par la relecture du texte |
| AL-061 | faite | Aucun agrégat par article dans `statements/` |
| AL-062 | faite (texte) | Décision du 26/12/2026 |
| AL-064 | faite | `ttl_seconds` de 15 à 300 |
| AL-065 | faite | Variable jusqu'à 100 000 |
| AL-073 | faite (texte) | `plt:` absent de §10.2 |
| AL-074 | faite | Empreinte et compteur seulement |
| AL-079 | faite (texte) | `DESK_DEBT_TO_OPERATOR` absent de §12.1 |
| AL-080 | faite | `status-matrix.ts:138` |
| AL-087 | faite (texte) | `ISSUANCE_COVERAGE_GAP` absent du tableau |
| AL-089 | faite | `vendor_public` et `edge_device_seq_acked` : les deux seules vues sans l'option |
| AL-090 | renvoyée | Application terminal, hors dépôt |
| AL-095 | renvoyée | Durées à fixer par le juriste |
| AL-097 | faite | Alerte seule |
| AL-098 | faite (texte) | `PHONE_CHANGE` absent de la SPEC |
| AL-101 | faite | Critères du banc NFC ; non relu |
| AL-104 | renvoyée | Codes d'erreur de l'API en cinq langues : au porteur |
| AL-106 | renvoyée | Sans effet sous 50 millions de lignes |
| AL-111 | faite | Aucun essai à 10 terminaux |
| AL-115 | faite | Aucun registre règle → test |
