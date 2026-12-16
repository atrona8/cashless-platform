// Actions à deux personnes `EVENT_SETTLE` et `EVENT_CLOSE` (SPEC 2.0 §3.4, ADR-305, ADR-373) : passages d'un
// événement au règlement puis à la clôture. ORGANIZER_ADMIN de l'organisateur, auteur comme valideur. À l'exécution,
// les conditions sont recontrôlées (sinon la demande passe FAILED) ; `set_event_status` reçoit l'auteur de la
// demande et l'audit porte le valideur.
import { Injectable } from '@nestjs/common';
import {
  ApprovalActionRegistry,
  type ApprovalActionDefinition,
} from '../../approval/action-registry';
import { ProblemException } from '../../errors/problem';
import { CommittedProblem } from '../../idempotency/committed-problem';
import { isUuid } from '../../organization/platform/platform.dto';
import { EventsService } from '../events.service';
import { StatusService, type EventStatus } from './status.service';

export interface ClosingPayload {
  event_id: string;
  to: 'SETTLING' | 'CLOSED';
}

const ACTIONS = { EVENT_SETTLE: 'SETTLING', EVENT_CLOSE: 'CLOSED' } as const;

@Injectable()
export class ClosingActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly events: EventsService,
    private readonly status: StatusService,
  ) {
    for (const action of ['EVENT_SETTLE', 'EVENT_CLOSE'] as const) {
      registry.register(this.definition(action) as ApprovalActionDefinition);
    }
  }

  private definition(
    action: 'EVENT_SETTLE' | 'EVENT_CLOSE',
  ): ApprovalActionDefinition<ClosingPayload> {
    const target: EventStatus = ACTIONS[action];
    return {
      action,
      requiredRole: 'ORGANIZER_ADMIN',
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.event_id }),
      validate: (raw) => {
        const payload = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
          string,
          unknown
        >;
        if (!isUuid(payload.event_id) || payload.to !== target) {
          throw new ProblemException('VALIDATION_FAILED', {
            status: 422,
            detail: `event_id et to = ${target} attendus.`,
          });
        }
        return { event_id: payload.event_id, to: ACTIONS[action] };
      },
      execute: async (client, { payload, requestedBy, approvedBy }) => {
        const event = await this.events.row(client, payload.event_id);
        try {
          await this.status.assertMet(client, event, target, 'fr');
        } catch (error) {
          // Pendant une approbation, un refus « validé » laisserait la demande APPROVED sans exécution : il est
          // rendu ordinaire, la demande passe FAILED.
          if (error instanceof CommittedProblem) {
            throw new ProblemException('CLOSING_CONDITION_NOT_MET', {
              status: 409,
              detail: error.message,
            });
          }
          throw error;
        }
        return {
          result: await this.status.apply(
            client,
            event,
            target,
            requestedBy,
            { actorId: requestedBy, actorRole: 'ORGANIZER_ADMIN', origin: null, requestId: null },
            approvedBy,
          ),
        };
      },
    };
  }
}
