// Noms lisibles des comptes (demande du porteur du 10/12/2026 : « pas comme ORG_FPSP PSP_FRAIS »).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  ACCOUNT_PURPOSES,
  AccountLabel,
  parseAccount,
  useAccountLabel,
} from '@/features/accounts/account-label';
import { FEE_PURPOSES } from '@/features/fee-rules/purposes';
import { LocaleProvider } from '@/lib/i18n';

const SPEC = join(__dirname, '..', '..', '..', '..', '..', 'docs', 'SPECIFICATION.md');

/** Usages du plan de comptes (§5.2) : troisième colonne du tableau, entre accents graves. */
function specPurposes(): string[] {
  const text = readFileSync(SPEC, 'utf8');
  const start = text.indexOf('### 5.2 Plan de comptes');
  const section = text.slice(start, text.indexOf('### 5.3', start));
  return section
    .split('\n')
    .filter((l) => l.startsWith('| `'))
    .map((l) => /`([A-Z_]+)`/.exec(l.split('|')[3] ?? '')?.[1])
    .filter((p): p is string => Boolean(p));
}

const wrap =
  (locale: 'fr' | 'en' | 'es' | 'it' | 'pt') =>
  ({ children }: { children: ReactNode }) => (
    <LocaleProvider locale={locale}>{children}</LocaleProvider>
  );

describe('noms lisibles des comptes', () => {
  it('chaque usage du plan de comptes (SPECIFICATION §5.2) a un nom', () => {
    const plan = specPurposes();
    expect(plan.length).toBeGreaterThan(30);
    expect(plan.filter((p) => !ACCOUNT_PURPOSES.includes(p))).toEqual([]);
  });

  it('chaque usage proposé dans une règle de frais, et PSP_FRAIS, a un nom', () => {
    expect([...FEE_PURPOSES, 'PSP_FRAIS'].filter((p) => !ACCOUNT_PURPOSES.includes(p))).toEqual([]);
  });

  it('reconnaît les codes de compte réels', () => {
    expect(parseAccount('L-ORG-FPSP')).toEqual({ purpose: 'ORG_FPSP' });
    expect(parseAccount('A-PSP-WAVE')).toEqual({ purpose: 'PSP', channel: 'WAVE' });
    expect(parseAccount('A-CAISSE-3')).toEqual({ purpose: 'CASH_DESK', desk: '3' });
    expect(parseAccount('L-WAL-0a1b2c3d-1111-2222-3333-444455556666-X')).toMatchObject({
      purpose: 'WALLET_PROMO',
    });
    expect(parseAccount('L-MCH-0a1b2c3d')).toEqual({ purpose: 'MERCHANT' });
    expect(parseAccount('INCONNU')).toEqual({ purpose: null });
  });

  it('comptes « Autre » : un nom par moyen, dans les cinq langues', () => {
    const names = (locale: 'fr' | 'en' | 'es' | 'it' | 'pt') => {
      const label = renderHook(() => useAccountLabel(), { wrapper: wrap(locale) }).result.current;
      return ['WAVE', 'OM', 'TPE', 'VIREMENT', 'DIVERS'].map((s) => label(`A-AUTRE-${s}`));
    };
    expect(names('fr')).toEqual(
      ['Wave', 'Orange Money', 'Carte sur TPE', 'Virement', 'Autre moyen'].map(
        (m) => `Paiements « Autre » reçus — ${m}`,
      ),
    );
    for (const locale of ['en', 'es', 'it', 'pt'] as const)
      for (const name of names(locale)) expect(name).not.toMatch(/AUTRE|TPE|VIREMENT|DIVERS|\./);
  });

  it('affiche le constat du porteur en clair, en français et en anglais', () => {
    const fr = renderHook(() => useAccountLabel(), { wrapper: wrap('fr') }).result.current;
    expect(fr('ORG_FPSP')).toBe('Organisateur : frais PSP supportés');
    expect(fr('PSP_FRAIS')).toBe('Frais du PSP');
    expect(fr('A-PSP-OM')).toBe('Fonds chez le PSP — Orange Money');
    expect(fr('A-PSP-CARTE')).toBe('Fonds chez le PSP — Carte');
    const en = renderHook(() => useAccountLabel(), { wrapper: wrap('en') }).result.current;
    expect(en('ORG_FPSP')).toBe('Organizer: PSP fees borne');
    expect(en('A-PSP-CARTE')).toBe('Funds held by the PSP — Card');
  });

  it('jamais de code brut à l’écran ; le code reste en infobulle ; un code inconnu reste visible', () => {
    render(<AccountLabel value="ORG_FPSP" />, { wrapper: wrap('fr') });
    expect(screen.queryByText('ORG_FPSP')).toBeNull();
    expect(screen.getByTitle('ORG_FPSP')).toHaveTextContent('Organisateur : frais PSP supportés');
    render(<AccountLabel value="X-NOUVEAU" />, { wrapper: wrap('fr') });
    expect(screen.getByText('X-NOUVEAU')).toBeInTheDocument();
  });
});
