// Unitaires : catalogue des réglages (§4.2, §9.8, FR-010) — couverture du contrat, niveaux, rôle qui règle.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  CONFIG_LEVELS,
  eventColumnKeys,
  regulatingRole,
  resolvedKeys,
  SETTINGS_CATALOG,
  settingOf,
  withCurrentKeys,
} from '../../../src/configuration/settings-catalog';

const contract = parse(
  readFileSync(join(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
) as {
  components: {
    schemas: Record<string, ContractSchema & { properties: Record<string, ContractSchema> }>;
  };
};
interface ContractSchema {
  $ref?: string;
  minimum?: number;
  maximum?: number;
  enum?: string[];
}
/** Schéma d'une propriété, référence suivie. */
const follow = (schema: ContractSchema): ContractSchema =>
  schema.$ref ? contract.components.schemas[schema.$ref.split('/').pop()!]! : schema;

describe('catalogue des réglages', () => {
  it('chaque clé de EventUpdate est au catalogue, portée par une colonne, au niveau EVENT', () => {
    const keys = Object.keys(contract.components.schemas.EventUpdate!.properties);
    expect(keys.length).toBeGreaterThan(20);
    const missing = keys.filter((key) => {
      const definition = settingOf(key);
      return (
        !definition ||
        definition.storage.kind !== 'EVENT_COLUMN' ||
        !definition.levels.includes('EVENT')
      );
    });
    expect(missing).toEqual([]);
  });

  it('bornes entières et énumérations identiques à celles du contrat', () => {
    const properties = contract.components.schemas.EventUpdate!.properties;
    const differences: string[] = [];
    for (const [key, property] of Object.entries(properties)) {
      const schema = follow(property);
      const { type } = settingOf(key)!;
      if (type.kind === 'int' && (schema.minimum !== type.min || schema.maximum !== type.max))
        differences.push(key);
      if (type.kind === 'enum' && JSON.stringify(schema.enum) !== JSON.stringify(type.values))
        differences.push(key);
    }
    expect(differences).toEqual([]);
  });

  it('une colonne ne se règle qu’au niveau EVENT ; les niveaux sont ceux de la cascade', () => {
    expect(eventColumnKeys().every((d) => d.levels.length === 1 && d.levels[0] === 'EVENT')).toBe(
      true,
    );
    for (const definition of SETTINGS_CATALOG.values()) {
      expect(definition.levels.every((level) => CONFIG_LEVELS.includes(level))).toBe(true);
    }
    expect(CONFIG_LEVELS).toEqual(['PLATFORM', 'OPERATOR', 'ORGANIZER', 'EVENT', 'PARTICIPATION']);
  });

  it('le détenteur des fonds et les attributs de l’événement sont hors de la configuration résolue', () => {
    const keys = resolvedKeys().map((d) => d.key);
    for (const key of [
      'funds_holder',
      'funds_holder_party_id',
      'name',
      'starts_at',
      'ends_at',
      'jurisdiction_id',
      'contract_id',
    ]) {
      expect(keys).not.toContain(key);
    }
    expect(keys).toEqual(
      expect.arrayContaining([
        'spend_order',
        'psp_fee_bearer',
        'deposit_cash_return_single_max',
        'sync_deadline_hours',
      ]),
    );
    expect(settingOf('funds_holder')?.default).toBeUndefined();
  });

  it('qui règle quoi : terminaux, synchronisation, cartes, frais PSP et autre numéro au prestataire ; le reste à l’organisateur', () => {
    const operatorKeys = [
      'tap_replay_window_seconds',
      'sync_deadline_hours',
      'card_topup_daily_max_per_card',
      'card_alert_cards_per_wallet',
      'online_connect_timeout_ms',
      'online_total_timeout_ms',
      'online_retries',
      'pending_sync_seconds',
      'reconcile_sync_seconds',
      'heartbeat_seconds',
      'local_retention_days',
      // ADR-347 : qui paie les frais PSP, choisi par le prestataire pour chaque organisateur.
      'psp_fee_bearer',
    ];
    const organizerKeys = [
      'name',
      'starts_at',
      'ends_at',
      'identity_mode',
      'activation_modes',
      'lost_media_policy',
      'deposit_cash_return_single_max',
      'reversal_window_minutes',
      'funds_holder',
      'spend_order',
    ];
    for (const key of operatorKeys)
      expect([key, regulatingRole(settingOf(key)!, 'EVENT')]).toEqual([key, 'OPERATOR_ADMIN']);
    for (const key of organizerKeys)
      expect([key, regulatingRole(settingOf(key)!, 'EVENT')]).toEqual([key, 'ORGANIZER_ADMIN']);
    const eventKeys = [...SETTINGS_CATALOG.values()]
      .filter((d) => d.levels.includes('EVENT'))
      .map((d) => d.key);
    expect(
      eventKeys
        .filter((key) => regulatingRole(settingOf(key)!, 'EVENT') === 'OPERATOR_ADMIN')
        .sort(),
    ).toEqual([...operatorKeys].sort());
  });

  it('plateforme : son administrateur ; prestataire ET organisateur : le prestataire, pour toute clé (ADR-349)', () => {
    const spendOrder = settingOf('spend_order')!;
    expect(regulatingRole(spendOrder, 'PLATFORM')).toBe('PLATFORM_ADMIN');
    expect(regulatingRole(spendOrder, 'OPERATOR')).toBe('OPERATOR_ADMIN');
    // Toutes les clés du niveau organisateur, quel que soit le rôle désigné à l'événement.
    for (const key of ['spend_order', 'wallet_scope', 'psp_fee_bearer'])
      expect(regulatingRole(settingOf(key)!, 'ORGANIZER')).toBe('OPERATOR_ADMIN');
    // À l'événement, le catalogue décide toujours (l'organisateur garde ses clés : décision du 11/12/2026).
    expect(regulatingRole(spendOrder, 'EVENT')).toBe('ORGANIZER_ADMIN');
    expect(regulatingRole(settingOf('wallet_scope')!, 'EVENT')).toBe('ORGANIZER_ADMIN');
    expect(settingOf('deposit_cash_return_single_max_cap')?.levels).toEqual(['OPERATOR']);
    expect(settingOf('deposit_cash_return_single_max')?.cappedBy).toBe(
      'deposit_cash_return_single_max_cap',
    );
  });

  it('wallet_scope : seul EVENT est accepté dans cette mission (C-007)', () => {
    expect(settingOf('wallet_scope')?.type).toEqual({ kind: 'enum', values: ['EVENT'] });
  });

  it('mission E : vendor_pin_mode est la seule clé réglée par MERCHANT_ADMIN (E13, R-24)', () => {
    const merchantKeys = [...SETTINGS_CATALOG.values()]
      .filter((d) => d.setBy === 'MERCHANT_ADMIN')
      .map((d) => d.key);
    expect(merchantKeys).toEqual(['vendor_pin_mode']);
    const mode = settingOf('vendor_pin_mode')!;
    expect(mode.type).toEqual({ kind: 'enum', values: ['GENERATED', 'SELF_CHOSEN'] });
    expect(mode.default).toBe('GENERATED');
    expect(mode.levels).toEqual(['EVENT', 'PARTICIPATION']);
    // L'organisateur règle à l'événement, le MERCHANT_ADMIN à la participation seulement.
    expect(regulatingRole(mode, 'EVENT')).toBe('ORGANIZER_ADMIN');
    expect(regulatingRole(mode, 'PARTICIPATION')).toBe('MERCHANT_ADMIN');
  });

  it('mission E : cashier_access_method, réglé par l’organisateur à l’événement, IN_PERSON par défaut', () => {
    const method = settingOf('cashier_access_method')!;
    expect(method.type).toEqual({ kind: 'enum', values: ['IN_PERSON', 'SMS', 'EMAIL'] });
    expect(method.default).toBe('IN_PERSON');
    expect(method.levels).toEqual(['EVENT']);
    expect(regulatingRole(method, 'EVENT')).toBe('ORGANIZER_ADMIN');
    expect(settingOf('staff_session_max_minutes')).toBeUndefined();
  });
});

describe('ADR-376 : ancien nom du plafond dans une version enregistrée', () => {
  it('lu sous le nom actuel ; le nom actuel l’emporte ; le reste est inchangé', () => {
    expect(withCurrentKeys({ cash_refund_single_max_cap: 100000, wallet_scope: 'EVENT' })).toEqual({
      deposit_cash_return_single_max_cap: 100000,
      wallet_scope: 'EVENT',
    });
    expect(
      withCurrentKeys({
        cash_refund_single_max_cap: 1,
        deposit_cash_return_single_max_cap: 2,
      }),
    ).toEqual({ deposit_cash_return_single_max_cap: 2 });
    const same = { wallet_scope: 'EVENT' };
    expect(withCurrentKeys(same)).toBe(same);
  });
});
