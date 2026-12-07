---
affected_files: []
cycle_number: 1
mission_slug: back-office-cycle-evenement-01M96NC3
reproduction_command:
reviewed_at: '2026-12-07T09:42:02Z'
reviewer_agent: claude
wp_id: WP06
---

# WP06 : retour de relecture (rejet, 2 constats a corriger, 1 a consigner)

Verifie OK : cles (ORGANIZER_KEYS = les 12 cles du contrat, OPERATOR_KEYS = les autres, aucune hors schema), `updateBody` ne garde que les cles de l'organisateur changees (jamais `status`), funds_holder editable seulement en DRAFT, 202 sans valeur locale (remontage), statuts CLOSING..CLOSED en lecture seule, OrganizerOnly + RequireOperation, aucun style, fr/en. Jest 46/46, eslint, prettier, typecheck : verts.

## C1 (a corriger) : renvoi apres 4xx avec la meme cle d'idempotence
Le contrat et `idempotency.interceptor.ts` de l'API enregistrent toute reponse 4xx sous la cle, puis rejouent. Apres un 422/403, la saisie corrigee part avec la meme cle et un autre corps : l'API repond `409 IDEMPOTENCY_KEY_REUSED`. Dans `event-settings.tsx`, `conflictSeen = failure?.status === 409` verrouille alors tout l'ecran avec le message « l'evenement a change d'etat » : faux et bloquant, la personne ne peut plus corriger sans recharger.
Moyen prevu sans toucher `useWrite` : une cle par montage ; il suffit de remonter le composant qui porte `useWrite` quand le corps envoye change apres un echec (ex. sous-composant `Sender` rendu avec `key={JSON.stringify(body)}`, ou compteur incremente a chaque modification de champ apres un echec), sans perdre la saisie (l'etat `current` reste dans le parent). La cle reste stable pour les essais a corps identique (reauth, double clic), ce que NFR-002 exige.
Test a ajouter : 422 puis saisie corrigee, le second envoi porte une cle differente ; reauth : meme cle.

## C2 (a corriger) : 409 = CONFLICT_STATE seulement
Ne verrouiller le formulaire que pour `failure.code === 'CONFLICT_STATE'` ; `IDEMPOTENCY_KEY_REUSED` / `IDEMPOTENCY_KEY_IN_PROGRESS` passent par `messageForFailure` (errors.*.json les traduit deja). Test : 409 `IDEMPOTENCY_KEY_REUSED` ne verrouille pas.

## C3 (mineur, a corriger) : select sans valeur
`field-view.tsx`, `kind === 'select'` : si la valeur relue est absente (null/undefined), `<select value="">` n'a pas d'option correspondante et le navigateur affiche la 1re option (ANONYMOUS_ALLOWED, ORGANIZER, END_OF_LIFE : la plus permissive pour identity_mode) alors que la valeur reelle est inconnue. Ajouter une option vide « — » quand la valeur est nulle, pour ne jamais afficher une valeur non relue.

## A consigner (non bloquant)
Dates : l'affichage fait `value.slice(0, 16)` et l'envoi `${v}:00Z`. Correct si l'API renvoie toujours `...Z` ; un decalage horaire (`+02:00`) serait lu comme UTC puis renvoye decale. Convertir via `new Date(value).toISOString()` pour l'affichage.
