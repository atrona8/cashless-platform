# Notes d'architecture : mission back-office-finition-01M9DCFY

> État : **plan finalisé le 09/12/2026, non mergée**. Rien n'est codé. ADR et points ouverts de l'écart de contrat : à écrire par le lot du contrat (IC-02), numéro d'ADR attribué par lui (ADR-329 et suivants).

## Composant(s) introduit(s) ou modifié(s) par cette mission
- Aucun conteneur nouveau, aucune table nouvelle ; une migration `0115_*.sql` seulement si des fonctions de lecture ou de retrait sont nécessaires (droits dans `post-roles.sql`, jamais de nom de rôle dans une migration).
- API : `identity/platform-admins/` (`listPlatformAdmins`, `revokePlatformAdmin`), `kyc/` (`listKycVerifications`), `cash-deposits/` ou finance (`listCashDeposits`).
- Back-office (Next.js 15) : composants partagés `combobox`, `side-panel`, `date-field` écrits dans le projet ; neuf dossiers d'écrans nouveaux ; générateur `scripts/gen-audit-codes.mjs` ; copie du catalogue des réglages ; glossaire `docs/i18n/glossaire.md`.
- Dépendance de développement unique : `@axe-core/playwright` (accessibilité, version exacte, `npm audit`, licence MPL-2.0 vérifiée, absente de l'image de production).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Quatre opérations ajoutées au contrat (`listPlatformAdmins`, `revokePlatformAdmin` avec réauthentification, `listKycVerifications`, `listCashDeposits`), DM `01M9DD8DCXEVPTDNM68BQWG8GN` | PLT-10, OPE-15/ORG-21 et ORG-23 n'ont aucune lecture | version réduite front seul, écartée par le porteur |
| `@axe-core/playwright` en dépendance de développement, DM `01M9DDQSB634H728VW9ED8KWXX` | couverture du contrôle d'accessibilité (NFR-003) | tests clavier seuls, écartés |
| Composants partagés écrits dans le projet (R-02) | pile sans paquet d'interface (`docs/08-pile-logicielle.md`) | Radix, Headless UI |
| Pages dédiées qui réutilisent les composants existants (R-03) | pas de réécriture de la finance, de la recherche, du KYC | déplacer les onglets |
| Listes d'audit générées du code (union `AuditAction`, littéraux `objectType`, `INSERT INTO audit_log` du SQL), test d'écart (R-04) | aucune lecture au contrat, front seul | lecture ajoutée au contrat |
| Copie du catalogue des réglages comparée au catalogue de l'API par un test (R-05) | le back-office n'importe rien de l'API | exposer le catalogue au contrat |
| Traductions es, it, pt par agents, relecture d'un agent distinct, glossaire commun ; relecture native en point ouvert (C-007) | volume (~1 900 clés × 3) | traducteur humain avant la fin |
| Configurations de paiement distinguées par les champs existants seulement | aucun libellé ajouté au contrat | libellé libre |

## Écart de sécurité soumis et accepté au plan (règle 1)
Les quatre opérations ajoutées **élargissent ce que deux rôles peuvent lire** (identifications des clients, dépôts d'espèces) et ajoutent un retrait mieux gardé que `revokeRole` (renforcement : réauthentification). Droits confirmés par le porteur le 09/12/2026 : `PLATFORM_ADMIN` seul pour les deux opérations de la plateforme ; `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` (`event_id` obligatoire) pour les identifications, sans aucun champ de plus que `KycVerification` (quatre derniers caractères de la pièce) ; `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` pour les dépôts de leur portée ; 404 hors portée ; superviseur, caissier et plateforme exclus des identifications. Dette à nommer par le lot du contrat : OP, ADR, test qui échoue si la limite s'élargit, report dans `PROMPTS-A-ENVOYER.md` et `PRD.md` (règle 3). Garde-fous : dernier administrateur vérifié et retrait écrit dans une même transaction avec verrou, balayages d'isolement étendus, matrice `x-roles`.

## Fichiers à faire relire par une personne (règle 4, prévus)
`packages/ledger-sql/post-roles.sql` et la migration `0115` si elle existe, `tests_14k_rights.sql`, services et contrôleurs des quatre opérations, `tools/contract-stability/contract-baseline.json` et `x-roles/roles.json`, semis de démonstration gardé.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » (ligne de la mission 14k).

## Nécessaire pour cette mission ? Oui : trace l'écart au « front seul », la dépendance nouvelle et les droits des quatre opérations.
## Complet ? Oui pour le plan (09/12/2026) ; vue C4 non redessinée (aucun conteneur nouveau) ; à recaler après la revue. Proposition de l'Agent, questions posées au porteur, réponse en attente.
## Validé par : agent (proposition), à confirmer par le porteur
