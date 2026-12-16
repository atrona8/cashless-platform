# Revérification des 31 scénarios et de l’accessibilité (mission AU, WP15 puis WP19, 16/12/2026)

Passage final complet en série, une seule pile, au premier plan, après fusion de WP17 et WP18 : `AUDIT_DB=cashless_auwp19 bash tools/audit-ui/run-scenarios.sh --a11y` (code de sortie 0).
Résultat : **45 tests, 44 conformes, 1 `fixme` (CU-24, mission G), 0 échec**, 9,7 minutes. Les trois `test.fail` de WP15 (OPE-13, CU-20 ×2) sont retirés : ils passent.
Le banc joue maintenant une **activité réelle** (`tools/audit-ui/seed-activite.ts`) : ventes par la route de paiement du terminal, caisses comptées avec écart, dépôt des espèces en banque à deux, bracelet en liste noire, trous de séquence par lot hors ligne, client identifié, portefeuille bloqué par une contestation signée, clé de bracelet créée par la commande d’administration des clés. Aucune écriture directe au grand livre.

## Tableau des scénarios

| Scénario | Test | Résultat | Constats et limites |
|---|---|---|---|
| CU-01 | CU-01 Créer le prestataire | passé |  |
| CU-02 | CU-02 Inviter l’administrateur du prestataire | passé | pas d’état invité : la ligne affiche Actif pour une personne jamais activée |
| CU-03 | CU-03 Activer le compte par le lien d’invitation | passé | lien altéré : le message dit quoi faire (nouvelle invitation à demander) ; lien réellement expiré : le message dit quoi faire (nouvelle invitation à demander) |
| CU-04 | CU-04 Inviter deux administrateurs d’organisateur | passé |  |
| CU-05 | CU-05 Créer l’événement | passé | l’assistant compte 2 étapes (le scénario en annonce 4) : texte du scénario à ajuster |
| CU-06 | CU-06 Régler l’événement | passé | la page n’indique pas « en attente de [nom] » (texte générique seulement) |
| CU-07 | CU-07 Ajouter commerçants, points de vente, 1er administrateur | passé |  |
| CU-08 | CU-08 Créer superviseurs et caissiers | passé |  |
| CU-09 | CU-09 Gérer vendeurs et administrateurs du commerçant | passé |  |
| CU-10 | CU-10 Enrôler les terminaux | passé | partiel : le code est créé ; l’enrôlement réel d’un terminal (attestation matérielle) n’est pas jouable au banc |
| CU-11 | CU-11 Brouillon vers En cours (à deux) | passé | scénario périmé : le refus d’auteur dit « Vous avez créé cette demande ; une autre personne doit la décider » (le scénario cite « n’est plus à décider ») |
| CU-12 | CU-12 En cours vers Fin des ventes puis Rapprochement | passé |  |
| CU-13 | CU-13 Rapprochement vers Règlement (à deux) | passé | partiel : le blocage par une anomalie ISSUANCE_COVERAGE_GAP ouverte n’est pas joué (aucune émission réelle au banc) |
| CU-14 | CU-14 Règlement vers Clôturé (à deux) | passé | scénario périmé ou écart : la clôture se fait sans aucun versement (la condition « versements confirmés » est remplie à vide) ; aucun versement réel au banc |
| CU-15 | CU-15 Action à deux : demander, refuser, auteur, expiration | passé | « Mes demandes » n’affiche pas le nom de la personne attendue (statut « En attente » seul) |
| CU-16 | CU-16 Versements : prestataire, organisateur, commerçant, plateforme | passé, de bout en bout | lot validé à deux, échec enregistré par une troisième personne (l’écran ne l’offre pas à qui a préparé ou validé), nouveau lot demandé par l’écran, validé, confirmé « Payé » après le dépôt en banque, justificatif ouvert. Reste : calendrier des versements, mission F ; lot de commerçants et contestation sans objet en modèle plateforme |
| CU-17 | CU-17 Supervision : terminaux, appels, personnel bloqué | passé |  |
| CU-18 | CU-18 Ventes : demande d’annulation par le superviseur | passé, de bout en bout | demande par le superviseur sur une vente réelle, validation par l’organisateur, vente « Annulée » |
| CU-19 | CU-19 Caisses, numéros manquants, liste noire | passé, de bout en bout | fermeture de la caisse comptée avec écart, sortie de liste noire et levée d’un numéro manquant (demandes à deux approuvées), terminal révoqué avec bloc « Import du journal » (UX-022). Défaut : la recherche d’un bracelet n’a aucun lien vers sa fiche |
| CU-20 | CU-20 Commerçant : catalogue délégué, création d’un article, vendeurs, relevés | passé, de bout en bout | catalogue de l’événement en cours en lecture seule, ventes réelles du commerçant (liste et détail avec lignes) |
| CU-20 | CU-20 Le commerçant modifie le prix d’un article (UX-013) | passé (défaut levé par WP17) |  |
| CU-20 | CU-20 La colonne Taxe n’affiche plus le gabarit « {pct} % » | passé (défaut levé par WP17) |  |
| CU-21 | CU-21 App festivalier : mode, paiement, interrupteurs | passé | partiel : le grand livre de l’app est en lecture seule (actions : mission H) ; l’effet du mode sur les achats n’est pas joué faute d’application cliente |
| CU-22 | CU-22 Retirer un rôle ou une personne | passé |  |
| CU-23 | CU-23 Plusieurs rôles : changer d’espace | passé |  |
| CU-24 | CU-24 Notifications : rappels de clôture et escalade (mission G) | `fixme` (mission nommée) |  |
| CU-25 | CU-25 Session expirée et perte de connexion | passé |  |
| CU-26 | CU-26 Révoquer une identification KYC | passé, de bout en bout | identification faite au guichet, demande de révocation (motif trop court refusé), validation par le prestataire, identification « Révoquée » |
| CU-27 | CU-27 Débloquer un portefeuille de l’app | passé, de bout en bout | portefeuille bloqué par une contestation signée, demande de déblocage, validation par le second administrateur, liste vide |
| CU-28 | CU-28 Anomalies et ISSUANCE_COVERAGE_GAP | passé | **partiel, accepté par le porteur (16/12/2026)** : ISSUANCE_COVERAGE_GAP n’est produit par aucun chemin légitime ; le test d’intégration l’obtient en désactivant les gardes du grand livre et en réécrivant une écriture, ce que le banc ne fait pas ; liste des anomalies lue sur des écarts de caisse et des trous de séquence réels |
| CU-29 | CU-29 Contrats, législation, versions à deux | passé | partiel : la nouvelle version du contrat plateforme–prestataire est vue à l’écran (fiche du prestataire) mais n’est pas publiée : sa décision à deux suit le même mécanisme que la législation |
| CU-30 | CU-30 Clés des bracelets (à deux) | passé, de bout en bout | clé dédiée demandée à deux, créée par la commande d’administration des clés, visible dans la liste |
| CU-31 | CU-31 Bracelets : lots, codes, inventaire | passé | lot réservé à l’événement créé avec la clé dédiée, codes de rattachement commandés (fichier jamais lu), correspondance importée (ligne inconnue refusée avec son motif), lot marqué personnalisé, inventaire. Reste : accepter une association exige des puces personnalisées du lot et le fichier de l’imprimeur |
| MCH-08 | MCH-08 Inviter, relancer, retirer (commerçant externe) | passé |  |
| MCH-08 | MCH-08 Commerçant interne : l’écran répond 404 | passé |  |

