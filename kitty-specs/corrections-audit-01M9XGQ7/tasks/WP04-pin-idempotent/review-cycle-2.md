---
affected_files: []
cycle_number: 2
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T10:14:02Z'
reviewer_agent: claude
wp_id: WP04
---

# WP04 — correction demandée par le porteur (16/12/2026)

Contradiction relevée en relecture : `vendor-pin-idempotency.ts` garde 10 min une empreinte HMAC du chemin et du
CORPS BRUT, qui contient le PIN (ou l'ancien et le nouveau). `interfaces.md` §2.2, qui prime sur le prompt, dit
« jamais de PIN, d'empreinte ni de code ».

Décision du porteur : **identifiants seuls**. L'empreinte (ou la comparaison) ne porte plus que le chemin et les
identifiants non secrets de l'appel (vendeur, opération ; jamais un champ PIN, code ou dérivé). Le refus d'un autre
PIN sous la même clé repose sur la signature (clé d'idempotence signée avec le corps), déjà en place.

À faire :
1. Retirer du cache toute donnée calculée à partir du corps ou d'un champ secret.
2. Test unitaire qui échoue si l'entrée gardée dépend du PIN : deux appels de même chemin et mêmes identifiants,
   PIN différents → entrée gardée identique (hors statut/code/expiration) ; mutation vérifiée (remettre le corps dans
   l'empreinte → rouge).
3. Adapter les tests « même clé, autre corps » : même clé + autres identifiants → refus ; même clé + même
   identifiants + autre PIN → refusé par la signature (401) avant le cache, ou rend le résultat gardé si la signature
   est valide ; documente lequel.
4. Commentaire de `vendor-pin-idempotency.ts` : ce qui est gardé et pourquoi rien ne dérive du PIN.
