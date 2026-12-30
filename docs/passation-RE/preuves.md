# Mission RE : preuves

Chaque exigence de `kitty-specs/annulation-recharge-especes-01MB1AQJ/spec.md` avec le test qui la prouve. État au 29/12/2026.
Les nombres entre crochets renvoient à la liste des fichiers.

## Fichiers de preuve

- [1] `apps/api/test/integration/topups/desk-correction.spec.ts`
- [2] `apps/api/test/integration/topups/desk-correction-concurrency.spec.ts`
- [3] `apps/api/test/integration/end-to-end/cash-correction-journey.spec.ts` (parcours complet, HTTPS réel)
- [4] `packages/ledger-sql/tests/tests_re_cash_correction.sql`
- [5] `packages/ledger-sql/tests/tests_re_wallet_limits.sql`
- [6] `apps/api/test/integration/topups/corrected-topup-reports.spec.ts`
- [7] `apps/api/test/integration/notifier/customer-message.spec.ts`
- [8] `apps/api/test/integration/notifier/customer-push.spec.ts`
- [9] `apps/api/test/integration/customer-app/notifications.spec.ts`
- [10] `apps/api/test/integration/topups/corrections-list.spec.ts`
- [11] `packages/ledger-sql/tests/tests_re_customer_message.sql`
- [12] `apps/back-office/test/ui/cash-topup-corrections/cash-topup-corrections.test.tsx`
- [13] `apps/api/test/unit/notifier/customer-messages.spec.ts` (textes du festivalier, cinq langues)
- [14] `apps/back-office/test/ui/i18n-translations.test.ts` et `apps/back-office/test/ui/i18n-complete.test.ts`

## Exigences fonctionnelles

| Exigence | Sujet | Preuve |
|---|---|---|
| FR-001 | Corriger avec un montant entier, positif, plus petit | [1] « corrigée à 10 000 », « montant égal, supérieur, nul, négatif, absent » ; [4] montants |
| FR-002 | Tout ou rien, une seule transaction | [4] « correction incomplète ou différente au COMMIT » ; [1] refus sans aucune écriture |
| FR-003 | Annulation totale | [1] « solde et caisse reviennent à leur valeur » |
| FR-004 | Inverse exact ; frais, caution, achats inchangés | [1] « frais et caution inchangés », « ancienne caution DUE » ; [4] écritures forgées |
| FR-005 | Solde jamais négatif ; refus sans théorique | [1] « 20 000 dépensés », « solde insuffisant » ; [2] 100 opérations simultanées |
| FR-006 | Superviseur distinct, jeton à usage unique et lié | [1] « sans validation, validation du caissier, rejouée, expirée ou autre » ; [4] validation du superviseur |
| FR-007 | Session ouverte, même terminal, même caissier | [1] « autre caissier, autre terminal, autre session, session fermée » ; [4] session ; [2] fermeture en cours |
| FR-008 | Bracelet relu, actif, du portefeuille | [1] « bracelet non lu, d'un autre portefeuille ou bloqué » ; [4] bracelet |
| FR-009 | En ligne, au central | [1] « sous EDGE », « époque absente » ; [2] bascule vers la passerelle |
| FR-010 | Une seule annulation ; rejeu identique | [1] « déjà corrigée ou annulée », « même clé et même demande » ; [2] |
| FR-011 | La base refuse seule | [4] « annulation directe, sans correction », « écritures forgées », « chaque contrôle de begin seul » |
| FR-012 | La recharge annulée ne compte plus | Plafonds [5] ; frais, écrans, relevés [6] ; frais à la clôture [3] |
| FR-013 | Comptage périmé | [3] « comptage périmé ; nouveau comptage, fermeture sans écart » ; [2] |
| FR-014 | Un seul message, WhatsApp puis SMS, échec sans effet | [7] ; [11] ; file [3] |
| FR-015 | Ni solde, ni nom, ni lien | [7] « ancien et nouveau montants, rien d'autre » ; [13] |
| FR-016 | Historique lié | [3] « historique et notification » ; [6] ; [9] « corrects_id » |
| FR-017 | Audit, refus compris | [1] « corrigée à 10 000 », « 20 000 dépensés », « refus sans jeton » |
| FR-018 | Liste par caissier et par superviseur | [10] ; [12] ; [3] |
| FR-019 | Motif en liste fermée | [1] « montant égal, supérieur, nul… » (motif inconnu refusé) ; [4] motif |
| FR-020 | Notification dans l'application | [9] ; [3] |
| FR-021 | Alerte sur le téléphone, éteinte sans clés | [8] ; [9] jetons ; [11] |

