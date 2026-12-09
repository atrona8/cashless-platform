// Portée du back-office des terminaux (`deviceScope`, relecture de WP16, défense en profondeur) :
// tout le prestataire n'est donné que par une attribution OPERATOR_ADMIN de portée OPERATOR sur le
// prestataire de la requête ; une attribution d'une autre forme (autre prestataire, autre type de
// portée) ne l'élargit jamais. La base refuse déjà ces attributions (role_assignment_guard,
// device-isolation.spec.ts) : ce test échoue si le contrôle applicatif est retiré.
import { randomUUID } from 'node:crypto';
import { deviceScope } from '../../src/devices/admin/device-admin.service';
import type { Assignment } from '../../src/identity/principal';

const operatorId = randomUUID();
const organizer = randomUUID();
const actor = (assignments: Assignment[]) => ({
  operatorId,
  principal: {
    userId: randomUUID(),
    operatorId,
    assignments,
    issuer: 'https://idp.test',
    subject: 'personne',
  },
});

describe('deviceScope', () => {
  it('OPERATOR_ADMIN de portée OPERATOR sur ce prestataire : tout le prestataire', () => {
    expect(
      deviceScope(
        actor([{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: operatorId }]),
        'read',
      ),
    ).toEqual({ organizers: null, events: [] });
  });

  it('OPERATOR_ADMIN sur un autre prestataire : jamais tout le prestataire', () => {
    expect(
      deviceScope(
        actor([{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: randomUUID() }]),
        'read',
      ),
    ).toEqual({ organizers: [], events: [] });
  });

  it('OPERATOR_ADMIN d’une autre portée (mal formée) : seuls les organisateurs administrés', () => {
    expect(
      deviceScope(
        actor([
          { role: 'OPERATOR_ADMIN', scopeType: 'ORGANIZER', scopeId: operatorId },
          { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: null },
          { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer },
        ]),
        'read',
      ),
    ).toEqual({ organizers: [organizer], events: [] });
  });

  it('ORGANIZER_ADMIN : ses organisateurs seulement', () => {
    expect(
      deviceScope(
        actor([{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }]),
        'write',
      ),
    ).toEqual({ organizers: [organizer], events: [] });
  });

  // Bornes de l'ADR-326 : ces tests échouent si le droit du superviseur s'élargit.
  describe('SUPERVISOR (ADR-326)', () => {
    const event = randomUUID();
    const supervisor = actor([
      { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: event },
      { role: 'SUPERVISOR', scopeType: 'ORGANIZER', scopeId: organizer },
      { role: 'SUPERVISOR', scopeType: 'OPERATOR', scopeId: operatorId },
    ]);

    it('lecture : ses événements EVENT seulement, jamais tout le prestataire ni un organisateur', () => {
      const scope = deviceScope(supervisor, 'read');
      expect(scope.organizers).toEqual([]);
      expect(scope.organizers).not.toBeNull();
      expect(scope.events).toEqual([event]);
    });

    it('écriture : aucun événement de superviseur, aucune portée', () => {
      expect(deviceScope(supervisor, 'write')).toEqual({ organizers: [], events: [] });
    });

    it('un administrateur d’organisateur qui est aussi superviseur n’écrit que sur ses organisateurs', () => {
      const both = actor([
        { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer },
        { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: event },
      ]);
      expect(deviceScope(both, 'write')).toEqual({ organizers: [organizer], events: [] });
      expect(deviceScope(both, 'read')).toEqual({ organizers: [organizer], events: [event] });
    });
  });
});
