'use client';
// BO-05 : table des modèles de téléphone de la plateforme. Lecture : tout rôle admis par `listPhoneModels` ;
// ajout, modification et retrait : `PLATFORM_ADMIN` seul (`x-roles`). Fabricant et modèle sont des textes libres du
// chemin : l'écran refuse avant l'envoi ce que le relais refuse (WP06), sans jamais les mettre dans une URL à la main.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SidePanel } from '@/components/ui/side-panel';
import { NfcBadge } from '@/features/devices/nfc-badge';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { PHONE_MODELS_MESSAGES } from './messages';

type PhoneModel = components['schemas']['PhoneModel'];
const LEVELS = ['RECOMMENDED', 'TOLERATED'] as const;
const MAX = 100;

/** Même règle que le relais (`isSafeText`) : 1 à 100 caractères, ni `/ \ ? # %`, ni `..`, ni caractère de contrôle. */
export function isSafeName(raw: string): boolean {
  return (
    raw.length >= 1 &&
    raw.length <= MAX &&
    !/^\.+$/.test(raw) &&
    !raw.includes('..') &&
    !/[/\\?#%]/.test(raw) &&
    ![...raw].some((c) => {
      const n = c.charCodeAt(0);
      return n <= 0x1f || (n >= 0x7f && n <= 0x9f);
    })
  );
}

export function PhoneModelsScreen() {
  return (
    <RequireOperation op="listPhoneModels">
      <Models />
    </RequireOperation>
  );
}

function Models() {
  const t = useT(PHONE_MODELS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const qc = useQueryClient();
  const list = useCursorList<PhoneModel>('listPhoneModels', {});
  const [form, setForm] = useState<{ model: PhoneModel | null } | null>(null);
  const [removing, setRemoving] = useState<PhoneModel | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canWrite = can('upsertPhoneModel');
  const canRemove = can('deletePhoneModel');
  // Date seule (AAAA-MM-JJ) : rendue en UTC pour ne pas glisser d'un jour selon le fuseau.
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC' });
  const reload = (): void => {
    void qc.invalidateQueries({ queryKey: ['listPhoneModels'] });
  };
  return (
    <>
      <PageHeader
        title={t('title')}
        actions={
          canWrite ? (
            <Button
              onClick={() => {
                setNotice(null);
                setForm({ model: null });
              }}
            >
              {t('add')}
            </Button>
          ) : undefined
        }
      />
      {notice ? (
        <Banner tone="success" className="mb-4">
          {notice}
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<PhoneModel>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(m) => `${m.manufacturer}/${m.model}`}
          columns={[
            { key: 'manufacturer', header: t('manufacturer'), cell: (m) => m.manufacturer },
            { key: 'model', header: t('model'), cell: (m) => m.model },
            { key: 'level', header: t('level'), cell: (m) => <NfcBadge level={m.nfc_level} /> },
            { key: 'measured', header: t('measuredAt'), cell: (m) => day(m.measured_at) },
            ...(canWrite || canRemove
              ? [
                  {
                    key: 'actions',
                    header: t('col.actions'),
                    cell: (m: PhoneModel) => (
                      <span className="flex gap-2">
                        {canWrite ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={t('edit.aria', m)}
                            onClick={() => {
                              setNotice(null);
                              setForm({ model: m });
                            }}
                          >
                            {t('edit')}
                          </Button>
                        ) : null}
                        {canRemove ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={t('remove.aria', m)}
                            onClick={() => {
                              setNotice(null);
                              setRemoving(m);
                            }}
                          >
                            {t('remove')}
                          </Button>
                        ) : null}
                      </span>
                    ),
                  },
                ]
              : []),
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      <SidePanel
        title={t(form?.model ? 'form.title.edit' : 'form.title.add')}
        open={form !== null}
        onClose={() => setForm(null)}
      >
        {form ? (
          <ModelForm
            model={form.model}
            onCancel={() => setForm(null)}
            onDone={() => {
              setForm(null);
              setNotice(t('saved'));
              reload();
            }}
          />
        ) : null}
      </SidePanel>
      {removing ? (
        <WriteDialog<void>
          title={t('remove.title')}
          summary={t('remove.summary', removing)}
          destructive
          confirmLabel={t('remove.confirm')}
          run={async (idempotencyKey) => {
            try {
              await bffPost(
                'deletePhoneModel',
                { manufacturer: removing.manufacturer, model: removing.model },
                {},
                { idempotencyKey },
              );
            } catch (e) {
              // Déjà retiré par une autre personne : la liste est relue.
              if (e instanceof ApiFailure && e.status === 404) reload();
              throw e;
            }
          }}
          onDone={() => {
            setRemoving(null);
            setNotice(t('removed'));
            reload();
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

function ModelForm({
  model,
  onCancel,
  onDone,
}: {
  model: PhoneModel | null;
  onCancel: () => void;
  onDone: () => void;
}) {
  const t = useT(PHONE_MODELS_MESSAGES);
  const tc = useCommonT();
  const editing = model !== null;
  const [manufacturer, setManufacturer] = useState(model?.manufacturer ?? '');
  const [name, setName] = useState(model?.model ?? '');
  const [level, setLevel] = useState<string | null>(model?.nfc_level ?? null);
  const [measuredAt, setMeasuredAt] = useState<string | null>(model?.measured_at ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const bodyRef = useRef<{ m: string; n: string; level: string; at: string } | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey) => {
      const b = bodyRef.current!;
      await bffPost(
        'upsertPhoneModel',
        { manufacturer: b.m, model: b.n },
        { nfc_level: b.level, measured_at: b.at },
        { idempotencyKey },
      );
    },
    { onSuccess: () => doneRef.current() },
  );
  const { pending, failure, needsReauth } = state;
  const onSubmit = (): void => {
    if (pending) return;
    // Une clé existante part telle que l'API la rend (jamais rognée) ; seule une saisie neuve est rognée.
    const m = editing ? manufacturer : manufacturer.trim();
    const n = editing ? name : name.trim();
    const e: Record<string, string> = {};
    if (!isSafeName(m)) e.manufacturer = t('error.name');
    if (!isSafeName(n)) e.model = t('error.name');
    if (!level) e.level = t('error.required');
    if (!measuredAt) e.measuredAt = t('error.required');
    setErrors(e);
    if (Object.keys(e).length > 0 || !level || !measuredAt) return;
    bodyRef.current = { m, n, level, at: measuredAt };
    void submit();
  };
  const text = (id: string, label: string, v: string, set: (s: string) => void, key: string) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={v}
        maxLength={MAX}
        disabled={pending || editing}
        aria-invalid={errors[key] ? true : undefined}
        onChange={(e) => set(e.target.value)}
      />
      {errors[key] ? (
        <div role="alert" className="mt-1 text-xs text-red">
          {errors[key]}
        </div>
      ) : null}
    </div>
  );
  return (
    <form
      autoComplete="off"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <p className="mb-3 text-xs text-ink3">{t('form.nameHelp')}</p>
      <div className="space-y-4">
        {text('pm-manufacturer', t('manufacturer'), manufacturer, setManufacturer, 'manufacturer')}
        {text('pm-model', t('model'), name, setName, 'model')}
        <div>
          <Combobox
            id="pm-level"
            label={t('field.level')}
            options={LEVELS.map((v) => ({ value: v, label: t(`level.${v}`) }))}
            value={level}
            onChange={setLevel}
            emptyText={t('empty')}
            disabled={pending}
            searchable={false}
            required
          />
          {errors.level ? (
            <div role="alert" className="mt-1 text-xs text-red">
              {errors.level}
            </div>
          ) : null}
        </div>
        <DateField
          id="pm-measured-at"
          label={t('field.measuredAt')}
          value={measuredAt}
          onChange={setMeasuredAt}
          error={errors.measuredAt ?? null}
          disabled={pending}
          required
        />
      </div>
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {failure && !needsReauth ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {t('form.cancel')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc('write.sending') : t('form.save')}
        </Button>
      </div>
    </form>
  );
}
