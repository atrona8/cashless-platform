# Quickstart: Back-office, finition (14k)

## Démonstration

```bash
REINIT_DB=1 bash tools/demo-back-office/demarrer.sh   # base cashless_demo neuve, API 3000, back-office 3100
bash tools/demo-back-office/arreter.sh
```

Comptes : `exports/keycloak/README.md`. Parcours de recette :

1. `plateforme.demo` : Administrateurs de la plateforme (lister, créer, retirer après réauthentification ; le dernier
   ne peut pas être retiré) ; Dette du guichet (demande d'abandon à deux).
2. `presta.demo` : Administrateurs et postes de personnalisation ; Identifications des clients (liste, révocation à
   deux) ; Rapprochement ; Règles de frais (créer, remplacer) ; configurations PSP (deux Wave distinguables).
3. `orga.demo` : Identifications de l'événement ; Rapprochement des relevés ; Dépôts d'espèces (demande, liste) ;
   choix de la configuration PSP de l'événement ; configuration de l'organisateur guidée (3 réglages proposés).
4. `superviseur.demo` : Portefeuille d'un festivalier (recherche par téléphone, actions sur un bracelet) ; détail d'un
   terminal (levée d'un numéro, import du journal).
5. Changer la langue en es, it, pt : aucun texte français ; une erreur de l'API a son message propre.
6. Journal d'audit : filtres en listes ; « Voir » ouvre le panneau avant/après.

## Vérifications

```bash
npm run lint && npm run typecheck                                 # code de sortie, jamais à travers | tail
npm run i18n:status -w @cashless/back-office -- --strict          # 0 clé manquante
node apps/back-office/scripts/gen-audit-codes.mjs --check
node tools/contract-stability/check.mjs && node tools/contract-stability/check-baseline-decision.mjs
(cd tools/contract-stability && node --test check.test.mjs check-baseline-decision.test.mjs x-roles/x-roles.test.mjs)
(cd apps/back-office && npx jest) && (cd apps/back-office && npx playwright test e2e/a11y)
node tools/ci/local.mjs                                            # CI complète sur le poste (tranches --de/--a)
```
