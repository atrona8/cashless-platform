# Implementation Plan: Back-office, mise en place, argent et écrans du prestataire (14f)

**Branch**: `feat/back-office-mise-en-place` (planification et fusion) | **Date**: 07/12/2026 |
**Spec**: `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md`

## Summary

Partie 1 : écrans de mise en place et d'argent sur les opérations déjà au contrat (commerçants, points de vente et
catalogue, codes d'enrôlement, personnel, lots de bracelets, anomalie, versements, relevés, fermeture de caisse,
vendeurs, demandes), relais étendu de 26 opérations existantes. Partie 2 : cinq opérations nouvelles de l'API,
réservées à `OPERATOR_ADMIN` sur son propre prestataire (tableau de bord, compte d'envoi des e-mails en trois
opérations, grand livre de l'app réduit à l'existant), plus le réglage `customer_app_mode` dans le catalogue des
réglages (part de la mission H avancée). Décisions : specify (3 DM, voir `spec.md`) ; plan : 6 DM, dont 4 après
lecture du code (`research.md` R1 à R4).

## Technical Context

**Language/Version**: TypeScript 5 (strict) ; back-office : React 19.1, Next.js 15.5 App Router ; API : NestJS
(`apps/api`), PostgreSQL 16 (série de migrations `packages/ledger-sql/migrations/`)
**Primary Dependencies**: existantes (Next.js, Tailwind 4.3, TanStack Query 5, Testing Library, Playwright 1.65,
`@cashless/contracts`, `@cashless/tag-format`) ; **une ajoutée** : `nodemailer` (API seulement, version exacte
épinglée, ADR à écrire, DIRECTIVE_051, voir `research.md` R5)
**Storage**: PostgreSQL ; nouvelle table `operator_email_settings` (migration `0111`), mot de passe scellé
`enc:v1:<kid>:…` (anneau `SMTP_KEYRING`) ; `customer_app_mode` dans `config_version.settings` (niveau `OPERATOR`) ;
rien dans le stockage du navigateur
**Testing**: API : Jest unitaire et intégration (base Docker, en série), `x-roles-matrix.spec.ts`, balayage
`backoffice-isolation.spec.ts`, `production-enabled.spec.ts`, `processes.spec.ts` ; contrat : `npm run check:stability`,
`check-baseline-decision.mjs` ; back-office : Jest + Testing Library (`test/ui/**`, relais simulé), tests serveur du
relais (`test/server/bff/`), `gen:roles --check` ; captures Playwright écrites, lancées sur accord (API partagée)
**Target Platform**: navigateur d'ordinateur 1440 × 900 ; API Node.js (processus `public`)
**Project Type**: web + API (`apps/back-office`, `apps/api`, `packages/contracts`, `packages/ledger-sql`)
**Performance Goals**: tableau de bord et grand livre p95 ≤ 1 s sur les données de démonstration (NFR-005), une requête
SQL agrégée par bloc, index existants (`psp_topup`, `anomaly`, `device`) vérifiés par `EXPLAIN`
**Constraints**: ajouts au contrat rétrocompatibles seulement, inscrits avec la décision du porteur (C-001) ; droits
nouveaux `OPERATOR_ADMIN` sur `operator_id` du chemin (C-002) ; aucun faux en production (C-003) ; aucun droit KMS
ajouté au processus public (DM `01M985VDHS3K4H731M0WV60XRA`) ; relais en liste fermée (C-005) ; `.sql` générés
intouchés (C-006) ; aucun style en ligne ; `NONE` seul mode de l'app en production (OP-B3)
**Scale/Scope**: 22 écrans de la carte (21 « servi », OPE-12 « partiel ») ; relais 88 → 119 opérations (26 existantes +
5 nouvelles) ; 5 opérations et 1 migration côté API

## Charter Check

