# Notes d'architecture : mission modele-unique-01MAMQCC

> État : **planifiée**, rien n'est codé (24/12/2026). Détail des choix : [plan.md](../plan.md), [research.md](../research.md).

## Composants modifiés

- **Base PostgreSQL** : migrations `0146` et suivantes ; table `psp_settlement` ; contrôle du titulaire de l'argent ; colonne `funds_model` supprimée en dernier.
- **API centrale** : module `psp-settlements` ; moteur, versements, dette du guichet et clôture sans double cas.
- **Back-office** : écran des virements PSP, en cinq langues ; lecture de `funds_model` retirée.
- **Contrat d'API** : liste acceptée par le porteur le 24/12/2026, [contract-delta.md](../contracts/contract-delta.md).
- **CI** : `schema_consolide.sql` comparé aux migrations.

Aucun conteneur, service externe ni dépendance nouveaux.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Supprimer `funds_model` en dernier | L'ancien modèle ne peut plus s'écrire et rien ne lit un cas mort | Figer la colonne |
| Vérifier en base que la plateforme détient la banque et les comptes PSP | Le modèle se définit par le titulaire, pas par une étiquette | Contrôle dans l'API seulement |
| Virement PSP par demande et approbation, table dédiée | Même mécanique que le dépôt d'espèces ; référence unique garantie en base | Écriture automatique à l'import du relevé |
| Accès de la plateforme à la seule demande `PSP_SETTLEMENT` d'un prestataire, désigné par le serveur | `/approval-requests` ne lui sert que les demandes de la plateforme (OP-N237) ; procédé d'ADR-413 | Demande de niveau plateforme (elle ne peut écrire chez un prestataire) |
| Schéma consolidé par `pg_dump` 17 normalisé | Outil déjà en CI | Script maison sur les catalogues |

## Sécurité

Aucun affaiblissement prévu ; deux renforcements : titulaire vérifié en base, rôles retirés des versements. À faire relire par une personne : `post_transaction`, vues de position et de versement, `post-roles.sql`, virement PSP, générateurs du scénario.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables ».

## Nécessaire pour cette mission ? Oui : le modèle d'argent et le contrat changent.
## Complet ? Oui pour le plan (confirmé par le porteur le 24/12/2026).
## Validé par : le porteur le 24/12/2026
