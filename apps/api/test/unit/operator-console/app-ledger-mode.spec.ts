// Mode de l'app du grand livre (WP03) : valeur choisie au niveau du prestataire, `NONE` par défaut, forcée à `NONE`
// en production, jamais rendue autre que l'une des quatre valeurs connues.
import type { AppConfig } from '../../../src/config/config';
import type { CascadeService } from '../../../src/configuration/cascade.service';
import { OperatorAppLedgerService } from '../../../src/operator-console/operator-app-ledger.service';

const client = { query: jest.fn().mockResolvedValue({ rows: [] }) };

function service(value: unknown, production: boolean): OperatorAppLedgerService {
  const cascade = {
    resolve: jest.fn().mockResolvedValue({ customer_app_mode: { value } }),
  } as unknown as CascadeService;
  return new OperatorAppLedgerService(cascade, { production } as AppConfig);
}

describe('customer_app_mode du grand livre de l’app', () => {
  it.each(['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'])(
    'hors production : %s est rendu tel quel',
    async (mode) => {
      expect((await service(mode, false).read(client, 'op')).customer_app_mode).toBe(mode);
    },
  );

  it.each(['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'])(
    'en production : %s est forcé à NONE',
    async (mode) => {
      expect((await service(mode, true).read(client, 'op')).customer_app_mode).toBe('NONE');
    },
  );

  it('valeur absente ou inconnue : NONE', async () => {
    expect((await service(undefined, false).read(client, 'op')).customer_app_mode).toBe('NONE');
    expect((await service('AUTRE', false).read(client, 'op')).customer_app_mode).toBe('NONE');
  });
});
