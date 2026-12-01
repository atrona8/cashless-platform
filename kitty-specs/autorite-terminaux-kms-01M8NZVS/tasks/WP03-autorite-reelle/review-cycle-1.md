---
affected_files: []
cycle_number: 1
mission_slug: autorite-terminaux-kms-01M8NZVS
reproduction_command:
reviewed_at: '2026-11-30T15:25:08Z'
reviewer_agent: claude
wp_id: WP03
---

**Issue 1 (bloquant, FR-012, T013)** : rien ne prouve que `EnrollmentService` borne l'échéance par l'autorité ACTIVE seule. Mutation rejouée : `[this.ca.activeCaCertificatePem()]` remplacé par `this.ca.caCertificatesPem()` dans `enrollment.service.ts` : enrollment-not-after, device-ca/ et enrollment-kms.spec restent verts (49/49). Les deux autorités de la fixture ont la même durée (800 j) ; `enrollment-not-after.spec.ts` n'appelle que `certificateNotAfter` avec des tableaux. Correction : un test qui appelle le service (ou l'enrôlement) avec un faisceau actif lointaine + retirée proche (l'échéance vaut DEVICE_CERT_VALIDITY_DAYS ; la retirée ne raccourcit pas) et actif proche + retirée lointaine (fin de l'active). Mutation à consigner : l'appel avec le faisceau fait échouer ce test. Ne rien changer d'autre dans `src/`.

**Issue 2 (mineur, à traiter dans le même passage si simple)** : T015 cas 1 demandait que le serveur HTTPS accepte en mTLS un certificat émis par KmsDeviceCa, y compris sous l'autorité retirée. `startHttpsApp` utilise l'autorité de test, pas le faisceau ; seul le contenu de `ca` est prouvé (`tls-options.spec.ts`). Soit une poignée de main réelle avec le faisceau, soit le consigner comme limite dans la note.

Décisions : (A) pas d'incohérence bloquante : en production, absent = faux = `FakeInProductionError` (échec sûr) ; la règle `?? 'real'` ferait lever `UntriedInProductionError` et casserait `device-ca.spec.ts` l.249-262 inchangé. À consigner, WP04 devra rester cohérent. (B) accepté : aucun cas de production ne démarre qui refusait avant ; enrollment.spec rouge relève de WP06.
