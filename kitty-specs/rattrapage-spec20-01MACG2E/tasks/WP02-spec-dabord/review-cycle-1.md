---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-21T15:31:21Z'
reviewer_agent: claude
wp_id: WP02
---

# Relecture WP02 (commit f4237d225) : 4 corrections de docs/SPECIFICATION.md

Conforme au reste : TOPUP_DESK, enrôlement (borne 10 sur la limite par code), ADR-413/OP-N378, rappels sans SMS (ADR-306), plafonds 10 000/50 000.

## 1. §7.9 « Caution figée » et tableau des refus (ligne CL097) : règle plus large que la décision
- Texte actuel : « ne changent plus dès que l'événement du lot a quitté `DRAFT` » ; tableau : « après la sortie de l'événement de `DRAFT` ».
- Défaut : FR-202, PROMPTS-A-ENVOYER (« figée après la publication ») et interfaces.md (CL097 « après la publication ») disent la publication. Or le paragraphe « Publication et acceptation de l'événement » (SPEC ligne 403) dit que la publication ne change pas le statut : l'événement reste `DRAFT` jusqu'au passage à `LIVE`. La règle écrite laisse donc modifier la caution entre la publication et `LIVE` : contrôle plus faible que décidé.
- Correction : remplacer par « dès que l'événement du lot est publié (`event.published_at` non nul) ; le retrait de la publication (refus du prestataire) la rend de nouveau modifiable », et dans le tableau « Caution d'un lot changée après la publication de l'événement ». Si le porteur préfère « quitté DRAFT », il le dit : c'est un affaiblissement à lui soumettre avant le code.

## 2. §11.4 point 5 (ADR-397) : « ne le sera pas » est une décision non prise
- Texte actuel : « En `LEGACY`, où `PAYOUT_CONFIRMED` reste à une seule personne, elle n'est pas codée et ne le sera pas : ce modèle est retiré par la mission MU. »
- Défaut : ADR-397 vaut sans restriction de modèle et reste « à coder ». ADR-412 dit seulement que RS n'écrit rien pour `LEGACY` et que MU retire `LEGACY`. Écrire « ne le sera pas » transforme un écart connu en écart accepté, sans le porteur, sans ADR ni OP (règle 1 et 3 de CLAUDE.md). Le §3.4 (liste des actions à deux, ligne « résultat d'un versement ») reste en outre sans exception pour `LEGACY`.
- Correction : « En `LEGACY`, `PAYOUT_CONFIRMED` reste à une seule personne : écart connu de l'ADR-397, levé par le retrait de `LEGACY` (mission MU, ADR-412), RS n'écrivant rien pour `LEGACY`. » Ajouter la même précision à la phrase d'§3.4 (« Exception du modèle `PLATFORM`… »).

## 3. §12.1 « Rappels de clôture » : point de départ pour `LIVE`
- Texte actuel : rappels « 1 h, puis 6 h, puis chaque jour après l'entrée de l'événement dans son état courant (`event_status_history`) », « tant qu'un événement n'a pas atteint l'étape suivante ».
- Défaut : pour `LIVE`, l'état courant commence au début de l'événement : la règle enverrait un rappel de clôture 1 h après son ouverture. ADR-306 (en vigueur) fixe : 1 h après `ends_at`, puis toutes les 6 h ; chaque jour dès que l'étape suivante est possible ; 0118 fait de même. Rien dans le dépôt ne décide autre chose pour `LIVE` (research R-07 cite un « résumé validé » introuvable).
- Correction : écrire le cas `LIVE` à part : 1 h après `ends_at` (jamais avant), puis toutes les 6 h ; pour `CLOSING`, `RECONCILING`, `REFUND_WINDOW` : 1 h, 6 h, puis chaque jour après l'entrée dans l'état (si le porteur confirme cette cadence). Le retrait du SMS est bon (ADR-306 : e-mail et notification du back-office).

## 4. §8.5 « Achat d'UV au guichet » : deux règles prévues au code et absentes de la SPEC (ADR-411 : la SPEC prime)
- Ajouter à « Preuve » : « Si la preuve choisie est la photo (`proof_kind = PHOTO`), la photo est obligatoire : sans elle, `422 OTHER_PAYMENT_PROOF_REQUIRED`. »
- Ajouter à « Superviseur » : « Un `X-Approval-Token` présenté sous le seuil est tout de même vérifié (superviseur de l'événement, distinct du caissier) et consommé. »
- Les deux renforcent la sécurité (interfaces-guichet.md §0, arbitrage 13) : à écrire puis consigner.

## Signalé, sans correction demandée
- §11.4 « Résultat » : pour un échec, le valideur doit aussi être distinct de celui qui a validé le versement. C'est plus strict qu'ADR-413 (qui exige seulement deux `PLATFORM_ADMIN` distincts) ; renforcement, à consigner.
