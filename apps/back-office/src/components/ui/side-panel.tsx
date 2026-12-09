'use client';
// Dialogue modal latéral : focus piégé, Échap ferme, focus rendu à l'élément qui a ouvert le panneau.
// Même comportement que `write-dialog.tsx`.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SidePanelProps {
  title: string;
  open: boolean;
  onClose(): void;
  children: ReactNode;
  width?: 'md' | 'lg';
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function SidePanel({ title, open, onClose, children, width = 'md' }: SidePanelProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = root.current;
    const items = (): HTMLElement[] =>
      el ? Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (items()[0] ?? el)?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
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
      origin?.focus(); // retour du focus à l'élément d'origine
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-scrim">
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        className={cn(
          'flex h-full w-full flex-col overflow-hidden bg-surface shadow-lg',
          width === 'lg' ? 'md:max-w-[48rem]' : 'md:max-w-[32rem]',
        )}
      >
        <h2 id={`${id}-title`} className="border-b border-line px-6 py-4 text-[17px] font-semibold">
          {title}
        </h2>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}
