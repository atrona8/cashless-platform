---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-26T17:06:28Z'
reviewer_agent: claude
wp_id: WP05
---

# WP05, relecture 1 : changements demandés (3 bloquants)

**Bloquant 1. La version vide de 1970 masque les réglages portés par les colonnes de l'événement.**
`0152_fee_and_config_version.sql` l.14 et l.26 insère `settings = '{}'`. Or `cascade.service.ts` l.161-181 ne lit les colonnes
de `event` que si l'événement n'a AUCUNE version. Reproduit : événement sans version, `identity_mode = ACCOUNT_REQUIRED`,
`reversal_window_minutes = 3` ; après `open_event_ledger` la cascade rend `ANONYMOUS_ALLOWED` et `15`. Touche aussi les seuils
« Autre » (`desk-topup.service.ts` l.208) et les contrôles carte (`card-checks.ts`). Le commentaire « aucune surcharge » est faux.
À faire : la version créée (déclencheur ET reprise) porte l'instantané des colonnes (mêmes clés et formats que `eventSnapshot`),
ou la cascade ignore cette version vide pour `hasEventVersions`. Avec un test qui échoue d'abord (valeurs avant = après).

**Bloquant 2. Unicité de la règle PSP vérifiée sans verrou** (`fee-rules.service.ts` l.216-224).
Reproduit 8 fois sur 8 : deux `POST /fee-rules` simultanés (payeur ou bénéficiaire différents) rendent 201 et 201. Deux règles
ouvertes en version 1, montants 10 et 999 ; le résolveur en applique une (`ORDER BY version DESC LIMIT 1`, égalité : choix non
garanti), l'autre reste sans effet. À faire : verrou consultatif par configuration avant le contrôle (ou index unique partiel,
avec traitement des doublons existants), et un test de concurrence.

**Bloquant 3. FR-007 / SC-003 non tenus pour les frais d'activation** (`fee-rule-applied.ts` l.29-34).
La règle EVENT / PER_MEDIA est acceptée (201) mais aucun code du central n'écrit `ACTIVATION_FEE` : `buildActivationFee` n'a
que le registre comme référence, `activation.service.ts` ne prélève que la caution. L'organisateur compte sur des frais jamais
prélevés. Le test `fee-rules-applied.spec.ts` l.198 et l.212 le prouve avec un constructeur sans appelant de production
(preuve synthétique). À faire : refuser en 422 la portée EVENT tant que rien ne prélève (renforcement), ajuster le test et les
montages ; la description `activation_fee` du contrat et le code de la passerelle (V2) restent. Consigner un point ouvert :
ADR-304 P6 et ADR-305 R3 gardent les frais d'activation, à coder par une mission que le porteur désigne.

**Mineurs (à consigner, pas de cycle à eux seuls)**
- Le résolveur ne lit pas `payer_purpose` : une ancienne règle PARTICIPATION ou OPERATOR_CONTRACT à autre payeur est toujours
  appliquée, mais n'est plus remplaçable ; créer la règle correcte en ouvre une seconde (double frais chez le prestataire).
- Une ancienne règle non appliquée ne peut plus être fermée (aucune route).
- Le back-office (`features/fee-rules/purposes.ts`) propose encore assiettes, payeurs et déclencheurs refusés (422).
- Version 1970 : sans entrée d'audit ; la reprise de `0152` n'a pas de test.
- OP-N228 : la régularisation est désormais refusée par la base (conforme à SPEC §5.4 et §5.6) ; à noter dans le point.

Grille : code mort PASS ; preuve synthétique FAIL (bloquant 3) ; retour vide silencieux PASS ; couverture FR FAIL (FR-007) ;
surface gelée PASS ; décisions verrouillées PASS ; fichiers partagés PASS ; fragilité PASS.

Vérifié conforme : pgTAP 126 suites (seuls les 3 échecs connus) ; Jest 93 suites, 1 225 passés, 2 ignorés ; concurrence 9
suites, 43 passés ; générateurs identiques ; scénario : mêmes soldes et montants ; mutations des contrôles toutes détectées ;
prettier, eslint, tsc verts.
