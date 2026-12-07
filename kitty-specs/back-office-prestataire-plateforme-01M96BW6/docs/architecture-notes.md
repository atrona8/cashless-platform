# Notes d'architecture : mission back-office-prestataire-plateforme-01M96BW6

> État : **implémentée, revue terminée le 06/12/2026 (7 lots approuvés, lane-g `165e4daf`), non consolidée sur feat, non fusionnée** (mission 14d, écrans du prestataire et de la plateforme). Recalé le 06/12/2026 sur le code de la lane finale ; ADR-319, OP-N256 à OP-N261. Sources : `plan.md`, `research.md` R-01 à R-07, `data-model.md`, `contracts/bff-operations.md`. Décision consignée : **ADR-319**.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, **prévu**) :
  - **Relais** (`src/server/bff/operations.ts`, `validate.ts`) : liste fermée portée de **51 à 73 opérations** (22 de plus ; les 23 de la mission moins `listOrganizers`, déjà relayée) ; écritures déclarées par l'assistant `post()` existant (clé d'idempotence, garde de réauthentification) ; `BffOperation` gagne `intParams` : paramètre de chemin **entier strict** pour `key_index` (0 à 65535, chiffres seuls), tous les autres identifiants restent des UUID ; corps `none` pour rotation et retrait. Bornes des tests relevées de 51 à 73, liste attendue écrite en dur.
  - **Écrans** : routes `platform`, `operators`, `jurisdictions`, `organizers`, `tag-keys` (10 routes pour 11 écrans) ; `features/{platform,operators,jurisdictions,organizers,tag-keys}` ; **9 routes réalisées** (le plan en annonçait 10) ; `features/contracts` partagé par les deux types de contrat (même schéma `ContractVersionCreate`).
  - **Carte des écrans** (`screen-map.json`) : reclassement des 11 écrans, entrées de la barre dégrisées selon `can(op)` ; `carte-ecrans.md` régénéré.
- **API centrale et `packages/contracts`** : inchangés (C-001) ; **aucune route nouvelle de l'API, mais 22 opérations de plus relayées par le back-office**.
- Aucune base, aucun conteneur, aucune dépendance nouvelle (C-002) ; sessions, CSP et middleware non touchés.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Relais étendu de 22 opérations, liste fermée et bornée par test (R-01) | seule porte du navigateur vers l'API ; l'API reste seule juge des rôles (`x-roles`) | relais générique par motif de chemin (ouvre tout le contrat) |
| Paramètre de chemin entier strict `key_index` (R-02) | refuser signe, espaces, zéros de tête, notation exponentielle ; restriction | accepter toute chaîne numérique |
| Réponse `202` affichée « en attente » avec lien vers la demande, sur le modèle de la configuration PSP (R-03) | FR-015 : jamais un succès avant exécution | mise à jour locale optimiste |
| Formulaires à plusieurs champs : `useWrite` et `ReauthPrompt` directs (R-04) | comme l'identification et le brouillon PSP de la 14b | `WriteDialog` (un seul champ) |
| `features/contracts` partagé (R-05) | un seul formulaire de version pour deux contrats | deux copies |
| Clés : propriétés de `TagKey` et `TagKeyJob` seules, suffixe de référence non secret, aucun secret demandé (R-06, NFR-002) | aucune valeur secrète n'entre dans le navigateur | afficher davantage de métadonnées de KMS |
| PLT-01 réduit à la trésorerie (DM-01M96BX8AH8ZA10XAPEC3FJDES) ; `rules` en lecture (DM-01M96BXFN1F1WH75Y6MF81KP61) ; créations directes incluses (DM-01M96C7SVVQ4JAJ0MS81D74HAB) | décisions du porteur | indicateurs inventés ; `rules` en JSON libre ; créations reportées |

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026)

**Aucun écart codé** (ADR-319 : aucun droit élargi, aucune garde retirée, aucun secret exposé, aucun faux). Restes OP-N256 à OP-N261 sans lien avec un affaiblissement ; OP-N257 (`last_error` affiché tel quel) à trancher par le porteur. Relecture humaine demandée : OP-N260. **Élargissement nécessaire du relais** (22 opérations, `x-roles` inchangés, l'API seule juge) : décrit dans le besoin et la spécification, accepté par le porteur (PROMPTS 14d), borné par test ; le type entier strict est une restriction. Aucun faux introduit. Fichiers à faire relire par une personne (règle 4) : `apps/back-office/src/server/bff/operations.ts`, `src/server/bff/validate.ts`, et les écrans des clés des bracelets (`features/tag-keys/**`).

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (relais étendu à 73 opérations, nouveaux écrans), table « Décisions notables » ; `docs/07-api-reference.md` (aucune route nouvelle, 22 opérations relayées en plus). `docs/03-context-diagram.md`, `docs/08-pile-logicielle.md` et `docs/09-class-diagram.md` non touchés : aucun système externe, dépendance ni table nouveaux.

## Nécessaire pour cette mission ? Oui : élargissement du relais (surface de sécurité) et découpage du front par famille d'écrans ; proposition de l'Agent le 06/12/2026.
## Complet ? Oui, recalé sur l'implémentation (73 opérations, 9 routes, ADR-319) ; proposition de l'Agent le 06/12/2026.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026, recalées après la revue).
