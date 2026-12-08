'use client';
// Fenêtre d'ajout d'un jour fermé : selon la nature, un jour de semaine, un mois-jour ou une date. Un seul des
// trois champs part dans le corps. 409 : « Ce jour est déjà fermé. ».
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { parseIsoDate } from '@/features/kyc/kyc-form';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { addClosedDay, type ClosedDay, type ClosedDayCreate } from './closed-days-write';
import { CLOSED_DAYS_MESSAGES } from './messages';

const KINDS = ['WEEKLY', 'FIXED', 'DATED'] as const;
type Kind = (typeof KINDS)[number];
const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
type Key = 'weekday' | 'monthDay' | 'onDate' | 'label';
const POINTERS: Record<string, Key> = {
  '/weekday': 'weekday',
  '/month_day': 'monthDay',
  '/on_date': 'onDate',
  '/label': 'label',
};

/** Mois-jour valable : le 29 février est admis, le 31 avril non. */
export function isMonthDay(v: string): boolean {
  if (!MONTH_DAY.test(v)) return false;
  return parseIsoDate(`2024-${v}`) !== undefined;
}

export interface AddValues {
  kind: Kind;
  weekday: string;
  monthDay: string;
  onDate: string;
  label: string;
}

export function buildBody(country: string, v: AddValues): ClosedDayCreate {
  const body: ClosedDayCreate = { country_code: country, kind: v.kind, label: v.label.trim() };
  if (v.kind === 'WEEKLY') body.weekday = Number(v.weekday);
  else if (v.kind === 'FIXED') body.month_day = v.monthDay;
  else body.on_date = v.onDate;
  return body;
}

export function AddDialog({
  country,
  onClose,
  onDone,
  onConflict,
}: {
  country: string;
  onClose: () => void;
  onDone: (d: ClosedDay) => void;
  onConflict?: () => void;
}) {
  const t = useT(CLOSED_DAYS_MESSAGES);
  const tc = useCommonT();
  const [values, setValues] = useState<AddValues>({
    kind: 'DATED',
    weekday: '',
    monthDay: '',
    onDate: '',
    label: '',
  });
  const [local, setLocal] = useState<Partial<Record<Key, string>>>({});
  const ref = useRef(values);
  ref.current = values;
  const { state, submit, reauthenticate } = useWrite(
    (key) => addClosedDay(buildBody(country, ref.current), key),
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;
  const duplicate = failure?.status === 409;
  useEffect(() => {
    if (duplicate) onConflict?.();
  }, [duplicate, onConflict]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const set = (patch: Partial<AddValues>) => setValues((v) => ({ ...v, ...patch }));

  function validate(): Partial<Record<Key, string>> {
    const e: Partial<Record<Key, string>> = {};
    if (values.kind === 'WEEKLY' && !WEEKDAYS.some((d) => String(d) === values.weekday)) {
      e.weekday = t('invalid.weekday');
    }
    if (values.kind === 'FIXED' && !isMonthDay(values.monthDay)) e.monthDay = t('invalid.monthDay');
    if (values.kind === 'DATED' && !parseIsoDate(values.onDate)) e.onDate = t('invalid.onDate');
    const n = values.label.trim().length;
    if (n < 1 || n > 80) e.label = t('invalid.label');
    return e;
  }

  async function onSubmit(ev: FormEvent): Promise<void> {
    ev.preventDefault();
    if (pending) return;
    const e = validate();
    setLocal(e);
    if (Object.keys(e).length > 0) return;
    await submit();
  }

  const fieldError = (k: Key): string | undefined =>
    local[k] ?? failure?.fieldErrors.find((f) => POINTERS[f.pointer] === k)?.message;
  const hasFieldError = failure?.fieldErrors.some((f) => POINTERS[f.pointer] !== undefined);
  let banner: string | undefined;
  if (failure && !needsReauth && !hasFieldError) {
    if (failure.status === 409) banner = t('error.duplicate');
    else if (failure.status === 403) banner = t('error.forbidden');
    else banner = messageForFailure(failure, tc);
  }
  const err = (k: Key) => (
    <div role={fieldError(k) ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {fieldError(k) ?? ''}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cd-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-scrim p-4"
    >
      <form
        noValidate
        autoComplete="off"
        className="w-full max-w-lg rounded-r2 bg-surface p-6"
        onSubmit={(ev) => void onSubmit(ev)}
      >
        <h2 id="cd-title" className="mb-1 text-lg font-semibold">
          {t('add.title', { country })}
        </h2>
        <p className="mb-4 text-sm text-ink2">{t('add.help')}</p>
        <div className="space-y-3">
          <div>
            <Label htmlFor="cd-kind">{t('field.kind')}</Label>
            <select
              id="cd-kind"
              value={values.kind}
              disabled={pending}
              onChange={(e) => set({ kind: e.target.value as Kind })}
              className="flex h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`kind.${k}`)}
                </option>
              ))}
            </select>
          </div>
          {values.kind === 'WEEKLY' ? (
            <div>
              <Label htmlFor="cd-weekday">{t('field.weekday')}</Label>
              <select
                id="cd-weekday"
                value={values.weekday}
                disabled={pending}
                onChange={(e) => set({ weekday: e.target.value })}
                className="flex h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
              >
                <option value="">{t('filter.pick')}</option>
                {WEEKDAYS.map((d) => (
                  <option key={d} value={String(d)}>
                    {t(`wd.${d}`)}
                  </option>
                ))}
              </select>
              {err('weekday')}
            </div>
          ) : null}
          {values.kind === 'FIXED' ? (
            <div>
              <Label htmlFor="cd-md">{t('field.monthDay')}</Label>
              <Input
                id="cd-md"
                value={values.monthDay}
                placeholder="12-25"
                disabled={pending}
                onChange={(e) => set({ monthDay: e.target.value.trim() })}
              />
              {err('monthDay')}
            </div>
          ) : null}
          {values.kind === 'DATED' ? (
            <div>
              <Label htmlFor="cd-date">{t('field.onDate')}</Label>
              <Input
                id="cd-date"
                value={values.onDate}
                placeholder="2027-03-31"
                disabled={pending}
                onChange={(e) => set({ onDate: e.target.value.trim() })}
              />
              {err('onDate')}
            </div>
          ) : null}
          <div>
            <Label htmlFor="cd-label">{t('field.label')}</Label>
            <Input
              id="cd-label"
              value={values.label}
              maxLength={80}
              disabled={pending}
              onChange={(e) => set({ label: e.target.value })}
            />
            {err('label')}
          </div>
        </div>
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {banner ? (
          <Banner tone="danger" className="mt-3">
            {banner}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('add.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('add.sending') : t('add.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
