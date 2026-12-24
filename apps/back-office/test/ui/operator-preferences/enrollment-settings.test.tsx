// Mission RS (FR-404) : les deux réglages d'enrôlement du prestataire, avec leurs bornes et leur aide, sur
// l'écran des réglages (OPE-07).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OperatorSettingsPage from '@/app/[locale]/(staff)/operator-settings/page';
import { catalogEntry } from '@/features/config/settings-catalog';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const version = (settings: object) => ({
  data: [
    {
      config_version_id: '77777777-7777-4777-8777-777777777777',
      version: 3,
      settings,
      valid_from: '2026-12-01T10:00:00Z',
      created_at: '2026-12-01T10:00:00Z',
      created_by: null,
    },
  ],
  has_more: false,
});

const CASES = [
  ['enrollment_max_failures_per_hour', /Échecs d'enrôlement admis par code/, 3, 10, 6],
  ['enrollment_alert_failures_per_hour', /Seuil d'alerte des échecs d'enrôlement/, 5, 200, 20],
] as const;

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) => {
    if (op === 'listOperatorConfigVersions') {
      return version({
        enrollment_max_failures_per_hour: 8,
        enrollment_alert_failures_per_hour: 40,
      });
    }
    if (op === 'listPlatformConfigVersions') return { data: [], has_more: false };
    throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
  });
});

describe('réglages d’enrôlement du prestataire', () => {
  it.each(CASES)(
    '%s : bornes, défaut et saisie hors bornes refusée',
    async (key, label, min, max, def) => {
      expect(catalogEntry(key)).toMatchObject({
        levels: ['OPERATOR'],
        type: { kind: 'int', min, max },
        setBy: 'OPERATOR_ADMIN',
        default: def,
      });
      renderWithShell(<OperatorSettingsPage />, { roles: ['OPERATOR_ADMIN'] });
      const input = await screen.findByLabelText(label);
      expect(input).toHaveAttribute('min', String(min));
      expect(input).toHaveAttribute('max', String(max));
      expect(screen.getByText(new RegExp(`Entre ${min} et ${max}`))).toBeInTheDocument();
      await userEvent.clear(input);
      await userEvent.type(input, String(max + 1));
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('button', { name: 'Publier' })).toBeDisabled();
      await userEvent.clear(input);
      await userEvent.type(input, String(min));
      expect(input).toHaveAttribute('aria-invalid', 'false');
      expect(screen.getByRole('button', { name: 'Publier' })).toBeEnabled();
    },
  );
});
