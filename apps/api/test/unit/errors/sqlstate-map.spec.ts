// Table SQLSTATE → ProblemCode (contracts/problem-mapping.md), statuts comparés au contrat (FR-022).
import { PROBLEM_CODES, PROBLEM_STATUSES, type ProblemCode } from '@cashless/contracts';
import { ProblemException } from '../../../src/errors/problem';
import { logProblem } from '../../../src/errors/problem.filter';
import { REDACTED, redactSecrets } from '../../../src/errors/redact';
import {
  DOUBLE_VALIDATION_CONSTRAINTS,
  isSqlError,
  mapSqlState,
  SQLSTATE_MAP,
  UNIQUE_CONSTRAINTS,
} from '../../../src/errors/sqlstate-map';
import { MESSAGES, pickLanguage } from '../../../src/http/language';
import { UnauthenticatedTenantContext } from '../../../src/tenancy/tenant-context';

/** Recopié de contracts/problem-mapping.md. */
const TABLE: [string, ProblemCode, number][] = [
  ['CL001', 'VALIDATION_FAILED', 422],
  ['CL002', 'IDEMPOTENCY_KEY_REUSED', 409],
  ['CL003', 'LEDGER_LOCKED', 409],
  ['CL004', 'EVENT_CLOSING', 409],
  ['CL005', 'PERIOD_CLOSED', 409],
  ['CL006', 'DEBIT_AUTHORITY_EDGE', 409],
  ['CL007', 'INSUFFICIENT_FUNDS', 422],
  ['CL008', 'WALLET_LIMIT_EXCEEDED', 422],
  ['CL009', 'MONTHLY_TOPUP_LIMIT_EXCEEDED', 422],
  ['CL010', 'BATCH_IN_PROGRESS', 409],
  ['CL011', 'BATCH_TOO_LARGE', 413],
  ['CL012', 'SEQ_GAP_NOT_FOUND', 409],
  ['CL013', 'HANDOVER_INVALID_STATE', 409],
  ['CL014', 'EDGE_NOT_CAUGHT_UP', 409],
  ['CL015', 'STALE_AUTHORITY_EPOCH', 409],
  ['CL016', 'SEQ_OUT_OF_ORDER', 409],
  ['CL017', 'CHAIN_BROKEN', 409],
  ['CL018', 'EVENT_TRANSITION_INVALID', 409],
  ['CL019', 'CLOSING_CONDITION_NOT_MET', 409],
  ['CL020', 'MEDIA_STATE_INVALID', 409],
  ['CL021', 'SEQ_OUT_OF_RANGE', 409],
  ['CL022', 'TAP_UNUSABLE', 409],
  ['CL023', 'APPROVAL_INVALID', 409],
  // Mission 5a (migrations 0022, 0023), lot WP12.
  ['CL025', 'ENROLLMENT_CODE_INVALID', 422],
  ['CL026', 'ENROLLMENT_CODE_EXPIRED', 422],
  ['CL027', 'DEVICE_MODE_NOT_ALLOWED', 422],
  ['CL028', 'DEVICE_SERIAL_IN_USE', 409],
  ['CL029', 'CONFLICT_STATE', 409],
  ['CL030', 'DEVICE_SUSPENDED', 403],
  // Mission 5b (data-model « Codes d'erreur nouveaux » ; ADR-123 pour CL036 et CL040), lot WP08.
  ['CL031', 'ENROLLMENT_EVENT_CLOSED', 422],
  ['CL032', 'VENDOR_SESSION_INVALID', 409],
  ['CL033', 'VENDOR_PIN_INVALID', 401],
  ['CL034', 'SALE_LINES_INVALID', 422],
  ['CL035', 'ALREADY_REVERSED', 409],
  ['CL036', 'REVERSAL_NOT_ALLOWED', 422],
  ['CL037', 'PAYMENT_REQUEST_NOT_PENDING', 409],
  ['CL038', 'MEDIA_BLOCKED', 422],
  ['CL039', 'WALLET_BLOCKED', 422],
  ['CL040', 'REVERSAL_WINDOW_EXPIRED', 409],
  // Mission 6 (WP07) : migrations 0036 à 0038.
  ['CL041', 'FORBIDDEN', 403],
  ['CL042', 'PSP_NOT_CONFIGURED', 409],
  ['CL043', 'CONFLICT_STATE', 409],
  ['CL044', 'CONFLICT_STATE', 409],
  // Mission 7 (WP01) : interfaces.md § 1.
  ['CL045', 'NOT_FOUND', 404],
  ['CL046', 'CONFLICT_STATE', 409],
  ['CL047', 'VALIDATION_FAILED', 422],
  ['CL048', 'INTERNAL_ERROR', 500],
  ['CL049', 'SNAPSHOT_VERSION_UNKNOWN', 409],
  ['CL050', 'CONFLICT_STATE', 409],
  ['CL051', 'OFFLINE_NOT_ALLOWED', 403],
  ['CL052', 'CONFLICT_STATE', 409],
  ['CL053', 'CONFLICT_STATE', 409],
  ['CL054', 'CONFLICT_STATE', 409],
  // mission 9b
  ['CL055', 'PAYOUT_EXCEEDS_ENTITLEMENT', 409],
  // mission 11a
  ['CL056', 'CONFLICT_STATE', 409],
  // mission 10a
  ['CL060', 'ACCOUNT_REQUIRED', 422],
  ['CL061', 'FORBIDDEN', 403],
  ['CL062', 'VALIDATION_FAILED', 422],
  ['CL063', 'CONFLICT_STATE', 409],
  // Mission AL (0154), résolution d’une anomalie.
  ['CL066', 'NOT_FOUND', 404],
  ['CL068', 'CONFLICT_STATE', 409],
  ['CL163', 'CONFLICT_STATE', 409],
  ['CL070', 'GATEWAY_V2_ONLY', 422],
  ['CL075', 'CONFLICT_STATE', 409],
  ['CL076', 'CONFLICT_STATE', 409],
  ['CL077', 'RATE_LIMITED', 429],
  // mission RS (perte et contre-passation d'un achat « Autre »)
  ['CL082', 'CONFLICT_STATE', 409],
  // mission K (profil de l'utilisateur)
  ['CL083', 'PROFILE_BIRTH_DATE_INVALID', 422],
  ['CL084', 'PHONE_UNAVAILABLE', 409],
  ['CL085', 'VALIDATION_FAILED', 422],
  // mission E (personnel et droits)
  ['CL086', 'CONFLICT_STATE', 409],
  ['CL087', 'ACTIVATION_CODE_INVALID', 401],
  ['CL088', 'STAFF_PIN_INVALID', 401],
  ['CL089', 'CONFLICT_STATE', 409],
  ['CL090', 'ACTIVATION_CODE_INVALID', 401],
  ['CL091', 'APPROVAL_INVALID', 403],
  ['CL092', 'CONFLICT_STATE', 409],
  // Mission RS (ADR-351, ADR-413, ADR-418, ADR-421).
  ['CL093', 'OTHER_PAYMENT_NOT_ALLOWED', 409],
  ['CL094', 'OTHER_PAYMENT_PROOF_REQUIRED', 422],
  ['CL095', 'APPROVAL_REQUIRED', 403],
  ['CL096', 'OTHER_COUNT_MISSING', 409],
  ['CL097', 'DEPOSIT_FROZEN', 409],
  ['CL098', 'PAYOUT_TRANSITION_REFUSED', 409],
  ['CL099', 'PAYOUT_SAME_PERSON', 409],
  ['CL100', 'CLOSED_DAY_LOCKED', 409],
  ['CL101', 'ROYALTY_PAYOUT_MISMATCH', 409],
  ['CL102', 'CONFLICT_STATE', 409],
  // Mission MU (0148) : virement PSP.
  ['CL103', 'CONFLICT_STATE', 409],
  ['CL104', 'CONFLICT_STATE', 409],
  // Mission AL (WP10, 0155) : vendeur non habilité sur le point de vente.
  ['CL162', 'VENDOR_NOT_ALLOWED', 403],
  ['CL170', 'CONFLICT_STATE', 409],
  ['CL160', 'VALIDATION_FAILED', 422],
  ['P0002', 'NOT_FOUND', 404],
  ['42501', 'DEVICE_REVOKED', 403],
  ['P0001', 'INTERNAL_ERROR', 500],
];