Charte absente (`.kittify/charter/` inexistant) : contrôle sauté. Règles du projet appliquées (`CLAUDE.md`) :
- **Règle 1 (écarts de sécurité)** : un seul écart, soumis et accepté avant code (anneau de clés au lieu du KMS,
  `research.md` R1). Renforcements faits et consignés : garde anti-SSRF de l'essai SMTP, TLS obligatoire, essai envoyé à
  la seule adresse de la personne connectée, limite de débit (R6).
- **Règle 2** : faux client SMTP refusé au démarrage en production ; adaptateur réel soumis à
  `PRODUCTION_ENABLED_SERVICES` (`mail.smtp`) ; anneau absent refusé en production ; `customer_app_mode` ≠ `NONE` refusé
  en production. Un test par refus.
- **Règle 3 (dette nommée)** : OP et ADR pour l'anneau de clés, le grand livre partiel, les indicateurs approchés,
  le mode de l'app sans effet avant H, ORG-12 sans code d'activation ; tests de borne.
- **Règle 4** : fichiers à faire relire par une personne : `apps/api/src/operator-settings/**` (scellement, SSRF),
  migration `0111` et `post-roles.sql`, `settings-catalog.ts`, `operations.ts`/`validate.ts` du relais.

## Contradictions signalées (SPECIFICATION §0.3 : le contrat prime)

1. **SUP-09** : `closeCashSession` n'a pas de corps ; le comptage se fait au terminal (`countCashSession`, preuves du
   terminal) et le superviseur qui ferme ne doit pas avoir compté. L'écran ferme une session déjà comptée et affiche
   l'écart de la `CashSession` rendue ; il ne saisit aucun montant (spec US2 scénario 2 à lire ainsi).
2. **ORG-12 / FR-004** : `createUser` ne rend aucun code d'activation (`StaffUser`). L'écran crée la personne et lui
   donne son rôle ; le code d'activation relève de la mission E. ORG-12 passe « partiel », sans ajout au contrat.
3. **US4 / FR-013** : le mode de l'app est réglé au niveau du prestataire (catalogue des réglages, SPEC 2.0 cible
   §17), pas par événement ; l'organisateur fermera un usage par événement avec H (`app_load_allowed`,
   `app_qr_allowed`).

## Project Structure

### Documentation (this mission)

```
kitty-specs/back-office-mise-en-place-argent-01M984P6/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/api-additions.md     # 5 opérations nouvelles et réglage customer_app_mode
├── contracts/bff-operations.md    # 31 opérations ajoutées au relais
└── decisions/                     # DM du specify et du plan
```

### Source Code (repository root)

```
packages/contracts/openapi.yaml                       # +5 opérations, schémas (IC-01)
tools/contract-stability/{contract-baseline.json,x-roles/roles.json}
packages/ledger-sql/migrations/0111_operator_email_settings.sql, post-roles.sql
apps/api/src/operator-dashboard/                      # IC-02
apps/api/src/operator-settings/                       # e-mails : scellement, SMTP, SSRF (IC-03)
apps/api/src/app-ledger/                              # IC-04
apps/api/src/configuration/settings-catalog.ts        # customer_app_mode (IC-05)
apps/api/src/external-services/services.ts, processes/bootstrap.ts, config/config.ts
apps/api/test/{unit,integration}/**
apps/back-office/src/server/bff/{operations,validate}.ts      # IC-06
apps/back-office/src/features/{merchants,points-of-sale,enrollment,staff,media,anomalies,payouts,
  statements,cash-sessions,vendors,approvals,operator-event-settings,app-mode,operator-dashboard,
  operator-preferences,app-ledger}/**                          # IC-07 à IC-11
apps/back-office/src/app/[locale]/(staff)/**                   # routes
apps/back-office/src/lib/nav/{screen-map.json,nav-model.ts}    # IC-12
```

## Implementation Concern Map

### IC-01 — Contrat : cinq opérations et inscriptions

