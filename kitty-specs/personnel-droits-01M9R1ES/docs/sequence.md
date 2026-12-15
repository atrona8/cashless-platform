# Séquences : mission personnel-droits-01M9R1ES

> État : **livrée, 14 lots approuvés le 15/12/2026** (acceptée le 15/12/2026 (`b7882bffb`) et consolidée sur `feat/personnel-droits` (squash `67e7c81b1`), dans `main` par la PR #70 le 15/12/2026 (`8a858bedd`)). Deux diagrammes `/illustre`, police sans empattement, bandeau « Livré, relu le 15/12/2026 », régénérés par [`diagrams/generate.py`](diagrams/generate.py) et relus en image. Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Session du caissier au guichet (`createStaffSession`)

![Session du caissier](diagrams/sequence-session-caissier.png)

Sources : [`sequence-session-caissier.excalidraw`](diagrams/sequence-session-caissier.excalidraw), [`sequence-session-caissier.svg`](diagrams/sequence-session-caissier.svg).

Le terminal (déjà authentifié) envoie l'identifiant du caissier et son PIN. L'API appelle `begin_staff_pin_check` : l'essai est compté en base **avant** toute vérification, et la base refuse sans distinguer la cause (verrouillé, désactivé, sans rôle sur l'événement du terminal). Si elle accepte, l'API fait un échange direct (*direct grant*) auprès du royaume Keycloak `cashless-terminal` ; le jeton obtenu est vérifié (signature, émetteur, `sub` = compte miroir du caissier), puis `staff_pin_check_ok` remet le compteur à zéro et `staff_session_open` écrit la liaison `jti` ↔ terminal, pour 12 h au plus (marge de 5 s sous la limite de la base). L'échec rend `401 STAFF_PIN_INVALID`, même corps pour toute cause ; le 5e PIN faux bloque la personne 15 min sur tous les terminaux, levé par `unlockCashier` sans toucher au PIN.

### Jeton d'approbation et déblocage sur place (`createApprovalToken`)

![Jeton d'approbation](diagrams/sequence-jeton-approbation.png)

Sources : [`sequence-jeton-approbation.excalidraw`](diagrams/sequence-jeton-approbation.excalidraw), [`sequence-jeton-approbation.svg`](diagrams/sequence-jeton-approbation.svg).

Le superviseur saisit son identifiant et son PIN sur le terminal d'un autre ; même contrôle en base (rôle `SUPERVISOR`, différent de la personne connectée, opération dans la liste fermée), même échange direct, avec un client distinct. L'API enregistre `act` et `act_hash` dans `approval_token_grant` et rend le jeton de 5 min. Présenté avec `unlockCashier` ou `unlockVendor` (en-tête `X-Approval-Token`), y compris depuis un terminal sans session (ADR-367 : le vendeur bloqué n'en a pas), il est vérifié par `approval_token_grant_check` (même action, même contenu de requête, même terminal) puis consommé par l'insertion dans `approval_token_use` ; rejoué, d'une autre action, d'un autre terminal ou de la même personne : `403 APPROVAL_INVALID`.

Restent en texte :
- **Activation du caissier ou du vendeur** : un seul appel (code et PIN) ; `PIN_TOO_WEAK` est refusé avant de compter l'essai de code ; code cherché par la personne, comparé à temps constant, 5 essais comptés en base, `401 ACTIVATION_CODE_INVALID` au même corps pour toute cause ; le PIN du vendeur est haché par le processus `vendor-pin`.
- **Écriture sur le personnel au back-office** : réauthentification récente, règle `role-rules.ts`, `403` identique que la personne existe ou non, réponse portant un code ou un PIN jamais conservée par l'idempotence.
- **Désactivation et réactivation** : la base fait foi et révoque les `staff_session` ; Keycloak est rattrapé par le rapprochement des miroirs (`staff_mirror_reconcile`, `staff_mirror_mark_synced`). Un `PLATFORM_ADMIN` réactive un `OPERATOR_ADMIN` seul (ADR-371).
- **Renvoi du code du caissier** : en personne seulement ; `SMS` ou `EMAIL` : `409` avant toute émission (ADR-366).
- **Migration** : retrait des rôles hors règle, une ligne d'audit par retrait.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Connexion du personnel et relais du back-office vers l'API » (royaume `cashless`, inchangé) ; « Écriture au back-office avec authentification récente » ; « Achat « Autre » au guichet : preuve, jeton du superviseur… » (le jeton passe au nouveau mode de liaison en base).

## Nécessaire pour cette mission ? Oui : la session du caissier et le jeton d'approbation ajoutent des échanges entre terminal, API, base et Keycloak (proposition de l'Agent le 15/12/2026, en attente de confirmation du porteur).
## Complet ? Oui, recalé sur le code livré (15/12/2026 ; 2 diagrammes `/illustre` régénérés et relus, déblocage sans session et liaison au terminal ajoutés ; activation, écritures, désactivation et migration en texte ; proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 15/12/2026, en attente de confirmation du porteur.
