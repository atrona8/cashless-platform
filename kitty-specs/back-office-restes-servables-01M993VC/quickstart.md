# Quickstart — 14g

```bash
cd apps/back-office
npx jest test/ui/sales test/ui/events test/ui/anomalies test/ui/approvals test/lib
npm run gen:screen-map --check   # carte publiée à jour
```
Démonstration : `next build && BO_SESSION_STORE=memory npx next start -p 3100` contre l'API partagée ;
`orga.demo` → Événements (chiffres clés), un événement (graphique, « À traiter »), Ventes (point de vente, export).
