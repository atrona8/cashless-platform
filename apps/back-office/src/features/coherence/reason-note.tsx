import { cn } from '@/lib/cn';

/** Raison affichée à côté d'une action désactivée ; le bouton la désigne par `aria-describedby={id}`. */
export function ReasonNote({
  id,
  children,
  className,
}: {
  id: string;
  children: string;
  className?: string;
}) {
  return (
    <span id={id} className={cn('block text-xs text-ink3', className)}>
      {children}
    </span>
  );
}