## Accessibilité (axe-core, aucune règle désactivée)

| Profil | Pages analysées | Violations graves ou critiques | Autres violations | Routes sans objet au banc |
|---|---|---|---|---|
| MCH | 10 | 0 | 0 | MCH-03 |
| OPE | 26 | 0 | 0 | — |
| ORG | 27 | 0 | 0 | BO-04, BO-07, BO-08, BO-11, BO-13, COM-05, ORG-13b, ORG-16 |
| PLT | 17 | 0 | voir `a11y-PLT.json` | COM-05 |
| SUP | 9 | 0 | 0 | SUP-02, SUP-04 |

Fenêtres au clavier (Tab, Entrée, Échap) : PLT-03, OPE-13, OPE-08, MCH-08, ORG-13 conformes. **OPE-13 : le focus revient au bouton « Retirer » (défaut de WP15 corrigé par WP17).** Chiffres détaillés : `a11y-*.json`.

## Défauts de l’application relevés

1. Levés : MCH-06 modification d’un article et version passée du catalogue (UX-013, WP17) ; colonne Taxe « {pct} % » (WP17) ; focus de la fenêtre « Retirer ce rôle » (WP17) ; marque « à synchroniser » (WP18, ADR-381).
2. Ouverts, trouvés par WP19 : la recherche d’un bracelet n’offre aucun lien vers sa fiche, alors que le poste de supervision dit « ouvrez sa fiche : la demande de réintégration s’y trouve » ; le message « Le solde est insuffisant. » à la confirmation d’un versement ne dit pas quoi faire ; le versement au prestataire solde exactement ses droits regroupés (un seul lot à la fois), et un lot en Wave est refusé à l’exécution si le grand livre n’a pas de compte Wave.
3. Textes techniques : clés brutes dans la fiche d’un profil de législation ; 27 codes d’audit sans libellé (antérieurs à la mission).
4. UX-047 (autorité de débit) : rattaché à la mission « passerelle locale (V2) ».

## Limites du banc (scénarios restés partiels)

CU-24 : `fixme`, mission G. CU-21 : grand livre de l’app en lecture seule jusqu’à la mission H. CU-16 : calendrier des versements, mission F. **CU-28 : ISSUANCE_COVERAGE_GAP, partiel accepté par le porteur le 16/12/2026** (aucun chemin légitime ; le banc ne désactive jamais les gardes du grand livre). CU-10, CU-13, CU-14, CU-29 : limites de WP15 inchangées (enrôlement par attestation matérielle, anomalie d’émission, versements de clôture, publication de la version du contrat).