## Exigences non fonctionnelles

| Exigence | Sujet | Preuve |
|---|---|---|
| NFR-001 | p95 des corrections sous 1 s, 50 terminaux | [2] « p95 avec 50 terminaux actifs ». **Prouvée en CI** le 30/12/2026 : p95 de 622 ms ; non tenue sur le poste chargé (voir « Mesures ») |
| NFR-002 | Moins de 5 % ajouté à une vente et une recharge | Mesure ci-dessous (pas de test : une durée ne se fige pas en CI) |
| NFR-003 | 100 opérations simultanées : ni négatif, ni double, ni écart | [2] « 100 corrections et ventes simultanées » |
| NFR-004 | 95 % remis au fournisseur sous 2 min ; 5 essais au plus | 5 essais : [7] « fournisseurs en panne », [11]. Délai : mesure ci-dessous |
| NFR-005 | Cinq langues | [13] (messages) ; [14] (écrans) |

## Critères de succès

| Critère | Sujet | Preuve |
|---|---|---|
| SC-001 | Corriger en moins d'une minute, superviseur compris | [3] : le superviseur saisit son code (`createApprovalToken`), puis une requête du caissier. **Le geste humain n'est pas mesuré** : à chronométrer avec l'application du terminal |
| SC-002 | La caisse se ferme sans écart | [3] « fermeture sans écart » |
| SC-003 | Aucune correction par une seule personne | [1] « User Story 3 » ; [4] ; [3] vrai jeton : code faux et autre montant refusés |
| SC-004 | Première moitié d'OP-N430 et OP-N452 levées | [1], [3], [4]. Levée à la fusion, après relecture humaine |

## Mesures du 29/12/2026

Machine : MacBook Pro 14,3 (Intel i7-7820HQ, 8 fils, 16 Go), PostgreSQL 17 dans Docker. Poste chargé (charge de 3,7 à 6).

**NFR-002**, au niveau de la base (le code de l'API d'une vente et d'une recharge ordinaire ne change pas). Base d'avant :
`aa710b749` (migrations jusqu'à `0164`). Base d'après : ce lot. Même jeu, statistiques à jour, 16 passes retenues de 150
opérations, alternées, écart médian par paire.

| Opération | Avant | Après | Écart |
|---|---|---|---|
| Recharge en espèces (marge et écriture) | 4,710 ms | 4,759 ms | +0,8 % |
| Vente | 2,915 ms | 2,884 ms | -1,8 % |
| Marge de recharge seule (part de la recharge) | 0,809 ms | 0,925 ms | +14,4 % (+0,12 ms) |

Seuil de 5 % tenu pour la vente et la recharge. La marge de recharge seule coûte 14 % de plus ; elle est comprise dans la
recharge. Script : `docs/passation-RE/scripts/mesure-nfr002.py`.

**NFR-001** : 200 corrections, 50 terminaux, 10 demandes simultanées en continu. p50 674 ms, p95 2 118 ms, avec trois autres
programmes qui occupaient chacun un cœur (charge de 7,9 pour 4 cœurs réels). Une seule demande à la fois : p95 de 215 ms. Aucune cause évitable
trouvée dans le code par la relecture. Le seuil du test n'a pas été relevé.

En CI (PR #93, 30/12/2026, 4 cœurs, suites en série, même test) : **p50 180 ms, p95 622 ms, maximum 1 019 ms**. Seuil de 1 s tenu.

**NFR-004**, côté serveur, avec un faux fournisseur : 100 messages en file vidés en 343 ms par le travailleur
`customer-message-dispatch`, tous `SENT`. Le travailleur passe toutes les 5 s par défaut. **Le temps du vrai fournisseur
n'est pas mesuré** (aucun envoi réel).

## Ce qui n'est pas prouvé

- SC-001 : geste humain non chronométré.
- Envoi réel WhatsApp, SMS et alerte Firebase : aucun (OP-N455, OP-N457, OP-N465).
- Vérification de l'écran des corrections dans un vrai navigateur : voir le compte rendu de WP07, non rejouée ici.
