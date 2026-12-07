# Guide pour l'IA qui code le back-office cashless

Ce guide s'adresse à l'IA (ou au développeur) qui code le back-office web à partir de ce dossier. Le lire en entier avant d'écrire du code. Il complète `LISEZ_MOI.md`.

Version du 7 décembre 2026 (v2.1), maquette PC v2, SPEC 2.0 (ADR-01 à ADR-306, numérotation du dépôt : les anciens ADR-233 à ADR-296 sont devenus ADR-243 à ADR-306). 68 écrans, format ordinateur 1440 × 900 ; les 6 écrans ajoutés en v2.1 (COM-08, PLT-10, OPE-13, OPE-14, OPE-15, ORG-21) sont définis dans `screens.json` mais leur maquette (PNG, HTML, SVG) reste à dessiner. Voir `CORRECTIONS_UX_v2.1.md`.

---

## 1. Ce que contient le dossier, et quelle source croire

| Besoin | Source à lire | Remarque |
|---|---|---|
| À quoi ressemble un écran | `png/<CODE>.png` | Image exacte, 1440 px de large. Fait foi pour l'apparence. |
| Mesures, couleurs, polices, espacements | `html/styles.css`, `tokens.json` | Fait foi pour les valeurs. Ne pas mesurer les PNG au pixel. |
| Structure HTML d'un écran | `html/<CODE>.html` | Montre la mise en page ; **ne pas recopier** : reconstruire avec des composants (§4). |
| Comportement : URL, accès, états, actions, erreurs | `screens.json` | Fait foi pour le comportement. |
| Règles métier transverses | `Carte_navigation_back-office_PC_v2.pdf` | Cycle de l'événement, demandes à deux, versements, matrice « qui fait quoi », catalogue des erreurs. |
| Textes, règles fines, exemples | `Maquettes_back-office_PC_v2.pdf` | Chaque écran y est annoté : objectif, vient de, mène à, règles et textes. |
| Import Figma | `figma/` | Pour le designer. L'IA n'en a pas besoin. |

En cas de contradiction : `screens.json` et la carte de navigation l'emportent pour le comportement, les PNG et `styles.css` pour l'apparence. Signaler toute contradiction au lieu de trancher.

## 2. Lire `screens.json`

Un tableau de 74 objets, dans l'ordre des interactions, groupés par profil (COM, PLT, OPE, ORG, SUP, MCH).

