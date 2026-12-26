'use client';
// Client d'écriture : une clé d'idempotence par action (créée au montage, gardée pour tous les essais et après la
// réauthentification, FR-017), garde contre le double envoi, reprise après `REAUTH_REQUIRED`. Seule exception : après
// un refus définitif (`isDefinitiveRefusal`, 4xx que l'API enregistre sous la clé et rejoue), l'essai suivant part avec
// une nouvelle clé, sinon la saisie corrigée reçoit un `409` (OP-N267, revue post-fusion de la 14e). Aucun jeton ni
// aucune donnée de formulaire ici : seulement l'état du composant. À faire relire par une personne (fenêtre,
// postMessage).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiFailure } from './bff-client';
import { isDefinitiveRefusal } from './refusal';

/** Même littéral que `REAUTH_DONE_MESSAGE_TYPE` (serveur) : ce module ne doit pas importer le code serveur. */
const REAUTH_DONE_MESSAGE_TYPE = 'bo-reauth-done';
const REAUTH_PATH = '/auth/reauth';

export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export interface WriteState {
  pending: boolean;
  failure: ApiFailure | null;
  /** Une authentification récente est requise : la personne doit (ré)ouvrir la fenêtre. */
  needsReauth: boolean;
}

const IDLE: WriteState = { pending: false, failure: null, needsReauth: false };

/**
 * `opts.onSuccess` reçoit le résultat de TOUT envoi réussi, y compris celui qui reprend après la
 * réauthentification (déclenché par le message, donc sans appelant de `submit()` pour en lire le retour).
 */
export function useWrite<T>(
  run: (idempotencyKey: string) => Promise<T>,
  opts?: { onSuccess?: (result: T) => void },
): {
  state: WriteState;
  submit(): Promise<T | undefined>;
  reauthenticate(): void;
  /**
   * À appeler quand la personne modifie sa saisie : si une reconnexion est attendue, la demande en attente est
   * abandonnée (rien ne repart sans nouvelle confirmation) et la suivante aura une nouvelle clé. Sans effet sinon :
   * après un envoi d'issue inconnue, la clé doit rester la même.
   */
  abandon(): void;
} {
  const key = useRef<string | null>(null);
  key.current ??= newIdempotencyKey();
  const [state, setState] = useState<WriteState>(IDLE);
  const runRef = useRef(run);
  runRef.current = run;
  const successRef = useRef(opts?.onSuccess);
  successRef.current = opts?.onSuccess;
  const sending = useRef(false);
  const awaitingReauth = useRef(false);
  const mounted = useRef(true);

  // Ouvre la fenêtre de réauthentification ; à appeler sur le geste de la personne. Fenêtre bloquée : le
  // bouton « Se réauthentifier » (ReauthPrompt) rappelle cette fonction sur un vrai clic.
  const openReauthWindow = useCallback((): void => {
    awaitingReauth.current = true;
    // Fenêtre bloquée (`null`) ou ouverte : `needsReauth` reste vrai, le bouton permet de réessayer.
    window.open(REAUTH_PATH, 'bo-reauth', 'popup,width=520,height=720');
  }, []);
  const reauthenticate = openReauthWindow;

  const submit = useCallback(async (): Promise<T | undefined> => {
    if (sending.current) return undefined;
    sending.current = true;
    setState({ pending: true, failure: null, needsReauth: false });
    try {
      const result = await runRef.current(key.current!);
      if (mounted.current) setState(IDLE);
      successRef.current?.(result);
      return result;
    } catch (err) {
      const failure =
        err instanceof ApiFailure ? err : new ApiFailure({ status: 0, code: 'UNKNOWN' });
      const needsReauth = failure.status === 401 && failure.code === 'REAUTH_REQUIRED';
      // Refus enregistré et rejoué par l'API : rien n'a été écrit, la correction part sous une nouvelle clé.
      if (isDefinitiveRefusal(failure)) key.current = newIdempotencyKey();
      if (mounted.current) setState({ pending: false, failure, needsReauth });
      // Meilleur effort sur le geste encore chaud ; sinon le navigateur bloque et le bouton prend le relais.
      if (needsReauth) openReauthWindow();
      return undefined;
    } finally {
      sending.current = false;
    }
  }, [openReauthWindow]);

  // Écoute : même origine ET type attendu ET une réauthentification en attente ; reprise avec la même clé.
  useEffect(() => {
    mounted.current = true;
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin) return;
      const data: unknown = event.data;
      if (data === null || typeof data !== 'object') return;
      if ((data as { type?: unknown }).type !== REAUTH_DONE_MESSAGE_TYPE) return;
      if (!awaitingReauth.current) return;
      awaitingReauth.current = false;
      void submit();
    };
    window.addEventListener('message', onMessage);
    return () => {
      mounted.current = false;
      window.removeEventListener('message', onMessage);
    };
  }, [submit]);

  const abandon = useCallback((): void => {
    if (!awaitingReauth.current) return;
    awaitingReauth.current = false;
    key.current = newIdempotencyKey();
    setState(IDLE);
  }, []);

  return { state, submit, reauthenticate, abandon };
}
