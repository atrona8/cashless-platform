# Corrections de la définition UI et UX, v2.1 (7 décembre 2026)

Origine : audit de couverture du back-office (`AUDIT_ECRANS_BACK-OFFICE.md`, projet Cashless) et décisions Q1 à Q12 du 7 décembre 2026 (`DECISIONS_audit_ecrans.md`).

`screens.json`, `GUIDE_IA_CODAGE.md` et `LISEZ_MOI.md` sont à jour. Le PDF de la carte de navigation et les maquettes (PNG, HTML, SVG, PDF annoté) ne sont pas régénérés : la présente note est l'addendum de la carte jusqu'à leur prochaine édition.

## 1. Écrans ajoutés (définis dans `screens.json`, maquette à dessiner)

| Écran | Titre | URL proposée | Rôle | Pourquoi |
|---|---|---|---|---|
| COM-08 | Notifications | `/notifications` | tous | La cloche n'avait pas de panneau. Rappels de clôture et escalades seulement. |
| PLT-10 | Administrateurs de la plateforme | `/plateforme/administrateurs` | PLATFORM_ADMIN | Inviter et retirer un PLATFORM_ADMIN (SPEC §3.2). |
| OPE-13 | Administrateurs et postes de personnalisation | `/prestataire/administrateurs` | OPERATOR_ADMIN | Inviter un OPERATOR_ADMIN, attribuer PERSONALIZER (SPEC §3.2). |
| OPE-14 | Portefeuilles de l'app bloqués | `/prestataire/portefeuilles-bloques` | OPERATOR_ADMIN | WALLET_UNBLOCK. Caché tant que le mode APP_WALLET n'est pas permis et choisi. |
| OPE-15 | Identifications des clients | `/prestataire/identifications` | OPERATOR_ADMIN | KYC_REVOCATION, tous les événements du prestataire. |
| ORG-21 | Identifications des clients de l'événement | `/organisateur/evenements/{evt}/identifications` | ORGANIZER_ADMIN | KYC_REVOCATION, un événement. |

Les codes et les URL sont des propositions, comme tous les autres.

## 2. Écrans modifiés

| Écran | Modification |
|---|---|
| OPE-04 | Onglet Administrateurs : inviter, renvoyer, retirer un administrateur de l'organisateur. Bandeau quand il n'y en a qu'un seul. |
| ORG-15 | Type d'anomalie ISSUANCE_COVERAGE_GAP (ADR-316). |
| ORG-16 | Résolution de cette anomalie, comme les autres. |
| ORG-17 | Condition ISSUANCE_COVERAGE_GAP avant le passage en règlement ; origine « Notification » devient COM-08. |
| COM-05 | Nouvelles origines : OPE-14, OPE-15, ORG-21, COM-08. |
| PLT-01, OPE-01 | Liens vers PLT-10, OPE-13, OPE-15, COM-08. |

## 3. États communs à ajouter à la coque (maquette à dessiner une fois)

- Bandeau « Connexion perdue. Les données affichées datent de HH:MM. », écritures désactivées.
- Écran « Session expirée » avec retour à COM-01 `?retour=` ; texte à décider.
- Durée de session confirmée : 8 h, 30 min d'inactivité.

## 4. Addendum à la carte de navigation

**Partie 2, « Qui fait quoi » : lignes à ajouter**

| Action | Plateforme | Prestataire | Organisateur | Superviseur | Commerçant |
|---|---|---|---|---|---|
| Inviter, retirer un administrateur de la plateforme | Fait (PLT-10) | — | — | — | — |
| Inviter, retirer un OPERATOR_ADMIN ; attribuer PERSONALIZER | — | Fait (OPE-13) | — | — | — |
| Inviter, retirer un administrateur de l'organisateur | — | Fait (OPE-04) | — | — | — |
| Débloquer un portefeuille de l'app | — | Fait, valide (à deux) (OPE-14) | — | — | — |
| Révoquer une identification | — | Fait, valide (à deux) (OPE-15) | Fait, valide (à deux) (ORG-21) | — | — |

**Partie 4, demandes à deux : lignes à corriger**

