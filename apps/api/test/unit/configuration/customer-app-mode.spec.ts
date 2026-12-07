// Unitaire : mode de l'app cliente (`customer_app_mode`, mission 14f WP02, OP-B3) — plafond du pays, valeur
// effective, refus en production. Fonctions pures.
import {
  allowedAppModes,
  appModeViolation,
  assertAppModeWritable,
  effectiveAppMode,
} from '../../../src/configuration/customer-app-mode';
import {
  CUSTOMER_APP_MODES,
  settingOf,
  type CustomerAppMode,
} from '../../../src/configuration/settings-catalog';
import { ProblemException } from '../../../src/errors/problem';

describe('customer_app_mode : catalogue', () => {
  it('niveau prestataire, enum à quatre valeurs, défaut NONE, dans la configuration résolue', () => {
    const definition = settingOf('customer_app_mode');
    expect(definition).toMatchObject({
      storage: { kind: 'SETTINGS' },
      levels: ['OPERATOR'],
      type: { kind: 'enum', values: ['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'] },
      setBy: 'OPERATOR_ADMIN',
      default: 'NONE',
      resolved: true,
    });
    expect(CUSTOMER_APP_MODES).toEqual(['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET']);
  });
});

describe('allowedAppModes', () => {
  it.each<[string, unknown]>([
    ['règles absentes', undefined],
    ['règles nulles', null],
    ['règles en tableau', []],
    ['clé absente', {}],
    ['liste vide', { app_modes_allowed: [] }],
    ['pas un tableau', { app_modes_allowed: 'MEDIA_TOPUP' }],
    ['objet', { app_modes_allowed: { 0: 'MEDIA_TOPUP' } }],
    ['valeurs toutes inconnues', { app_modes_allowed: ['AUTRE', 3, null] }],
  ])('%s : seul NONE', (_name, rules) => {
    expect(allowedAppModes(rules)).toEqual(['NONE']);
  });

  it('ignore les valeurs inconnues et les doublons', () => {
    expect(
      allowedAppModes({ app_modes_allowed: ['NONE', 'AUTRE', 'MEDIA_TOPUP', 'MEDIA_TOPUP', 7] }),
    ).toEqual(['NONE', 'MEDIA_TOPUP']);
  });

  it('liste valide : reprise telle quelle', () => {
    expect(allowedAppModes({ app_modes_allowed: ['NONE', 'APP_WALLET'] })).toEqual([
      'NONE',
      'APP_WALLET',
    ]);
  });
});

describe('effectiveAppMode', () => {
  const NONE: CustomerAppMode[] = ['NONE'];
  const TOPUP: CustomerAppMode[] = ['NONE', 'MEDIA_TOPUP'];
  const QR: CustomerAppMode[] = ['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR'];
  const WALLET_ONLY: CustomerAppMode[] = ['APP_WALLET'];
  const ALL: CustomerAppMode[] = [...CUSTOMER_APP_MODES];

  // [choix, plafond, effectif attendu] hors production.
  const cases: Array<[CustomerAppMode, CustomerAppMode[], CustomerAppMode]> = [
    ['NONE', NONE, 'NONE'],
    ['MEDIA_TOPUP', NONE, 'NONE'],
    ['MEDIA_TOPUP_QR', NONE, 'NONE'],
    ['APP_WALLET', NONE, 'NONE'],
    ['NONE', TOPUP, 'NONE'],
    ['MEDIA_TOPUP', TOPUP, 'MEDIA_TOPUP'],
    ['MEDIA_TOPUP_QR', TOPUP, 'MEDIA_TOPUP'],
    ['APP_WALLET', TOPUP, 'MEDIA_TOPUP'],
    ['NONE', QR, 'NONE'],
    ['MEDIA_TOPUP', QR, 'MEDIA_TOPUP'],
    ['MEDIA_TOPUP_QR', QR, 'MEDIA_TOPUP_QR'],
    ['APP_WALLET', QR, 'MEDIA_TOPUP_QR'],
    ['NONE', WALLET_ONLY, 'NONE'],
    ['MEDIA_TOPUP', WALLET_ONLY, 'NONE'],
    ['MEDIA_TOPUP_QR', WALLET_ONLY, 'NONE'],
    ['APP_WALLET', WALLET_ONLY, 'APP_WALLET'],
    ['APP_WALLET', ALL, 'APP_WALLET'],
    ['MEDIA_TOPUP_QR', ALL, 'MEDIA_TOPUP_QR'],
  ];
  it.each(cases)('choix %s, plafond %j : %s', (chosen, allowed, expected) => {
    expect(effectiveAppMode(chosen, allowed, false)).toBe(expected);
  });

  it('APP_WALLET jamais effectif sans être listé', () => {
    for (const allowed of [NONE, TOPUP, QR])
      for (const chosen of CUSTOMER_APP_MODES)
        expect(effectiveAppMode(chosen, allowed, false)).not.toBe('APP_WALLET');
  });

  it('production : NONE quel que soit le choix et le plafond', () => {
    for (const chosen of CUSTOMER_APP_MODES)
      for (const allowed of [NONE, TOPUP, QR, WALLET_ONLY, ALL])
        expect(effectiveAppMode(chosen, allowed, true)).toBe('NONE');
  });
});

describe('assertAppModeWritable', () => {
  it('hors production : toute valeur passe (l’enum est contrôlé ailleurs)', () => {
    for (const mode of CUSTOMER_APP_MODES)
      expect(() => assertAppModeWritable(mode, false)).not.toThrow();
    expect(appModeViolation('MEDIA_TOPUP', false)).toBeUndefined();
  });

  it('production : NONE passe', () => {
    expect(() => assertAppModeWritable('NONE', true)).not.toThrow();
  });

  it.each(['MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'])(
    'production : %s refusé en 422 VALIDATION_FAILED',
    (mode) => {
      let caught: unknown;
      try {
        assertAppModeWritable(mode, true);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(ProblemException);
      const problem = caught as ProblemException;
      expect(problem.status).toBe(422);
      expect(problem.code).toBe('VALIDATION_FAILED');
      expect(problem.extensions?.violations).toMatchObject([
        {
          field: 'settings.customer_app_mode',
          rule: 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION',
          requested: mode,
          limit: 'NONE',
        },
      ]);
    },
  );
});
