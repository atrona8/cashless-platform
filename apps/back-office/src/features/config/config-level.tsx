'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { NotFound } from '@/components/not-found';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, type ConfigViolation } from '@/lib/api/bff-client';
import type { CursorPage, Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { diffSettings, isEmptyDiff } from './diff';
import { DiffPreview } from './diff-preview';
import { LEVEL_ORDER, LEVELS, levelParams, type Level } from './levels';
import { CONFIG_MESSAGES } from './messages';
import {
  bodySize,
  buildSettings,
  MAX_BODY_BYTES,
  rebaseRows,
  rowsFromSettings,
  validateRows,
} from './rows';
import { SettingsTable, type Inherited } from './settings-table';
import { classifyFailure, publishVersion, type ConfigVersion } from './use-publish';

type Notice = { kind: 'published'; version: number } | { kind: 'conflict' } | { kind: 'forbidden' };

export function ConfigLevel({ level, organizerId }: { level: Level; organizerId?: string }) {
  return (
    <RequireOperation op={LEVELS[level].read}>
      <Inner level={level} organizerId={organizerId} />
    </RequireOperation>
  );
}

function Inner({ level, organizerId }: { level: Level; organizerId?: string }) {
  const t = useT(CONFIG_MESSAGES);
  const { operatorId } = useStaff();
  // Personne de la plateforme (sans prestataire) : ni niveau prestataire ni organisateur.
  if (level !== 'platform' && operatorId === '') return <NotFound />;
  return (
    <>
      <PageHeader title={t(`level.${level}`)} />
      {level === 'organizer' ? (
        <OrganizerPicker operatorId={operatorId} organizerId={organizerId} />
      ) : null}
      {level !== 'organizer' || organizerId ? (
        <Loader
          key={`${level}/${organizerId ?? ''}`}
          level={level}
          params={levelParams(level, operatorId, organizerId)}
        />
      ) : null}
    </>
  );
}

function OrganizerPicker({
  operatorId,
  organizerId,
}: {
  operatorId: string;
  organizerId?: string;
}) {
  const t = useT(CONFIG_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const q = useQuery({
    queryKey: ['listOrganizers', operatorId],
    queryFn: () => bffGet<Ok<'listOrganizers'>>('listOrganizers', { operator_id: operatorId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <div className="mb-4">
      <Label htmlFor="organizer-select">{t('organizer.label')}</Label>
      <select
        id="organizer-select"
        className="mt-1 block h-9 w-full max-w-md rounded-r border border-line2 bg-surface px-2 text-sm"
        value={organizerId ?? ''}
        onChange={(e) => {
          if (e.target.value) router.push(`/${locale}/config/organizer/${e.target.value}`);
        }}
      >
        <option value="">{t('organizer.choose')}</option>
        {q.data.data.map((o) => (
          <option key={o.organizer_id} value={o.organizer_id}>
            {o.legal_name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Loader({ level, params }: { level: Level; params: Record<string, string> }) {
  const tc = useCommonT();
  const queryKey = ['configVersions', level, params.operator_id ?? '', params.organizer_id ?? ''];
  const q = useQuery({
    queryKey,
    // Première page seulement : la plus récente version est la première.
    queryFn: () => bffGet<CursorPage<ConfigVersion>>(LEVELS[level].read, params),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  return <Editor level={level} params={params} queryKey={queryKey} base={q.data.data[0]} />;
}

/**
 * Versions en vigueur des niveaux supérieurs (lectures déjà faites par l'écran quand le rôle les permet) : sert à
 * afficher la valeur héritée. Un refus ou une erreur de lecture ne bloque rien : la valeur héritée est omise.
 */
function useInherited(level: Level, operatorId: string): { map: Inherited; failed: boolean } {
  const staff = useStaff();
  const above = LEVEL_ORDER.slice(0, LEVEL_ORDER.indexOf(level));
  const reads = above.map((lvl) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- `level` est fixe pour un écran (clé du Loader)
    useQuery({
      queryKey: ['configVersions', lvl, lvl === 'platform' ? '' : operatorId, ''],
      queryFn: () =>
        bffGet<CursorPage<ConfigVersion>>(LEVELS[lvl].read, levelParams(lvl, operatorId)),
      enabled: staff.can(LEVELS[lvl].read) && (lvl === 'platform' || operatorId !== ''),
      retry: false,
    }),
  );
  const failed = reads.some((r) => r.isError);
  const out = new Map<string, { value: unknown; level: Level }>();
  // Du plus général au plus proche : le plus proche l'emporte.
  above.forEach((lvl, i) => {
    for (const [k, v] of Object.entries(reads[i]?.data?.data[0]?.settings ?? {})) {
      out.set(k, { value: v, level: lvl });
    }
  });
  return { map: out, failed };
}

function Editor({
  level,
  params,
  queryKey,
  base,
}: {
  level: Level;
  params: Record<string, string>;
  queryKey: unknown[];
  base: ConfigVersion | undefined;
}) {
  const t = useT(CONFIG_MESSAGES);
  const queryClient = useQueryClient();
  const staff = useStaff();
  const canWrite = staff.can(LEVELS[level].write);
  const baseSettings = base?.settings ?? {};
  const { map: inherited, failed: inheritedUnknown } = useInherited(level, staff.operatorId);
  const [rows, setRows] = useState(() => rowsFromSettings(baseSettings));
  const [dialog, setDialog] = useState<number | null>(null);
  const [violations, setViolations] = useState<ConfigViolation[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const seq = useRef(0);
  const tableRef = useRef<HTMLDivElement>(null);
  // Version sur laquelle la table est fondée ; une version plus récente reprend les modifications.
  const based = useRef(base);

  useEffect(() => {
    if (base?.config_version_id === based.current?.config_version_id) return;
    const old = based.current?.settings ?? {};
    based.current = base;
    setRows((rs) => rebaseRows(rs, old, base?.settings ?? {}));
  }, [base]);

  const errors = validateRows(rows);
  const edited = buildSettings(rows);
  const diff = edited ? diffSettings(baseSettings, edited) : null;
  const tooBig = edited !== null && bodySize(edited) > MAX_BODY_BYTES;
  const nothing = diff !== null && isEmptyDiff(diff);
  const canPublish = canWrite && edited !== null && !nothing && !tooBig;

  // Premier réglage refusé : focus sur son champ.
  useEffect(() => {
    if (violations.length === 0) return;
    tableRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [violations]);

  const keys = new Set(rows.filter((r) => !r.removed).map((r) => r.key));
  const unmatched = violations.filter((v) => !keys.has(v.field));

  function handleFailure(f: unknown): void {
    const kind = classifyFailure(f, level);
    if (kind === 'violations') {
      setViolations((f as ApiFailure).violations);
      setDialog(null);
    } else if (kind === 'conflict') {
      setNotice({ kind: 'conflict' });
      setDialog(null);
      void queryClient.invalidateQueries({ queryKey });
    } else if (kind === 'forbidden') {
      setNotice({ kind: 'forbidden' });
      setDialog(null);
      staff.onForbidden();
    }
  }

  function done(result: ConfigVersion): void {
    based.current = result;
    queryClient.setQueryData<CursorPage<ConfigVersion>>(queryKey, (old) => ({
      has_more: old?.has_more ?? false,
      ...old,
      data: [result, ...(old?.data ?? [])],
    }));
    setRows(rowsFromSettings(result.settings));
    setViolations([]);
    setDialog(null);
    setNotice({ kind: 'published', version: result.version });
  }

  function openDialog(): void {
    setViolations([]);
    setNotice(null);
    seq.current += 1;
    setDialog(seq.current);
  }

  return (
    <>
      <p className="mb-3 text-sm text-ink2">
        {base ? (
          <>
            {t('current', { version: base.version })} · <DateTime iso={base.valid_from} />
          </>
        ) : (
          t('current.none')
        )}
      </p>
      {notice?.kind === 'published' ? (
        <Banner tone="info" className="mb-3">
          {t('notice.published', { version: notice.version })}
        </Banner>
      ) : null}
      {notice?.kind === 'conflict' ? (
        <Banner tone="warn" className="mb-3">
          {t('notice.conflict')}
        </Banner>
      ) : null}
      {notice?.kind === 'forbidden' ? (
        <Banner tone="danger" className="mb-3">
          {t('notice.forbidden')}
        </Banner>
      ) : null}
      {unmatched.length > 0 ? (
        <Banner tone="danger" className="mb-3">
          <p>{t('violation.unmatched')}</p>
          <ul className="list-disc pl-5">
            {unmatched.map((v, i) => (
              <li key={i}>
                <code>{v.field}</code> :{' '}
                {t('violation', {
                  rule: v.rule,
                  requested: JSON.stringify(v.requested) ?? '—',
                  limit: JSON.stringify(v.limit) ?? '—',
                  source: v.source,
                })}
              </li>
            ))}
          </ul>
        </Banner>
      ) : null}
      {!canWrite ? (
        <Banner tone="info" className="mb-3">
          {t('readonly')}
        </Banner>
      ) : null}
      <div ref={tableRef}>
        <SettingsTable
          level={level}
          inherited={inherited}
          inheritedUnknown={inheritedUnknown}
          rows={rows}
          onChange={setRows}
          readOnly={!canWrite}
          errors={errors}
          violations={violations}
        />
      </div>
      {tooBig ? (
        <p role="alert" className="mt-3 text-sm text-red">
          {t('error.tooBig')}
        </p>
      ) : null}
      {canWrite ? (
        <div className="mt-4 flex items-center gap-3">
          <Button disabled={!canPublish} onClick={openDialog}>
            {t('action.publish')}
          </Button>
          {nothing ? <span className="text-sm text-ink2">{t('nothing')}</span> : null}
        </div>
      ) : null}
      {dialog !== null && edited !== null && diff !== null ? (
        <WriteDialog<ConfigVersion>
          key={dialog}
          title={t('dialog.title')}
          summary={<DiffPreview diff={diff} />}
          confirmLabel={t('action.publish')}
          run={async (key) => {
            try {
              return await publishVersion(level, params, edited, key);
            } catch (err) {
              handleFailure(err);
              throw err;
            }
          }}
          onDone={done}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
