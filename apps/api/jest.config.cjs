// Jest de l'API : `npm test -w @cashless/api -- <motif>` filtre par chemin (ex. money, scenario).
const preset = require('../../jest.preset.cjs');

module.exports = {
  ...preset,
  rootDir: '.',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.spec.ts'],
  // Mission adaptateurs-fournisseurs-choisis (WP01) : aucun appel réseau externe en test (127.0.0.1, ::1, localhost seuls).
  setupFiles: ['<rootDir>/test/support/no-external-network.ts'],
  // CI (PR #48, 08/12/2026) : les 5 395 tests passaient mais Jest ne s'arrêtait pas (poignée ouverte) et la tâche
  // était annulée à 60 min. En CI seulement, Jest s'arrête à la fin de la passe ; en local, la poignée reste visible.
  forceExit: process.env.CI === 'true',
  // `canonicalize` (JCS, RFC 8785), `jose` (JWT, OIDC) et `cbor2` (objet App Attest, avec sa
  // dépendance `@cto.af/wtf8`) ne sont publiés qu'en module ES : SWC les convertit en CommonJS.
  // `SKIP_LATENCY=1` : les mesures de temps (latence NFR-003 et NFR-006, indistinction des codes NFR-007) sont écartées
  // de la passe parallèle ; la CI les lance seules ensuite. Même chose pour les suites de concurrence de la mission
  // recharges-caisses-psp (jusqu'à 100 connexions simultanées) : en parallèle, elles épuisent les 100 connexions
  // de la base de la CI ; elles tournent seules, en série, juste après. Idem pour les suites qui lancent les
  // travailleurs `psp-poller` (interrogation, reprise, purge) : ils voient les recharges de tous les prestataires
  // (OP-N86) et agiraient sur celles des suites voisines.
  // Mission hors-ligne-snapshots-lots (WP21) : la concurrence des lots (100 rejeux, 50 envois concurrents,
  // pool de verrous réduit) épuise aussi les connexions de la base de la CI en parallèle ; les deux suites de
  // mesures (lot de 500 opérations, snapshots de 50 000 bracelets) ne valent que serveur seul. Les parcours
  // `offline-journey` et `offline-minimal` lancent les travailleurs de snapshots, qui voient les grands livres de
  // toutes les suites : ils tournent aussi seuls. Les suites de rotation des clés de signature des snapshots
  // vident la table des clés (globale, au plus deux clés valides) : une suite voisine qui publie un snapshot la
  // référence ; elles tournent seules. Toutes ces suites tournent en série, juste après la passe parallèle.
  // Mission versements-rapprochements-cloture (WP12, WP14) : `controls-alerts` et `seal-and-verify` recréent la base
  // (`resetDatabase()`) pour que les contrôles permanents et le scellement, qui lisent TOUS les grands livres et
  // toutes les chaînes d'audit, ne voient que leurs données. Elles détruiraient la base des autres travailleurs : elles
  // tournent seules, en série, sur base recréée, après la passe parallèle (workflow CI).
  // Mission AL (WP15) : `controls-terminate*` recréent la base, créent des rôles de serveur,
  // touchent au rôle de coupure et attendent 61 s : seules, avec `controls-alerts`.
  // Mission rattrapage-spec20 (RS) : `receipts/receipt-*` recréent aussi la base (l'effacement des photos et les
  // envois orphelins se réservent pour tous les prestataires). `resetDatabase()` refuse de tourner sous SKIP_LATENCY :
  // une suite qui l'appelle sans être écartée ici échoue avec la marche à suivre.
  // Mission serveur-app-festivalier (WP07) : `claim-rotation` pose des lignes en version 2 du secret des codes de
  // rattachement ; cette version est globale à la base et une API de version inférieure refuse de démarrer : seule.
  // WP08 : `cli/reissue-claim-codes` pose aussi des versions > 1 (commande lancée en version 2) : seule, même étape.
  // Mission remboursement-partiel-especes (WP05) : `media/partial-cash-refund-concurrency` lance 20 envois simultanés et
  // mesure le p95 (NFR-001, NFR-002) : seule, en série, après la passe parallèle.
  testPathIgnorePatterns: [
    '/node_modules/',
    ...(process.env.SKIP_LATENCY
      ? [
          'configuration-latency',
          'media-latency',
          'claims-timing',
          'end-to-end/psp-concurrency',
          'end-to-end/cash-concurrency',
          'topups/psp-concurrency',
          // Mission RE (WP04) : 100 demandes simultanées et mesure p95 (NFR-001, NFR-003).
          'topups/desk-correction-concurrency',
          // Mission RE (WP06) : le travailleur prend la file de tous les prestataires, et la suite la vide.
          'integration/notifier/customer-(message|push)',
          'chargebacks/chargeback-concurrency',
          'cash-sessions/close-concurrency',
          'end-to-end/topup-journey',
          'end-to-end/topup-secrets',
          'webhooks/receive',
          'webhooks/retry',
          'topups/poller-',
          'end-to-end/offline-concurrency',
          'end-to-end/offline-journey',
          'end-to-end/offline-minimal',
          'end-to-end/offline-latency',
          'end-to-end/snapshot-latency',
          'snapshot-keys/rotation',
          'snapshot-keys/key-admin-worker',
          'controls/controls-alerts',
          'controls/controls-terminate',
          'sealing/seal-and-verify',
          'receipts/receipt-(purge|read|store)',
          'vendors/vendor-pin-latency',
          'media/claim-rotation',
          'cli/reissue-claim-codes',
          'media/partial-cash-refund-concurrency',
          // Compte les PLATFORM_ADMIN de toute la base ; `createMediaWorld` des suites voisines en crée.
          'identity/platform-admins-14k',
          // Mission routes-backoffice (WP10) : ≈ 1 300 appels, base partagée.
          'end-to-end/x-roles-matrix',
          // Mission modele-unique (WP10, NFR-004) : 20 approbations simultanées, seule, en série.
          'psp-settlements/psp-settlement-concurrency',
        ]
      : []),
  ],
  transformIgnorePatterns: ['/node_modules/(?!(canonicalize|jose|cbor2|@cto\\.af)/)'],
};
