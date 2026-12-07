import {
  changedFields,
  ORGANIZER_KEYS,
  OPERATOR_KEYS,
  updateBody,
} from '@/features/event-settings/diff';

const initial = {
  name: 'Fête',
  reversal_window_minutes: 5,
  activation_modes: ['DESK', 'SELF_APP'],
};

describe('changedFields', () => {
  it("ne renvoie que les champs modifiés, jamais l'objet entier", () => {
    expect(changedFields(initial, { ...initial, name: 'Autre' })).toEqual({ name: 'Autre' });
    expect(changedFields(initial, { ...initial })).toEqual({});
  });
  it("compare les listes sans tenir compte de l'ordre", () => {
    expect(changedFields(initial, { ...initial, activation_modes: ['SELF_APP', 'DESK'] })).toEqual(
      {},
    );
    expect(changedFields(initial, { ...initial, activation_modes: ['DESK'] })).toEqual({
      activation_modes: ['DESK'],
    });
  });
  it('une valeur remise à son état de départ ne part pas', () => {
    expect(changedFields(initial, { ...initial, reversal_window_minutes: 5 })).toEqual({});
  });
});

describe('updateBody', () => {
  it('ne garde que les clés de l’organisateur et jamais status', () => {
    const body = updateBody(
      { name: 'a' },
      { name: 'b', status: 'LIVE', heartbeat_seconds: 60, unknown: 1 },
    );
    expect(body).toEqual({ name: 'b' });
  });
  it('les deux listes de clés sont disjointes', () => {
    const op = new Set<string>(OPERATOR_KEYS);
    expect(ORGANIZER_KEYS.filter((k) => op.has(k))).toEqual([]);
    expect(ORGANIZER_KEYS).not.toContain('status');
  });
  it('contrôle positif : un corps portant l’événement entier est détecté', () => {
    const initialAll = { name: 'a', reversal_window_minutes: 5 };
    const current = { name: 'b', reversal_window_minutes: 5 };
    const wholeEvent = current;
    const good = updateBody(initialAll, current);
    expect(Object.keys(good)).toEqual(['name']);
    expect(Object.keys(wholeEvent)).not.toEqual(Object.keys(good));
  });
});