| Action | Écran de la demande | Auteur | Valideur |
|---|---|---|---|
| WALLET_UNBLOCK | OPE-14 (au lieu de « Pas d'écran en v2 ») | OPERATOR_ADMIN | Un autre OPERATOR_ADMIN |
| KYC_REVOCATION | OPE-15 ; ORG-21 (au lieu de « Pas d'écran en v2 ») | OPERATOR_ADMIN ou ORGANIZER_ADMIN | Une seconde personne de ces rôles |

La partie 4 compte 17 lignes et 23 codes d'action.

**Partie 7, erreurs : lignes à ajouter**

| Code | Écrans | Cas | Message |
|---|---|---|---|
| 409 CONFLICT_STATE | PLT-10, OPE-13, OPE-04 | Adresse déjà administratrice | « Cette adresse est déjà administratrice chez ce prestataire. » |
| 409 APPROVAL_INVALID (CL023) | OPE-14, OPE-15, ORG-21 | Décidée par son auteur, expirée ou déjà décidée | « Cette demande n'est plus à décider. » |
| 422 VALIDATION_FAILED | OPE-15, ORG-21 | Motif de moins de 10 caractères | Message sous le champ |
| à décider | PLT-10 | Retrait du dernier PLATFORM_ADMIN | à décider |
| à décider | OPE-14 | Autre cause de blocage que la contestation | à décider |

**Partie 8, index des URL** : ajouter les six lignes du §1.

## 5. Numéros d'ADR

Les renvois d'ADR de `screens.json` suivent la numérotation du dépôt : les anciens ADR-233 à ADR-296 deviennent ADR-243 à ADR-306 (en-tête de `docs/archive/SPECIFICATION-2.0-CIBLE.md`). Les ADR 1 à 232 ne changent pas. Le PDF de la carte et le PDF annoté citent encore l'ancienne numérotation, par exemple « ADR-296 » pour l'actuel ADR-306 : à renuméroter à leur prochaine édition.

## 6. Textes alignés

- Message 429 : « Trop de demandes. Réessayez dans une minute. » (texte de la carte p.7), au lieu de « dans un instant » du guide.
- Le guide ne parle plus de « 17 actions » seules : 17 lignes, 23 codes.

## 7. Reste à décider

- Texte et code d'erreur du refus de retirer le dernier PLATFORM_ADMIN.
- Cause de blocage autre que la contestation : code d'erreur et texte.
- Texte du message de l'anomalie ISSUANCE_COVERAGE_GAP.
- Texte de l'écran « Session expirée ».
- Moyen d'envoi du code d'un compte de personnalisation (OPE-13).
- Retrait d'un administrateur de l'organisateur (OPE-04) : le dernier peut-il être retiré ?
- ORG-21 : lecture seule dès la fin des ventes ?
- Contrat : `requestWalletUnblock` est réservée à ORGANIZER_ADMIN, alors que la SPEC 2.0 §3.4 donne WALLET_UNBLOCK à OPERATOR_ADMIN (deux OPERATOR_ADMIN, ADR-304). À corriger au contrat ; l'écran OPE-14 suit la SPEC.

## 8. Hors de ce patch

Ce patch ne touche que la définition UI et UX, la carte du code (`screen-map.json`, `carte-ecrans.md`) et son test. Il ne change aucun écran codé. Restent à faire dans des missions de code : messages d'erreur manquants, clé `cash_refund_single_max`, type `REFUND`, contrat (B3 à B5 de l'audit), PNG, HTML et SVG des six écrans, PDF de la carte.

## 9. Lot 1 de l'audit Impeccable (voir [audit-impeccable/02_lot1_etats_et_parcours.md](audit-impeccable/02_lot1_etats_et_parcours.md))

Corrige F1, F2, F3, F17 (en partie), F29 et F28 (ton d'ORG-17). Textes proposés, à valider.

- Guide : §5.7 « États transverses de la coque » (chargement, connexion perdue, session bientôt expirée et expirée, erreur 500, demande envoyée, action en cours) ; §5.2 complété ; 4 composants ajoutés au §4.
- `screens.json` : COM-05 (ordre de la page, confirmation, motif du refus), ORG-17 (états d'échec, ISSUANCE_COVERAGE_GAP, ton des rappels, message CL018), état « demande envoyée » et phrase « Une seconde personne… devra valider » sur ORG-04, ORG-05, ORG-17, OPE-07, SUP-06, SUP-08.
- Maquettes à dessiner : les 6 états transverses, COM-05 réordonné avec confirmation et refus, ORG-17 en échec.

## 10. Lots 2 à 4 de l'audit Impeccable (voir [audit-impeccable/00_INDEX.md](audit-impeccable/00_INDEX.md))

Corrige B1 à B9, B10, B12, B13 (partiel), B14, B17, B20, B21, B23, F9, F20, F21 (partiel), F22.

- `styles.css` : bordures de contrôle à 3,4:1 (`--linectl`), états survol, focus-visible, actif, désactivé, chargement, reprise du mouvement réduit, cibles de 44 px à partir de la tablette (40 px pour SUP), `font-display:swap`, 16 couleurs passées en jetons, texte d'aide à 13 px, tableaux et onglets défilants, `.in.ph` devient `.in.is-ph`, `tr.sel` devient `tr.is-selected`.
- `tokens.json` : 16 couleurs, points de rupture, cible tactile, états d'interaction.
- 62 HTML : meta viewport, largeur fluide (max 1440), 399 `<button>` à la place des `<span class="btn">`, 1400 liens avec `href`, `<nav>` autour du menu et du fil d'Ariane, `<main>` partout, `aria-current`, `aria-label` des icônes, SVG masqués aux lecteurs, `scope` des colonnes, `aria-label` des tableaux, 22 champs simples en vrais `<input>` liés à leur étiquette.
- 62 PNG régénérés depuis le HTML (rendu identique au pixel avant changement). SUP-08 et SUP-09 n'ont plus la ligne cassée.
- Détecteur Impeccable : 86 constats avant, 80 après (75 faux positifs `cramped-padding`, 5 contrastes restants).
- Guide : §7 complété, nouveau §7 bis.

Reste du lot 2 : 44 champs composés encore en `<div>` (unité, icône, liste), un vrai `<select>` pour les listes déroulantes, polices variables (B16), sprite SVG (B15), contrastes de désactivé en OPE-06, PLT-06, ORG-20 (B13), débordements à 390 et 768 px (B22), `role="dialog"` des fenêtres.

