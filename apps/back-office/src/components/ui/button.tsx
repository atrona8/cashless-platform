import { forwardRef, useContext, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '@/components/ui/icon';
import { OfflineContext } from '@/components/ui/offline-context';

// L'or n'est jamais une variante de bouton (interfaces §0.3).
export type ButtonVariant = 'default' | 'secondary' | 'ghost' | 'destructive' | 'ok';
export type ButtonSize = 'sm' | 'md';

const VARIANTS: Record<ButtonVariant, string> = {
  default: 'border border-ink bg-ink text-surface hover:bg-ink2',
  secondary: 'border border-line2 bg-surface text-ink hover:bg-sunk',
  ghost: 'border border-transparent text-ink hover:bg-sunk',
  destructive: 'border border-red/30 bg-surface text-red hover:bg-redbg',
  ok: 'border border-green bg-green text-surface hover:opacity-90',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-[30px] rounded-r px-3 text-[13px]',
  md: 'h-9 rounded-r px-4 text-sm',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icône placée avant le texte (16 px). */
  icon?: IconName;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'default',
    size = 'md',
    type = 'button',
    icon,
    children,
    disabled,
    ...props
  },
  ref,
) {
  // Hors connexion, seules les actions (principales, destructives, de validation) sont inactives : « Annuler »
  // et « Fermer » restent utilisables.
  const offline = useContext(OfflineContext);
  const writes = variant !== 'secondary' && variant !== 'ghost';
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        'disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      disabled={disabled || (offline && writes)}
      {...props}
    >
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  );
});
