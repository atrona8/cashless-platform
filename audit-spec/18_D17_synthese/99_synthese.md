# Synthèse transverse de l'audit (D17)

Date : 19/12/2026. Code non lu. Documents sources non modifiés. Écrit uniquement dans `audit-spec/`.

## 1. Chiffres

- 122 constats : 3 BLOQUANT, 94 MAJEUR, 23 MINEUR, 2 INFO (D00 à D16).
- 83 questions : 81 répondues, 2 non tranchées (Q-D08-06, Q-D09-04). 78 décisions (D-001 à D-078), mises à jour le 21/12/2026.
- Aucun domaine n'a de constat sans question, sauf les constats MINEUR groupés (traités en phase 3).
- Matrice constat → question → statut : `matrice_tracabilite.csv`.

## 2. Les trois bloquants

| Constat | Sujet | État |
|---|---|---|
| C-D00-001 | Trois règles de priorité entre sources | Corrigé par D-001 (ADR accepté prime sur le schéma), ADR-394 à appliquer |
| C-D02-001 | Voir registre | Tranché par D-013, à appliquer |
| C-D04-001 | Remboursement des UV d'un événement annulé | Tranché par D-022, à appliquer et à faire relire par le juriste |

## 3. Thèmes qui traversent plusieurs domaines

1. **Plusieurs vérités pour une même règle** (D00, D02, D05, D06, D11, D16). SPEC en vigueur, cible 2.0, ADR, schéma, contrat et PRD se contredisent par endroits. Une IA ne sait pas quelle source suivre. Réponse : D-001, bandeaux « non normatif », table des ADR remplacés (Q-D16-01, 02).
2. **Le chiffré n'est pas mesurable** (D08, D13). Disponibilité, charges, RPO/RTO et critères d'acceptation manquent ; §15 n'a pas de §16 pour la moitié des exigences (C-D08-006, C-D13-002).
3. **Sécurité écrite pour un seul cas** (D09, D10, D12). Bracelets traités, mais pas MFA, sessions, iOS, journaux, journal d'audit non scellé, anonymisation face au grand livre scellé (C-D09-001 à 007, C-D10-004).
4. **Hors ligne et versions** (D06, D08, D14). Pas de politique de compatibilité du protocole, ni de profil de charge de la reconnexion (C-D08-003, C-D14-002).
5. **Exploitation absente** (D12, D14, D15). Environnements, déploiement, retour arrière, astreinte, registre des risques : rien n'est écrit (C-D12-001 à 004, C-D15-001).
6. **Juriste et expert-comptable sur le chemin critique** (D04, D10, D15). Même dépendance citée dans quatre domaines : un dossier unique est proposé (Q-D10-08, C-D15-004).
7. **Décisions sans effet tant qu'une mission ne les applique** (D-006, D-030). Les changements d'API et de schéma partent en une seule mission de la revue v3.

## 4. Contradictions entre domaines à surveiller

- D07 (langues) et D10 (consentement, `locale` absent du contrat) : le contrat doit recevoir `locale` et `whatsapp_opt_in` en même temps (version unique, D-030).
- D09 (journal d'audit non scellé) et D10 (anonymisation) : sceller le journal empêche de le corriger ; la règle d'anonymisation doit être décidée avec le scellement.
- D08 (partitionnement de `posting`) et D14 (migration) : partitionner une table existante suppose la règle de migration de C-D14-001.
- D13 (critère 7, tests V2) et décision de reporter la passerelle en V2 (ADR-304) : le critère doit être déplacé en V2, sans toucher au périmètre gelé.

## 5. Éléments gelés : conflits relevés

Aucun constat ne remet en cause la vision, le modèle économique, les UV ou le régime de l'argent. Les constats D04 et D10 touchent au régime réglementaire seulement pour demander un avis écrit du juriste, sans le remettre en question.

## 6. Limites de l'audit

- Code non lu (décision du 17/12/2026) : tout constat sur l'écart doc/code est `INDÉTERMINÉ` ou fondé sur les noms de fichiers.
- Recherches par mots dans le texte : un résultat négatif signale l'absence dans les fichiers lus, pas dans tout le dépôt.
- Fichiers non lus faute de permission : `docs/SERVICES-EXTERNES.md`, `docs/i18n/glossaire.md`, `docs/audit-ui-ux/`, `docs/comportement-utilisateurs.md`, `docs/procedure-*.md`, contenus des workflows et de `tools/`.
- Les chiffres de volume (par exemple environ 2 millions de lignes par soirée) sont des estimations, marquées comme telles.

## 7. Avant la phase 3

Conditions du prompt de mise à jour : tous les domaines clos, constats BLOQUANT résolus ou acceptés, tout écart tranché, socle documentaire validé, et votre accord explicite. Les domaines D07 à D16 sont répondus ; restent deux questions non tranchées, D-050 à confirmer, les versions mobiles minimales à fournir et la validation du socle documentaire.

## 8. Ordre de réponse proposé

1. Sécurité et argent d'abord : D09 (Q-D09-01 à 08), D10 (Q-D10-01 à 08).
2. Puis les vérités uniques : D16, D11, D07.
3. Enfin exploitation, tests, migration, risques : D12, D13, D14, D15, D08.
