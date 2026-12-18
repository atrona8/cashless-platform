# Ordre de travail

Validé par le porteur le 18/12/2026 (D-046). Les étapes d'une même ligne peuvent avancer ensemble.

| Étape | Contenu | Dépend de |
|---|---|---|
| 1 | **Phase 3 de l'audit** : appliquer les décisions aux documents (SPEC, ADR, PRD, missions) | Synthèse validée (D-045, D-046) |
| 1 | **Démarches du porteur** : juriste, comptable, auditeur, accès Wave, Orange Money et SMS | Rien : à lancer tout de suite |
| 2 | **Mission « modèle unique »** : retrait de `LEGACY`, scénario de référence réécrit (D-043), schéma consolidé (D-026) | Étape 1 |
| 3 | **Mission v3** : publication, contrat négocié, hors ligne par événement, et tous les changements du contrat d'API (D-030) | Étape 2 |
| 3 | **Mission d'hébergement** (D-035), double authentification (D-036), alertes (D-041) | Étape 1 ; région confirmée |
| 4 | **Applications mobiles**, contre le contrat v3 | Contrat v3 figé, même avant la fin du code serveur |
| 4 | **Petites missions** : contestation tardive, anonymisation (D-028), caution, versements, guichet « Autre », annulation d'un événement | Étape 3 |
| 5 | **Recette V1**, sur la production avant son ouverture (D-042), puis test d'intrusion | Étapes 2 à 4, avis du juriste |

Le retrait de `LEGACY` passe avant la mission v3 : sinon chaque règle d'argent nouvelle s'écrit deux fois.
