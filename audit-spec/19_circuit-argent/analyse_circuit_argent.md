# Analyse du circuit de l'argent

> Rédigée le 22/12/2026, avant tout envoi sur le dépôt. Documentation seule : le code n'a pas été lu (décision de cadrage du 17/12/2026). Les constats portent sur la SPECIFICATION 1.5 (branche `docs/regles-audit-21-12`), ses ADR et les décisions du porteur des 21 et 22/12/2026. Rien ici n'est une décision : les recommandations attendent l'avis du porteur. Les points qui affaibliraient un contrôle de sécurité ne sont jamais proposés.

Échelle : gravité `BLOQUANT` (empêche d'ouvrir à l'argent réel), `MAJEUR`, `MINEUR`, `INFO` ; confiance `FAIT` (écrit dans la SPEC), `INFÉRENCE` (déduit du texte), `HYPOTHÈSE` (à vérifier).

## 1. Ce qui est solide

Ces règles correspondent aux bonnes pratiques de la comptabilité bancaire. Elles ne sont pas remises en cause.

| Pratique | Où dans la SPEC |
|---|---|
| Partie double, somme des lignes nulle, contrôle différé au `COMMIT` | §5.1 G1 |
| Argent détenu = somme des droits, contrôle toutes les 5 minutes | §5.1 G3, §12.2 |
| Écritures immuables, correction par contre-passation liée à l'original | §5.1 G4 |
| Idempotence (clé unique, empreinte du contenu) | §5.1 G5, §5.4 |
| Entiers en unités mineures, arrondi défini, une taxe extraite par bénéficiaire | §5.1 G6, §5.5 |
| Scellement chaîné du journal, copie hors base en écriture unique | §13.7 |
| Création d'UV seulement contre de l'argent reçu (garde `C-CONVERSION`) | §5.3 (ADR-313) |
| Double validation, valideur toujours distinct de l'auteur, imposé par la base | §3.4, §5.3 |
| Compte d'attente obligatoirement à zéro avant le règlement | §12.1 |
| Clôture ordonnée, grand livre verrouillé, plus d'écriture après | §12.1 |
| Rapprochement ligne à ligne des relevés PSP et bancaires | §11.3 |
| Séparation caissier / superviseur sur un même événement | §3.2 |
| Aucun remboursement du solde, casse définitive | ADR-302, ADR-309 |

## 2. Constats

### A. Création d'UV ou de droits sans contrepartie

**A1. Le moyen « Autre » au guichet repose sur la seule déclaration du caissier.** `MAJEUR`, `FAIT`.
L'argent arrive hors du tiroir et hors du système ; le texte de l'ADR-293 l'admet : seul le caissier atteste l'avoir reçu. Sous 10 000 F aucune preuve n'est demandée, jusqu'à 50 000 F la preuve est une photo ou 4 caractères saisis par le même caissier, et la validation d'un superviseur n'intervient qu'au-delà de 50 000 F. Le contrôle est tardif : écart à la fermeture de la session, rapprochement du relevé plus tard (ADR-293 points 6 et 7). Pendant ce temps, les UV peuvent être dépensées chez un commerçant complice, dont le droit est réel.
Scénario : un caissier crédite 40 fois 9 000 UV « Autre » sur des bracelets d'amis ; aucune preuve n'est demandée ; les amis dépensent chez un stand complice ; le stand est payé en argent réel.
Recommandation : plafond cumulé par caissier et par session pour le moyen « Autre » sans preuve ; preuve exigée dès la première opération du caissier après un cumul ; alerte au superviseur quand un caissier dépasse un nombre d'opérations « Autre » par heure ; rapprochement du relevé avant `RECONCILING` plutôt qu'à la clôture.

**A2. Les UV d'une recharge en espèces sont créées avant que l'espèce soit comptée.** `MAJEUR`, `INFÉRENCE`.
Le `TOPUP_CASH` est écrit à la saisie ; l'argent n'est vérifié qu'à la fermeture de la session (`CASH_CLOSE`). L'écart de caisse est traité comme une perte du payeur désigné par le contrat (`cash_diff_bearer`). Sans compte-rendu rapide, un caissier peut créditer des UV fictifs pendant toute la session. Le plafond d'espèces gardées au guichet (alerte décidée le 22/12) ne couvre que le liquide présent, pas les UV créées sans espèces.
Recommandation : comptage à l'aveugle (le caissier ne voit pas le théorique avant de saisir son compté), comptage par deux personnes à la fermeture, et fermeture de session au moins à chaque changement d'équipe (déjà prévue à la relève, §3.3).

