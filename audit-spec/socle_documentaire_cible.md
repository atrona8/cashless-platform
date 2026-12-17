# Socle documentaire cible (proposition, à valider)

État : **proposition de D00**, avant les réponses de Q-D00-01 à Q-D00-08. Principe : un fait vit dans un seul document. Rien n'est supprimé sans accord : « retirer » veut dire déplacer vers `docs/archive/` avec un bandeau.

## Documents de référence conservés

| Document cible | Rôle | Public | Contenu obligatoire | Autorité | Taille conseillée |
|---|---|---|---|---|---|
| `docs/SPECIFICATION.md` | Règles du produit | IA et humain | Exigences, états, invariants, interdits, exemples chiffrés ; règle de priorité unique | Rang selon Q-D00-01 | Découper par domaine si > 150 Ko (D16) |
| `packages/ledger-sql/schema_grand_livre_cashless.sql` et migrations | Modèle de données | IA | Schéma à jour des ADR « Acceptée » | Selon Q-D00-01 | — |
| `packages/contracts/openapi.yaml` | Contrat d'API | IA | Opérations, rôles, erreurs, exemples | Normatif | À indexer par groupe d'opérations |
| `docs/sync_protocol.md` | Protocole hors ligne | IA | Algorithme, contrôles, reprises | Normatif | ≤ 80 Ko |
| `docs/DECISIONS_ADR.md` | Pourquoi | IA et humain | Statut normalisé (Acceptée, Proposée, Remplacée) et date en champ à part, alternatives, conséquences | Décisions | À découper par plage de numéros |
| `docs/POINTS_OUVERTS.md` | Ce qui n'est pas tranché | Humain | Seulement les points ouverts ; les consignations d'une mission close vont dans `docs/archive/` | Aucune | ≤ 100 Ko |
| `PRD.md` | Besoin | Humain | Besoin et décisions de cadrage | Rang le plus bas | — |
| `CLAUDE.md` | Consignes à l'IA | IA | Conventions, invariants, interdits, zones sensibles, procédure en cas d'ambiguïté, définition de « terminé » | Projet | ≤ 20 Ko |

## Documents à créer

| Document | Rôle | Contenu |
|---|---|---|
| `docs/REGISTRE-EXIGENCES.md` ou `.csv` (selon Q-D00-06) | Traçabilité | Identifiant stable, énoncé atomique, §SPEC, ADR, tests, mission, statut |
| `docs/CARTE-DU-CODE.md` | Quel module porte quelle exigence | À produire plus tard : le code n'est pas lu dans cet audit |
| `docs/JOURNAL-DES-CHANGEMENTS.md` | Historique des corrections de documents | Document, section, avant/après, décision source |

## Documents à mettre à jour sans changer de rôle

`README.md` (ordre de lecture, état des points ouverts), `docs/01` à `docs/09` (synchroniser avec la revue v3, puis laisser `spec-kitty-docs-maintain` les tenir), `PROMPTS-A-ENVOYER.md` (missions de la revue v3, Q-D00-05).

## Documents à archiver (selon Q-D00-03 et Q-D00-04)

`docs/copie-2026-10-23/` ; `docs/SPECIFICATION-2.0-CIBLE.md`, `docs/CHANGEMENTS_2.0.md`, `docs/CHANGEMENTS-PRODUIT-SPEC-2.0.md` si la SPEC 2.0 est incorporée ou abandonnée ; `docs/REVUE_COHERENCE.md` et `docs/REVUE_COHERENCE_2.md` (déjà archivées dans leur en-tête).

## Documents non lus : à décider

12 fichiers `.docx`, 31 dossiers `docs/passation-*`, `docs/SERVICES-EXTERNES.md`, `docs/comportement-utilisateurs.md`, `docs/REPONSE-ENDPOINTS-BACKOFFICE-9B.md`, `kitty-specs/`.
