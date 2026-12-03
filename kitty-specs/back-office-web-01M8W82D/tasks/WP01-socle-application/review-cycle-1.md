---
affected_files: []
cycle_number: 1
mission_slug: back-office-web-01M8W82D
reproduction_command:
reviewed_at: '2026-12-02T22:37:37Z'
reviewer_agent: claude
wp_id: WP01
---

# WP01 - retouche demandee (une seule, bloquante pour la CI)

1. `npm run lint` (`eslint .` a la racine) echoue sur la lane : `apps/back-office/next-env.d.ts` ligne 3
   (`@typescript-eslint/triple-slash-reference`). Ce fichier est genere par Next, ne doit pas etre edite.
   Correction : ajouter `'apps/back-office/next-env.d.ts'` a la liste `ignores` de `eslint.config.mjs`
   (a cote de `.next/**`). Verifier ensuite `npx eslint .` = 0 erreur. Ne rien changer d'autre dans l'ESLint d'apps/api.

# Recommandations non bloquantes (a faire dans la meme retouche, versions exactes)
2. Declarer `@testing-library/dom` en version exacte (10.4.2, deja au lock) dans devDependencies : pair obligatoire
   de testing-library/react. Si le lock bouge, ne changer que cette ligne.
3. `scripts/gen-operation-roles.mjs` importe `yaml` sans le declarer (resolu par hissage depuis packages/contracts) :
   declarer `yaml` 2.9.1 (deja au lock) dans les dependances d'apps/back-office, ou le noter comme dette.
