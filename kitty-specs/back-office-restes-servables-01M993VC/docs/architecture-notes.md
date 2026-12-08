# Notes d'architecture : mission back-office-restes-servables-01M993VC

- **Back-office seul** : aucun changement d'API, de contrat, de base, de `x-roles` ni du relais (liste fermée de 119
  opérations inchangée).
- **Aides nouvelles** dans `apps/back-office/src/lib` : comptage borné (10 pages de 50), sérialisation CSV (RFC 4180,
  BOM, anti-injection de formules), barres horaires SVG accessibles (aucune bibliothèque ajoutée).
- **Sécurité** : aucune écriture ; export limité aux colonnes affichées ; aucune donnée de festivalier ni de paiement
  (absentes de `SaleSummary`). Aucun fichier de clés, de droits de la base ni de cryptographie touché : pas de relecture
  humaine imposée par la règle 4.

## Écarts plan / implémentation (revue du 08/12/2026)

- `data-model.md` parlait de ventes `COMPLETED` : le contrat dit `VALID` / `REVERSED` ; le graphique ne compte que `VALID`.
- `getVendor` n'est pas au relais : le nom du vendeur (liste et détail) se lit par `listVendors` borné, pour les seuls
  rôles qui l'ont (prestataire, commerçant). Relais inchangé (119 opérations).
- Tuile « Traitées » (et non « Résolues ») pour rester cohérente avec le libellé `RESOLVED` de l'écran.
- Classement : MCH-03, ORG-03, COM-05 servis ; ORG-15 partiel (tuile « compte d'attente » sans donnée au contrat,
  revue post-fusion) ; MCH-02 partiel (accès du commerçant à ses événements, mission 14h) ; ORG-01 partiel (bouton « Nouvel événement » réservé à l'organisateur, décision de la 14e).
- Textes « ce qui se passera » : 29 actions ; 7 restent prudents faute de description précise au contrat ;
  `PAYOUT` reformulé (le paiement se fait hors système). Libellés de 5 actions récentes ajoutés.
- Correctif d'intégration : le test de la coque ne compte plus que la lecture `listEvents` non filtrée (les tuiles par
  statut ajoutent six lectures filtrées, voulues).
- Changement d'heure : deux heures murales peuvent fusionner à l'automne (commentaire dans `hourly.ts`).

## Lien avec la synthèse globale
`docs/04-architecture.md` : aucun conteneur ni composant nouveau ; non modifié.

## Nécessaire pour cette mission ? Oui (court) — trace l'absence de changement de frontière.
## Complet ? Oui (plan, puis revue du 08/12/2026).
## Validé par : agent (autonomie du porteur du 07/12/2026), à confirmer par le porteur
