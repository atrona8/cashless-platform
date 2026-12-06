# Séquences : mission back-office-prestataire-plateforme-01M96BW6

> État : **planifiée (plan finalisé le 06/12/2026, plan `68daecdc`, artefacts `930f8909`), prévu, non implémenté** (mission 14d, écrans du prestataire et de la plateforme). Rien n'est codé ; tout ce qui suit est un engagement du plan.
> Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image.

## Flux internes propres à cette mission

### Écriture à deux personnes : version de contrat, de profil ou clé

![Écriture à deux personnes](diagrams/sequence-ecriture-a-deux.png)

Sources : [`sequence-ecriture-a-deux.excalidraw`](diagrams/sequence-ecriture-a-deux.excalidraw), [`sequence-ecriture-a-deux.svg`](diagrams/sequence-ecriture-a-deux.svg).

Le navigateur envoie l'écriture au relais `/api/bff/{opération}` avec une clé d'idempotence. Le relais, à **liste fermée** (51 opérations aujourd'hui, 73 après la mission, une liste attendue écrite en dur dans un test), refuse toute opération hors liste et, pour `key_index`, tout paramètre qui n'est pas un entier strict de 0 à 65535 (`^(0|[1-9][0-9]{0,4})$`, sans signe, espace ni zéro de tête). Il appelle l'API avec le jeton gardé côté serveur. Pour une version de contrat, une nouvelle clé, une rotation ou un retrait, l'API répond `202` avec `approval_request_id` ; l'écran affiche « Demande créée, en attente d'une seconde personne » et un lien vers `/[locale]/approvals/<id>`, sans mise à jour locale. La seconde personne décide dans l'écran des approbations (mission 14b) ; l'API exécute alors la version, ou refuse. La réauthentification récente de la 14b précède toute écriture (flux déjà documenté).

Restent en texte :
- **Version d'un profil de législation** : l'API peut répondre `201` (version créée) ou `202` (demande) ; les deux sont traités.
- **Rotation et retrait d'une clé** : aucun corps (corps `none`) ; avertissement affiché avant le retrait définitif.
- **Demande déjà en attente pour le même objet** : refus de conflit de l'API affiché, sans doublon local.
- **Demande refusée ou expirée** : aucune version n'apparaît.
- **Créations directes** (prestataire, organisateur, premiers contrats, profil d'un nouveau pays) : `201` sans seconde personne.
- **Rôle manquant** : action masquée à l'écran et refusée par l'API (NFR-004).

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Écriture au back-office avec authentification récente » (mission 14b) et « Double validation au back-office ». Un renvoi vers ce diagramme local est indexé dans `docs/05-sequence-diagrams.md`, sans flux global nouveau.

## Nécessaire pour cette mission ? Oui : interaction navigateur, relais borné, API, seconde personne qui porte FR-013, FR-015, NFR-001 et NFR-003 ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan (un flux dessiné, variantes en texte) ; réserve : prévu, non implémenté ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
