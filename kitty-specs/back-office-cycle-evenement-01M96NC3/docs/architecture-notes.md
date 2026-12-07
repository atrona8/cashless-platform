# Notes d'architecture : mission back-office-cycle-evenement-01M96NC3

> État : **implémentée, revue terminée (WP01 à WP09 approuvés le 07/12/2026), acceptation et consolidation à venir (non mergée)** ; code dans la lane i (fusion des lanes c à h), pas encore sur `feat` (mission 14e, cycle de l'événement de l'organisateur). Décisions de l'entretien : 5 DM (4 au specify, 1 au plan). Sources : `plan.md`, `research.md`, `data-model.md`, `contracts/bff-operations.md`.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, **livré dans la lane i**, 97 fichiers d'application touchés) :
  - **Relais** (`src/server/bff/operations.ts`, `validate.ts`) : liste fermée portée de **73 à 87 opérations** (14 de plus, **livré** ; trois d'entre elles, `updateEvent`, `setEventOfflinePolicy`, `setDeviceOfflinePolicy`, portent une propriété `upstream` `PATCH`/`PUT` que seul `api-client.ts` lit : le navigateur n'envoie que `POST` et `route.ts` n'exporte ni `PATCH` ni `PUT`, testé) : `createEvent`, `updateEvent`, `getEventStatusConditions`, `getEventOfflineRisk`, `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy`, `listEventClosingSteps`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus`, `getMerchant`, `listUsers`) ; paramètre `step` validé contre l'énumération du contrat ; test de borne relevé (73 à 87) et vérification par script que chaque ajout correspond au contrat.
  - **Libellé d'objet** (`src/components/object-label.tsx`, `src/lib/names/`) : composant `ObjectLabel`, table fixe type vers opération de lecture, garde `can(operation)` avant tout appel, cache TanStack Query par (type, identifiant) dédoublonné, repli sur l'identifiant seul ; **aucun stockage dans le navigateur**. Repris dans **27 fichiers** de `apps/back-office/src` (le plan annonçait environ 43) ; restes de FR-013 consignés (OP-N266). Les personnes viennent de `listUsers`, limitée à 5 pages de 100, `display_name` seul.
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
| Écrans réservés à l'administrateur de l'organisateur (DM-01M96NDGTSN0PRMJ2F1W9R67RN), **limités aux pages nouvelles** | restriction côté interface (`RequireOperation`, `OrganizerOnly`, masquage `useIsOrganizer`) ; la liste et la fiche d'événement existantes restent ouvertes aux rôles qui les ont ; `x-roles` inchangés, l'API seule juge | ouvrir aussi au prestataire ; réserver aussi la fiche existante (aurait retiré un accès) |
| Réglages : `updateEvent` réparti par rôle, un envoi par rôle, `status` jamais envoyée (écart de l'implémentation, `interfaces.md` §3 bis) | respecte les `x-roles` du contrat par clé | un seul corps avec toutes les clés |
| Écritures de la 14e : clé d'idempotence neuve après un refus 4xx définitif (remontage de `key={attempt}`), jamais après `REAUTH_REQUIRED`, 5xx ou erreur réseau ; défaut restant dans la 14b (OP-N267) | l'API rejoue le refus sous la même clé (`409`) | modifier `useWrite` (hors périmètre de la mission) |
| Clôture : aperçu obligatoire, aperçu remis à zéro après exécution, double envoi bloqué, étapes en `SETTLING` seulement ; attente d'approbation gardée en mémoire (OP-N270) | étape irréversible ; course aperçu / envoi corrigée à la relecture | état persistant de l'attente |

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026)

**Aucun écart** : aucun droit élargi, aucune garde retirée, aucun secret exposé, aucun faux gardé (ADR-320, de la lane i). **Élargissement du relais** (14 opérations, `x-roles` inchangés, l'API seule juge) borné par test à 87 ; **méthodes amont `PATCH`/`PUT`** sur 3 opérations, acceptées par le porteur (DM `01M96Q6DP6BM1B8CWQP53D31DD`, 06/12/2026) et bornées : le navigateur n'envoie que `POST`. **Renforcement à prévoir (OP-N265, pas un écart)** : les clés de cache des noms ne contiennent pas l'`operatorId` ; sans risque tant que le profil est fixe par session. **Restes consignés** : OP-N263 à OP-N270 (lane i, non encore sur `feat`).

**Fichiers à faire relire par une personne (règle 4, OP-N264)** : `apps/back-office/src/server/api-client.ts`, `src/server/bff/operations.ts`, `src/server/bff/validate.ts`, `src/lib/names/use-object-name.ts`, `src/features/offline-policy/level-panel.tsx`, `src/features/closing/step-panel.tsx`, `status-transition.tsx`, `write-feedback.tsx`. L'agent qui a écrit le code ne vaut pas relecture indépendante.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » (relais étendu à 87 opérations, écrans de l'événement, composant de libellé), table « Décisions notables » ; `docs/07-api-reference.md` (aucune route nouvelle, 14 opérations relayées en plus). `docs/03-context-diagram.md`, `docs/08-pile-logicielle.md` et `docs/09-class-diagram.md` non touchés : aucun système externe, dépendance ni table nouveaux.

## Nécessaire pour cette mission ? Oui : le relais passe à 87 opérations avec méthodes amont `PATCH`/`PUT`, un résolveur de noms à cache et des écrans d'écriture irréversible apparaissent ; décisions recalées sur le code (07/12/2026) ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui, recalé sur la lane i ; vue C4 non redessinée (aucun conteneur nouveau) ; ADR-320 et OP-N263 à N270 à rattacher à la consolidation ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
