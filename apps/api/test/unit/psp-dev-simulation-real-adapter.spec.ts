// Démo avec un PSP réel (PSP_ADAPTER_MODES, décision du porteur du 10/12/2026) : la route de simulation ne doit
// JAMAIS déclarer payée une recharge confiée à un adaptateur réel (argent non reçu, adresse de démo publique).
import type { Request } from 'express';
import { PspSimulationService } from '../../src/dev/psp-simulation.service';
import { ProblemException } from '../../src/errors/problem';
import { PspAdapterRegistry } from '../../src/psp/psp-adapter-registry';
import type { PspAdapter } from '../../src/psp/psp-adapter.port';

const TOPUP = '11111111-1111-4111-8111-111111111111';
const CUSTOMER = '22222222-2222-4222-8222-222222222222';

function service(adapter: Partial<PspAdapter>) {
  const row = {
    topupId: TOPUP,
    configurationId: '33333333-3333-4333-8333-333333333333',
    walletId: '44444444-4444-4444-8444-444444444444',
    method: 'CARD',
    provider: 'STRIPE',
    amount: 500n,
    currency: 'XOF',
    status: 'PENDING',
    providerPaymentRef: 'cs_live_x',
    requestedByKind: 'CUSTOMER',
    customerId: CUSTOMER,
  };
  const client = {
    query: jest.fn(async () => ({
      rows: [{ holder_party_id: 'h', secret_ref: 'psp/h/demo-card' }],
    })),
  };
  const tx = { run: jest.fn(async (_op: string, fn: (c: unknown) => unknown) => fn(client)) };
  const lookup = { find: jest.fn(async () => row) };
  const secrets = { get: jest.fn(async () => ({ notification: { current: 's' } })) };
  const fabricate = jest.fn(() => ({ rawBody: Buffer.from('{}'), headers: {} }));
  const intake = { receive: jest.fn() };
  const registry = new PspAdapterRegistry([{ provider: 'STRIPE', ...adapter } as PspAdapter], true);
  const svc = new PspSimulationService(
    tx as never,
    lookup as never,
    {} as never,
    intake as never,
    secrets as never,
    fabricate as never,
    registry,
  );
  const req = { customer: { operatorId: 'op', customerId: CUSTOMER } } as unknown as Request;
  return { svc, req, fabricate, intake, secrets };
}

describe('simulation de paiement : jamais pour un PSP réel', () => {
  it('adaptateur réel : 404 comme une recharge inconnue, aucun secret lu, aucune notification fabriquée', async () => {
    const { svc, req, fabricate, intake, secrets } = service({});
    await expect(svc.simulate(req, TOPUP, 'SUCCEEDED')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    } satisfies Partial<ProblemException>);
    expect(secrets.get).not.toHaveBeenCalled();
    expect(fabricate).not.toHaveBeenCalled();
    expect(intake.receive).not.toHaveBeenCalled();
  });

  it('adaptateur simulé : la notification est fabriquée et remise au chemin de réception', async () => {
    const { svc, req, fabricate, intake } = service({ isFake: true });
    await svc.simulate(req, TOPUP, 'SUCCEEDED').catch(() => undefined);
    expect(fabricate).toHaveBeenCalledTimes(1);
    expect(intake.receive).toHaveBeenCalledTimes(1);
  });
});
