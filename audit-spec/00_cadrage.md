# Cadrage de l'audit (phase 0)

Date : 17/12/2026. Branche : `revue-specification-v3`, point de départ `ca11bca`. Mode : style bref dans la conversation, fichiers complets.

## 1. Décisions de cadrage (réponses du 17/12/2026)

| Sujet | Décision |
|---|---|
| Lecture du code | **Non** (décision du 17/12/2026 à 17:16, qui remplace une première réponse « oui, en lecture seule »). Aucun fichier de `apps/`, `packages/` (hors les documents de la liste) ni `tools/` n'est lu. Tout écart document/code est `INDÉTERMINÉ` ; pas de fichier `ecarts_spec_code.csv`. |
| Rigueur | **Standard** : sections clés de chaque domaine, constats BLOQUANT et MAJEUR détaillés, MINEUR groupés. |
| Domaines | **Appliquer** : D02, D03, D04, D05, D06, D08, D09, D10, D13, D14, D16. **Allégé** : D00, D01, D07, D11, D12, D15. **D17** en dernier. |
| Fichiers hors liste autorisés | `README.md`, `CLAUDE.md`, `docs/SPECIFICATION-2.0-CIBLE.md`, `docs/DOSSIER-DESIGN-BACKOFFICE.md`, `docs/REVUE_COHERENCE.md`, `docs/REVUE_COHERENCE_2.md`, `docs/01` à `docs/09`, `docs/ANALYSE-IMPACT-REGLEMENTAIRE.md`. |
| Autres fichiers | Demander avant de lire (par exemple `PROMPTS-A-ENVOYER.md`, `kitty-specs/`, `docs/Mission-*.docx`, `docs/SERVICES-EXTERNES.md`, `docs/comportement-utilisateurs.md`). |

Ajout du 18/12/2026 (D-008) : `PROMPTS-A-ENVOYER.md` et les `spec.md` de `kitty-specs/` sont autorisés en lecture.

Hypothèses prises sans question (à corriger si fausses) :

- **Éléments gelés** : la vision du produit, le périmètre V1 (passerelle locale reportée en V2, ADR-304), le modèle de fonds `PLATFORM` (1 UV = 1 FCFA, base XOF), l'absence de remboursement du solde (ADR-302, ADR-309) et le modèle économique (frais en `fee_rule`).
- **Décideur** : toi pour tous les domaines. Les questions juridiques (D10, plafonds, monnaie électronique) peuvent partir chez le juriste ; je les marque alors « à relayer ».
- **Sortie** : `audit-spec/` sur la même branche, commit et push à la fin de chaque domaine, par `&&`.

## 2. Cartographie

### Documents de la liste fermée

| Fichier | Lignes | Taille | Rôle | Maturité apparente |
|---|---|---|---|---|
| `docs/SPECIFICATION.md` | 1 647 | 210 Ko | Spécification normative (§0 à §17, annexe A) | Détaillée, revue v3 faite sur §3.2, §4, §6.3, §9.3, §12.1 |
| `packages/ledger-sql/schema_grand_livre_cashless.sql` | 3 171 | 209 Ko | Schéma de référence | **En retard sur les ADR** (voir §14.2 de la SPEC) |
| `PRD.md` | 1 132 | 121 Ko | Besoin et missions | Récent, historique des missions |
| `docs/DECISIONS_ADR.md` | 7 488 | 860 Ko | 388 ADR, append-only | Très dense |
| `packages/contracts/openapi.yaml` | 26 500 | 1,06 Mo | Contrat d'API | Très détaillé, édition par texte seulement |
| `docs/sync_protocol.md` | 949 | 74 Ko | Protocole hors ligne | Complet |
| `docs/POINTS_OUVERTS.md` | 5 178 | 579 Ko | Points ouverts et consignations par mission | Très dense ; §20 : OP-N354 à OP-N366 |

### Documents autorisés en plus

`docs/` : 78 entrées dont une documentation continue (`01` à `09`), des revues de cohérence (`REVUE_COHERENCE*.md`), `ANALYSE-IMPACT-REGLEMENTAIRE.md`, `SPECIFICATION-2.0-CIBLE.md`, `DOSSIER-DESIGN-BACKOFFICE.md`, des fiches de mission `.docx`.
`kitty-specs/` : 35 missions. `PROMPTS-A-ENVOYER.md` : découpage des missions.

### Code (NON LU : liste indicative établie par comptage de fichiers, sans en lire le contenu)

| Dossier | Fichiers (ts, tsx, sql, py, dart) | Contenu |
|---|---|---|
| `apps/` | 2 606 | `api`, `back-office`, `gateway` |
| `packages/` | 1 382 | `ledger-sql` (123 migrations, tests pgTAP, générateurs), `contracts` (OpenAPI), autres |
| `tools/` | 33 | CI locale, outils |

Les apps mobiles (terminal Android, app festivalier) ne sont pas dans les dossiers listés ; à confirmer en D00. Le code n'étant pas lu, D11, D13 et D16 ne peuvent pas dire quel module porte quelle exigence : la carte du code reste à produire plus tard.

## 3. Déjà acquis, à ne pas refaire

Voir la section 2 du prompt : législation, contrat et cycle de l'événement (ADR-383 à ADR-392), hors ligne par événement (ADR-393), alignement des ventes sur ADR-122 et ADR-333, erreurs de vente du §5.7. Points ouverts déjà consignés : OP-N354 à OP-N366 (premier tour de questions).

## 4. Règles de travail confirmées

1. Jamais de lecture ni de modification du code, ni des `.sql` générés de `packages/ledger-sql/` (seul `schema_grand_livre_cashless.sql` est lu, comme document).
2. Jamais de modification des documents sources pendant l'audit.
3. Tout écart qui affaiblit la sécurité est soumis à toi avant d'entrer dans une décision.
4. Priorité en cas de contradiction : tests exécutables > schéma SQL, `openapi.yaml`, `sync_protocol.md` > SPEC > PRD (§0.3).
5. Le code n'est pas lu : les écarts document/code sont marqués `INDÉTERMINÉ` et les tests exécutables cités par les documents ne sont pas vérifiés.

## 5. Prochaine étape

Après ta validation : D00 (état des lieux, inventaire, socle documentaire cible), puis D01 allégé, puis D02. Les 13 points ouverts OP-N354 à OP-N366 forment le premier tour de questions.