| Champ | Contenu | Usage dans le code |
|---|---|---|
| `id` | Code de l'écran, par exemple `ORG-17`. | Nom du composant de page et des tests. |
| `profil`, `profil_nom`, `role` | Profil et rôle qui ouvrent l'écran. | Garde d'accès de la route. |
| `titre`, `objectif` | Titre de la page et ce que l'utilisateur vient y faire. | Titre de page, fil d'Ariane. |
| `url` | Chemin proposé. `{evt}`, `{mch}`, `{org}`, `{serial}`… sont des identifiants ; `?x=` des paramètres de requête. | Table des routes. |
| `acces` | Qui peut ouvrir l'écran, et sur quelle portée. | Garde d'accès et filtrage des données. |
| `etats` | Ce que l'écran peut montrer (vide, chargement, lecture seule, attente d'une seconde personne…). | Un rendu par état ; un test par état. |
| `actions[]` | `action` (bouton ou lien), `cible` (écran ou effet), `condition` (quand l'action est possible, ou son effet). | Boutons, liens, désactivation conditionnelle. |
| `erreurs[]` | `code` (code HTTP, ProblemCode ou code SQL CLxxx), `cas`, `message` (texte affiché). | Correspondance code d'erreur → message, à l'endroit indiqué. |
| `vient_de`, `mene_a` | Écrans d'origine et de destination. | Navigation, bouton retour. |
| `regles` | Règles, textes et cas particuliers de l'écran. | À implémenter tels quels. |
| `statut_v2`, `changements_spec2` | Nouveau, modifié ou inchangé par rapport à la v1, et pourquoi. | Information seulement. |
| `fichiers` | Chemins du SVG, du PNG et du HTML de l'écran. | Référence. |

Les codes OPE-10, ORG-14 et SUP-05 n'existent plus : ne pas les créer.

## 3. Architecture conseillée

La pile technique est libre ; ce qui suit vaut pour toute pile d'interface web à composants.

- **Une route par écran**, depuis le champ `url`. Les fenêtres (ORG-12, MCH-06) ont leur URL mais s'ouvrent au-dessus de l'écran d'origine.
- **Une garde d'accès par route**, depuis `role` et `acces`. Le rôle, la portée et le prestataire viennent de l'API (relus en base à chaque requête), jamais du jeton côté navigateur. Un objet hors de la portée répond 404 : afficher « introuvable », sans détail.
- **Une coque par profil** : barre latérale, barre du haut, zone de contenu (§4). Les écrans COM-01 à COM-03 n'ont pas de coque.
- **Une couche d'accès à l'API** qui gère : clé d'idempotence sur chaque écriture, réponse 202 des actions à deux, traduction des erreurs (§5.5).
- **Données factices** pour commencer : reprendre les données visibles dans les PNG (mêmes noms, montants, dates). Ne pas inventer de points d'accès d'API : le contrat OpenAPI n'est pas encore aligné sur la SPEC 2.0. Écrire une API simulée derrière une interface, à remplacer plus tard.
- **Cinq langues** : français (défaut et repli), anglais, espagnol, italien, portugais (sélecteur dans la barre du haut) : tous les textes dans des fichiers de traduction, règles au §5.9. Pas de wolof ni d'arabe.

### Barre latérale par profil

| Profil | Rôle | Entrées, dans l'ordre |
|---|---|---|
| PLT Plateforme | PLATFORM_ADMIN | PLT-01 Vue d'ensemble, PLT-02 Prestataires, PLT-05 Législation, PLT-07 Redevance, PLT-08 Jours ouvrés, PLT-09 Identité et SMS, PLT-10 Administrateurs ; groupe Contrôle : COM-04 Approbations, COM-06 Journal d'audit |
| OPE Prestataire | OPERATOR_ADMIN | OPE-01 Tableau de bord, OPE-02 Organisateurs, OPE-07 Réglages des événements, OPE-06 App festivalier, OPE-12 Grand livre de l'app, OPE-08 Clés des bracelets, OPE-09 Versements, OPE-13 Administrateurs, OPE-15 Identifications, OPE-14 Portefeuilles bloqués (entrée cachée tant que le mode « portefeuille de l'app » n'est pas permis par le pays et choisi dans OPE-06) ; groupe Contrôle : COM-04, COM-06, OPE-11 Préférences |
| ORG Organisateur | ORGANIZER_ADMIN | ORG-01 Mes événements ; groupe au nom de l'événement choisi : ORG-03 Vue d'ensemble, ORG-06 Commerçants, ORG-09 Terminaux, ORG-11 Personnel, ORG-13 Bracelets, ORG-15 Anomalies, ORG-17 Clôture, ORG-18 Versements, ORG-19 Relevés et exports, ORG-21 Identifications, ORG-04 Réglages ; groupe Contrôle : COM-04 |
| SUP Superviseur | SUPERVISOR | SUP-01 Supervision, SUP-02 Appels des stands, SUP-03 Terminaux, SUP-06 Bracelets, SUP-07 Personnel bloqué, SUP-08 Ventes, SUP-09 Caisses ; groupe Contrôle : COM-04 |
| MCH Commerçant | MERCHANT_ADMIN | MCH-01 Tableau de bord, MCH-02 Ventes, MCH-04 Vendeurs, MCH-06 Catalogue, MCH-07 Relevés et versements, MCH-08 Administrateurs |

En haut de la barre : le sélecteur d'espace (COM-03), pour qui a plusieurs rôles. La cloche de la barre du haut ouvre les notifications (COM-08). En bas : la personne connectée (lien vers COM-07). Les pastilles de nombre (anomalies, approbations) viennent de l'API.

## 4. Composants à construire

Construire ces composants une fois, puis assembler les écrans. La classe CSS de la maquette permet de retrouver le style dans `styles.css`.

| Composant | Classe CSS | Exemples d'écrans |
|---|---|---|
| Coque : barre latérale, groupes, entrée active, pastille de nombre | `.app`, `.side`, `.nav`, `.grp`, `.cnt` | 59 écrans (tous sauf COM-01 à COM-03) |
| Sélecteur d'espace | `.space` | Tous les écrans avec coque |
| Barre du haut : fil d'Ariane, sélecteur d'événement et son étape, recherche, cloche, tampon des approbations, langue | `.top`, `.crumb`, `.ctx`, `.iconbtn`, `.lang` | Tous les écrans avec coque |
| Page de connexion en deux panneaux | `.login` | COM-01, COM-02, COM-03 |
| En-tête de page : titre, sous-titre, actions, lien retour | `.ph`, `.back`, `.acts` | Presque tous |
| Carte (encadré blanc) avec en-tête et pied | `.box`, `.hd`, `.bd`, `.ft` | Presque tous |
| Tableau de données, avec recherche et filtres | `.tw`, `.bar`, `.search`, `.sel` | COM-04, COM-06, MCH-02, OPE-02, ORG-01, ORG-09, PLT-02, SUP-08… |
| Liste à lignes (titre, sous-titre, montant, chevron) | `.lrow`, `.chev` | COM-03, COM-04, OPE-01, ORG-03… |
| Chiffres clés (carte de chiffres) | `.figs`, `.fig` | MCH-01, OPE-01, OPE-12, ORG-03, ORG-15, PLT-01, SUP-01 |
| Histogramme horizontal ou vertical | `.hb`, `.hbx` | MCH-01, ORG-03 |
| Jauge | `.meter` | ORG-05 |
| Onglets | `.tabs` | COM-04, OPE-04, OPE-09, ORG-04, ORG-18, PLT-07, SUP-03… |
| Liste clé-valeur | `.kv`, `.dl` | OPE-05, OPE-12, ORG-13, ORG-16, SUP-02, SUP-04… |
| Formulaire : champ, aide, unité, liste déroulante | `.form`, `.f`, `.hint`, `.u`, `.dd` | ORG-02, ORG-04, ORG-05, ORG-07, OPE-05, PLT-04, PLT-06… |
| Choix exclusif en cartes (radio) | `.radio`, `.ro`, `.dot` | ORG-02, ORG-04, ORG-07, OPE-06, PLT-04, MCH-05 |
| Bouton segmenté | `.seg` | COM-01, COM-07, OPE-05, ORG-07 |
| Case à cocher, interrupteur | `.chk`, `.switch` | ORG-05, ORG-08, ORG-10, ORG-20, PLT-06 |
| Boutons : principal, secondaire, discret, danger | `.btn`, `.pri`, `.ghost` | Partout |
| État en mot coloré (pas de pastille ronde) | `.st-ok`, `.st-warn`, `.st-bad`, `.st-gold`, `.st-n` | Partout |
| Bandeau d'information ou d'alerte | `.note`, `.info` | COM-05, OPE-06, OPE-12, ORG-04, ORG-17, ORG-20… |
| Liste de conditions (remplie, non remplie, en attente) | `.cond` | COM-05, ORG-17, PLT-01 |
| **Piste des six étapes de l'événement** | `.track` | ORG-03, ORG-17 |
| **Talon à deux signatures** (demande, seconde personne) | `.stub` | COM-05, ORG-16 |
| Fenêtre au-dessus de la page, avec fond assombri | `.modal`, `.scrim` | ORG-12, MCH-06, OPE-04, OPE-13, PLT-10 |
| Bandeau « Connexion perdue » (navigateur hors connexion) | à définir dans `styles.css` | Tous les écrans avec coque ; texte au §5.7, maquette à dessiner une fois |
| Écran « Session expirée » et avertissement avant expiration (retour à COM-01 avec `?retour=`) | à définir dans `styles.css` | Tous les écrans ; textes au §5.7, maquette à dessiner une fois |
| Squelette de chargement (tableaux, chiffres clés) | à définir dans `styles.css` | Tous les écrans de données ; maquette à dessiner une fois |
| Écran d'erreur serveur (500) avec bouton « Réessayer » | à définir dans `styles.css` | Tous les écrans ; maquette à dessiner une fois |
| Bloc « Demande envoyée » (remplace le bouton après un envoi à deux) | à définir dans `styles.css` | ORG-04, ORG-05, ORG-17, OPE-07, SUP-06, SUP-08 ; maquette à dessiner une fois |
| Fenêtre de confirmation d'une action irréversible ou d'argent (§5.11) | `.modal`, `.scrim` | COM-05, ORG-17, OPE-09, ORG-18, OPE-12, SUP-09, ORG-13 |
| Code QR et code d'enrôlement | `.qr` | ORG-10 |

Le talon à deux signatures et les états en mots colorés sont la signature visuelle du produit : les reproduire fidèlement. L'or (`--gold`) est réservé à l'action attendue de l'utilisateur ; ne pas l'utiliser comme décoration.

## 5. Règles communes à respecter partout

### 5.1 Session et accès

- Connexion par le serveur d'identité (COM-01). Session expirée : retour à COM-01 avec `?retour=<page>`, puis retour à la page.
- Les rôles CASHIER, VENDOR et PERSONALIZER n'ont pas accès au back-office (message de COM-01).
- Personne ne s'attribue un rôle ni n'élargit ses droits. Inviter ou retirer un PLATFORM_ADMIN, un OPERATOR_ADMIN, un PERSONALIZER ou le second ORGANIZER_ADMIN d'un organisateur se fait par une seule personne, sans demande d'approbation (PLT-10, OPE-13, OPE-04). Une personne ne peut pas être caissier et superviseur du même événement (409).

### 5.2 Demandes à deux personnes

- Une action sensible crée une demande (réponse 202, état PENDING, valable 24 h) au lieu de s'exécuter.
- La demande apparaît dans COM-04 ; la seconde personne la décide dans COM-05 (talon à deux signatures).
- États : PENDING, EXECUTED, FAILED, REJECTED, EXPIRED. L'auteur ne peut jamais valider sa propre demande (APPROVAL_INVALID, CL023).
- Les 17 lignes de la partie 4 de la carte de navigation (23 codes d'action), avec auteur et valideur, donnent la liste complète ; WALLET_UNBLOCK et KYC_REVOCATION ont désormais un écran (OPE-14, OPE-15, ORG-21). Exemples : passage en cours, au règlement et à la clôture d'un événement (EVENT_GO_LIVE, EVENT_SETTLE, EVENT_CLOSE), réglages d'un événement en cours, nouvelle version de contrat, clés des bracelets, annulation d'une vente.
- Après l'envoi, l'écran d'origine remplace le bouton par le bloc « Demande envoyée » (texte au §5.7) et ne permet pas d'envoyer une seconde demande identique.
- Sous chaque bouton qui crée une demande : « Une seconde personne de {organisation} devra valider. Valable 24 h. »
- COM-05 : les conséquences d'abord, puis le talon ; une confirmation avec récapitulatif avant toute approbation irréversible ; un refus exige un motif.

### 5.3 Cycle de l'événement

Six étapes, sans retour en arrière : Brouillon (DRAFT), En cours (LIVE), Fin des ventes (CLOSING), Rapprochement (RECONCILING), Règlement (SETTLING), Clôturé (CLOSED).

- Les passages en cours, au règlement et à la clôture se font à deux ; la fin des ventes et le rapprochement se font seuls.
- En Brouillon, tout réglage se fait seul ; à partir d'En cours, les réglages passent par une demande à deux ; à partir de Fin des ventes, tout est en lecture seule.
- Rappels : 1 h après la fin prévue, puis toutes les 6 h, puis chaque jour ; après 3 rappels, le prestataire est alerté (OPE-01) mais ne peut pas avancer à la place de l'organisateur.
- La piste des étapes (`.track`) et le sélecteur d'événement de la barre du haut affichent l'étape courante.
- Tableau complet (ventes, guichet, app, rappels par étape) : partie 3 de la carte de navigation.

### 5.4 Versements

- Règle générale : celui qui paie valide.
- Exceptions : la redevance est validée par la plateforme ; les versements des commerçants sont toujours validés par l'organisateur ; un versement à soi-même est écrit par le système.
- Un versement ne dépasse jamais ce qui est dû (PAYOUT_EXCEEDS_ENTITLEMENT, CL055).
- Détail : partie 5 de la carte de navigation, écrans OPE-09, ORG-18, PLT-07, MCH-07.

### 5.5 Erreurs

Les textes des lignes 403, 404 et 429 sont des propositions ; les autres viennent de la carte de navigation.

| Cas | Comportement |
|---|---|
| 401 | Session expirée : écran « Session expirée » (composant commun), puis retour à COM-01 avec `?retour=`. |
| 403 FORBIDDEN | Entrée absente du menu ; URL directe refusée avec « Vous n'avez pas accès à cette page. », sans détail. |
| 404 NOT_FOUND | « Introuvable. » ; même réponse pour un objet d'un autre prestataire. |
| 409 (CONFLICT_STATE, EVENT_TRANSITION_INVALID…) | Recharger les données et afficher le message de l'écran. |
| 422 VALIDATION_FAILED | Message sous le champ concerné ; garder la saisie. |
| 429 | « Trop de demandes. Réessayez dans une minute. » (texte de la carte de navigation, partie 7) |
| 500 INTERNAL_ERROR | « Une erreur est survenue. Référence : `<X-Request-Id>`. » ; garder la saisie. |
| 503 SERVICE_UNAVAILABLE | « Le service ne répond pas. Réessayez dans un instant. » ; bouton « Réessayer » avec la même clé d'idempotence ; garder la saisie (proposé). |
| Navigateur hors connexion | Bandeau « Connexion perdue. Les données affichées datent de HH:MM. » ; boutons d'écriture désactivés. |

Les messages propres à chaque écran sont dans `screens.json` (`erreurs`). Chaque bouton qui écrit envoie une clé d'idempotence et reste désactivé pendant l'envoi.

### 5.6 Formats

- Montants : francs CFA (XOF), entiers, séparateur de milliers espace insécable, suffixe « F » (exemple : `1 184 500 F`). Les montants négatifs s'écrivent avec le signe moins (`−2 000 F`).
- Dates : `4 déc., 10:12` dans les listes ; `4 décembre 2026` dans les textes. Fuseau du pays de l'événement (Africa/Dakar pour le Sénégal).
- Police : Poppins (400 à 700) pour toute l'interface, chiffres compris (`font-variant-numeric:tabular-nums`).
- Icônes : Lucide, trait 2 px.

### 5.7 États transverses de la coque (textes proposés, à valider)

Ces états valent pour tous les écrans avec coque ; les construire une fois.

| État | Comportement | Texte |
|---|---|---|
| Chargement | Squelette des tableaux et des chiffres clés, pas de roue au milieu. Après 10 s : message et bouton. | « Le chargement prend plus de temps que prévu. » [Réessayer] |
| Connexion perdue | Bandeau en haut de page. Les boutons qui écrivent sont inactifs. Reprise automatique au retour du réseau. | « Connexion perdue. Les données affichées datent de {hh:mm}. Vos modifications ne sont pas envoyées. » [Réessayer] |
| Session bientôt expirée | Bandeau 5 min avant la fin des 30 min d'inactivité. | « Votre session expire dans 5 minutes. » [Rester connecté] |
| Session expirée | Retour à COM-01 avec `?retour=<page>`. Les champs d'un formulaire en cours (hors codes et mots de passe) sont gardés sur l'appareil jusqu'à la reconnexion. | « Votre session a expiré. Reconnectez-vous : vous reviendrez sur cette page. » |
| Erreur serveur (500) | Écran dans la coque, référence copiable. | « Un problème est survenu de notre côté. Réessayez. Si cela continue, donnez cette référence au support : {X-Request-Id}. » [Réessayer] |
| Demande envoyée | Remplace le bouton de l'écran d'origine. | « Demande envoyée à {hh:mm}. En attente d'une seconde personne de {organisation}. Expire dans {durée}. » [Voir la demande] |
| Action en cours | Le bouton qui écrit reste inactif et affiche « Envoi… ». Un résultat s'affiche ensuite. | « {Action} faite. » ou le message d'erreur de l'écran |

### 5.8 Aide contextuelle (proposé, à valider)

- Le bouton « Aide » de la barre du haut ouvre un tiroir à droite, propre à l'écran : à quoi sert la page, les termes du [glossaire](audit-impeccable/GLOSSAIRE.md) qui y figurent, et le contact du support.
- À la première occurrence d'un terme technique d'un écran (UV, compte d'attente, rapprochement…), une définition courte au survol et au focus (`<abbr title>` dans les maquettes).
- Le tiroir se ferme avec Échap et rend le focus au bouton « Aide ».

### 5.9 Langues et formats (cinq langues)

- Langues : français (défaut et repli), anglais, espagnol, italien, portugais. Le wolof et l'arabe ne sont pas pris en charge ; pas de mise en page miroir.
- Choix : sélecteur de la barre du haut et de COM-01, préférence enregistrée dans « Mon compte » (COM-07) ; à défaut, la langue du navigateur si elle est prise en charge, sinon le français.
- Tous les textes passent par des clés de traduction (cinq fichiers). Une clé absente retombe sur le français, jamais sur une clé affichée. Les messages d'erreur de l'API sont traduits côté back-office d'après leur code.
- Les textes espagnol, italien et portugais sont souvent 20 à 30 % plus longs que l'anglais : aucune largeur fixe sur un libellé, retour à la ligne autorisé, test des écrans dans la langue la plus longue.
- Formats par la langue du navigateur et `Intl` : nombres, dates, heures. Montants en F CFA sans décimale, espace insécable entre les milliers (« 1 284 300 F »). Pluriels par la règle de la langue (format ICU), jamais « (s) ».
- Les libellés du catalogue (ORG-08, MCH-06) ont le français obligatoire et quatre traductions facultatives (EN, ES, IT, PT). Sans traduction, le français s'affiche.
- **Gérer les traductions dans le code** (`apps/back-office`) : un fichier par langue à côté du français (`messages.fr.json`, `.en`, `.es`, `.it`, `.pt`, et `src/i18n/common.*` et `errors.*`). Le français est la référence : l'anglais est complet, l'espagnol, l'italien et le portugais peuvent être partiels, une clé absente s'affiche en français. Pour ajouter un texte : le français d'abord, puis l'anglais, puis les trois autres. Mêmes clés, mêmes variables `{x}`, aucune valeur vide. `npm run i18n:status` donne l'avancement par lot et par langue ; `-- --strict` échoue tant qu'il manque une clé ; le test `test/ui/i18n-translations.test.ts` refuse une clé inconnue, une variable différente ou un texte vide. L'API ne reçoit que `fr` ou `en` (`Accept-Language`) : ses messages restent en français pour les trois autres langues. Vocabulaire commun : `audit-impeccable/GLOSSAIRE_traductions.md`.
- Aucun texte dans une image. Le glossaire (`audit-impeccable/GLOSSAIRE.md`) est traduit dans les cinq langues avant la mise en service.

### 5.10 Thème

- Deux thèmes, comme la console Xaamga Ticket de référence : sombre par défaut, clair en variante, par l'attribut `data-theme` de `html`. Les jetons des deux thèmes sont dans `tokens.json` (`theme`) et `html/styles.css`.
- Le choix est une préférence personnelle (COM-07) ; à défaut, le thème du système.
- L'or (`--gold`) désigne l'action attendue : bouton principal (un seul par écran), pastilles de nombre, entrée active, case ou interrupteur actif. Le texte sur or est `--on-gold`.
- Le QR garde un fond blanc dans les deux thèmes.

### 5.11 Listes, retours d'action et infobulles (proposé, à valider)

- **Pagination** : 25 lignes par page par défaut (choix 25, 50, 100) ; « Précédent / Suivant » et « 26 à 50 sur 1 284 » sous le tableau (`.pager`). Au-delà de 10 000 résultats, demander d'affiner le filtre. Page et filtres dans l'URL.
- **Tri** : en-tête de colonne cliquable (bouton) sur les colonnes de date, montant et état ; `aria-sort` à jour ; flèche affichée. Tri par défaut : le plus récent d'abord ; montants alignés à droite.
- **Chargement** : squelette (`.skel`) pour les tableaux et les chiffres clés ; pas de roue qui tourne seule. Après 10 s : message et bouton « Réessayer ».
- **Liste vide** : `.empty` avec une phrase et l'action utile (« Aucun caissier. Ajouter un caissier »). Une liste vide à cause d'un filtre propose « Effacer les filtres ».
- **Message d'état (toast)** : en bas à droite, 5 s, lu par les lecteurs d'écran (`role="status"`) ; confirme une action réussie, jamais une erreur. Une erreur reste à l'écran près du champ ou dans un bandeau, avec le code traduit (§5.5). Un message ne porte aucune action obligatoire.
- **Infobulle** : sert à expliquer un terme (UV, ADJUSTMENT, liaison) ; au survol et au focus clavier, jamais seule pour une information indispensable. Le glossaire (`audit-impeccable/GLOSSAIRE.md`) fournit les textes.
- **Confirmations d'argent** : toute action qui engage de l'argent (virement, validation de versement, blocage, remboursement, fermeture de caisse) passe par la fenêtre de confirmation avec montant, devise et bénéficiaire en toutes lettres ; le bouton reprend le verbe et le montant ; la touche Échap annule ; le focus revient sur le bouton d'origine.

### 5.12 Variantes de maquette (fichiers `ID--nom.html`)

Un écran peut avoir des variantes : `OPE-09--confirmation`, `OPE-09--retour` (message d'état et pager), `ORG-18--confirmation`, `OPE-12--confirmation`, `SUP-09--confirmation`, `ORG-13--confirmation`, `COM-02--lien-utilise`, `COM-02--mot-de-passe-faible`, `OPE-13--personnalisation`, `OPE-15--demande`, `ORG-10--expire`, et les états transverses : `OPE-09--chargement`, `OPE-09--vide`, `OPE-09--erreur`, `OPE-09--hors-connexion`, `ORG-11--403`, `ORG-11--404`, `COM-01--session-expiree`, `ORG-04--demande-envoyee`, `OPE-09--limite` (429), `OPE-09--indisponible` (503), `OPE-09--expiration`, `ORG-22--import-refuse`, et les fenêtres `ORG-23--demande`, `PLT-11--confirmation`, `OPE-17--confirmation`, `SUP-10--liste-noire`, `ORG-09--suspension`, `ORG-16--classer`, `ORG-13--lot`. Chaque variante a son HTML et son PNG dans `html/` et `png/`, et ne compte pas parmi les 68 écrans de `screens.json`.


### 5.13 Champs, fenêtres et icônes dans les maquettes

- Un champ avec unité (« 75 % », « 15 min ») est un `<input>` dans une enveloppe `.in`, avec `<label for>` et l'aide reliée par `aria-describedby`. Un mot de passe est un `<input type="password">` avec un bouton « Afficher le mot de passe ». Une liste déroulante est un `<button aria-haspopup="listbox">` relié à son libellé ; en code final, utiliser un `<select>` natif ou un composant de liste conforme au motif ARIA.
- Les fenêtres chargent `html/dialog.js` : le focus va au premier contrôle, Tab et Maj+Tab restent dans la fenêtre, Échap ferme, le focus revient au bouton d'origine, le reste de la page est inerte. À reproduire dans le composant final.
- Les icônes sont des `<symbol>` dans un sprite en tête de page (`<svg class="sprite">`) appelés par `<use href="#icN">`. En code final : un seul sprite partagé.

### 5.14 Règles d'interface communes (proposé, à valider)

- **Bouton principal** : un seul par écran, en or. Dans un tableau, les boutons de ligne sont secondaires (« Valider », « Confirmer le virement ») ; un bouton de refus ou de blocage est « danger » ou secondaire, jamais en or. Une décision positive n'a pas de couleur propre.
- **Lignes cliquables** : le premier texte de la ligne est un lien souligné (`.rowlink`) ; toute la ligne réagit au survol et au clavier. Les listes à lignes ont un chevron.
- **Menus** : au plus 7 entrées par groupe, groupes nommés (Préparer, Suivre, Argent, Configurer, Contrôle) ; un badge a toujours un libellé pour lecteur d'écran (« 7 en attente »). Les réglages à plus de 5 onglets se regroupent.
- **Contexte** : un seul marqueur de contexte à la fois (espace dans la barre latérale ; événement dans la barre du haut). Il disparaît sur les pages transversales (approbations, notifications, compte).
- **Codes techniques** (identifiants de grand livre, codes d'erreur, numéros de séquence) : repliés sous « Détails techniques » (`details.tech`) sauf sur les écrans d'anomalies, où ils sont l'information.
- **Chiffres clés** : une tendance (« +12 % depuis hier ») quand une comparaison existe ; les valeurs d'un graphique s'affichent au survol et au focus ; les axes sont nommés.
- **Listes** : « Mis à jour il y a 12 s » avec un bouton d'actualisation ; actions en lot (cases, « Valider la sélection ») seulement pour des actions sans montant ; une recherche rapide (Ctrl+K) dans le code final.
- **États vides** : dire quoi faire ensuite (« Aucun caissier. Ajoutez le premier. »).
- **Codes à durée limitée** (enrôlement, activation) : bouton « Copier », compte à rebours, état « expiré » avec seul « Nouveau code » (ORG-10, ORG-12).

### 5.15 Catalogue des messages d'erreur du back-office (proposé, à valider)

Les codes de `ProblemCode` que le back-office peut rencontrer, avec le message affiché. Un code qui n'est pas ici ne doit jamais s'afficher tel quel : afficher le message du 500 avec la référence. Tous les textes sont traduits dans les cinq langues (§5.9). Les messages propres à un écran sont dans `screens.json` (`erreurs`).

| Code | Message | Où |
|---|---|---|
| `UNAUTHENTICATED` (401) | Écran « Session expirée » | Partout |
| `FORBIDDEN` (403) | « Vous n'avez pas accès à cette page. Demandez l'accès à l'administrateur de votre organisation. » | Page ; pour une action : message sous le bouton |
| `NOT_FOUND` (404) | « Introuvable. » | Page |
| `RATE_LIMITED` (429) | « Trop de demandes. Réessayez dans une minute. » (délai de `Retry-After`) | Sous le bouton |
| `VALIDATION_FAILED` (400, 422) | Message sous le champ avec la borne ; saisie gardée | Formulaires |
| `IDEMPOTENCY_KEY_IN_PROGRESS` (409) | « Votre demande est en cours. Patientez. » | Bouton déjà cliqué |
| `IDEMPOTENCY_KEY_REUSED` (409) | « Cette demande a changé depuis l'envoi. Rechargez la page. » | Formulaire |
| `IDEMPOTENCY_KEY_REQUIRED` (400) | Erreur du développeur : message du 500 avec la référence | Jamais en usage normal |
| `INTERNAL_ERROR` (500) | « Une erreur est survenue. Référence : … » | Partout |
| `SERVICE_UNAVAILABLE` (503) | « Le service ne répond pas. Réessayez dans un instant. » | Partout |
| `CONFLICT_STATE` (409) | Message de l'écran ; rafraîchir la ligne ou la page | Actions |
| `APPROVAL_INVALID` (409) | « Cette demande n'est plus à décider. » ; état rafraîchi | COM-05, écrans d'origine |
| `EVENT_TRANSITION_INVALID` (409) | « Ce passage n'est pas possible dans l'état actuel. » | ORG-17 |
| `CLOSING_CONDITION_NOT_MET` (409) | Liste des conditions en rouge avec le nombre | ORG-17 |
| `EVENT_CLOSING` (409) | « L'événement est en clôture. Cette écriture n'est plus possible. » | OPE-12, ORG-16, SUP-08 |
| `LEDGER_LOCKED` (409) | « Le grand livre est verrouillé. Contactez la plateforme. » | OPE-12, ORG-16 |
| `PERIOD_CLOSED` (409) | « Cette date est dans une période close. » | OPE-12, ORG-16 |
| `PAYOUT_EXCEEDS_ENTITLEMENT` (409) | « Ce versement dépasse le droit disponible. » | OPE-09, ORG-18 |
| `AMOUNT_OUT_OF_RANGE`, `CURRENCY_MISMATCH` (422) | « Le montant ou la devise ne convient pas. » avec la borne | Écritures, versements |
| `WALLET_BLOCKED` (422) | « Ce portefeuille n'est plus bloqué » (déblocage) ou « Ce portefeuille est bloqué. » | OPE-14, SUP-07 |
| `ALREADY_REVERSED` (409) | « Cette vente a déjà été annulée. » | SUP-08 |
| `REVERSAL_NOT_ALLOWED` (422), `REVERSAL_WINDOW_EXPIRED` (409) | Message de l'écran ; la demande passe par deux personnes | SUP-08 |
| `MEDIA_UNKNOWN` (404) | « Aucun bracelet ne porte ce code. » | SUP-06 |
| `MEDIA_STATE_INVALID` (409) | « L'état du bracelet ne permet pas cette action. » | SUP-06, ORG-13 |
| `ENROLLMENT_CODE_EXPIRED` (422) | « Ce code a expiré. Créez-en un nouveau. » | ORG-10 |
| `DEVICE_SERIAL_IN_USE` (409) | « Ce terminal est déjà enrôlé. » | ORG-10 |
| `DEVICE_MODE_NOT_ALLOWED` (422) | « Ce mode n'est pas permis pour ce terminal. » | ORG-09 |
| `PSP_NOT_CONFIGURED` (409) | « Aucun moyen de paiement configuré. » | OPE-06 |
| `PAYLOAD_TOO_LARGE` (413) | « Le fichier est trop gros. » | Imports, exports |
| `PIN_TOO_WEAK` (422) | « Ce code est trop simple. Choisissez-en un autre. » | MCH-04, MCH-05, ORG-11 |

`PIN_TOO_WEAK` et `VENDOR_NOT_ALLOWED` sont cités par la SPEC §3.3 mais absents de `ProblemCode` au contrat : à y ajouter. Les codes du terminal, du hors ligne, des bracelets au passage, du festivalier et de la passerelle V2 n'atteignent pas le back-office.

## 6. Ordre de développement conseillé

1. **Socle** : jetons de `tokens.json` et `styles.css`, polices, icônes, composants de base (bouton, champ, carte, tableau, état coloré, bandeau).
2. **Authentification et coque** : COM-01, COM-02, COM-03, puis la coque (barre latérale par profil, barre du haut), les gardes d'accès et COM-07 Mon compte.
3. **Demandes à deux** : COM-04, COM-05, le talon à deux signatures et la gestion de la réponse 202. Beaucoup d'écrans en dépendent.
4. **Organisateur** (le plus gros profil, 19 écrans) : ORG-01 à ORG-05 et ORG-20 (événement et réglages), ORG-06 à ORG-08 (commerçants), ORG-09 à ORG-12 (terminaux et personnel), ORG-13, ORG-15, ORG-16 (bracelets et anomalies), ORG-17 (clôture), ORG-18, ORG-19 (versements, relevés).
5. **Superviseur** : SUP-01 à SUP-09.
6. **Commerçant** : MCH-01 à MCH-08.
7. **Prestataire** : OPE-01 à OPE-09, OPE-11, OPE-12.
8. **Plateforme** : PLT-01 à PLT-09, puis COM-06 Journal d'audit.

Pour chaque lot : coder les écrans dans l'ordre de `screens.json`, puis passer la liste de contrôle (§7).

## 7. Liste de contrôle pour chaque écran

- [ ] L'écran ressemble au PNG à 1440 × 900 (thème sombre) : disposition, textes, couleurs, polices, états colorés ; le thème clair s'obtient en posant `data-theme="light"` sur `html`.
- [ ] L'écran tient dans les cinq langues sans texte coupé (la plus longue sert de test).
- [ ] La route correspond au champ `url` ; le fil d'Ariane et l'entrée active de la barre latérale sont justes.
- [ ] La garde d'accès refuse les autres rôles et les objets hors portée (403 ou 404).
- [ ] Chaque état de `etats` est affiché et testé (y compris vide, chargement, lecture seule, attente d'une seconde personne).
- [ ] Chaque action de `actions` existe, mène à la bonne `cible` et respecte sa `condition` (désactivée ou masquée sinon).
- [ ] Chaque erreur de `erreurs` affiche son `message` au bon endroit.
- [ ] Les règles de `regles` sont appliquées.
- [ ] Les écritures envoient une clé d'idempotence ; les actions à deux créent une demande et affichent l'attente.
- [ ] Les montants et les dates suivent les formats du §5.6.
- [ ] Les textes sont dans les fichiers de traduction.
- [ ] La navigation au clavier fonctionne, le focus est visible, les champs ont une étiquette (règles du §7 bis).
- [ ] Les bordures des champs, listes, cases et interrupteurs sont à 3:1 au moins (`--linectl`, pas `--line2`) ; le texte d'aide fait 13 px au moins.
- [ ] Une seule ligne sélectionnée par tableau, avec la classe `is-selected` (jamais `.sel`, qui est la liste déroulante).

### 7 bis. Règles d'accessibilité du code de référence

Le HTML du dossier `html/` est une référence visuelle. Il suit ces règles, que le code de production reprend :

- Boutons : `<button type="button">` ; liens : `<a href>` ; jamais un `<span>` ou un `<div>` cliquable. Les boutons qui écrivent restent inactifs (`disabled` ou `aria-disabled`) pendant l'envoi.
- Champs : `<label for>` relié à un `<input>`, `<select>` ou `<textarea>` natif. Les champs composés (unité, icône, liste) gardent un `<input>` ou un `<select>` natif à l'intérieur de la boîte `.in`. Dans le HTML du dossier, seuls les champs de texte simples sont déjà des `<input>` (22 sur 66 champs).
- Boutons-icônes : `aria-label` obligatoire (Rechercher, Notifications, Approbations à décider, Menu). Icônes décoratives : `aria-hidden="true"`.
- Repères : `<nav aria-label>` autour de la barre latérale et du fil d'Ariane, `<main>` sur chaque page (connexion comprise), `aria-current="page"` sur l'entrée active.
- Tableaux : `<th scope="col">` et un `aria-label` ou une légende ; défilement horizontal (`overflow-x:auto`) au lieu de couper les colonnes.
- Focus : anneau de 2 px d'encre avec halo or (`:focus-visible`), jamais supprimé. Survol, actif, désactivé et chargement sont définis dans `styles.css`.
- Fenêtres : `role="dialog"`, `aria-modal`, piège de focus, Échap pour fermer, retour du focus au bouton d'origine.
- Largeur : l'écran suit la fenêtre (`width:100%`, `max-width:1440px`) ; les règles `@container` de `styles.css` adaptent tablette et téléphone ; cibles de 44 px au moins à partir de la tablette.
- Couleur : un état n'est jamais porté par la couleur seule. Le texte qui explique une raison (option inactive) garde son contraste : l'opacité ne s'applique qu'au contrôle.

## 8. Ce qui n'est pas encore figé : demander avant de décider

- **URL** : toutes sont des propositions.
- **Codes d'erreur** : ceux marqués « proposé » dans le catalogue de la carte de navigation (partie 7) ne sont pas encore dans la SPEC ni dans le contrat d'API.
- **Contrat d'API** : pas encore aligné sur la SPEC 2.0. Ne pas deviner les points d'accès ; travailler sur une API simulée.
- **Données** : toutes fictives (Teranga Cashless, Sabar Productions, Nuits de Gorée 2026…). Les choix d'exemple (Sénégal en « Achat sur bracelet et QR », Teranga Cashless en « Achat sur bracelet ») ne sont pas des décisions.
- **Tablette et téléphone** : `styles.css` contient des règles responsive (requêtes de conteneur à 1279, 1023 et 699 px), mais les maquettes tablette et téléphone ne sont pas encore à jour. Coder d'abord pour ordinateur ; ne pas figer le responsive.
- **Durée de session** : 8 h au total, 30 min sans activité (confirmée le 7 décembre 2026). Les demandes à deux restent valables 24 h, indépendamment de la session.

## 9. Messages types à donner à l'IA

Pour démarrer :

> Lis `GUIDE_IA_CODAGE.md` en entier, puis `screens.json`. Propose l'architecture (pile, structure des dossiers, routes, gardes d'accès, couche d'API simulée) et la liste des composants du §4. Attends ma validation avant de coder.

Pour un lot d'écrans :

> Code les écrans ORG-01 à ORG-05 et ORG-20. Pour chacun, suis le PNG pour l'apparence et `screens.json` pour le comportement. Réutilise les composants existants. À la fin, passe la liste de contrôle du §7 écran par écran et dis-moi ce qui reste.

Pour vérifier :

> Compare la capture de ton écran ORG-17 à `png/ORG-17.png` et liste les écarts (disposition, textes, couleurs, états). Corrige-les.
