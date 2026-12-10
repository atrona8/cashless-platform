/**
 * Marque xaamga Ticket (image réduite de `public/brand/`). `plate` pose un cartouche clair derrière le logo :
 * visible seulement en thème sombre (classe `brand-plate`, `globals.css`), sans attribut `style` (CSP).
 */
import { cn } from '@/lib/cn';

export const BRAND_NAME = 'xaamga Ticket';

export function BrandLogo({
  className,
  plate = false,
}: {
  className?: string;
  plate?: boolean;
}) {
  return (
    // Image statique déjà réduite : pas besoin de l'optimiseur de Next.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/xaamga-ticket.png"
      alt={BRAND_NAME}
      width={400}
      height={106}
      className={cn('h-auto', plate && 'brand-plate', className)}
    />
  );
}