describe('SQLSTATE → ProblemCode', () => {
  it.each(TABLE)('%s → %s (%i)', (sqlstate, code, status) => {
    expect(mapSqlState(sqlstate)).toEqual({ code, status });
  });

  it('CL003 (grand livre verrouillé, contestation tardive refusée) → LEDGER_LOCKED 409 ; CL024 et CL057 retirés', () => {
    expect(mapSqlState('CL003')).toEqual({ code: 'LEDGER_LOCKED', status: 409 });
    expect(Object.keys(SQLSTATE_MAP)).not.toContain('CL024');
    expect(Object.keys(SQLSTATE_MAP)).not.toContain('CL057');
  });

  it('la table ne contient que les lignes du contrat', () => {
    expect(Object.keys(SQLSTATE_MAP).sort()).toEqual(TABLE.map(([s]) => s).sort());
  });

  it.each(TABLE)('%s : statut %#  conforme à la description de ProblemCode', (_s, code, status) => {
    expect(PROBLEM_STATUSES[code]).toContain(status);
  });

  it('23514 : FORBIDDEN pour une contrainte de double validation, VALIDATION_FAILED sinon', () => {
    for (const constraint of Object.keys(DOUBLE_VALIDATION_CONSTRAINTS)) {
      expect(mapSqlState('23514', constraint)).toEqual({ code: 'FORBIDDEN', status: 403 });
    }
    expect(mapSqlState('23514', 'api_idempotency_hash_hex')).toEqual({
      code: 'VALIDATION_FAILED',
      status: 422,
    });
    expect(mapSqlState('23514')).toEqual({ code: 'VALIDATION_FAILED', status: 422 });
    expect(PROBLEM_STATUSES.FORBIDDEN).toContain(403);
  });

  it('SQLSTATE inconnu → INTERNAL_ERROR 500', () => {
    expect(mapSqlState('XX000')).toEqual({ code: 'INTERNAL_ERROR', status: 500 });
    expect(mapSqlState('23505')).toEqual({ code: 'INTERNAL_ERROR', status: 500 });
  });

  it('A19 : 23505 traduit seulement pour la contrainte nommée journal_transaction_reverses_once', () => {
    expect(mapSqlState('23505', 'journal_transaction_reverses_once')).toEqual({
      code: 'ALREADY_REVERSED',
      status: 409,
    });
    // Liste fermée : toute autre unicité est un défaut (500), jamais un refus métier.
    expect(Object.keys(UNIQUE_CONSTRAINTS)).toEqual(['journal_transaction_reverses_once']);
    for (const other of [
      undefined,
      'journal_transaction_pkey',
      'journal_transaction_reverses_once_x',
      'toString',
      '__proto__',
      'constructor',
    ])
      expect(mapSqlState('23505', other)).toEqual({ code: 'INTERNAL_ERROR', status: 500 });
    // Le nom de contrainte n'agit que sur 23505.
    expect(mapSqlState('23503', 'journal_transaction_reverses_once')).toEqual({
      code: 'INTERNAL_ERROR',
      status: 500,
    });
  });

  it('reconnaît une erreur pg à son SQLSTATE de 5 caractères', () => {
    expect(isSqlError({ code: 'CL007', message: 'secret' })).toBe(true);
    expect(isSqlError({ code: 'ECONNREFUSED' })).toBe(false);
    expect(isSqlError(new Error('x'))).toBe(false);
  });
});

