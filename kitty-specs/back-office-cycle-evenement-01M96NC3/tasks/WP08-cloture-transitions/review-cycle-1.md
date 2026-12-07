---
affected_files: []
cycle_number: 1
mission_slug: back-office-cycle-evenement-01M96NC3
reproduction_command:
reviewed_at: '2026-12-07T09:42:37Z'
reviewer_agent: claude
wp_id: WP08
---

# Relecture WP08 : à corriger (commit 0822f885a)

Tests, eslint, prettier, typecheck verts. Le `202` défensif est reconnu correctement (ApprovalRequest a
`approval_request_id`, ClosingStepResult et Event n'en ont pas / ont `step`), aucun `style`, textes fr/en présents.

## Constats bloquants (step-panel.tsx)
1. L'aperçu n'est pas remis à zéro après une exécution. Après `202` (outcome `pending`) ou `unknown`, `preview.state`
   reste `ok` et l'étape reste `TODO` : le bouton « Exécuter » réapparaît sans nouvel aperçu, et un second clic
   ouvre un nouvel `ExecuteConfirm` avec une NOUVELLE clé d'idempotence, donc une 2e demande d'approbation possible
   alors que la 1re est en attente. Corriger : dans `onResult` (et au `409` suivi d'une relecture), remettre
   `setPreview({state:'idle'})`, ou masquer l'action tant que l'outcome est `pending`.
2. Course aperçu / envoi : « Voir l'aperçu » reste actif pendant l'envoi d'une exécution. `openPreview` fait
   `setConfirming(false)`, ce qui démonte `ExecuteConfirm` (envoi toujours en vol) ; l'aperçu rechargé réaffiche
   « Exécuter » et permet un second envoi avec une autre clé. Corriger : désactiver/ignorer `openPreview` pendant
   l'envoi (remonter `pending` au panneau) et ne pas démonter la confirmation en cours d'envoi.
3. Tests à ajouter : « Exécuter » absent après un `202` tant qu'aucun nouvel aperçu `200` n'a eu lieu ; pas de second
   `executeEventClosingStep` pendant un envoi en vol (contrôle positif : le test doit échouer sans la correction).

## Point mineur (B4)
`WriteFeedback` (partagé) traite `422` comme condition nommée aussi pour `executeEventClosingStep`, qui ne déclare pas
de `422`. Limiter le cas `422` à la transition (paramètre ou composant distinct) ; le `422` d'exécution suit le
message générique.
