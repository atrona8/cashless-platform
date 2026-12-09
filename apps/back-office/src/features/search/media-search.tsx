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
import { Icon } from '@/components/ui/icon';
import { KeyValueList } from '@/components/ui/key-value';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { enumLabel, SEARCH_MESSAGES } from './messages';
import { ObjectLabel } from '@/components/object-label';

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
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <div className="w-56">
              <Combobox
                id="media-criterion"
                label={t('media.criterion')}
                options={[
                  { value: 'nfc_uid', label: t('media.nfc_uid') },
                  { value: 'printed_code', label: t('media.printed_code') },
                ]}
                value={criterion}
                onChange={(v) => setCriterion((v ?? 'nfc_uid') as Criterion)}
                emptyText={t('combo.empty')}
              />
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
              <Icon name="search" size={16} />
              {tc('actions.search')}
            </Button>
          </form>
        </CardContent>
      </Card>
      {search.error ? <ErrorBanner error={search.error} /> : null}
      {search.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {search.isSuccess && !found ? <EmptyState text={t('media.none')} /> : null}
      {search.isIdle ? <p className="text-sm text-ink2">{t('media.empty')}</p> : null}
      {found ? (
        <Card>
          <CardContent className="pt-6">
            <KeyValueList
              items={[
                {
                  label: t('media.status'),
                  value: <Badge>{enumLabel(t, 'mediaStatus', found.status)}</Badge>,
                },
                { label: t('media.printed'), value: found.printed_number ?? t('unit.none') },
                {
                  label: t('media.event'),
                  value: found.event_id ? (
                    <ObjectLabel type="event" id={found.event_id} />
                  ) : (
                    t('unit.none')
                  ),
                },
                { label: t('media.paid'), value: uv(found.paid_balance, t('unit.none')) },
                { label: t('media.promo'), value: uv(found.promo_balance, t('unit.none')) },
                { label: t('media.deposit'), value: uv(found.deposit, t('unit.none')) },
              ]}
            />
            <div className="mt-4 text-sm">
              {found.wallet_id && can('getWalletOverview') ? (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/search?tab=wallet&walletId=${found.wallet_id}`}
                >
                  {t('media.walletLink')}
                </Link>
              ) : found.wallet_id ? null : (
                <span className="text-ink2">{t('media.noWallet')}</span>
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
