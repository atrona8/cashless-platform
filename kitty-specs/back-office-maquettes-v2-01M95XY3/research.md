# Research: Back-office, refonte visuelle selon les maquettes PC v2

Phase 0 du plan, 06/12/2026. Format : décision, raison, alternatives écartées.

## R-01 Jetons : thème Tailwind v4 plutôt que `styles.css` recopié
- **Décision** : les valeurs de `tokens.json` deviennent des variables `@theme` dans `apps/back-office/src/app/globals.css`
  (`--color-ink`, `--color-gold`, `--radius-r`, `--spacing-s4`…) ; les composants utilisent ces classes ; les mesures
  propres à un composant (talon, piste) sont reprises de `styles.css` dans le composant.
- **Raison** : le back-office est déjà en Tailwind ; une seule source de valeurs ; les maquettes disent que leur HTML
  n'est pas du code de production.
- **Alternatives** : importer `styles.css` tel quel (deux systèmes de classes concurrents, sélecteurs globaux qui
  débordent sur les écrans existants).

## R-02 Polices : `next/font/local`
- **Décision** : les 7 woff2 de `docs/maquettes-backoffice-v2/html/fonts/` copiés dans `apps/back-office/src/app/fonts/`
  avec la licence OFL, chargés par `next/font/local` dans `src/app/layout.tsx` ; variables `--font-sans` (Public Sans) et
  `--font-figures` (Outfit).
- **Raison** : fourni par Next.js (aucune dépendance), fichiers servis sous `/_next/static/media` que le middleware ne
  redirige pas (`matcher` qui exclut `_next/static`) ; `default-src 'self'` couvre `font-src` : CSP inchangée (NFR-002).
- **Alternatives** : dossier `public/fonts` (n'existe pas ; `NO_REDIRECT` laisse passer les fichiers à extension, mais
  rien ne le prouve par test aujourd'hui) ; Google Fonts (origine externe, refusé).

## R-03 Icônes : composants SVG recopiés
- **Décision** : un composant par icône utilisée dans `src/components/ui/icons/`, tracés recopiés de Lucide (trait 2 px,
  `currentColor`, `aria-hidden` par défaut), en-tête de licence ISC ; un composant `Icon` les expose par nom.
- **Raison** : DM-01M95Y2VKAFXZQKBKY3ABZKJ2E ; SVG inline sans attribut `style` (CSP `style-src` à nonce).
- **Alternatives** : `lucide-react` (refusé par le porteur) ; sprite `<use href>` (requête et cache à gérer).

## R-04 Profil et espace
- **Décision** : profil déduit de `StaffProfile.assignments[].role` : PLATFORM_ADMIN → PLT, OPERATOR_ADMIN → OPE,
  ORGANIZER_ADMIN → ORG, SUPERVISOR → SUP, MERCHANT_ADMIN → MCH, CASHIER ou PERSONALIZER seul → « Personnel ». Un espace
  = une attribution (rôle, `scope_type`, `scope_id`) regroupée par profil. Plusieurs espaces → sélecteur ; choix gardé
  dans `sessionStorage`, valeur relue et validée contre les attributions du profil à chaque rendu (une valeur inconnue
  retombe sur le premier espace).
- **Raison** : aucune donnée nouvelle demandée à l'API ; l'espace ne règle que l'affichage, `can(op)` reste calculé sur
  tous les rôles et le serveur reste seul juge (C-005).
- **Nom de l'espace** : libellé du profil, complété du nom du périmètre seulement quand une opération déjà appelée par
  l'écran le fournit (pas d'appel ajouté pour un nom) ; sinon libellé seul.
- **Alternatives** : cookie (lu par le serveur, sans utilité) ; changement de session (touche les sessions, C-004).

