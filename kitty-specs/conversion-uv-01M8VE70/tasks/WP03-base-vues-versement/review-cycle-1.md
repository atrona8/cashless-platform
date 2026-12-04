---
affected_files: []
cycle_number: 1
mission_slug: conversion-uv-01M8VE70
reproduction_command:
reviewed_at: '2026-12-03T16:22:07Z'
reviewer_agent: claude
wp_id: WP03
---

# WP03 rejeté : deux écarts aux décisions de l'orchestrateur (fiche, « WP03 — décisions de l'orchestrateur »)

Fichier : packages/ledger-sql/migrations/0108_platform_views_payout.sql, create_payout_batch.

1. Retenue P3 non appliquée. Le versement au prestataire (a_op) est calculé comme somme des droits nets POSITIFS par partie
   (GROUP BY owner_party_id HAVING -sum(amount) > 0). Attendu : SOMME SIGNEE des droits nets de toutes les parties autres que
   la plateforme (commerçants, organisateur, prestataire), créance restante comprise ; CL055 si somme <= 0.
   - v_exp = sum(net signé par partie) sans HAVING ; refus si v_exp <= 0 ou a_amt <> v_exp.
   - Lignes (section 4) : solder TOUS les comptes de droits non plateforme à solde non nul, débit pour les positifs ET crédit
     (montant négatif) pour les négatifs ; plus de filtre pnet > 0. Le crédit de L-VERS-ENCOURS vaut -v_total, la transaction
     reste équilibrée.
   Tests à ajouter (rouges avant le code) : créance prestataire 5 000 + droits commerçants 20 000 -> versement 15 000 accepté, comptes
   tous soldés ; créance supérieure aux droits -> CL055 ; versement 20 000 dans le premier cas -> CL055.
2. LEGAL refusé en PLATFORM. Le contrôle `v_code NOT IN ('L-OPE-VERS','L-PLT-VERS')` rejette L-LEGAL-CASSE. Attendu : admettre
   L-LEGAL-CASSE (en plus de OPERATOR et PLATFORM) en PLATFORM ; refuser seulement commerçant et organisateur.
   Le test de la ligne ~359 (`"LEGAL"`) doit être inversé : LEGAL accepté en PLATFORM (borne : droit net du compte légal).
Le reste (security_invoker x4, credited_other, post-roles section 18, LEGACY) sera revu au renvoi.
