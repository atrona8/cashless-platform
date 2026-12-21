# Tri des missions restantes de la SPEC 2.0

Validé par le porteur le 18/12/2026 (D-045).

| Mission | Garder | Abandonner | Suite proposée |
|---|---|---|---|
| **C** Guichet « Autre » | Moyen « Autre », seuils, preuve, superviseur, comptage (ADR-293, 351, 352) ; `createDeskTopup` | Deux détenteurs et compensation (déjà écartés, ADR-351) | Garder la mission, déjà replanifiée ; la lancer après la mission v3, qui change le même contrat |
| **D** Bracelet et caution | Caution rendue en espèces seulement (ADR-299, 302 point 6) ; caution figée après la publication ; confirmation de casse par le serveur (OP-N225) ; un seul portefeuille par bracelet, sans plusieurs devises | « Un bracelet = un événement » au sens strict, contraire aux portefeuilles communs (D-015) | Mission réécrite, petite |
| **F** Versements | Versement préparé par le système selon le délai du contrat (ADR-385, 389) ; jours ouvrés par pays ; contestation ; deux personnes pour payé et échec (D-009) | Compensation entre détenteurs ; versements par bénéficiaire (remplacés par le versement unique, ADR-313) | Mission réécrite, après la mission v3 |
| **G** Clôture | Rappels et escalade au prestataire | Règlement et clôture à deux : déjà livrés (ADR-373) ; contrôle `liaison_drift`, sans objet sans H | Regrouper avec les alertes d'astreinte (D-041) |
| **H** Grand livre de l'app | Rien avant l'avis du juriste ; seule la contestation de carte tardive (OP-N222) est à traiter à part, car elle bloque la production | — | Suspendue jusqu'à l'avis ; petite mission « contestation tardive » tout de suite après la mission v3 |
| **I** Serveur de l'app | Code PIN de paiement, messages, cinq langues, liste publique des événements | Ce qui dépend du portefeuille de l'app | À recadrer avec l'application festivalier, après l'avis du juriste |
