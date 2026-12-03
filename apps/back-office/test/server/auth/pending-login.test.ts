// Épingle la limite d'OP-N232 (ADR-312) : au plus 1000 connexions en cours, éviction de la plus ancienne.
import { consumePendingLogin, createPendingLogin, MAX_PENDING } from '@/server/auth/pending-login';

const data = (n: number) => ({
  state: `s${n}`,
  nonce: 'n',
  codeVerifier: 'v',
  returnTo: '/fr',
  locale: 'fr' as const,
});

describe('connexions en cours : plafond', () => {
  beforeEach(() => {
    globalThis.__boPendingLogins = undefined;
  });

  it('le plafond vaut 1000', () => {
    expect(MAX_PENDING).toBe(1000);
  });

  it('au plafond, la plus ancienne est évincée et le total ne dépasse jamais 1000', () => {
    const now = 5_000_000;
    const first = createPendingLogin(data(0), now);
    for (let i = 1; i <= 1000; i++) createPendingLogin(data(i), now);
    expect(globalThis.__boPendingLogins?.size).toBe(1000);
    expect(consumePendingLogin(first, now)).toBeUndefined();
  });
});
