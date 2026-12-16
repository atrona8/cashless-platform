// WP17, T085 : la fiche d'un profil de législation affiche des libellés, jamais des clés techniques.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { ProfileDetail } from '@/features/jurisdictions/profile-detail';
import { JURISDICTION_MESSAGES } from '@/features/jurisdictions/messages';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const PID = '00000000-0000-4000-8000-000000000001';
const KNOWN = [
  'max_wallet_balance',
  'kyc_threshold',
  'unidentified_max_balance',
  'unidentified_monthly_limit',
  'identified_monthly_limit',
  'breakage_destination',
  'rules.taxes',
];
const profile = (provisional: Array<{ field: string; confirm_by: string }>) => ({
  profile_id: PID,
  country_code: 'SN',
  version: 1,
  valid_from: '2026-06-01',
  breakage_destination: 'OPERATOR',
  max_wallet_balance: null,
  kyc_threshold: 100000,
  unidentified_max_balance: null,
  unidentified_monthly_limit: 200000,
  identified_monthly_limit: 2000000,
  rules: { taxes: { VAT: { rate_bps: 1800 } } },
  provisional_fields: provisional,
});
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;

describe('profil de législation : libellés des valeurs provisoires', () => {
  it.each(['fr', 'en', 'es', 'it', 'pt'] as const)(
    '%s : aucune clé brute dans la liste des valeurs provisoires',
    async (locale) => {
      get.mockResolvedValue(
        profile([
          ...KNOWN.map((field) => ({ field, confirm_by: 'juriste' })),
          { field: 'rules.taxes', confirm_by: 'expert-comptable' },
        ]),
      );
      const { container } = renderWithShell(<ProfileDetail profileId={PID} />, {
        ...PLATFORM,
        locale,
      });
      await screen.findByRole('list');
      const list = container.querySelector('ul')!;
      const items = within(list).getAllByRole('listitem');
      expect(items.length).toBeGreaterThanOrEqual(KNOWN.length);
      for (const li of items) {
        for (const key of KNOWN) expect(li.textContent).not.toContain(key);
        expect(li.textContent).not.toMatch(/[a-z]+_[a-z_]+|rules\./);
      }
      expect(JURISDICTION_MESSAGES[locale]?.['prov.rules.taxes']).toBeTruthy();
    },
  );

  it('fr : libellés lisibles pour chaque champ connu', async () => {
    get.mockResolvedValue(
      profile([
        { field: 'kyc_threshold', confirm_by: 'juriste' },
        { field: 'rules.taxes', confirm_by: 'expert-comptable' },
        { field: 'breakage_destination', confirm_by: 'juriste' },
      ]),
    );
    renderWithShell(<ProfileDetail profileId={PID} />, PLATFORM);
    await screen.findByRole('heading', { name: /Profil de législation SN/ });
    const block = screen.getByText('Valeurs provisoires à confirmer').closest('div')!;
    expect(within(block).getByText("Seuil d'identification")).toBeInTheDocument();
    expect(within(block).getByText('Taxes du pays')).toBeInTheDocument();
    expect(within(block).getByText('Destination des soldes non réclamés')).toBeInTheDocument();
    expect(within(block).getByText(/à confirmer par expert-comptable/)).toBeInTheDocument();
  });

  it('clé inconnue : libellé générique, clé en petit, sans planter', async () => {
    get.mockResolvedValue(profile([{ field: 'rules.nouveau_champ', confirm_by: 'juriste' }]));
    renderWithShell(<ProfileDetail profileId={PID} />, PLATFORM);
    await screen.findByRole('heading', { name: /Profil de législation SN/ });
    const li = screen.getByText('Champ non répertorié').closest('li')!;
    expect(within(li).getByText('rules.nouveau_champ')).toHaveClass('text-xs');
  });
});
