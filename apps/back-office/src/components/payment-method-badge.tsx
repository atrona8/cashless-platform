/**
 * Moyen ou fournisseur de paiement : logo (copie réduite de `public/payment/`) et libellé déjà traduit par
 * l'appelant. Un seul composant pour tous les écrans où un moyen, un fournisseur ou les UV s'affichent. Espèces,
 * autre et tout code inconnu : libellé seul. Le libellé visible est masqué aux lecteurs d'écran, le texte
 * alternatif du logo le porte (une seule annonce). Aucun attribut `style` (CSP).
 */
import { cn } from '@/lib/cn';

const LOGOS: Readonly<Record<string, string>> = {
  WAVE: '/payment/wave.png',
  ORANGE_MONEY: '/payment/orange-money.png',
  CARD: '/payment/card.png',
  STRIPE: '/payment/card.png',
  PAYDUNYA: '/payment/card.png',
  UV: '/payment/uv.png',
};

/** Logo carte (CB, Mastercard, Visa) : rectangulaire ; les autres sont carrés. */
const WIDE = new Set(['CARD', 'STRIPE', 'PAYDUNYA']);

export function hasPaymentLogo(kind: string): boolean {
  return kind in LOGOS;
}

export function PaymentMethodBadge({
  kind,
  label,
  className,
}: {
  kind: string;
  label: string;
  className?: string;
}) {
  const src = LOGOS[kind];
  if (!src) return <span className={className}>{label}</span>;
  const wide = WIDE.has(kind);
  return (
    <span className={cn('inline-flex items-center gap-2 align-middle', className)}>
      {/* Images statiques déjà réduites : pas besoin de l'optimiseur de Next. */}
      <img
        src={src}
        alt={label}
        width={wide ? 32 : 20}
        height={wide ? 18 : 20}
        className={cn('shrink-0 rounded-sm', wide ? 'h-[18px] w-8' : 'size-5')}
      />
      <span aria-hidden="true">{label}</span>
    </span>
  );
}
