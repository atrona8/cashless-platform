'use client';
// Un niveau de la politique hors ligne (événement ou terminal) : valeurs relues de l'API, puis formulaire. Écriture
// par `useWrite` (clé d'idempotence stable, réauthentification). Après une écriture, l'écran RELIT le niveau et
// n'affiche que la valeur lue, jamais la saisie. Réglage de sécurité financière : aucune garde retirée. À faire
// relire par une personne.
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { KeyValueList } from '@/components/ui/key-value';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { isDefinitiveRefusal } from '@/lib/api/refusal';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT, type TFunction } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { OFFLINE_POLICY_MESSAGES } from './messages';

export type PolicyView = components['schemas']['OfflinePolicyLevelView'];
type Level = components['schemas']['OfflinePolicyLevel'];
export type LevelKind = 'event' | 'device' | 'organizer' | 'operator';

const OPS = {
  event: { get: 'getEventOfflinePolicy', set: 'setEventOfflinePolicy', param: 'event_id' },
  device: { get: 'getDeviceOfflinePolicy', set: 'setDeviceOfflinePolicy', param: 'device_id' },
  organizer: {
    get: 'getOrganizerOfflinePolicy',
    set: 'setOrganizerOfflinePolicy',
    param: 'organizer_id',
  },
  operator: { get: 'getOfflineCeiling', set: 'setOfflineCeiling', param: 'operator_id' },
} as const;

const AMOUNTS = ['max_per_sale', 'max_per_media_per_device', 'max_total_per_device'] as const;
const NUMBERS = [...AMOUNTS, 'max_snapshot_age_seconds'] as const;
type NumField = (typeof NUMBERS)[number];
type Field = 'offline_enabled' | NumField;
const MAX_AGE = 86400;

interface Form {
  enabled: '' | 'true' | 'false';
  nums: Record<NumField, string>;
}

const str = (v: number | null | undefined): string =>
  v === null || v === undefined ? '' : String(v);

function toForm(p: Level): Form {
  return {
    enabled: p.offline_enabled === true ? 'true' : p.offline_enabled === false ? 'false' : '',
    nums: {
      max_per_sale: str(p.max_per_sale),
      max_per_media_per_device: str(p.max_per_media_per_device),
      max_total_per_device: str(p.max_total_per_device),
      max_snapshot_age_seconds: str(p.max_snapshot_age_seconds),
    },
  };
}

/** Le niveau pose-t-il au moins une valeur ? (lu dans la réponse de l'API, sans comparaison locale) */
export function setsAnyValue(view: PolicyView): boolean {
  return view.version > 0 && Object.values(view.policy).some((v) => v !== null && v !== undefined);
}

export function useLevel(kind: LevelKind, id: string) {
  const op = OPS[kind];
  return useQuery({
    queryKey: ['offline-policy', kind, id],
    // Valeur gardée jusqu'à l'écriture : un rechargement en tâche de fond ne doit pas écraser une saisie.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: () => bffGet<PolicyView>(op.get, { [op.param]: id }),
  });
}

function useFormatters(t: TFunction, currency: string | undefined) {
  const none = t('none');
  const amount = (v: number | null | undefined): ReactNode =>
    v === null || v === undefined ? (
      t('read.inherited')
    ) : currency ? (
      <Money minor={v} currency={currency} />
    ) : (
      v
    );
  const bool = (v: boolean | null | undefined): ReactNode =>
    v === null || v === undefined ? t('read.inherited') : v ? t('yes') : t('no');
  const num = (v: number | null | undefined): ReactNode =>
    v === null || v === undefined ? t('read.inherited') : v;
  return { none, amount, bool, num };
}

function Values({
  level,
  currency,
  t,
}: {
  level: Omit<Level, 'cash_topup_offline'>;
  currency: string | undefined;
  t: TFunction;
}) {
  const f = useFormatters(t, currency);
  return (
    <KeyValueList
      items={[
        { label: t('field.offline_enabled'), value: f.bool(level.offline_enabled) },
        { label: t('field.max_per_sale'), value: f.amount(level.max_per_sale) },
        {
          label: t('field.max_per_media_per_device'),
          value: f.amount(level.max_per_media_per_device),
        },
        { label: t('field.max_total_per_device'), value: f.amount(level.max_total_per_device) },
        {
          label: t('field.max_snapshot_age_seconds'),
          value: f.num(level.max_snapshot_age_seconds),
        },
        { label: t('field.cash_topup_offline'), value: t('cash.never') },
      ]}
    />
  );
}

