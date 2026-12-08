# Data model — 14g

Aucune donnée nouvelle côté serveur. Formes côté navigateur :

- `BoundedCount = { count: number; capped: boolean }` — `capped` vrai si 10 pages lues et `has_more` encore vrai.
- `HourlyBucket = { hourStart: string (ISO, fuseau de l'événement); amountMinor: number; count: number }` — ventes
  `COMPLETED` seulement ; annulations exclues du montant.
- `CsvColumn<T> = { header: string; value: (row: T) => string | number }` — colonnes = colonnes affichées.
- `TodoItem = { kind: 'anomalies' | 'condition'; label: string; href: string }` — carte « À traiter ».

Invariants : aucune forme ne porte de donnée de festivalier (identité, téléphone, portefeuille, bracelet) ni de
paiement ; tout comptage affiché provient d'une lecture filtrée de l'API.
