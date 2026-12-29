'use client';
// Réglages d'un événement par onglets (ORG-04, ORG-20). Lecture : configuration résolue (+ l'événement pour les
// clés hors cascade). Écriture : `updateEvent`, uniquement les clés de l'organisateur modifiées, en un seul envoi
// (un envoi par rôle, jamais `status`). Un `202` n'est jamais présenté comme appliqué.
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { AccessDenied } from '@/components/access-denied';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { ConfigLevel } from '@/features/config/config-level';
import { Loading } from '@/features/events/loading';
import { PspSelection } from '@/features/psp-selection/psp-selection';
import { bffGet, bffPost, type ApiFailure } from '@/lib/api/bff-client';
import { isDefinitiveRefusal } from '@/lib/api/refusal';
import type { CursorPage, Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { keysOf, updateBody, type SettingsRole, type Values } from './diff';
import { DATE_RE, TABS, UUID_RE, type FieldDef } from './fields';
import {
  contractLabel,
  jurisdictionLabel,
  type ContractRow,
  type JurisdictionRow,
} from '@/features/events/reference-choices';
import { FieldView } from './field-view';
import { EVENT_SETTINGS_MESSAGES as M } from './messages';

const LOCKED_STATUSES = new Set(['CLOSING', 'RECONCILING', 'SETTLING', 'CLOSED']);

type Outcome = { kind: 'applied' } | { kind: 'pending'; approvalId: string } | null;

export function EventSettings({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="getResolvedEventConfig">
      <OrganizerOrOperator>
        <Body eventId={eventId} />
      </OrganizerOrOperator>
    </RequireOperation>
  );
}

/** Rôle réglé par la personne connectée : l'organisateur d'abord, sinon le prestataire (confort : l'API juge). */
function roleOf(roles: ReadonlySet<string>): SettingsRole | null {
  if (roles.has('ORGANIZER_ADMIN')) return 'ORGANIZER';
  if (roles.has('OPERATOR_ADMIN')) return 'OPERATOR';
  return null;
}

function OrganizerOrOperator({ children }: { children: React.ReactNode }) {
  const { roles } = useStaff();
  return roleOf(roles) ? <>{children}</> : <AccessDenied />;
}

/** Listes nommées des champs de référence ; sans droit ou sans liste, le champ reste tel qu'avant. */
function useReferenceFieldChoices(
  organizerId: string | undefined,
): Record<string, { value: string; label: string }[] | undefined> {
  const t = useT(M);
  const locale = useLocale();
  const { operatorId, can } = useStaff();
  const jurisdictions = useQuery({
    queryKey: ['listJurisdictionProfiles', 'choices'],
    queryFn: () => bffGet<CursorPage<JurisdictionRow>>('listJurisdictionProfiles', { limit: 100 }),
    enabled: can('listJurisdictionProfiles'),
  });
  const contracts = useQuery({
    queryKey: ['listOrganizerContracts', operatorId, organizerId, 'choices'],
    queryFn: () =>
      bffGet<CursorPage<ContractRow>>('listOrganizerContracts', {
        operator_id: operatorId,
        organizer_id: organizerId,
        limit: 100,
      }),
    enabled: Boolean(organizerId) && can('listOrganizerContracts'),
  });
  return {
    jurisdiction_id: jurisdictions.data?.data?.map((j) => ({
      value: j.profile_id,
      label: jurisdictionLabel(j, t, locale),
    })),
    contract_id: contracts.data?.data?.map((c) => ({
      value: c.contract_id,
      label: contractLabel(c, t, locale),
    })),
  };
}

function Body({ eventId }: { eventId: string }) {
  const t = useT(M);
  const locale = useLocale();
  const qc = useQueryClient();
  const { operatorId, can, roles } = useStaff();
  const role = roleOf(roles) ?? 'ORGANIZER';
  const [version, setVersion] = useState(0);
  // Onglet ouvert : `?onglet=` (ancienne route des moyens de paiement), sinon le premier ; jamais une valeur inconnue.
  const asked = useSearchParams()?.get('onglet') ?? '';
  const [tab, setTab] = useState(TABS.some((x) => x.key === asked) ? asked : TABS[0]!.key);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [conflict, setConflict] = useState(false);
  const onConflict = useCallback(() => setConflict(true), []);
  const params = { operator_id: operatorId, event_id: eventId };
  const ev = useQuery({
    queryKey: ['event', operatorId, eventId],
    queryFn: () => bffGet<Ok<'getEvent'>>('getEvent', params),
  });
  const cfg = useQuery({
    queryKey: ['event-config', operatorId, eventId],
    queryFn: () => bffGet<Ok<'getResolvedEventConfig'>>('getResolvedEventConfig', params),
  });
  const choices = useReferenceFieldChoices(ev.data?.organizer_id);
  const error = ev.error ?? cfg.error;
  if (error) {
    return (
      <ErrorBanner
        error={error}
        onRetry={() => {
          void ev.refetch();
          void cfg.refetch();
        }}
      />
    );
  }
  if (!ev.data || !cfg.data) return <Loading />;

  const event = ev.data as unknown as Values;
  const resolved = cfg.data as Record<string, { value: unknown } | undefined>;
  /** Valeur de départ : configuration résolue, sinon l'événement (clés hors cascade). */
  const valueOf = (key: string): unknown => {
    const r = resolved[key];
    return r !== undefined ? r.value : event[key];
  };
  const status = String(ev.data.status);
  const locked = conflict || LOCKED_STATUSES.has(status) || !can('updateEvent');
  const reload = (): void => {
    setConflict(false);
    setOutcome(null);
    void qc.invalidateQueries({ queryKey: ['event', operatorId, eventId] });
    void qc.invalidateQueries({ queryKey: ['event-config', operatorId, eventId] });
    setVersion((v) => v + 1);
  };

  return (
    <>
      <PageHeader
        title={t('title')}
        back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
      />
      <p className="mb-4 text-sm text-ink2">
        <ObjectLabel type="event" id={eventId} name={ev.data.name} />
      </p>
      {outcome?.kind === 'applied' ? (
        <Banner tone="success" className="mb-4">
          {t('applied')}
        </Banner>
      ) : null}
      {outcome?.kind === 'pending' ? (
        <Banner tone="gold" className="mb-4">
          {t('pending')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${outcome.approvalId}`}>
            {t('pending.link')}
          </Link>
        </Banner>
      ) : null}
      {conflict ? (
        <Banner tone="warn" className="mb-4">
          <div className="flex items-center justify-between gap-3">
            <span>{t('conflict')}</span>
            <Button type="button" size="sm" variant="secondary" onClick={reload}>
              {t('reload')}
            </Button>
          </div>
        </Banner>
      ) : locked ? (
        <Banner tone="info" className="mb-4">
          {t('locked')}
        </Banner>
      ) : null}
      <Form
        key={version}
        eventId={eventId}
        tab={tab}
        onTab={setTab}
        choices={choices}
        status={status}
        currency={ev.data.currency}
        role={role}
        locked={locked}
        valueOf={valueOf}
        onConflict={onConflict}
        onResult={(r) => {
          // Les champs reprennent toujours la valeur résolue (remontage), jamais la saisie locale.
          void qc.invalidateQueries({ queryKey: ['event-config', operatorId, eventId] });
          void qc.invalidateQueries({ queryKey: ['event', operatorId, eventId] });
          setOutcome(r);
          setVersion((v) => v + 1);
        }}
      />
      {tab === 'general' && ev.data.organizer_id ? (
        <ConfigLevel level="organizer" organizerId={ev.data.organizer_id} embedded />
      ) : null}
      {tab === 'app' ? <PspSelection eventId={eventId} embedded /> : null}
    </>
  );
}

function Form({
  eventId,
  tab,
  onTab,
  status,
  currency,
  role,
  locked,
  valueOf,
  onConflict,
  onResult,
  choices,
}: {
  choices: Record<string, { value: string; label: string }[] | undefined>;
  eventId: string;
  tab: string;
  onTab: (key: string) => void;
  status: string;
  currency: string;
  role: SettingsRole;
  locked: boolean;
  valueOf: (key: string) => unknown;
  onConflict: () => void;
  onResult: (o: NonNullable<Outcome>) => void;
}) {
  const t = useT(M);
  const tc = useCommonT();
  const locale = useLocale();
  const { operatorId } = useStaff();
  const [initial] = useState<Values>(() =>
    Object.fromEntries(keysOf(role).map((k) => [k, valueOf(k) ?? null])),
  );
  const [current, setCurrent] = useState<Values>(initial);
  const [local, setLocal] = useState<Record<string, string>>({});

  // Une clé d'idempotence par envoi : l'API rejoue tout refus 4xx définitif sous sa clé, donc un renvoi
  // corrigé doit repartir avec une clé neuve. `attempt` remonte l'expéditeur (jamais le formulaire).
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [pending, setPending] = useState(false);
  const trigger = useRef<() => void>(() => undefined);
  // Le dernier envoi refusé portait-il un changement de profil de législation ?
  const sent = useRef<Values>({});
  const [refusedProfile, setRefusedProfile] = useState(false);
  const onFailure = useCallback(
    (f: ApiFailure) => {
      setFailure(f);
      setRefusedProfile('jurisdiction_id' in sent.current);
      if (f.code === 'CONFLICT_STATE') onConflict();
      if (isDefinitiveRefusal(f)) setAttempt((n) => n + 1);
    },
    [onConflict],
  );
  const onPending = useCallback((p: boolean) => {
    setPending(p);
    if (p) setFailure(null);
  }, []);

  const body = updateBody(initial, current, role);
  sent.current = body;
  const nothing = Object.keys(body).length === 0;

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    for (const key of Object.keys(body)) {
      const v = body[key];
      if (key === 'name' && (typeof v !== 'string' || v.length < 1 || v.length > 200))
        e[key] = t('invalid.name');
      if (
        (key === 'jurisdiction_id' || key === 'contract_id' || key === 'funds_holder_party_id') &&
        v !== null &&
        !(typeof v === 'string' && UUID_RE.test(v))
      )
        e[key] = t('invalid.uuid');
      if (
        (key === 'starts_at' || key === 'ends_at') &&
        v !== null &&
        !(typeof v === 'string' && DATE_RE.test(v))
      )
        e[key] = t('invalid.date');
      if (
        (key === 'deposit_cash_return_single_max' ||
          key === 'other_payment_proof_threshold' ||
          key === 'other_payment_supervisor_threshold' ||
          key === 'reversal_window_minutes' ||
          role === 'OPERATOR') &&
        typeof v !== 'number'
      )
        e[key] = t('invalid.int');
      if (key === 'activation_modes' && !(Array.isArray(v) && v.length > 0))
        e[key] = t('invalid.modes');
    }
    return e;
  }

  function onSubmit(ev: React.FormEvent): void {
    ev.preventDefault();
    trigger.current();
  }

  /** Contrôle local avant l'envoi ; faux : aucun appel. */
  function checkBeforeSend(): boolean {
    const e = validate();
    setLocal(e);
    return Object.keys(e).length === 0;
  }

  const apiError = (key: string): string | undefined => {
    const f = failure?.fieldErrors.find((x) => x.pointer.replace(/^\//, '') === key);
    if (f) return f.message;
    const v = failure?.violations.find((x) => x.field.replace(/^\//, '') === key);
    return v ? t('violation', { rule: v.rule, limit: String(v.limit ?? '') }) : undefined;
  };
  const hasFieldError =
    (failure?.fieldErrors.length ?? 0) > 0 || (failure?.violations.length ?? 0) > 0;
  // Deux rôles mêlés : le serveur le dit par une violation sans champ de cet écran. Un profil refusé
  // n'a ni champ ni violation (plafond sous les frais et la caution, ADR-441).
  const mixedRoles = failure?.violations.some((v) => v.rule === 'catalog.mixed_roles') ?? false;
  let banner: string | undefined;
  if (failure && failure.code !== 'CONFLICT_STATE' && (mixedRoles || !hasFieldError)) {
    if (failure.status === 403) banner = t('error.otherRole');
    else if (mixedRoles) banner = t('error.twoRoles');
    else if (failure.status === 422 && refusedProfile) banner = t('error.profileRefused');
    else banner = messageForFailure(failure, tc);
  }

  // Borne du prestataire, telle que l'API la résout ; montrée, jamais appliquée ici.
  const capHint = (capKey: string): string => {
    const max = valueOf(capKey);
    return typeof max === 'number'
      ? t('cap.value', { value: formatMoney(max, currency, locale) })
      : t('cap.none');
  };

  const items = TABS.map((x) => ({ key: x.key, label: t(`tab.${x.key}`) }));
  const def = TABS.find((x) => x.key === tab) ?? TABS[0]!;
  const mine = (f: FieldDef): boolean => f.organizer === (role === 'ORGANIZER');
  const editable = (f: FieldDef): boolean =>
    mine(f) && !locked && (f.key !== 'funds_holder' || status === 'DRAFT');

  return (
    <form noValidate autoComplete="off" onSubmit={onSubmit}>
      <Tabs items={items} current={tab} onSelect={onTab} label={t('tabs.label')} />
      <Card className="mt-4">
        <CardContent>
          <p className="mb-3 text-xs text-ink3">
            {role === 'OPERATOR'
              ? t('help.operator')
              : t(`help.${tab === 'general' || tab === 'money' ? 'editable' : tab}`)}
          </p>
          <div className="space-y-4">
            {def.fields.map((f) => (
              <FieldView
                key={f.key}
                def={f}
                editable={editable(f)}
                value={mine(f) ? current[f.key] : valueOf(f.key)}
                showReadonly={!mine(f)}
                choices={choices[f.key]}
                error={local[f.key] ?? apiError(f.key)}
                disabled={pending}
                hint={
                  f.key === 'funds_holder' && status !== 'DRAFT'
                    ? t('funds.draftOnly')
                    : f.cap
                      ? capHint(f.cap)
                      : undefined
                }
                onChange={(v) => setCurrent((c) => ({ ...c, [f.key]: v }))}
              />
            ))}
          </div>
        </CardContent>
      </Card>
      {banner ? (
        <Banner tone="danger" className="mt-3">
          {banner}
        </Banner>
      ) : null}
      <Sender
        key={attempt}
        send={(idempotencyKey) =>
          bffPost<Ok<'updateEvent'>>(
            'updateEvent',
            { operator_id: operatorId, event_id: eventId },
            updateBody(initial, current, role),
            { idempotencyKey },
          )
        }
        blocked={locked || nothing}
        nothing={nothing && !locked}
        validate={checkBeforeSend}
        trigger={trigger}
        onPending={onPending}
        onFailure={onFailure}
        onResult={onResult}
      />
    </form>
  );
}

/** Porte `useWrite` (donc la clé d'idempotence) : remonté après un refus définitif, jamais sinon. */
function Sender({
  send,
  blocked,
  nothing,
  validate,
  trigger,
  onPending,
  onFailure,
  onResult,
}: {
  send: (idempotencyKey: string) => Promise<Ok<'updateEvent'>>;
  blocked: boolean;
  nothing: boolean;
  validate: () => boolean;
  trigger: MutableRefObject<() => void>;
  onPending: (p: boolean) => void;
  onFailure: (f: ApiFailure) => void;
  onResult: (o: NonNullable<Outcome>) => void;
}) {
  const t = useT(M);
  const { state, submit, reauthenticate } = useWrite(send, {
    onSuccess: (r) =>
      onResult(
        'approval_request_id' in r
          ? { kind: 'pending', approvalId: String(r.approval_request_id) }
          : { kind: 'applied' },
      ),
  });
  const { pending, failure, needsReauth } = state;
  trigger.current = () => {
    if (pending || blocked) return;
    if (validate()) void submit();
  };
  useEffect(() => onPending(pending), [pending, onPending]);
  useEffect(() => {
    if (failure && !needsReauth) onFailure(failure);
  }, [failure, needsReauth, onFailure]);

  return (
    <>
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      <div className="mt-4 flex items-center justify-end gap-3">
        {nothing ? <span className="text-xs text-ink3">{t('nothing')}</span> : null}
        <Button type="submit" disabled={pending || blocked}>
          {pending ? t('saving') : t('save')}
        </Button>
      </div>
    </>
  );
}
