---
affected_files: []
cycle_number: 1
mission_slug: personnel-droits-01M9R1ES
reproduction_command:
reviewed_at: '2026-12-15T13:47:43Z'
reviewer_agent: claude
wp_id: WP14
---

# Relecture 1 de WP14 : refus (un constat bloquant)

## Bloquant : `device-auth-matrix.spec.ts` rouge, trois opérations de terminal sans cas
Le commentaire de `mission-11b-operations.ts` annonce que les 5 opérations de terminal de la mission ont leurs preuves
dans `device-auth-matrix`. C'est faux pour les trois routes de vendeur. Lancé sous `cashless_erv14` :
`npx jest test/integration/end-to-end/device-auth-matrix.spec.ts --runInBand` : 2 échecs sur 13.
- « chaque route de terminal a son cas (OP-N70) » : `POST /vendors/{}/unlock` est gardée par l'API mais absente des
  cas `exclusive` attendus (`device-auth-cases/staff-login.cases.ts` ne couvre que `activateCashier`, `createStaffSession`,
  `createApprovalToken`, `unlockCashier`).
- « routes du contrat non servies : 404 » : `POST /vendors/{}/activate`, `/pin-change`, `/unlock` rendent 401 : la matrice
  ne les connaît pas, elle les croit non servies.
À faire : ajouter les cas `activateVendor`, `changeVendorPin`, `unlockVendor` aux cas de la matrice (preuves de terminal :
signature, nonce, autre prestataire refusé sans oracle), avec une mutation vérifiée ; corriger le commentaire. Fichiers
hors carte : `device-auth-matrix.spec.ts`, `device-auth-cases/*`.

## Non bloquant, à consigner
- T071b (CHECK `MERCHANT ⇒ parent_id`) : aucun OP, aucun ADR ni report dans POINTS_OUVERTS/DECISIONS_ADR/PRD/PROMPTS
  (seul `interfaces.md` E15 en parle). C'est un contrôle reporté : à consigner (règle 3) dès la réponse du porteur.
- `user_reactivate` refuse `PLATFORM_ADMIN` : lacune nommée dans `KNOWN_GAPS` seulement, sans OP ; même remarque.
- PRD §2.10 dit « en cours d'implémentation » alors que la mission est close.
