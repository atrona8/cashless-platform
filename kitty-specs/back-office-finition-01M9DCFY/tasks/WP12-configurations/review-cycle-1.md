---
affected_files: []
cycle_number: 1
mission_slug: back-office-finition-01M9DCFY
reproduction_command:
reviewed_at: '2026-12-09T14:44:15Z'
reviewer_agent: claude
wp_id: WP12
---

# WP12 - retours de revue 1

1. Devise des montants (bloquant). `CONFIG_CURRENCY = 'XOF'` est justifiée par "mono-devise", ce qui est faux : le contrat
   (`Currency`, "devise unique de l'événement") et l'assistant de création d'événement (code ISO libre sur 3 lettres)
   admettent d'autres devises. Les niveaux plateforme/prestataire/organisateur n'ont aucune source de devise ; seul
   `cash_refund_single_max_cap` (prestataire) est un montant à ces niveaux. Avec une devise à 2 décimales (EUR), la
   conversion mineure/majeure serait fausse d'un facteur 100 sans avertissement. Corriger : retirer l'affirmation
   "mono-devise" du commentaire, le dire exactement (hypothèse XOF par défaut, faute de source au contrat), et soit
   afficher l'hypothèse dans le champ (aide traduite), soit saisir directement en unités mineures. Consigner l'écart au
   porteur (point ouvert : devise du plafond au niveau prestataire).
2. Valeur héritée (mineur). `useInherited` n'active la lecture que si `can(op)` (bon), mais une erreur de lecture
   omet la valeur sans signe : afficher "valeur héritée inconnue" (clé `ref.inherited.unknown`, fr et en) quand la
   requête est en erreur, avec un test.

Vérifié conforme : périmètre (config seul, hors socle WP01 déjà présent), catalogue copie fidèle et test prouvé
sensible (int(0,60) -> 61 fait échouer, restauré), organisateur = spend_order/psp_fee_bearer/wallet_scope, clés
inconnues "Réglage inconnu", conversion sans flottant (chaîne de chiffres, entier sûr), lint 0, typecheck 0, 287 tests verts.
