# Notes d'architecture : mission back-office-cycle-evenement-01M96NC3

> État : **planifiée (plan finalisé le 06/12/2026, plan `5284e750`, artefacts `824fad71`), prévu, non implémenté** (mission 14e, cycle de l'événement de l'organisateur). Décisions de l'entretien : 5 DM (4 au specify, 1 au plan). Sources : `plan.md`, `research.md`, `data-model.md`, `contracts/bff-operations.md`.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, **prévu**) :
  - **Relais** (`src/server/bff/operations.ts`, `validate.ts`) : liste fermée portée de **73 à 87 opérations** (14 de plus : `createEvent`, `updateEvent`, `getEventStatusConditions`, `getEventOfflineRisk`, `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy`, `listEventClosingSteps`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus`, `getMerchant`, `listUsers`) ; paramètre `step` validé contre l'énumération du contrat ; test de borne relevé (73 à 87) et vérification par script que chaque ajout correspond au contrat.
  - **Libellé d'objet** (`src/components/object-label.tsx`, `src/lib/names/`) : composant `ObjectLabel`, table fixe type vers opération de lecture, garde `can(operation)` avant tout appel, cache TanStack Query par (type, identifiant) dédoublonné, repli sur l'identifiant seul ; **aucun stockage dans le navigateur**. Repris dans environ 43 fichiers d'écran existants (missions 14b à 14d).
  - **Écrans** (`src/features/events/`, routes `events/**`) : création, vue d'ensemble, réglages par onglets, politique hors ligne, clôture ; écritures par `useWrite` et réauthentification récente.
  - **Carte des écrans** (`screen-map.json`, `nav-model.ts`) : entrées de la barre de l'organisateur actives, carte reclassée ; parcours de captures étendu au compte `orga.demo`.
- **API centrale et `packages/contracts`** : inchangés (C-001) ; `x-roles` inchangés (C-002) ; **aucune route nouvelle de l'API, mais 14 opérations de plus relayées par le back-office**.
- Aucune base, aucun conteneur, aucune dépendance nouvelle (C-003) ; aucun style en ligne (CSP).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Relais étendu de 14 opérations, liste fermée bornée par test | seule porte du navigateur vers l'API ; l'API reste seule juge des rôles | relais générique par motif de chemin (ouvre tout le contrat) |
| Libellé « Nom · identifiant abrégé » par un composant commun et un résolveur à cache (DM-01M96ND9G5CGMK6XZ28AV1RT6D) | un seul endroit pour la règle de droit et de repli ; lecture de nom dédoublonnée (NFR-004) | recopier la lecture dans chaque écran |
| Nom lu seulement si le rôle peut déjà appeler l'opération (NFR-003) | aucun droit nouveau, aucun appel refusé | lire les noms par une opération dédiée plus large |
| Personnes : `listUsers`, nom d'affichage seul, jamais e-mail ni téléphone, une liste en cache par page (DM du plan 01M96P50HQR9Q4T99ACWB6HZTA) | pas de lecture unitaire au contrat ; NFR-007 | identifiant seul pour les personnes |
| Vue d'ensemble : valeurs de l'API seules, une erreur par carte (DM-01M96NDR5FTYP23ZBK87A73DNV) | aucun total recalculé côté back-office | agrégats calculés à l'écran |
| Clôture : aperçu imposé, puis confirmation et réauthentification (DM-01M96NDZHRDEHS153V58JFARH0) | étape irréversible, l'API reste seule juge des conditions | exécution directe |
| Écrans réservés à l'administrateur de l'organisateur (DM-01M96NDGTSN0PRMJ2F1W9R67RN) | restriction côté interface ; `x-roles` inchangés | ouvrir aussi au prestataire |

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026)

**Aucun écart prévu au plan** : aucun droit élargi, aucune garde retirée, aucun secret exposé, aucun faux. **Élargissement nécessaire du relais** (14 opérations, `x-roles` inchangés, l'API seule juge) décrit dans le besoin et la spécification, borné par test (NFR-001). Risques nommés au plan : résolution des personnes par liste paginée (repli sur l'identifiant seul au-delà d'une limite de pages), régression visuelle sur environ 43 fichiers, clôture irréversible (aperçu imposé). Fichiers à faire relire par une personne (règle 4) : liste du relais (`apps/back-office/src/server/bff/operations.ts`, `validate.ts`), écrans de clôture, résolveur de noms.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (relais étendu à 87 opérations, écrans de l'événement, composant de libellé), table « Décisions notables » ; `docs/07-api-reference.md` (aucune route nouvelle, 14 opérations relayées en plus). `docs/03-context-diagram.md`, `docs/08-pile-logicielle.md` et `docs/09-class-diagram.md` non touchés : aucun système externe, dépendance ni table nouveaux.

## Nécessaire pour cette mission ? Oui : élargissement du relais (surface de sécurité), résolveur de noms transversal et clôture irréversible ; proposition de l'Agent le 06/12/2026.
## Complet ? Oui pour le plan (à recaler après la revue : nombre réel de fichiers repris, routes, restes) ; proposition de l'Agent le 06/12/2026.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
