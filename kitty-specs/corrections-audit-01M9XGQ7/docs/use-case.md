# Cas d'usage — mission corrections-audit-01M9XGQ7 (mission AU)

> État : **plan finalisé, non implémenté** (15/12/2026). Diagramme `/illustre`, police sans-serif, relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage de la mission AU](diagrams/usecase-corrections-audit.png)

| Acteur | Cas d'usage | Exigences |
|---|---|---|
| Admins plateforme, prestataire, organisateur, commerçant | Inviter, retirer leurs administrateurs, renvoyer une invitation | FR-001 à FR-003 |
| Tous les rôles | Trouver une tâche en 2 clics (menu en 7 thèmes, un accueil, un endroit par réglage) | FR-004, FR-005, FR-006, NFR-001 |
| Admin prestataire, admin organisateur | Régler le plafond hors ligne, la politique hors ligne | FR-007 |
| Admins plateforme, prestataire, organisateur | Modifier une fiche | FR-012 |
| Admin plateforme | Gérer les règles de redevance et les modèles de téléphone | FR-014, FR-017 |
| Admin prestataire | Gérer les correspondances comptables, les travaux de clé, le justificatif du versement, le grand livre de l'app | FR-009, FR-010, FR-015, FR-018 |
| Admin organisateur, superviseur | Suivre la clôture (terminaux à remonter) et le terrain (lots, import de journal, détails) | FR-008, FR-016, FR-019, FR-020 |
| Admin organisateur | Lire les vendeurs de ses commerçants internes (droit ajouté, ADR-377) | FR-021 |

Hors du périmètre : écran dédié de la liste noire (Q-C), autorité de débit (Q-E), guichet au back-office (Q-G).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Administrer le back-office » et « Gérer le personnel et les
droits ».

## Nécessaire pour cette mission ? Oui : la mission rend faisables des cas d'usage bloqués ou introuvables pour cinq rôles.
## Complet ? Oui pour le plan ; à recaler sur le code livré après la revue.
## Validé par : le porteur le 15/12/2026 (proposition de l'Agent confirmée)
