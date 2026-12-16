# Modèle de données : mission AU

AU ne crée aucune table métier. Changements :

## `app_user` (marque de synchronisation, migration `0134`)

| Champ | Type | Règle |
|---|---|---|
| `kc_sync_pending` | `boolean NOT NULL DEFAULT false` | Vrai quand la propagation d'une réactivation au royaume `cashless` a échoué. Posé et effacé seulement par les fonctions `app_user_mark_kc_sync(uuid, boolean)` (SECURITY DEFINER, EXECUTE à `cashless_app` et `cashless_maint` dans `post-roles.sql`). |

Transitions : réactivation réussie en base et échec de Keycloak, alors `true` ; rattrapage réussi par le travailleur,
alors `false`. Une désactivation ultérieure efface la marque.

## `user_reactivate` (resserré, `0134`)

Un acteur de la plateforme (`operator_id IS NULL`) ne réactive qu'une cible dont tous les rôles actifs, au moins un,
sont `OPERATOR_ADMIN`, avec ou sans `app.operator_id`. Tout autre cas rend `CL001`, le même refus qu'aujourd'hui.

## Idempotence du processus `vendor-pin` (mémoire du processus, aucune table)

| Clé | Valeur | Durée |
|---|---|---|
| clé d'idempotence (UUID) | résultat `{status, code}` | 10 min |

Aucun PIN, aucune empreinte ni aucun code d'activation n'est gardé.

## Liste fermée du compte de service `cashless-terminal`

Avant : créer le miroir, activer ou désactiver, poser le PIN, retirer le PIN, lever le blocage, lire l'état de blocage
(`bruteForceStatus`) ; plus l'échange direct (client de session).
Après : `bruteForceStatus` est remplacé par la recherche d'un compte par identifiant (lecture seule). Le nombre
d'actions est inchangé.

## Écrans (entité « Écran » de la spécification)

Fiches `screens.json` ajoutées : PLT-12, OPE-19, ORG-13b. Écrans gardés hors maquette et désormais décrits : BO-02 à
BO-05, BO-09 à BO-15, BO-17. Fusionnés : BO-01 (dans les accueils), BO-06 à 08 (avec OPE-07, ORG-04 et PLT-05),
BO-16 (dans ORG-20).
