// Registre des actions à deux personnes du back-office (contracts/approvals.md, règle 1). Chaque mission déclare ses
// actions (rôle exigé de l'auteur et du valideur, portée, validation des paramètres, exécuteur) et les enregistre
// par `registerApprovalActions(...)` dans son module. Aucune action métier n'est enregistrée par cette mission.
import { Injectable, type DynamicModule, type Provider } from '@nestjs/common';
import type { components } from '@cashless/contracts';
import type { TxClient } from '../db/tenant-tx';
import type { StaffRole } from '../identity/roles.decorator';
import type { ScopeRef } from '../identity/scope-resolver';
import type { ApprovalRequestRow } from './approval.mapper';
import type { ApprovalActor } from './approval.service';

/** Action d'une demande d'approbation (liste fermée du contrat et du schéma). */
export type ApprovalAction = components['schemas']['ApprovalAction'];

export interface ApprovalExecutionContext<P> {
  request: ApprovalRequestRow;
  payload: P;
  requestedBy: string;
  approvedBy: string;
}

export interface ApprovalExecutionResult {
  result: unknown;
  executedTxId?: string;
}

/** Issue d'une demande qui ne sera jamais exécutée : refusée, échue, ou approuvée dont l'exécution a échoué. */
export type ApprovalClosure = 'REJECTED' | 'EXPIRED' | 'FAILED';

export interface ApprovalClosureContext<P> {
  request: ApprovalRequestRow;
  payload: P;
  outcome: ApprovalClosure;
  /** Personne qui a décidé (ou tenté de décider) la demande. */
  actorId: string;
}

export interface ApprovalDecisionGuardContext<P = unknown> {
  /** Transaction de la décision (lectures seules attendues). */
  client: TxClient;
  request: ApprovalRequestRow;
  /** Charge validée de la demande. */
  payload: P;
  /** Personne qui décide, avec ses attributions. */
  actor: ApprovalActor;
}

export interface ApprovalActionDefinition<P = unknown> {
  action: ApprovalAction;
  /**
   * Rôle exigé de l'auteur comme du valideur, sur la portée de l'action (ou une portée englobante). Une liste
   * admet l'un quelconque de ses rôles (jamais un autre) : `SALE_REVERSAL` (SUPERVISOR ou ORGANIZER_ADMIN).
   */
  requiredRole: StaffRole | readonly StaffRole[];
  /**
   * Optionnel : resserre `requiredRole` selon la charge (auteur comme valideur). Jamais un rôle hors de
   * `requiredRole` : `OFFLINE_LIMITS_CHANGE` (prestataire ou organisateur selon le niveau changé).
   */
  rolesFor?(payload: P): readonly StaffRole[];
  /**
   * Action de niveau plateforme (contrat platform-access, règle 5) : demande sans prestataire, créée, décidée et
   * exécutée dans la transaction de la plateforme. Sa portée est `PLATFORM` et son rôle `PLATFORM_ADMIN`.
   */
  platform?: boolean;
  scopeOf(payload: P, targetId: string | null): ScopeRef;
  /** Paramètres validés et figés ; refus : ProblemException 422. */
  validate(payload: unknown): P;
  /**
   * Optionnel : contrôle propre à l'action, appelé AVANT toute décision (approuver comme refuser), dans
   * la transaction de la décision et après le contrôle de rôle générique. Une ProblemException (403)
   * laisse la demande PENDING. Sans crochet, rien ne change.
   */
  guardDecision?(
    ctx: ApprovalDecisionGuardContext<P>,
    decision: 'APPROVE' | 'REJECT',
  ): Promise<void>;
  /**
   * Exécution unique, dans la transaction de l'approbation (sous un point de sauvegarde). Une ProblemException ou
   * une erreur SQL traduisible fait passer la demande FAILED ; toute autre erreur annule tout.
   */
  execute(client: TxClient, ctx: ApprovalExecutionContext<P>): Promise<ApprovalExecutionResult>;
  /**
   * Optionnel : libère ce que la demande tenait en attente quand elle n'ira jamais à `EXECUTED` (refus, échéance,
   * échec). Appelé dans la transaction de la décision, après le passage de la demande à son état final.
   */
  onClosed?(client: TxClient, ctx: ApprovalClosureContext<P>): Promise<void>;
}

/** Rôles admis par une action, sous forme de liste ; avec la charge, resserrés par `rolesFor`. */
export function requiredRoles(
  definition: ApprovalActionDefinition,
  payload?: unknown,
): readonly StaffRole[] {
  const all = Array.isArray(definition.requiredRole)
    ? (definition.requiredRole as readonly StaffRole[])
    : [definition.requiredRole as StaffRole];
  if (!definition.rolesFor || payload === undefined) return all;
  const narrowed: readonly StaffRole[] = definition.rolesFor(payload as never);
  return all.filter((role) => narrowed.includes(role));
}

@Injectable()
export class ApprovalActionRegistry {
  private readonly actions = new Map<ApprovalAction, ApprovalActionDefinition>();

  register(definition: ApprovalActionDefinition): void {
    if (this.actions.has(definition.action)) {
      throw new Error(`Action à deux personnes déjà enregistrée : ${definition.action}`);
    }
    if (definition.platform && definition.requiredRole !== 'PLATFORM_ADMIN') {
      throw new Error(`Action de plateforme ${definition.action} : rôle PLATFORM_ADMIN exigé`);
    }
    this.actions.set(definition.action, definition);
  }

  get(action: string): ApprovalActionDefinition | undefined {
    return this.actions.get(action as ApprovalAction);
  }

  /** Actions enregistrées (filtrage des listes). */
  all(): ApprovalActionDefinition[] {
    return [...this.actions.values()];
  }
}

let registrations = 0;

/**
 * Module qui enregistre des actions dans le registre global au démarrage (une mission l'importe dans son module).
 * Un doublon fait échouer le démarrage.
 */
export function registerApprovalActions(
  ...definitions: Array<ApprovalActionDefinition>
): DynamicModule {
  registrations += 1;
  const token = Symbol(`APPROVAL_ACTIONS_${registrations}`);
  const provider: Provider = {
    provide: token,
    inject: [ApprovalActionRegistry],
    useFactory: (registry: ApprovalActionRegistry) => {
      for (const definition of definitions) registry.register(definition);
      return definitions.map((d) => d.action);
    },
  };
  return { module: class ApprovalActionsRegistration {}, providers: [provider] };
}
