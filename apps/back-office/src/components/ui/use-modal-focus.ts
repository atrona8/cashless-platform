'use client';
// Comportement clavier d'un dialogue modal : focus placé dans le dialogue à l'ouverture (sauf s'il y est déjà, par
// `autoFocus`), Tab et Maj+Tab piégés, Échap ferme (sauf si `canEscape` est faux), focus rendu à l'élément d'origine
// à la fermeture. Revue post-fusion de la 14k (M2).
import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useModalFocus(
  root: RefObject<HTMLElement | null>,
  onEscape: () => void,
  canEscape = true,
): void {
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;
  const canEscapeRef = useRef(canEscape);
  canEscapeRef.current = canEscape;
  // Lu au premier rendu, avant qu'un `autoFocus` du dialogue ne déplace le focus.
  const originRef = useRef<HTMLElement | null | undefined>(undefined);
  if (originRef.current === undefined && typeof document !== 'undefined') {
    originRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  useEffect(() => {
    const origin = originRef.current;
    const el = root.current;
    const items = (): HTMLElement[] =>
      el ? Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    if (el && !el.contains(document.activeElement)) (items()[0] ?? el).focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        if (!canEscapeRef.current) return;
        e.preventDefault();
        escapeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const list = items();
      const first = list[0];
      const last = list[list.length - 1];
      if (!first || !last) {
        e.preventDefault();
        el.focus();
        return;
      }
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !el.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !el.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (origin?.isConnected) origin.focus();
    };
    // Une seule fois par ouverture : les rappels sont lus par référence.
  }, []);
}
