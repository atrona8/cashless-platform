'use client';
// Choix du mode de l'app festivalier (OPE-06) : réglage `customer_app_mode` du niveau prestataire. L'envoi est
// toujours le contenu complet du niveau (toutes les clés existantes reprises) ; le mode n'est pas appliqué avant
// la mission H, et l'écran le dit. L'API refuse seule les modes interdits en production.
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { NotFound } from '@/components/not-found';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bffGet, type ApiFailure as Failure } from '@/lib/api/bff-client';
import { isDefinitiveRefusal } from '@/lib/api/refusal';
import type { CursorPage } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { publishVersion, type ConfigVersion } from '@/features/config/use-publish';
import { APP_MODE_MESSAGES as M } from './messages';

export const APP_MODES = ['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'] as const;
export type AppMode = (typeof APP_MODES)[number];
export const APP_MODE_KEY = 'customer_app_mode';
const PRODUCTION_RULE = 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION';

const isMode = (v: unknown): v is AppMode => (APP_MODES as readonly unknown[]).includes(v);

export function AppModeScreen() {
  return (
    <RequireOperation op="listOperatorConfigVersions">
      <Inner />
    </RequireOperation>
  );
}

function Inner() {
  const { operatorId } = useStaff();
  // Personne de la plateforme (sans prestataire) : pas de niveau prestataire.
  if (operatorId === '') return <NotFound />;
  return <Loader operatorId={operatorId} />;
}

