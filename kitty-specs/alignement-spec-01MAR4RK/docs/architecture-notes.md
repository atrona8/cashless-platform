# Notes d'architecture : mission alignement-spec-01MAR4RK

> État : 🔍 **relecture terminée, pas encore fusionnée** (23 lots approuvés le 29/12/2026). Recalé sur le code.
> Choix du plan : [plan.md](../plan.md) ; noms et numéros : [interfaces.md](../interfaces.md).

## Composants modifiés

- **Base PostgreSQL** : migrations `0150` à `0164`. Tables pour la résolution d'une anomalie et sa compensation,
  l'habilitation des vendeurs, le réglage SMS de la plateforme et les notifications refusées. Nouveau rôle sans
  connexion `ledger_tx_cutter`.
- **API centrale** : résolution d'anomalies, frais d'activation, habilitations, compte SMS du prestataire, relevé par
  article, destruction programmée des clés, coupure des transactions longues, purge des contenus refusés.
- **Back-office** : écrans de résolution, d'habilitation, de SMS (dont un bandeau après retrait) et de relevé, en cinq
  langues.
- **Contrat d'API** : listes acceptées par le porteur, [contract-delta.md](../contracts/contract-delta.md) et
  [activation-fee-delta.md](../contracts/activation-fee-delta.md).

Aucun conteneur, service externe ni dépendance nouveaux.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Une seule opération pour les trois types d'anomalie | L'auteur ne choisit ni l'écriture, ni le montant, ni la partie débitée | Une opération par type |
| La base calcule le plan et refait les bornes ; plan relu sous verrou à la validation | Le valideur exécute ce qu'il a lu, ou rien (`FAILED`) | Contrôles dans l'API seulement |
| Après le versement unique, compensation à somme nulle (ADR-444) | L'événement peut se clore ; aucun argent ne quitte le pool | Versement complémentaire forcé |
| Frais d'activation et caution de mode C sur le premier crédit payé (ADR-441) | Une règle de frais acceptée est toujours prélevée | Refuser toute règle de frais d'événement |
| La base refuse toute annulation qui n'est pas l'inverse exact, sur une liste fermée (ADR-447) | Une API compromise ne déplace pas d'argent sous ce nom | Contrôle dans l'API seule |
| Toute écriture de versement est liée à son ordre et à ses personnes (ADR-448) | Même raison | Mission dédiée pour tout |
| Une clé de bracelets appartient à un seul prestataire (ADR-442) | La destruction d'une clé ne casse pas les bracelets d'un autre | Chercher chez tous les prestataires |
| Habilitation `ALL` ou `SELECTED` explicite | Une liste vide lue comme « tous » rouvrirait tout | Liste vide = tous |
| Notifications refusées sans lecture par l'application | Le contenu d'un inconnu ne revient jamais dans l'API | Lecture au back-office |
| Coupure par un rôle dédié, seul membre des rôles applicatifs | Jamais le propriétaire du schéma, qui subirait leurs politiques | Fonction du propriétaire |
| Gros relevés : deux calculs à la fois, attente bornée, CSV par morceaux (ADR-446) | 20 demandes simultanées prenaient toutes les connexions | Aucune limite |

## Écarts entre le plan du 26/12/2026 et le code

- 23 lots au lieu de 19 : frais d'activation (WP20), clé par prestataire (WP21), annulation exacte (WP22), écriture de
  versement (WP23).
- Migrations `0150` à `0164` au lieu de `0150` à `0158`.
- Frais d'activation **prélevés** (le plan ne faisait que refuser les règles non appliquées) ; code
  `TOPUP_BELOW_MINIMUM` et champs ajoutés au contrat.
- Compensation après versement, absente du plan.
- Coupure des transactions par le rôle `ledger_tx_cutter`, non prévu.
- Relevé par article : taxe et hors taxe, `503` avec `Retry-After`, administrateur de la plateforme retiré des lecteurs.
- Retrait de l'autorisation SMS : aucun message n'est envoyé, l'avertissement est un bandeau au back-office (porteur,
  28/12/2026 ; ADR-434 et SPEC §3.2 alignés).
- Plus d'écarts de sécurité que les quatre prévus (voir ci-dessous).

## Sécurité

Écarts consignés par la mission ; le détail et les conditions de levée sont dans `docs/POINTS_OUVERTS.md`.

| Écart | ADR | Point ouvert |
|---|---|---|
| Écritures manuelles à deux personnes | ADR-433 | OP-N407 |
| Compte SMS du prestataire | ADR-434 | OP-N408, OP-N428 |
| Contenu des notifications refusées gardé 30 jours | ADR-435 | OP-N409, OP-N429 |
| Coupure des transactions de plus de 60 s | ADR-436 | OP-N410, OP-N432 |
| Lecture `kms:DescribeKey` | ADR-440 | OP-N412 |
| Garde du profil plus étroite que la SPEC | ADR-443 | OP-N414 |
| Forme des autres écritures non contrôlée (antérieur à AL) | ADR-449 | OP-N421 |

Aucune relecture par une personne n'a eu lieu. Les fichiers et les priorités sont dans
`docs/passation-AL/relecture-humaine.md`. OP-N420 reste ouvert jusqu'à la relecture de `0164`. OP-N434 bloque la mise en
production (constaté en local, à vérifier sur un vrai RDS).

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, tableau « Détail par mission ».

## Nécessaire pour cette mission ? Oui : base, droits et contrat changent.
## Complet ? Oui sur ce qui est codé et relu.
## Validé par : en attente
