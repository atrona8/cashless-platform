# Notes d'architecture : mission modele-unique-01MAMQCC

> État : **codée, relue** (16 lots approuvés le 26/12/2026 ; acceptée et consolidée le même jour, squash `32a1fdfd7` ; fusionnée dans `main` par la PR #87, `5dd92410b`). Détail des choix : [plan.md](../plan.md), [research.md](../research.md).

## Composants modifiés

- **Base PostgreSQL** : migrations `0146` (garde du titulaire, ancien modèle refusé), `0147` (fonctions et vues sans double cas, vue `operator_payout_justification_detail`), `0148` (table `psp_settlement`, `record_psp_settlement`), `0149` (colonne `funds_model` supprimée).
- **API centrale** : module `psp-settlements` ; moteur, versements, dette du guichet et clôture sans double cas.
- **Back-office** : écran des virements PSP, en cinq langues ; lecture de `funds_model` retirée.
- **Contrat d'API** : liste acceptée par le porteur le 24/12/2026, [contract-delta.md](../contracts/contract-delta.md).
- **CI** : `schema_consolide.sql` (`check:schema`) comparé aux migrations.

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

Un écart accepté par le porteur, OP-N388 (ADR-430) : la plateforme atteint une demande d'un prestataire, pour la seule action `PSP_SETTLEMENT` ; borne : `psp-settlement-access.spec.ts`, un refus par autre action. Levé le 26/12/2026, après la relecture par une personne ; le test de limite reste obligatoire. Renforcements : titulaire vérifié en base, rôles retirés des versements, tout résultat de versement à deux personnes. Limite antérieure, ouverte : la base croit les identités données par l'API (OP-N393). Fichiers à relire par une personne et commits : `docs/passation-MU/relecture-humaine.md`.

## Écarts entre le plan et le code

- **Ajouté** : vue de détail du justificatif (ADR-431), décision du porteur en cours de mission.
- **Ajouté** : l'organisateur ne lit plus les demandes de versement (OP-N391) ; réduction de droits.
- **Précisé** : référence bancaire mise en forme NFC et sans caractère invisible, pour qu'un doublon ne passe pas.
- **Reporté à HE** : suspension d'une configuration PSP de la plateforme (ADR-432, OP-N392).
- **Non prévu au plan** : le contrôle du schéma consolidé a des limites (OP-N404) ; la démonstration en ligne refuse MU tant que sa base n'est pas refaite (OP-N403).
- **Non mesuré au départ** : lots hors ligne, 63,2 s pour un seuil de 60 s sur ce poste ; verdict laissé à la CI (`docs/passation-MU/preuves.md`).

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, tableau « Détail par mission ».

## Nécessaire pour cette mission ? Oui : le modèle d'argent et le contrat changent.
## Complet ? Oui, recalé à la revue du 26/12/2026 (proposition de l'Agent, en attente de confirmation du porteur ; le plan avait été confirmé le 24/12/2026).
## Validé par : le porteur le 24/12/2026