**A3. Les crédits offerts créent des droits à payer sans argent qui les finance.** `MAJEUR`, `INFÉRENCE`.
`PROMO_CREDIT` débite `L-ORG-PROMO` (compte de contrepartie, négatif permis) et crédite le portefeuille offert (§5.3). Quand ces crédits sont dépensés, le commerçant a un droit réel. Le grand livre reste équilibré (G3), mais le versement unique au partenaire est la **somme signée** des droits nets (§11.4) : si la dette promo de l'organisateur dépasse ses commissions, la somme baisse, et c'est le partenaire qui paie les commerçants hors du système avec moins d'argent qu'il ne leur doit. L'argent manquant vient en fait des soldes non dépensés d'autres festivaliers, qui passent en casse (§12.1) : le financement est croisé et invisible.
Aucune limite d'émission n'est écrite : le préchargement d'un lot (`preload_promo_amount`) et les crédits manuels n'ont ni plafond total ni garantie. La décision du 22/12 (enveloppe de promo) va dans le bon sens, mais l'enveloppe doit être une limite de la base, pas un simple réglage affiché.
Recommandation : plafond cumulé d'émission de crédits offerts par événement, contrôlé par `post_transaction`, validé à deux personnes, et couvert par une garantie ou un dépôt de l'organisateur quand il dépasse ses droits attendus ; alerte quand la position nette de l'organisateur devient négative.

**A4. `ADJUSTMENT` est libre : n'importe quels comptes, n'importe quel montant.** `MAJEUR`, `FAIT`.
Le tableau §5.3 dit « Libre » pour le débit et le crédit. La seule protection est la source `BACKOFFICE` et deux personnes distinctes. Rien n'interdit de créditer un portefeuille (création d'UV), de toucher un compte d'argent (`A-*`) ou un compte de commerçant. Le rôle exigé est « à ajouter au contrat » (§3.4, ligne `ADJUSTMENT`) : il n'est donc pas défini aujourd'hui. Deux personnes d'une même organisation, complices, suffisent.
Recommandation : liste fermée de couples de comptes permis pour un ajustement, motif codé, plafond par ajustement et par jour, interdiction de toucher un portefeuille et un compte `A-*` sauf par types dédiés, validation par un rôle d'une autre partie pour les gros montants, rapport mensuel de tous les ajustements à la plateforme.

**A5. Remplacement payant d'un bracelet : aucune écriture typée pour un prix payé en espèces.** `MINEUR`, `INFÉRENCE`.
Décision du 22/12 : un prix de remplacement est payé en espèces au guichet. Les types existants ne le prévoient pas : `ACTIVATION_FEE` débite `L-WAL-P`, `DEPOSIT_TAKEN` est une caution. Un prix non remboursable payé en espèces ne passerait par aucune ligne, donc l'espèce serait en tiroir sans contrepartie (écart à la fermeture).
Recommandation : décider si ce prix passe par une recharge suivie d'un frais, ou par un type dédié ; l'écrire avant le code.

### B. Droits indus

**B1. Casse : des soldes de festivaliers deviennent des produits de l'organisateur et du partenaire.** `MAJEUR`, `FAIT`.
Sans remboursement, le solde payé non dépensé passe en casse définitive, partagée entre l'organisateur et le partenaire, ou versée à un compte légal (§12.1, ADR-302, ADR-309). Ce risque est connu et la destination est bornée par la loi, mais en bonne pratique c'est un enrichissement tant que le texte (conditions générales, ADR-401) n'est pas validé par le juriste. L'information repose sur un texte que l'anonyme du guichet ne signe pas (OP-N374). Le principe est gelé ; le risque porte sur la preuve de l'information du festivalier.
Recommandation : conserver la trace de l'information (décision du 21/12 : version, date, langue) ; rapport annuel des casses ; durée avant casse annoncée ; avis du juriste avant l'ouverture sur le traitement des soldes de bracelets perdus et d'un événement interrompu.

**B2. Frais du prestataire de paiement calculés par règle, non lus sur le relevé.** `MINEUR`, `INFÉRENCE`.
Les frais PSP sont écrits par `fee_rule` (§5.3, §11.1), donc selon un taux théorique. Le relevé du PSP donne le frais réel. Tout écart devient une marge cachée (ou une perte) de la partie qui le supporte. Le rapprochement existe (§11.3) mais ne dit pas où va l'écart de frais.
Recommandation : compte d'écart de frais PSP distinct ; résolution à chaque rapprochement, jamais par `ADJUSTMENT` libre.

