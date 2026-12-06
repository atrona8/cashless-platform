# Quickstart : vérifier la mission 14c

## Tests (sans API)
```bash
npm --workspace @cashless/back-office run typecheck
npm --workspace @cashless/back-office test          # jest : format, carte des écrans, coque, talon, piste, CSP, clés fr/en
npm --workspace @cashless/back-office run build
```

## Démo visuelle (API partagée et Keycloak requis)
1. API partagée (`exports/cashless-api-main`) et Keycloak (`exports/keycloak`) démarrés ; ne jamais les arrêter par `pkill`.
2. `npm --workspace @cashless/back-office run dev` (port 3100).
3. Se connecter avec `orga.demo`, `presta.demo`, `superviseur.demo` (mots de passe de `tools/keycloak/README.md`).
4. Vérifier : barre par profil, entrées grisées « bientôt disponible », sélecteur d'événement et son étape, liste des
   ventes (`1 184 500 FCFA`, `4 déc., 10:12`), détail d'un événement (piste), détail d'une demande (talon).
5. Captures : `BO_E2E_PASSWORD_ORGA_DEMO=… npx playwright test e2e/demo/captures.spec.ts` dans `apps/back-office`,
   puis ouvrir `docs/maquettes-backoffice-v2/captures-14c/index.md`.

## Thème Keycloak (instance jetable)
```bash
docker compose -p kc-theme-14c -f tools/keycloak/docker-compose.yml up -d   # port à surcharger si 8180 est pris
# ouvrir la page de connexion du royaume « cashless », vérifier l'apparence et l'onglet Réseau (une seule origine)
docker compose -p kc-theme-14c -f tools/keycloak/docker-compose.yml down
```
Application au Keycloak partagé : procédure de `tools/keycloak/README.md`, par le porteur.

## Carte des écrans
`docs/maquettes-backoffice-v2/carte-ecrans.md` (générée depuis `apps/back-office/src/lib/nav/screen-map.json`).
