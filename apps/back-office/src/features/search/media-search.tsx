'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { Uv } from '@/components/uv';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { enumLabel, SEARCH_MESSAGES } from './messages';

type Criterion = 'nfc_uid' | 'printed_code';

export function MediaSearch() {
  const t = useT(SEARCH_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [criterion, setCriterion] = useState<Criterion>('nfc_uid');
  const [value, setValue] = useState('');
  const search = useMutation({
    // Un seul critère à la fois, jamais les deux.
    mutationFn: (v: { criterion: Criterion; value: string }) =>
      bffGet<Ok<'searchMedia'>>('searchMedia', { [v.criterion]: v.value }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = value.trim();
    if (v) search.mutate({ criterion, value: v });
  }

  const found = search.data?.data[0];
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="media-criterion">{t('media.criterion')}</Label>
          <select
            id="media-criterion"
            value={criterion}
            onChange={(e) => setCriterion(e.target.value as Criterion)}
            className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
          >
            <option value="nfc_uid">{t('media.nfc_uid')}</option>
            <option value="printed_code">{t('media.printed_code')}</option>
          </select>
        </div>
        <div className="min-w-64 flex-1 space-y-1">
          <Label htmlFor="media-value">{t('media.value')}</Label>
          <Input
            id="media-value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoComplete="off"
          />
        </div>
        <Button type="submit" disabled={search.isPending || value.trim() === ''}>
          {tc('actions.search')}
        </Button>
      </form>
      {search.error ? <ErrorBanner error={search.error} /> : null}
      {search.isPending ? <p className="text-sm text-slate-600">{tc('loading')}</p> : null}
      {search.isSuccess && !found ? <EmptyState text={t('media.none')} /> : null}
      {search.isIdle ? <p className="text-sm text-slate-600">{t('media.empty')}</p> : null}
      {found ? (
        <Card>
          <CardContent className="pt-6">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Item label={t('media.status')}>
                <Badge>{enumLabel(t, 'mediaStatus', found.status)}</Badge>
              </Item>
              <Item label={t('media.printed')}>{found.printed_number ?? t('unit.none')}</Item>
              <Item label={t('media.event')}>{found.event_id ?? t('unit.none')}</Item>
              <Item label={t('media.paid')}>{uv(found.paid_balance, t('unit.none'))}</Item>
              <Item label={t('media.promo')}>{uv(found.promo_balance, t('unit.none'))}</Item>
              <Item label={t('media.deposit')}>{uv(found.deposit, t('unit.none'))}</Item>
            </dl>
            <div className="mt-4 text-sm">
              {found.wallet_id && can('getWalletOverview') ? (
                <Link
                  className="text-blue-700 underline"
                  href={`/${locale}/search?tab=wallet&walletId=${found.wallet_id}`}
                >
                  {t('media.walletLink')}
                </Link>
              ) : found.wallet_id ? null : (
                <span className="text-slate-600">{t('media.noWallet')}</span>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function uv(minor: number | null, none: string) {
  return minor === null ? none : <Uv minor={minor} />;
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
