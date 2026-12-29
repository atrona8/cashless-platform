---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T23:14:16Z'
reviewer_agent: claude
wp_id: WP09
---

# Relecture de WP09 (82cadd183) : rejet, correction courte

## 1. Demande en attente sur une anomalie déjà close : affichée comme une résolution faite

`apps/back-office/src/features/anomalies/resolution-panel.tsx:80` (`pending = status === 'OPEN' && approved_by === null`).

Cas atteignable : manque hors ligne, demande en attente, puis la vente est annulée (annulation
ordinaire). `reduce_offline_shortfall` (0154) passe l'anomalie à `RESOLVED` ; l'API rend encore la
demande `PENDING` 24 h (`anomaly-resolution.view.ts`, `resolutionsOf`, sans filtre de statut).
La fiche montre alors « Montant de la résolution 3 000 FCFA », « À la charge de l'organisateur
3 000 FCFA », « Demandée par », sans bandeau ni validateur, alors que rien n'est écrit (vérifié par
une sonde Jest). Avec `debits: []`, elle dirait « Close sans écriture : la perte reste au commerçant ».

Attendu : quand `status !== 'OPEN'`, `approved_by === null` et `transaction_id === null`, ne pas
présenter montant et parties comme une résolution (masquer la section, ou dire que la demande est
sans objet, dans les cinq langues). Attention : la résolution close sans écriture a un
`approved_by` renseigné et doit rester affichée. Test d'abord.

## 2. Test manquant (OP-N401)

`apps/back-office/src/features/anomalies/resolution-dialog.tsx` : retirer `abandon()` du `onChange`
de la case « défaut du logiciel » laisse les 32 tests verts. Le code est juste ; ajouter le cas
401, case changée, message de reconnexion : aucun second envoi sans clic.

## Mineur, au passage

`apps/back-office/src/features/anomalies/messages.es.json`, `resolution.notResolvable` : « no
comunica el motivo a la administración » se lit comme une administration publique.

Le reste est conforme : ne rien changer d'autre.
