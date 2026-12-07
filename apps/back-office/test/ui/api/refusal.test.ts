// Règle unique de la clé d'idempotence après un refus (revue post-fusion 14e, I-1) : une nouvelle clé seulement
// après un 4xx que l'API enregistre et rejoue ; jamais quand la même clé doit repartir.
import { isDefinitiveRefusal } from '@/lib/api/refusal';

const f = (status: number, code = 'X') => ({ status, code });

describe('isDefinitiveRefusal', () => {
  it.each([400, 403, 404, 409, 413, 422])('%i : refus définitif, nouvelle clé', (status) => {
    expect(isDefinitiveRefusal(f(status))).toBe(true);
  });

  it.each([401, 408, 425, 429, 500, 502, 503, 0])('%i : même clé', (status) => {
    expect(isDefinitiveRefusal(f(status))).toBe(false);
  });

  it('409 IDEMPOTENCY_KEY_IN_PROGRESS : même clé (la première requête n’est pas finie)', () => {
    expect(isDefinitiveRefusal(f(409, 'IDEMPOTENCY_KEY_IN_PROGRESS'))).toBe(false);
  });

  it('REAUTH_REQUIRED : même clé, quel que soit le statut', () => {
    expect(isDefinitiveRefusal(f(403, 'REAUTH_REQUIRED'))).toBe(false);
  });

  it('409 IDEMPOTENCY_KEY_REUSED et CONFLICT_STATE : nouvelle clé', () => {
    expect(isDefinitiveRefusal(f(409, 'IDEMPOTENCY_KEY_REUSED'))).toBe(true);
    expect(isDefinitiveRefusal(f(409, 'CONFLICT_STATE'))).toBe(true);
  });
});
