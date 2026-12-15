import { createContext } from 'react';

/** Vrai quand le navigateur est hors connexion : les boutons d'action se désactivent (UX-011). */
export const OfflineContext = createContext(false);
