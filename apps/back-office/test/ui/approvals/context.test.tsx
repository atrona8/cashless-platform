jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import fr from '@/features/approvals/messages.fr.json';
import en from '@/features/approvals/messages.en.json';
import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { EFFECT_KEYS } from '@/features/approvals/effects';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ID = '66666666-6666-4666-8666-666666666666';
const OTHER = '77777777-7777-4777-8777-777777777777';
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const request = {
  approval_request_id: ID,
  action: 'WALLET_UNBLOCK',
  target_id: null,
  payload: { wallet_id: 'w-1234' },
  requested_by: OTHER,
  requested_at: new Date().toISOString(),
  expires_at: inHours(23),
  status: 'PENDING',
  decided_by: null,
  decided_at: null,
  decision_note: null,
  executed_tx_id: null,
  result: null,
  failure_code: null,
  failure_reason: null,
};
const show = (over: Record<string, unknown> = {}) => {
  get.mockResolvedValue({ ...request, ...over });
  return renderWithShell(<ApprovalDetail approvalRequestId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
};

beforeEach(() => jest.clearAllMocks());

describe('contexte avant la décision', () => {
  it('les deux blocs précèdent les boutons de décision (ordre du DOM)', async () => {
    show();
    const conditions = await screen.findByText('Conditions au moment de la demande');
    const effect = screen.getByText('Ce qui se passera si vous approuvez');
    const approve = await screen.findByRole('button', { name: 'Approuver' });
    const before = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(conditions.compareDocumentPosition(effect) & before).toBeTruthy();
    expect(effect.compareDocumentPosition(approve) & before).toBeTruthy();
    expect(screen.getByText('w-1234')).toBeInTheDocument();
  });

  it('action connue : son texte', async () => {
    show();
    expect(
      await screen.findByText('Le portefeuille bloqué par une contestation est débloqué.'),
    ).toBeInTheDocument();
  });

  it('action inconnue : texte générique', async () => {
    show({ action: 'FUTURE_THING' });
    expect(await screen.findByText(fr['effect.generic'])).toBeInTheDocument();
  });

  it('demande approuvée : « Ce qui devait se passer », conditions gardées', async () => {
    show({ status: 'APPROVED', decided_by: OTHER, decided_at: new Date().toISOString() });
    expect(await screen.findByText('Ce qui devait se passer')).toBeInTheDocument();
    expect(screen.queryByText('Ce qui se passera si vous approuvez')).not.toBeInTheDocument();
    expect(screen.getByText('Conditions au moment de la demande')).toBeInTheDocument();
  });
});

describe('textes d effet', () => {
  it('29 actions, chacune avec un texte fr et en d une phrase courte', () => {
    const keys = Object.values(EFFECT_KEYS);
    expect(keys).toHaveLength(29);
    for (const k of keys) {
      for (const m of [fr, en] as Record<string, string>[]) {
        const text = m[k] ?? '';
        expect(text.length).toBeGreaterThan(0);
        expect(text.length).toBeLessThanOrEqual(160);
      }
    }
    for (const action of Object.keys(EFFECT_KEYS)) {
      for (const m of [fr, en] as Record<string, string>[]) {
        expect(m[`action.${action}`] ?? '').not.toBe('');
      }
    }
    expect(fr['effect.generic']).toBeTruthy();
    expect(en['effect.generic']).toBeTruthy();
  });
});
