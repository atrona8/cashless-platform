# Lot 5 et alignement sur le design de référence : thème, police, cinq langues

Suite de [06_reste_a_faire.md](06_reste_a_faire.md). Index : [00_INDEX.md](00_INDEX.md).

## Ce qui a changé
- **Design de référence** (console Xaamga Ticket, dev3.xaamga-ticket.com) : thème sombre par défaut, thème clair en variante (`data-theme`), police Poppins, or pour l'action principale. Jetons dans `tokens.json` (`theme`, `police`) et `html/styles.css`. Les PNG sont maintenant en thème sombre.
- **Cinq langues** : français (défaut et repli), anglais, espagnol, italien, portugais. Bouton de langue dans la barre du haut de 59 écrans, sélecteurs de COM-01 et COM-07 à cinq choix, règles dans `GUIDE_IA_CODAGE.md` §5.9 (clés, repli, textes plus longs, formats). Pas de wolof ni d'arabe.
- `screens.json` : COM-01, COM-07, ORG-08, MCH-06 mis à jour. `GUIDE_IA_CODAGE.md` : §5.9 Langues, §5.10 Thème, police Poppins, liste de contrôle.

## Mesures
- Détecteur : 1 constat réel (séparateur décoratif, contraste voulu) ; le reste est `cramped-padding`, faux positif sur les puces et pastilles (le compte varie avec le thème).
- Contraste : vérifié dans les deux thèmes avec `contrast.py`.
- Tests `npx jest test/ui/nav` : 149 réussis.

## À valider par le métier
- Adoption du design de référence (sombre par défaut, or) : décidée sans question.
- Traductions ES, IT, PT : à fournir ; le glossaire doit être traduit avant mise en service.
- Les textes marqués « proposé » des lots précédents et les deux codes d'erreur à créer (`LAST_ADMIN`, `WALLET_NOT_BLOCKED`).

## Non traité
F14 (pagination, tri, toasts), F23 (confirmations financières), F36, six écrans sans maquette, test de débordement ES/IT/PT sur les maquettes (prévu à l'intégration).