describe('ProblemException', () => {
  it('statut par défaut tiré du contrat', () => {
    expect(new ProblemException('INSUFFICIENT_FUNDS').status).toBe(422);
    expect(new ProblemException('VALIDATION_FAILED').status).toBe(400);
    expect(new ProblemException('VALIDATION_FAILED', { status: 422 }).status).toBe(422);
  });

  it('contexte de prestataire de production : refus 401 tant que l’authentification n’existe pas', () => {
    expect(() => new UnauthenticatedTenantContext().current({} as never)).toThrow(
      expect.objectContaining({ code: 'UNAUTHENTICATED', status: 401 }),
    );
  });
});

describe('messages', () => {
  const CODES = PROBLEM_CODES;

  it.each(['fr', 'en'] as const)(
    'catalogue %s : un titre et un détail pour chacun des codes du contrat',
    (language) => {
      const catalog = MESSAGES[language];
      expect(Object.keys(catalog).sort()).toEqual([...CODES].sort());
      for (const code of CODES) {
        expect(catalog[code].title.length).toBeGreaterThan(0);
        expect(catalog[code].detail.length).toBeGreaterThan(0);
      }
    },
  );

  it.each([
    [undefined, 'fr'],
    ['', 'fr'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['fr-FR,en;q=0.8', 'fr'],
    ['de, en;q=0.5, fr;q=0.4', 'en'],
    ['fr;q=0.2, en;q=0.9', 'en'],
    ['en;q=0, fr', 'fr'],
    ['es', 'fr'],
  ])('Accept-Language %p → %s', (header, expected) => {
    expect(pickLanguage(header)).toBe(expected);
  });
});

describe('redactSecrets (T037 ; NFR-002, NFR-008)', () => {
  const PHC =
    '$argon2id$v=19$m=19456,t=2,p=1$c2VsZGV0ZXN0c2VsZGU$4n8b1o7m2l+Wq0rXbYc/9d1eKfGhIjKlMnOpQrStUvW';

  it('empreinte argon2 masquée, où qu’elle soit dans le message', () => {
    const out = redactSecrets(`ligne en échec : pin_hash = ${PHC} (fin)`);
    expect(out).not.toContain('$argon2id$');
    expect(out).not.toContain('4n8b1o7m2l');
    expect(out).toContain(REDACTED);
    expect(out).toContain('(fin)');
    expect(redactSecrets('$argon2i$v=19$m=1,t=1,p=1$abc$def')).toBe(REDACTED);
  });

  it.each([
    ['JSON', '{"pin":"246813","name":"Awa"}', '246813'],
    ['JSON nombre', '{"pin":246813}', '246813'],
    ['JSON token', '{"token":"tok-secret-1"}', 'tok-secret-1'],
    ['JSON customer_qr_token', '{"customer_qr_token":"qr-secret-2"}', 'qr-secret-2'],
    ['JSON qr_payload', '{"qr_payload":"payload-secret-3"}', 'payload-secret-3'],
    ['formulaire', 'pin=246813&name=Awa', '246813'],
    ['texte', 'pin: 246813 refusé', '246813'],
    ['en-tête', 'X-Approval-Token: appr-secret-4', 'appr-secret-4'],
    ['nom préfixé (renforcement)', '{"refresh_token":"rt-secret-5"}', 'rt-secret-5'],
  ])('%s : valeur masquée', (_name, input, secret) => {
    const out = redactSecrets(input);
    expect(out).not.toContain(secret);
    expect(out).toContain(REDACTED);
  });

  it('le reste du message est gardé ; un mot qui contient « pin » sans être le champ ne l’est pas', () => {
    expect(redactSecrets('{"pin":"246813","name":"Awa"}')).toContain('"name":"Awa"');
    expect(redactSecrets('spinner=3 shipping: 4')).toBe('spinner=3 shipping: 4');
    expect(redactSecrets('Code CL033 : PIN invalide')).toBe('Code CL033 : PIN invalide');
  });
});

describe('logProblem : message masqué (T037)', () => {
  it('aucune empreinte ni PIN dans le journal d’une erreur 5xx ou SQL', () => {
    const lines: string[] = [];
    const spy = jest.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
      lines.push(String(chunk));
      return true;
    });
    try {
      const req = { header: () => undefined, method: 'POST', path: '/x' } as never;
      logProblem(
        new Error('échec {"pin":"246813"} $argon2id$v=19$m=19456,t=2,p=1$c2Vs$aGFzaA'),
        { code: 'INTERNAL_ERROR', status: 500 },
        req,
      );
      logProblem(
        { code: 'CL033', message: 'pin=135792' },
        { code: 'VENDOR_PIN_INVALID', status: 401 },
        req,
      );
    } finally {
      spy.mockRestore();
    }
    const out = lines.join('');
    expect(lines).toHaveLength(2);
    for (const secret of ['246813', '135792', '$argon2id$', 'aGFzaA'])
      expect(out).not.toContain(secret);
    expect(out).toContain(REDACTED);
  });
});