`getOperatorDashboard`, `getOperatorEmailSettings`, `setOperatorEmailSettings` (`PUT`), `sendOperatorTestEmail`,
`getOperatorAppLedger` sous `/operators/{operator_id}/…`, `x-roles: [OPERATOR_ADMIN]`, `x-process: public`, schémas
(`contracts/api-additions.md`). Inscription : `roles.json` (`apply.mjs`), `admitted_additions`, `_comment` avec
« Décision du porteur : 07/12/2026 ADR-n » ; `check:stability` et `check-baseline-decision.mjs` verts. Aucun schéma
existant modifié. `gen:roles` du back-office régénéré.

### IC-02 — API : tableau de bord du prestataire

Module `operator-dashboard` ; `TenantAccess.actor(req, ['OPERATOR_ADMIN'])` + `IdentityTenantContext` (404 pour un
autre prestataire) ; lecture en une transaction cloisonnée (RLS). Indicateurs (DM `01M985W3Z1309G6ZHEKQEPB4WK`,
`data-model.md` §2) : événements `LIVE` et nombre d'organisateurs ; achats d'UV du jour (dans le fuseau de chaque
événement) total et part de l'app (`psp_topup` `SUCCEEDED`, `requested_by_kind = 'CUSTOMER'`) — les recharges espèces
comprises dans le total ; terminaux `ACTIVE` en ligne si `last_seen_at` ≥ maintenant − 3 × `heartbeat_seconds` résolu
de l'événement ; versements à traiter (droits disponibles > 0, versements `INITIATED`) ; alertes : achats de l'app à
rembourser à la main, événements terminés encore `LIVE` ; tableau des événements en cours. Tests : cloisonnement
(404), `x-roles-matrix`, balayage d'isolement, valeurs sur un jeu connu, p95 mesuré.

### IC-03 — API : compte d'envoi des e-mails

Migration `0111` (table, RLS par prestataire, droits dans `post-roles.sql`). Scellement du mot de passe par un
coffre calqué sur `iban-vault.ts` (`SMTP_KEYRING`, `SMTP_ACTIVE_KID`, AAD `CASHLESS/SMTP/v1|<operator_id>`), démarrage
refusé en production sans anneau. `GET` ne rend jamais le mot de passe (`password_set_at` seul) ; `PUT` : mot de passe
absent ou vide = conservé ; réauthentification récente et idempotence ; journal d'audit sans valeur secrète. Essai :
port `MailSenderPort`, adaptateur `nodemailer` (`service = 'mail.smtp'`, `isFake = false`) et faux pour les tests
(`isFake = true`) ; `mail.smtp` dans `EXTERNAL_SERVICES`, contrôlé par `assertNoFakeInProduction`. Garde anti-SSRF
(R6), TLS exigé, délai 10 s, destinataire = adresse de la personne connectée, 5 essais par 10 min et par prestataire ;
réponse `{ok, failure_code}` sans texte du serveur ; résultat du dernier essai gardé. Tests : aucune réponse ni journal
ne contient le mot de passe (NFR-002), refus des adresses privées, refus en production.

### IC-04 — API : grand livre de l'app (partiel)

Module `app-ledger` (DM `01M985VN2K87QJVVQV7B0BMMCC`) : achats de l'app réussis par moyen de paiement et par
événement, achats en attente, à rembourser à la main (anomalies `PSP_TOPUP_NOT_CREDITED` ouvertes sur des achats
`CUSTOMER`, avec montant, moyen, date, téléphone masqué) ; mode de l'app résolu affiché. Aucune écriture. Pas de
liaisons ni de comptes APP (mission H, OP à ouvrir). Mêmes tests de cloisonnement que IC-02.

### IC-05 — API : réglage `customer_app_mode`