## R-05 Piste des six étapes = `EventStatus`
- **Décision** : correspondance exacte, dans l'ordre : DRAFT « Brouillon », LIVE « En cours », CLOSING « Fin des ventes »,
  RECONCILING « Rapprochement », SETTLING « Règlement », CLOSED « Clôturé » (libellés de la maquette ORG-03, sixième
  d'après la carte de navigation). Étapes avant l'état courant : faites ; courante : mise en avant ; suivantes : neutres.
  Valeur inconnue : aucune mise en avant, état brut affiché (FR-012).
- **Raison** : `EventStatus` du contrat compte exactement six valeurs, ordonnées par `transitionEventStatus` (§12.1).

## R-06 Talon à deux signatures
- **Décision** : construit depuis `ApprovalRequest` (`requested_by`, `requested_at`, `status`, `decided_by`,
  `decided_at`, `decision_note`) déjà lu par l'écran de détail de la 14b ; « Vous » quand l'identifiant est celui de la
  personne connectée, sinon l'affichage actuel de la 14b. Boutons de décision et leurs conditions inchangés.
- **Alternatives** : chercher le nom de l'auteur (aucune opération de recherche de personne au contrat : C-001).

## R-07 Formats
- **Décision** : `formatMoney` XOF → `1 184 500 FCFA` (espace insécable comme séparateur de milliers et avant l'unité,
  signe `−` U+2212 pour un négatif) ; UV inchangées ; `formatDateTime` → `4 déc., 10:12` (listes) et nouvelle
  `formatDate` longue `4 décembre 2026` ; fuseau de l'événement, sinon celui du navigateur avec son nom (règle actuelle).
- **Raison** : DM-01M95YZD7V7GH6DYHFM21AKBNS (FCFA, ADR-275) ; format de date des maquettes.
- **Point d'attention** : `Intl` en `fr-SN` émet une espace fine insécable (U+202F) selon les moteurs : normaliser.

## R-08 Barre latérale depuis la carte
- **Décision** : `src/lib/nav/screen-map.json` (forme : `contracts/screen-map.schema.json`) est la source unique ; les
  groupes et l'ordre de chaque profil viennent du §3 de `GUIDE_IA_CODAGE.md` ; une entrée est active si
  `classement ∈ {servi, partiel}`, qu'une `route` actuelle existe et que `can(operation)` ; sinon grisée. Les écrans
  servis sans équivalent (modèles de téléphone, configuration à trois niveaux, PSP, recherche, bracelets) sont rangés
  dans le groupe le plus proche du profil, marqués `hors_maquette`. `carte-ecrans.md` est généré depuis le JSON.
- **Tests** : 62 identifiants de `screens.json` présents une fois ; chaque route citée existe sous `src/app/` ; chaque
  entrée de l'ancien `NAV` reste joignable pour les mêmes opérations (FR-004).

## R-09 Thème Keycloak
- **Décision** : thème `cashless` de type `login`, `parent=keycloak.v2`, dans `tools/keycloak/themes/cashless/login/` :
  `theme.properties`, `template.ftl` surchargé (mise en page en deux panneaux), `resources/css/cashless.css`,
  `resources/fonts/`, `messages/messages_fr.properties` et `messages_en.properties`. Les gabarits de formulaire
  (`login.ftl`, `login-otp.ftl`, `login-update-password.ftl`) ne sont **pas** surchargés : champs, jetons de session et
  messages d'erreur restent ceux de Keycloak. Montage en lecture seule dans `docker-compose.yml`,
  `"loginTheme": "cashless"` dans `realm-cashless.json`. Procédure pour le Keycloak partagé dans `README.md`.
- **Raison** : C-007 (apparence seulement) ; COM-02 (activation d'un invité) correspond à la page de définition du mot
  de passe de Keycloak, servie par le même `template.ftl`.
- **Vérification** : Keycloak local jetable (port distinct de 8180, nom de projet compose distinct, jamais l'instance
  partagée), contrôle qu'aucune ressource ne vient d'une autre origine et que les parcours e2e passent.
- **Alternatives** : Keycloakify (dépendance et chaîne de build) ; surcharger les formulaires (risque de sécurité).

## R-10 Captures
- **Décision** : `e2e/demo/captures.spec.ts`, comptes de démo (`orga.demo`, `presta.demo`, `superviseur.demo`), une
  capture 1440 × 900 par page servie et par profil pertinent, plus la page de connexion ; écrit dans
  `docs/maquettes-backoffice-v2/captures-14c/` avec un `index.md` qui met chaque capture à côté du PNG de référence.
- **Raison** : comparaison au pixel impossible (données différentes) ; NFR-001.

## Dépendances (DIRECTIVE_051)
Aucune dépendance ajoutée, retirée ni mise à jour : contrôle de la chaîne d'approvisionnement sans objet. Fichiers
tiers copiés (polices OFL, tracés Lucide ISC) : licences jointes, provenance notée (paquet des maquettes du 04/12/2026).