function Loader({ operatorId }: { operatorId: string }) {
  const t = useT(M);
  const tc = useCommonT();
  // Hors de l'éditeur : il est remonté au rechargement des versions, l'avis doit survivre.
  const [conflict, setConflict] = useState(false);
  const [published, setPublished] = useState<number | null>(null);
  const queryKey = ['configVersions', 'operator', operatorId, ''];
  const q = useQuery({
    queryKey,
    // Première page seulement : la plus récente version est la première.
    queryFn: () =>
      bffGet<CursorPage<ConfigVersion>>('listOperatorConfigVersions', { operator_id: operatorId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('intro')} />
      <Editor
        key={q.data.data[0]?.config_version_id ?? 'none'}
        operatorId={operatorId}
        queryKey={queryKey}
        base={q.data.data[0]}
        conflict={conflict}
        setConflict={setConflict}
        published={published}
        setPublished={setPublished}
      />
    </>
  );
}

function Editor({
  operatorId,
  queryKey,
  base,
  conflict,
  setConflict,
  published,
  setPublished,
}: {
  operatorId: string;
  queryKey: unknown[];
  base: ConfigVersion | undefined;
  conflict: boolean;
  setConflict: (c: boolean) => void;
  published: number | null;
  setPublished: (v: number | null) => void;
}) {
  const t = useT(M);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const staff = useStaff();
  const canWrite = staff.can('createOperatorConfigVersion');
  const settings = (base?.settings ?? {}) as Record<string, unknown>;
  const saved: AppMode = isMode(settings[APP_MODE_KEY]) ? settings[APP_MODE_KEY] : 'NONE';
  const [choice, setChoice] = useState<AppMode>(saved);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const trigger = useRef<() => void>(() => undefined);
  const nothing = choice === saved;

  const onFailure = useCallback(
    (f: Failure) => {
      setFailure(f);
      if (f.status === 409 && f.code === 'CONFLICT_STATE') {
        setConflict(true);
        void qc.invalidateQueries({ queryKey });
      }
      if (f.status === 403) staff.onForbidden();
      // Un refus définitif est rejoué par l'API sous sa clé : l'essai suivant repart d'une clé neuve.
      if (isDefinitiveRefusal(f)) setAttempt((n) => n + 1);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `staff` change à chaque rendu du profil
    [qc, setConflict],
  );
  const onPending = useCallback((p: boolean) => {
    setPending(p);
    if (p) setFailure(null);
  }, []);
  const onDone = useCallback(
    (result: ConfigVersion) => {
      qc.setQueryData<CursorPage<ConfigVersion>>(queryKey, (old) => ({
        has_more: old?.has_more ?? false,
        ...old,
        data: [result, ...(old?.data ?? [])],
      }));
      setPublished(result.version);
      setConflict(false);
      setFailure(null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `queryKey` est recréée à chaque rendu
    [qc, setPublished, setConflict],
  );

  const productionRefusal =
    failure?.status === 422 &&
    failure.violations.some((v) => v.rule === PRODUCTION_RULE || v.field.endsWith(APP_MODE_KEY));
  const otherViolation =
    failure?.status === 422 && !productionRefusal ? failure.violations[0] : undefined;
  let banner: string | undefined;
  if (failure && !productionRefusal && !otherViolation && !conflict) {
    banner = failure.status === 403 ? t('forbidden') : messageForFailure(failure, tc);
  }
  const fieldError = productionRefusal
    ? t('error.production')
    : otherViolation
      ? t('error.violation', { rule: otherViolation.rule })
      : undefined;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        trigger.current();
      }}
    >
      <Banner tone="info" className="mb-4">
        {t('noEffect')}
      </Banner>
      {published !== null ? (
        <Banner tone="success" className="mb-4">
          {t('saved', { version: published })}
        </Banner>
      ) : null}
      {conflict ? (
        <Banner tone="warn" className="mb-4">
          {t('conflict')}
        </Banner>
      ) : null}
      {!canWrite ? (
        <Banner tone="info" className="mb-4">
          {t('readonly')}
        </Banner>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>{t('mode.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-xs text-ink3">
            {base
              ? t('current', { mode: t(`mode.${saved}`), version: base.version })
              : t('current.none')}
          </p>
          <fieldset>
            <legend className="sr-only">{t('mode.legend')}</legend>
            <div className="space-y-2">
              {APP_MODES.map((m) => (
                <label
                  key={m}
                  className={`flex cursor-pointer items-start gap-3 rounded-r border p-3 ${
                    choice === m ? 'border-ink' : 'border-line2'
                  }`}
                >
                  <input
                    type="radio"
                    name="customer-app-mode"
                    value={m}
                    checked={choice === m}
                    disabled={!canWrite || pending}
                    onChange={() => {
                      setChoice(m);
                      setConflict(false);
                      setPublished(null);
                    }}
                    className="mt-1"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{t(`mode.${m}`)}</span>
                    <span className="block text-xs text-ink3">{t(`mode.${m}.hint`)}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div role={fieldError ? 'alert' : undefined} className="mt-2 text-xs text-red">
            {fieldError ?? ''}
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
          // Contenu complet du niveau : toutes les clés existantes, seul le mode change.
          publishVersion(
            'operator',
            { operator_id: operatorId },
            { ...settings, [APP_MODE_KEY]: choice },
            idempotencyKey,
          )
        }
        blocked={!canWrite || nothing}
        nothing={nothing && canWrite}
        trigger={trigger}
        onPending={onPending}
        onFailure={onFailure}
        onDone={onDone}
      />
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>{t('psp.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Link className="text-sm underline" href={`/${locale}/psp`}>
            {t('psp.link')}
          </Link>
        </CardContent>
      </Card>
    </form>
  );
}

/** Porte `useWrite` (donc la clé d'idempotence) : remonté après un refus définitif, jamais sinon. */
function Sender({
  send,
  blocked,
  nothing,
  trigger,
  onPending,
  onFailure,
  onDone,
}: {
  send: (idempotencyKey: string) => Promise<ConfigVersion>;
  blocked: boolean;
  nothing: boolean;
  trigger: MutableRefObject<() => void>;
  onPending: (p: boolean) => void;
  onFailure: (f: Failure) => void;
  onDone: (r: ConfigVersion) => void;
}) {
  const t = useT(M);
  const { state, submit, reauthenticate } = useWrite(send, { onSuccess: onDone });
  const { pending, failure, needsReauth } = state;
  trigger.current = () => {
    if (!pending && !blocked) void submit();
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
