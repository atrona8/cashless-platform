// Action à deux personnes `OFFLINE_LIMITS_CHANGE` (SPEC 2.0 §3.4, ADR-305, ADR-373) : plafond du prestataire (deux
// OPERATOR_ADMIN), politique de l'organisateur ou de l'événement (deux ORGANIZER_ADMIN). La charge fige les valeurs et
// la version attendue : si le niveau a changé entre-temps, la base refuse et la demande passe FAILED.
import { Injectable } from '@nestjs/common';
import {
  ApprovalActionRegistry,
  type ApprovalActionDefinition,
} from '../../approval/action-registry';
import { ProblemException } from '../../errors/problem';
import { isUuid } from '../../organization/platform/platform.dto';
import { parseUpdate, type PolicyScope, type PolicyValues } from './offline-policy.dto';
import { OfflinePolicyService } from './offline-policy.service';

export interface OfflineLimitsPayload {
  level: Exclude<PolicyScope, 'DEVICE'>;
  scope_id: string;
  values: PolicyValues;
  version: number | null;
}

const SCOPE_TYPE = {
  OPERATOR_CEILING: 'OPERATOR',
  ORGANIZER: 'ORGANIZER',
  EVENT: 'EVENT',
} as const;

const roleOf = (level: OfflineLimitsPayload['level']) =>
  level === 'OPERATOR_CEILING' ? ('OPERATOR_ADMIN' as const) : ('ORGANIZER_ADMIN' as const);

@Injectable()
export class OfflineLimitsAction {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly policies: OfflinePolicyService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  private definition(): ApprovalActionDefinition<OfflineLimitsPayload> {
    return {
      action: 'OFFLINE_LIMITS_CHANGE',
      requiredRole: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
      rolesFor: (payload) => [roleOf(payload.level)],
      scopeOf: (payload) => ({ type: SCOPE_TYPE[payload.level], id: payload.scope_id }),
      validate: (raw) => {
        const payload = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
          string,
          unknown
        >;
        const { level, scope_id, values, version } = payload;
        if (
          typeof level !== 'string' ||
          !Object.hasOwn(SCOPE_TYPE, level) ||
          !isUuid(scope_id) ||
          typeof values !== 'object' ||
          values === null
        ) {
          throw new ProblemException('VALIDATION_FAILED', {
            status: 422,
            detail: 'level, scope_id et values attendus.',
          });
        }
        const update = parseUpdate({ ...values, version: version ?? null });
        return {
          level: level as OfflineLimitsPayload['level'],
          scope_id,
          values: update.values,
          version: update.version,
        };
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => ({
        result: await this.policies.apply(
          client,
          request.operator_id!,
          payload.level,
          payload.scope_id,
          { values: payload.values, version: payload.version },
          {
            actorId: requestedBy,
            actorRole: roleOf(payload.level),
            origin: null,
            requestId: null,
          },
          approvedBy,
        ),
      }),
    };
  }
}