**B3. Intérêts des fonds détenus : propriétaire non défini.** `INFO`, `FAIT`.
La SPEC dit seulement que le solde d'un festivalier ne produit aucun intérêt (§6.5 point 4). Elle ne dit pas à qui reviennent les produits du placement de l'argent détenu par la plateforme (compte de cantonnement décidé le 22/12). C'est un droit potentiellement indu, ou une exigence du régulateur.
Recommandation : à écrire avec le juriste dans les questions de l'ADR de cantonnement.

**B4. Contestation de carte après verrouillage : la perte n'est écrite nulle part.** `MAJEUR`, `FAIT`.
Une contestation reçue après le verrouillage est refusée (`CL003`), le webhook est gardé, repris cinq fois, puis abandonné (§12.1, OP-N222). Une perte réelle reste donc hors du grand livre : la partie désignée par le contrat ne la supporte jamais, ou la supporte hors des comptes. En pratique bancaire, une perte tardive s'enregistre dans une période ouverte (ajustement de régularisation) et se provisionne.
Recommandation : un registre des régularisations postérieures à la clôture, tenu hors du grand livre verrouillé, avec une provision pendant le délai connu de contestation ; la mission H (OP-N222) doit en décider.

### C. Fausses déclarations

**C1. Résultat d'un versement déclaré, sans preuve bancaire rapprochée.** `MAJEUR`, `FAIT`.
Les versements sont payés hors système ; leur résultat (`PAYOUT_CONFIRMED`) est saisi à la main (§11.4 point 5). Le texte ne demande pas de rapprocher la confirmation avec une ligne du relevé de la banque : l'argent sort du pool sur une déclaration. Le contrôle des 48 heures porte sur l'absence de résultat, pas sur sa véracité. Le versement unique au partenaire s'ajoute : l'étape suivante (le partenaire paie ses commerçants) est entièrement hors système.
Recommandation : rapprochement à trois (ordre de versement, relevé bancaire, confirmation) ; référence bancaire obligatoire et unique ; chaque commerçant voit son versement et peut contester (« je n'ai rien reçu ») ; le partenaire joint la preuve de paiement de chaque commerçant avant `CLOSED`.

**C2. Annulation d'une vente hors délai décidée par un seul superviseur, sans plafond.** `MAJEUR`, `FAIT`.
ADR-333 (accepté par le porteur le 10/12/2026) : un seul superviseur réauthentifié valide l'annulation, sans plafond de montant. Le risque est écrit (OP-N303). Combiné avec le commerçant, un superviseur et un vendeur complices peuvent faire annuler des ventes qui ont déjà permis de sortir de la marchandise.
Recommandation (à votre décision, c'est un écart déjà accepté) : plafond de montant, ou seconde validation au-delà d'un seuil, ou alerte au partenaire pour chaque annulation tardive.

**C3. Identification déclarée par l'agent sans pièce vérifiable.** `MAJEUR`, `INFÉRENCE`.
L'agent déclare avoir contrôlé une pièce ; le système garde des données saisies. Une identification valide relève les plafonds du portefeuille (§6.3), donc un agent complice relève les plafonds sans contrôle réel. Avec le numéro complet décidé le 22/12, il devient possible de détecter des doublons, mais seulement si le numéro est indexé.
Recommandation : un index aveugle (empreinte avec clé) du numéro de pièce pour détecter la même pièce utilisée par plusieurs clients ; plafond d'identifications par agent et par heure ; échantillonnage à deux personnes ; photo de la pièce interdite (minimisation) mais type de pièce et pays obligatoires.

**C4. Annulation d'une recharge par le caissier (fenêtre de 15 minutes, décision du 22/12).** `MAJEUR`, `INFÉRENCE`.
Le caissier peut annuler sa recharge ; l'écriture inverse réduit l'espèce « théorique » de la caisse. S'il n'a pas rendu l'espèce au festivalier, il la garde sans écart. Le festivalier voit son solde baisser, mais seulement s'il vérifie.
Recommandation : l'annulation d'une recharge avertit le titulaire du compte par message ; le superviseur valide au-delà d'un nombre d'annulations par caissier ; indicateur du taux d'annulation par caissier.

**C5. Droit de place payé d'avance, marqué « payé » par l'organisateur.** `MINEUR`, `FAIT`.
Aucun mouvement dans le système : l'organisateur marque le droit comme payé et la participation s'active (décision du 22/12). Un faux marquage ne crée pas de droit financier dans le grand livre, mais permet à un commerçant de vendre sans avoir payé.
Recommandation : trace de qui a marqué et référence du paiement ; le commerçant confirme sa propre version ; aucun effet sur les écritures.

### D. Déséquilibres

**D1. Exposition hors ligne par bracelet : multiplication par le nombre de terminaux.** `MAJEUR`, `INFÉRENCE`.
Le plafond `max_per_media_per_device` s'applique par terminal. Un bracelet peut donc être dépensé hors ligne sur chaque terminal jusqu'à ce plafond, bien au-delà de son solde : la part non couverte va en `S-ATTENTE` et devient une perte du porteur (`offline_loss_bearer`). Avec les valeurs de départ du pilote (10 000 UV par bracelet et par terminal) et 20 terminaux, un bracelet vide peut produire 200 000 UV de pertes. Le risque total affiché à l'organisateur est la somme des plafonds par terminal ; le risque par bracelet n'est pas borné globalement.
Recommandation : afficher et borner le risque maximal par bracelet (somme sur les terminaux), limiter le nombre de terminaux hors ligne par stand pour le pilote, garder des plafonds bas ; analyser l'idée d'un compteur de ventes hors ligne par bracelet transporté dans le snapshot.

**D2. Versement quotidien avec réserve de 10 % (décision du 22/12) contre « un seul versement par événement ».** `MAJEUR`, `INFÉRENCE`.
Le modèle `PLATFORM` décrit un seul versement par événement, de la plateforme au partenaire (§11.4, ADR-313). Un versement quotidien suppose de payer avant les synchronisations tardives, les annulations, les contestations de carte (jusqu'à plusieurs semaines) et la casse. Une réserve de 10 % peut ne pas couvrir ces retours.
Recommandation : définir la base de calcul du droit exigible chaque jour (ventes non annulables), la réserve (pourcentage et durée), et le sort d'un versement trop élevé (compte de créance sur le bénéficiaire).

**D3. `PAYOUT` en somme signée : des droits négatifs masquent qui est dû.** `MINEUR`, `FAIT`.
Le versement unique est la somme signée des droits du commerçant, de l'organisateur et du partenaire, et est refusé s'il est nul ou négatif (`CL055`). Une organisation en dette (promo, créance de commerçant) se compense avec les commerçants. Le justificatif ligne par ligne existe (vue `operator_payout_justification`).
Recommandation : afficher à chaque bénéficiaire la part de la compensation qui le concerne.

**D4. Plafonds mensuels en mois civil UTC, jours d'événement en fuseau local.** `MINEUR`, `FAIT`.
§6.3 mesure les recharges du mois civil UTC ; la décision du 21/12 fixe le « jour » au fuseau de l'événement. Les deux notions diffèrent à minuit : une recharge proche du changement de mois peut être imputée au mauvais mois.
Recommandation : un seul référentiel de temps pour les plafonds, nommé dans la SPEC.

**D5. Frais PSP « à la charge du festivalier » : la SPEC les retient sur les UV reçues.** `MAJEUR`, `FAIT`, **à clarifier avec vous**.
§5.3 : si `psp_fee_bearer = CUSTOMER`, `L-WAL-P` est crédité du net : le festivalier reçoit moins d'UV que ce qu'il a payé. Vous avez choisi deux modes pour le contrat : (A) les parties du contrat supportent les frais et le festivalier reçoit autant d'UV qu'il paie, (B) « frais ajoutés au prix payé ». Le mode actuel `CUSTOMER` de la SPEC ressemble à une troisième option (frais retenus sur les UV), que vous n'avez pas retenue. Le mode (B) exige un montant payé supérieur au montant crédité, avec une ligne de frais distincte.
Recommandation : fixer lequel des deux sens `CUSTOMER` doit avoir ; si c'est (B), corriger §5.3 et le moteur (le débit PSP égale UV plus frais).

### E. Pratiques bancaires non couvertes

**E1. Blanchiment par structuration et par commerçant complice.** `MAJEUR`, `INFÉRENCE`.
Les plafonds s'appliquent par portefeuille. Une personne peut acheter plusieurs bracelets anonymes, chacun sous le seuil. Le contournement du principe « pas de remboursement » est aussi possible par complicité : un festivalier dépense chez un commerçant qui lui rend de l'espèce hors système, contre une commission. Le pourboire par vendeur (décision du 22/12) offre un autre canal, un transfert déguisé vers une personne.
Recommandation : indicateurs d'alerte à la clôture et en `LIVE` : commerçant dont les ventes viennent de très peu de portefeuilles, montants ronds répétés, ventes proches de la limite, recharges concentrées sur un caissier ou sur des bracelets anonymes ; agrégation des plafonds par personne quand elle est identifiée ; revue des alertes avec le juriste (déclaration de soupçon).

**E2. Dettes et créances sans vieillissement.** `MINEUR`, `INFÉRENCE`.
`L-ORG-CREANCES` (dettes de commerçants), la dette du guichet et les anomalies sont traitées à la clôture ; la SPEC ne prévoit pas de suivi d'ancienneté ni de recouvrement.
Recommandation : état d'ancienneté des créances et des anomalies, relevé mensuel au partenaire.

**E3. Pas de provision, pas de période ouverte après la clôture.** `MAJEUR`, `FAIT`.
Le grand livre verrouillé (`LOCKED`) refuse tout (`CL003`, aucune exception). C'est sain pour l'intégrité, mais toute régularisation tardive (contestation, erreur d'un PSP) n'a nulle part où s'écrire (voir B4).
Recommandation : un livre de régularisation post-clôture rattaché à l'organisateur et au partenaire, avec provision.

**E4. Cantonnement des fonds : décidé le 22/12, absent de la SPEC.** `BLOQUANT` avant l'argent réel, `FAIT`.
Le porteur a retenu un compte de cantonnement séparé, protection précisée par le juriste. La SPEC §6.5 et §4.4 décrivent la plateforme comme titulaire des fonds. Tant que ce compte, la désignation du titulaire et la conservation en cas de faillite ne sont pas écrites, la protection des festivaliers repose uniquement sur le réseau limité (OP-B3).
Recommandation : ADR de cantonnement ; rapprochement quotidien du compte de cantonnement avec le total des droits des festivaliers ; interdiction d'y puiser pour les frais de la plateforme sans écriture ; question au juriste (régime exact, assurance).

**E5. Décisions du 22/12 dont les règles d'argent ne sont pas encore écrites.** `MAJEUR`, `FAIT`.

| Décision | Règle d'argent à écrire |
|---|---|
| Bonus de recharge par palier | Dans l'enveloppe de promo ; annulation de la recharge annule le bonus ; que faire si le bonus est déjà dépensé ; plafond par portefeuille ; contrôle contre le fractionnement des recharges pour atteindre le palier plusieurs fois |
| Pourboire par vendeur | Compte de droit ou ligne de relevé ; frais et TVA selon le profil ; annulation ; plafond par vente pour limiter l'usage en transfert déguisé |
| Frais PSP, deux modes | Voir D5 |
| Prix de remplacement d'un bracelet | Voir A5 |
| Versement quotidien avec réserve | Voir D2 |
| Numéro complet de pièce d'identité | Chiffrement par clé du KMS, rôle de lecture, empreinte pour doublons, durée de conservation |
| Annulation d'événement | Type d'écriture propre (SPEC §12.1), passage de la liste des remboursements à un rapprochement de paiement hors système |

Recommandation : aucune de ces règles n'est à coder avant la mission v3 (D-046) ; chacune doit avoir son schéma d'écriture dans §5.3 avant le code, sinon l'agent invente.

**E6. Annulation d'événement : le remboursement hors système n'est pas rapproché.** `MAJEUR`, `FAIT`.
Les soldes payés sont remboursés hors du système, à partir d'une liste produite par le système (ADR-399). Aucune règle ne rapproche les paiements faits avec la liste. Un remboursement fictif ou en double est possible (fausse déclaration), et un bracelet anonyme remboursé au guichet (décision du 21/12) exige une preuve de remise du bracelet.
Recommandation : liste signée et numérotée ; chaque remboursement porte une référence de paiement et le bracelet restitué ; le total remboursé est rapproché avec le grand livre avant `CLOSED`.

## 3. Synthèse

| Gravité | Nombre | Constats |
|---|---|---|
| `BLOQUANT` (avant l'argent réel) | 1 | E4 |
| `MAJEUR` | 17 | A1, A2, A3, A4, B1, B4, C1, C2, C3, C4, D1, D2, D5, E1, E3, E5, E6 |
| `MINEUR` | 6 | A5, B2, C5, D3, D4, E2 |
| `INFO` | 1 | B3 |

Les trois ensembles qui comptent le plus : la **création d'UV sans argent vérifié** (A1 à A4), le **versement sans rapprochement bancaire** (C1), et le **financement des crédits offerts** (A3). Ils s'attaquent aux principes du grand livre : argent détenu égal aux droits, et aucune création de droit sans contrepartie.

## 4. Ce que cette analyse ne couvre pas

- Le code, les migrations et les tests ne sont pas lus (décision du 17/12/2026) : un contrôle que la SPEC dit « écrit » peut ne pas l'être dans le code.
- Les montants chiffrés des seuils proposés sont des ordres de grandeur à fixer avec le juriste et le partenaire du pilote.
- La conformité LBC-FT détaillée (déclarations de soupçon) relève du juriste.