export function LevelPanel({
  kind,
  id,
  currency,
  canWrite,
}: {
  kind: LevelKind;
  id: string;
  currency?: string;
  canWrite: boolean;
}) {
  const t = useT(OFFLINE_POLICY_MESSAGES);
  const tc = useCommonT();
  const q = useLevel(kind, id);
  const [generation, setGeneration] = useState(0);
  const [saved, setSaved] = useState(false);
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const view = q.data;
  const cur = currency ?? view.risk?.currency;
  const reload = async (): Promise<void> => {
    await q.refetch();
    setGeneration((n) => n + 1);
  };
  return (
    <div className="grid gap-4">
      {kind === 'device' ? (
        <p>
          <Badge tone={setsAnyValue(view) ? 'warn' : 'neutral'}>
            {setsAnyValue(view) ? t('device.overrides') : t('device.inherits')}
          </Badge>
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>{t('read.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Values level={view.policy} currency={cur} t={t} />
          <p className="mt-3 text-xs text-ink3">
            {t('read.version')} {view.version}
            {' · '}
            {view.updated_at ? (
              <>
                {t('read.updatedAt')} <DateTime iso={view.updated_at} />
              </>
            ) : (
              t('read.never')
            )}
          </p>
        </CardContent>
      </Card>
      {kind === 'device' && view.effective ? (
        <Card>
          <CardHeader>
            <CardTitle>{t('effective.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Values level={view.effective} currency={cur} t={t} />
            {view.effective.capped ? (
              <p className="mt-3 text-xs text-ink2">{t('effective.capped')}</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      {saved ? <Banner tone="success">{t('saved')}</Banner> : null}
      {canWrite ? (
        <Editor
          key={`${kind}-${id}-${generation}`}
          kind={kind}
          id={id}
          view={view}
          onReload={reload}
          onSaved={async () => {
            await reload();
            setSaved(true);
          }}
          onEdit={() => setSaved(false)}
        />
      ) : null}
    </div>
  );
}

interface EditorProps {
  kind: LevelKind;
  id: string;
  view: PolicyView;
  onReload: () => Promise<void>;
  onSaved: () => Promise<void>;
  onEdit: () => void;
}

/** Porte la saisie et le dernier refus ; `EditorForm` (donc la clé d'idempotence) est remonté après un refus 4xx. */
function Editor(props: EditorProps) {
  const [form, setForm] = useState<Form>(() => toForm(props.view.policy));
  const [local, setLocal] = useState<Partial<Record<Field, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const [kept, setKept] = useState<ApiFailure | null>(null);
  return (
    <EditorForm
      key={attempt}
      {...props}
      form={form}
      setForm={setForm}
      local={local}
      setLocal={setLocal}
      kept={kept}
      onRefusal={(f) => {
        setKept(f);
        setAttempt((n) => n + 1);
      }}
    />
  );
}

function EditorForm({
  kind,
  id,
  view,
  onReload,
  onSaved,
  onEdit,
  form,
  setForm,
  local,
  setLocal,
  kept,
  onRefusal,
}: EditorProps & {
  form: Form;
  setForm: React.Dispatch<React.SetStateAction<Form>>;
  local: Partial<Record<Field, string>>;
  setLocal: React.Dispatch<React.SetStateAction<Partial<Record<Field, string>>>>;
  kept: ApiFailure | null;
  onRefusal: (f: ApiFailure) => void;
}) {
  const t = useT(OFFLINE_POLICY_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const uid = useId();
  const qc = useQueryClient();
  const op = OPS[kind];
  const formRef = useRef(form);
  formRef.current = form;
  const versionRef = useRef(view.version);
  versionRef.current = view.version;
  const [created, setCreated] = useState<string | null>(null);
  // Effacement (organisateur, prestataire) : corps avec la seule `version` ; le drapeau survit à une reprise.
  const clearRef = useRef(false);
  const canClear = (kind === 'organizer' || kind === 'operator') && setsAnyValue(view);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string) => {
      const f = formRef.current;
      const body: Record<string, unknown> = {};
      if (versionRef.current > 0) body.version = versionRef.current;
      if (clearRef.current) {
        return bffPost<PolicyView | { approval_request_id: string }>(
          op.set,
          { [op.param]: id },
          body,
          { idempotencyKey },
        );
      }
      if (f.enabled) body.offline_enabled = f.enabled === 'true';
      for (const k of NUMBERS) if (f.nums[k] !== '') body[k] = Number(f.nums[k]);
      return bffPost<PolicyView | { approval_request_id: string }>(
        op.set,
        { [op.param]: id },
        body,
        { idempotencyKey },
      );
    },
    {
      onSuccess: (result) => {
        clearRef.current = false;
        void qc.invalidateQueries({ queryKey: ['offline-policy', 'event'] });
        if (result && 'approval_request_id' in result) {
          // Réponse 202 défensive : rien n'est présenté comme appliqué.
          setCreated(result.approval_request_id);
          return;
        }
        void onSaved();
      },
    },
  );
  const { pending, needsReauth } = state;
  const failure = state.failure ?? (pending ? null : kept);
  useEffect(() => {
    if (state.failure && isDefinitiveRefusal(state.failure)) onRefusal(state.failure);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule remontée par refus
  }, [state.failure]);

  const set = (patch: Partial<Form>): void => {
    clearRef.current = false;
    onEdit();
    setForm((f) => ({ ...f, ...patch }));
  };
  const setNum = (k: NumField, v: string): void => {
    setLocal((l) => ({ ...l, [k]: undefined }));
    set({ nums: { ...formRef.current.nums, [k]: v } });
  };

  const validate = (): boolean => {
    const errs: Partial<Record<Field, string>> = {};
    for (const k of NUMBERS) {
      const v = form.nums[k].trim();
      if (v === '') continue;
      if (!/^\d{1,15}$/.test(v)) errs[k] = t('error.number');
      else if (k === 'max_snapshot_age_seconds' && Number(v) > MAX_AGE) errs[k] = t('error.age');
    }
    setLocal(errs);
    return Object.keys(errs).length === 0;
  };

  const apiFields = new Set<string>();
  if (failure && failure.status !== 409) {
    for (const e of failure.fieldErrors) apiFields.add(e.pointer.replace(/^\//, ''));
    for (const v of failure.violations) apiFields.add(v.field.replace(/^\//, ''));
  }
  const fieldError = (k: Field): string | undefined =>
    local[k] ?? (apiFields.has(k) ? t('error.rejected') : undefined);
  const known = new Set<string>(['offline_enabled', ...NUMBERS]);
  const conflict = failure !== null && failure.status === 409;
  const showBanner =
    failure !== null && !needsReauth && !conflict && ![...apiFields].some((f) => known.has(f));

  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    clearRef.current = false;
    if (pending || !validate()) return;
    void submit();
  };
  const onClear = (): void => {
    if (pending) return;
    clearRef.current = true;
    void submit();
  };
  const err = (k: Field) => {
    const text = fieldError(k);
    return (
      <div
        id={`${uid}-${k}-err`}
        role={text ? 'alert' : undefined}
        className="min-h-4 text-xs text-red"
      >
        {text ?? ''}
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(`${kind}.title`)}</CardTitle>
        <p className="text-xs text-ink3">{t(`${kind}.help`)}</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} autoComplete="off" className="grid gap-2">
          <Combobox
            id={`${uid}-enabled`}
            label={t('field.offline_enabled')}
            options={[
              { value: '', label: t('option.inherit') },
              { value: 'true', label: t('option.yes') },
              { value: 'false', label: t('option.no') },
            ]}
            value={form.enabled}
            onChange={(v) => set({ enabled: (v ?? '') as Form['enabled'] })}
            disabled={pending}
            emptyText={t('combo.empty')}
          />
          {NUMBERS.map((k) => (
            <div key={k}>
              <Label htmlFor={`${uid}-${k}`}>{t(`field.${k}`)}</Label>
              <Input
                id={`${uid}-${k}`}
                inputMode="numeric"
                value={form.nums[k]}
                disabled={pending}
                aria-invalid={Boolean(fieldError(k))}
                aria-describedby={`${uid}-${k}-err`}
                onChange={(e) => setNum(k, e.target.value)}
              />
              {err(k)}
            </div>
          ))}
          <p className="text-xs text-ink3">
            {t('field.cash_topup_offline')} : {t('cash.never')}
          </p>
          {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
          {conflict ? (
            <Banner tone="warn">
              <div className="flex items-center justify-between gap-3">
                <span>{t('error.conflict')}</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => void onReload()}>
                  {t('error.reload')}
                </Button>
              </div>
            </Banner>
          ) : null}
          {showBanner ? <Banner tone="danger">{messageForFailure(failure, tc)}</Banner> : null}
          {created ? (
            <Banner tone="gold">
              {t('request.created')}{' '}
              <Link className="underline" href={`/${locale}/approvals/${created}`}>
                {t('request.open')}
              </Link>
            </Banner>
          ) : null}
          <div className="flex justify-end gap-2">
            {canClear ? (
              <Button type="button" variant="secondary" disabled={pending} onClick={onClear}>
                {t('clear')}
              </Button>
            ) : null}
            <Button type="submit" disabled={pending}>
              {pending ? tc('write.sending') : t('save')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