Clé `SETTINGS`, niveau `OPERATOR`, `setBy: OPERATOR_ADMIN`, enum `NONE`, `MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET`,
défaut `NONE` (DM `01M985VWF4Z94YNTKVV65W04TC`). Écrit par `createOperatorConfigVersion` (existante). Valeur
effective par événement = la plus restrictive entre le choix du prestataire et `jurisdiction_profile.rules.app_modes_allowed`
(absent = `["NONE"]`). En production, toute valeur ≠ `NONE` refusée (`422`) et valeur effective forcée à `NONE`
(OP-B3), testé. Aucun usage ne lit encore la valeur (contrôles `APP_USE_NOT_ALLOWED` : mission H) : écrit à l'écran.

### IC-06 — Relais du back-office

+26 opérations existantes (liste `contracts/bff-operations.md`, dont `createCatalogCategory`, nécessaire pour créer un
article) et +5 nouvelles ; borne de `operations-list.test.ts` 88 → 119 ; `setOperatorEmailSettings` reçue en `POST`,
transmise en `PUT` (`upstream`) ; paramètres validés comme les existants. Le relais ne journalise ni corps de
requête ni corps de réponse pour `createDeviceEnrollmentCode`, `setVendorPin`, `setOperatorEmailSettings` (testé).

### IC-07 — Mise en place de l'événement (organisateur)

ORG-06/07 commerçants et participations, ORG-08 points de vente et catalogue (catégorie puis article), ORG-09/10
codes d'enrôlement (affichage unique, jamais dans l'adresse ni le stockage ; un rejeu étant refusé par l'API, une
erreur réseau après envoi dit « code perdu, en créer un autre »), ORG-11/12 personnel et rôles, ORG-13 lots et
inventaire. `useWrite`, `ObjectLabel`, `202` → bandeau « en attente » (FR-018), bouton désactivé pendant l'envoi.

### IC-08 — Argent (organisateur, prestataire, superviseur)

ORG-16 détail d'anomalie (depuis `listAnomalies`) et classement ; ORG-18 / OPE-09 versements (demande de lot `202`,
confirmation, export) ; ORG-19 relevés et export comptable ; SUP-09 fermeture d'une session comptée (contradiction 1).
Montants de l'API seulement.

### IC-09 — Vendeurs et demandes

MCH-04/05 vendeurs (PIN saisi, envoyé, effacé du formulaire, jamais relu ni gardé) ; COM-04 onglets (à valider, mes
demandes, décidées) et filtres sur `listApprovalRequests` ; COM-05 talon à deux signatures.

### IC-10 — Réglages du prestataire

OPE-07 : clés du prestataire d'`updateEvent` (§3 bis de la 14e), envoi limité à ses clés changées, jamais `status`
ni une clé de l'organisateur. OPE-06 : choix du mode (cartes radio), modes non permis désactivés avec la raison,
bandeau « sans effet avant la mission H ».

### IC-11 — Écrans nouveaux du prestataire

OPE-01 tableau de bord, OPE-11 onglet E-mails (mot de passe en écriture seule, « enregistré le … », essai), OPE-12
grand livre partiel (sans action). États vides lisibles.

### IC-12 — Barre, carte, captures, consignation

Entrées de la barre par profil ; carte des écrans reclassée et régénérée ; captures étendues ; ADR et OP de la
mission ; `PROMPTS-A-ENVOYER.md` et `PRD.md` : report vers H (liaisons, comptes APP, contrôles du mode) et vers E (code
d'activation) ; borne de `consignation.spec.ts` relevée.

## Risques

- SSRF par le serveur SMTP saisi : garde par résolution DNS puis connexion à l'adresse vérifiée (pas de second
  résolveur), ports 25, 465, 587, 2525 seulement ; relecture humaine.
- Processus public refusé en production tant que `mail.smtp` n'a pas d'essai consigné : déjà le cas pour les autres
  services (liste vide), aucun changement de posture.
- Fuseau des « achats du jour » par événement : calcul SQL `AT TIME ZONE event.timezone`, testé autour de minuit.
- Relais porté à 119 opérations : vérification par script que chaque ajout correspond au contrat.
