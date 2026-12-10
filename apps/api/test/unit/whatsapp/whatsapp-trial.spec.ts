// Commande d'essai `whatsapp` (mission W) contre le faux serveur de Meta : par défaut AUCUN message n'est envoyé ; un seul
// code part avec `--send-to` (avertissement « facturé ») ; le compte rendu ne porte ni jeton, ni numéro, ni identifiant.
import { EXIT, main, parseArgs } from '../../../src/external-services/trial/main';
import { WHATSAPP_BILLING_WARNING } from '../../../src/external-services/trial/whatsapp-trial';
import {
  META_MESSAGE_ID,
  META_PHONE_NUMBER_ID,
  META_TEST_APP_SECRET,
  META_TEST_TOKEN,
  META_WABA_ID,
  metaEnv,
  startFakeMeta,
  type FakeMeta,
} from '../../support/fake-servers/meta-whatsapp';

let meta: FakeMeta;
beforeAll(async () => {
  meta = await startFakeMeta();
});
afterAll(async () => {
  await meta.close();
});
beforeEach(() => {
  meta.requests.length = 0;
  meta.templates.splice(
    0,
    2,
    {
      name: 'cashless_code',
      status: 'APPROVED',
      language: 'fr',
    },
    { name: 'cashless_rappel', status: 'APPROVED', language: 'fr' },
  );
  meta.tokenValid = true;
});

async function run(argv: string[], env: NodeJS.ProcessEnv = metaEnv(meta)) {
  let out = '';
  let err = '';
  const stderr = jest.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
    err += String(chunk);
    return true;
  });
  try {
    const code = await main(argv, env, { out: (t) => (out += t), err: (t) => (err += t) });
    return { code, out, err, report: out === '' ? null : JSON.parse(out) };
  } finally {
    stderr.mockRestore();
  }
}

describe('essai whatsapp', () => {
  it('par défaut : aucun envoi ; état du numéro, jeton, modèles ; compte rendu sans secret ni identifiant', async () => {
    const r = await run(['whatsapp']);
    expect(r.code).toBe(EXIT.OK);
    expect(meta.requests.filter((q) => q.method === 'POST')).toHaveLength(0);
    expect(r.report.service).toBe('whatsapp');
    expect(r.report.ok).toBe(true);
    expect(r.report.steps.map((s: { name: string }) => s.name)).toEqual([
      'configuration',
      'numero',
      'jeton',
      'modele-code',
      'modele-notification',
    ]);
    for (const secret of [
      META_TEST_TOKEN,
      META_TEST_APP_SECRET,
      META_PHONE_NUMBER_ID,
      META_WABA_ID,
    ])
      expect(r.out).not.toContain(secret);
    expect(r.err).not.toContain('facturé');
  });

  it('jeton invalide, modèle absent ou non approuvé : étape en échec, motif court, code 1', async () => {
    meta.tokenValid = false;
    meta.templates.splice(0, 2, { name: 'cashless_code', status: 'PENDING', language: 'fr' });
    const r = await run(['whatsapp']);
    expect(r.code).toBe(EXIT.FAILED);
    const reason = (name: string) =>
      r.report.steps.find((s: { name: string }) => s.name === name).reason;
    expect(reason('jeton')).toBe('jeton-invalide');
    expect(reason('modele-code')).toBe('modele-non-approuve');
    expect(reason('modele-notification')).toBe('modele-absent');
  });

  it('réglage manquant (pas de jeton) : échec de configuration, étapes suivantes sautées, aucun appel', async () => {
    const r = await run(['whatsapp'], metaEnv(meta, { WHATSAPP_ACCESS_TOKEN: '' }));
    expect(r.code).toBe(EXIT.FAILED);
    expect(r.report.steps[0]).toMatchObject({
      name: 'configuration',
      ok: false,
      reason: 'reglage-manquant',
    });
    expect(meta.requests).toHaveLength(0);
  });

  it('--send-to : UN seul message, avertissement « facturé », numéro et code absents du compte rendu', async () => {
    const r = await run(['whatsapp', '--send-to', '+221771234567']);
    expect(r.code).toBe(EXIT.OK);
    const sends = meta.requests.filter((q) => q.method === 'POST');
    expect(sends).toHaveLength(1);
    expect(JSON.parse(sends[0]!.body.toString()).to).toBe('+221771234567');
    expect(r.err).toContain(WHATSAPP_BILLING_WARNING.trim());
    expect(r.report.steps.map((s: { name: string }) => s.name)).toContain('envoi');
    expect(r.out).not.toContain('221771234567');
    expect(r.out).not.toContain(META_MESSAGE_ID);
  });

  it('arguments : --send-to réservé à whatsapp, numéro E.164 exigé ; jamais en production', async () => {
    expect(parseArgs(['whatsapp', '--send-to', '0771234567'])).toHaveProperty('error');
    expect(parseArgs(['kms', '--send-to', '+221771234567'])).toHaveProperty('error');
    expect(parseArgs(['whatsapp', '--send-to'])).toHaveProperty('error');
    const prod = await run(['whatsapp'], { ...metaEnv(meta), NODE_ENV: 'production' });
    expect(prod.code).toBe(EXIT.PRODUCTION);
    expect(meta.requests).toHaveLength(0);
  });
});
