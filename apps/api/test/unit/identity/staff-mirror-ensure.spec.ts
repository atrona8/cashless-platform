// Unitaire : `StaffMirror.ensure` ne rend jamais `null` ni n'avale une erreur du royaume des terminaux (WP03, interfaces.md
// §2.2) : seul le `409` déclenche la recherche exacte ; toute autre erreur remonte à l'appelant.
import { randomUUID } from 'node:crypto';
import type { TxClient } from '../../../src/db/tenant-tx';
import { StaffMirror } from '../../../src/identity/cashier-access/staff-mirror';
import {
  FakeTerminalIdentity,
  TerminalIdentityError,
} from '../../../src/identity/staff-accounts/terminal-identity';

describe('StaffMirror.ensure', () => {
  const calls: string[] = [];
  const client = {
    query: (sql: string) => {
      calls.push(sql);
      return Promise.resolve({ rows: [{ subject: null }] });
    },
  } as unknown as TxClient;
  beforeEach(() => {
    calls.length = 0;
  });

  it('royaume indisponible : l’erreur remonte, rien n’est enregistré en base', async () => {
    const identity = new FakeTerminalIdentity();
    identity.behavior = 'UNAVAILABLE';
    await expect(
      new StaffMirror(identity).ensure(client, randomUUID(), false),
    ).rejects.toMatchObject({
      kind: 'UNAVAILABLE',
    });
    expect(calls.some((q) => q.includes('staff_mirror_upsert'))).toBe(false);
  });

  it('refus du royaume : l’erreur remonte', async () => {
    const identity = new FakeTerminalIdentity();
    jest.spyOn(identity, 'createMirror').mockRejectedValue(new TerminalIdentityError('REJECTED'));
    await expect(
      new StaffMirror(identity).ensure(client, randomUUID(), false),
    ).rejects.toBeInstanceOf(TerminalIdentityError);
  });

  it('409 : compte retrouvé par recherche exacte, puis enregistré', async () => {
    const identity = new FakeTerminalIdentity();
    const userId = randomUUID();
    const { subject } = await identity.createMirror(userId);
    await expect(new StaffMirror(identity).ensure(client, userId, false)).resolves.toBe(subject);
    expect(calls.some((q) => q.includes('staff_mirror_upsert'))).toBe(true);
  });
});
