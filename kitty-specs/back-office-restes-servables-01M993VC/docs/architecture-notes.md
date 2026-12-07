# Notes d'architecture : mission back-office-restes-servables-01M993VC

- **Back-office seul** : aucun changement d'API, de contrat, de base, de `x-roles` ni du relais (liste fermée de 119
  opérations inchangée).
- **Aides nouvelles** dans `apps/back-office/src/lib` : comptage borné (10 pages de 50), sérialisation CSV (RFC 4180,
  BOM, anti-injection de formules), barres horaires SVG accessibles (aucune bibliothèque ajoutée).
- **Sécurité** : aucune écriture ; export limité aux colonnes affichées ; aucune donnée de festivalier ni de paiement
  (absentes de `SaleSummary`). Aucun fichier de clés, de droits de la base ni de cryptographie touché : pas de relecture
  humaine imposée par la règle 4.

## Lien avec la synthèse globale
`docs/04-architecture.md` : aucun conteneur ni composant nouveau ; non modifié.

## Nécessaire pour cette mission ? Oui (court) — trace l'absence de changement de frontière.
## Complet ? Oui pour le plan.
## Validé par : agent (autonomie du porteur du 07/12/2026), à confirmer par le porteur
