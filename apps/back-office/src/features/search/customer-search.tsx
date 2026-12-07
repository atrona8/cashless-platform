'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Uv } from '@/components/uv';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { SEARCH_MESSAGES } from './messages';

const E164 = /^\+[1-9][0-9]{7,14}$/;

/**
 * Recherche par numéro. Donnée personnelle : le numéro ne vit que dans le champ et dans le CORPS de la
 * requête ; ni URL, ni clé de cache (mutation, pas requête), ni journal, ni stockage. Le champ est vidé
 * dès la réponse, et la valeur n'est pas gardée dans les variables de la mutation.
 */
export function CustomerSearch() {
  const t = useT(SEARCH_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [phone, setPhone] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [wait, setWait] = useState(0);
  const pending = useRef('');

  const search = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const value = pending.current;
      pending.current = '';
      return bffPost<Ok<'searchCustomerByPhone'>>('searchCustomerByPhone', {}, { phone: value });
    },
    onSettled: () => setPhone(''),
    onError: (err) => {
      if (err instanceof ApiFailure && err.status === 429) setWait(err.retryAfterSeconds ?? 0);
    },
  });

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = phone.trim();
    if (!E164.test(v)) {
      setInvalid(true); // aucun appel avec un numéro mal formé
      setPhone(''); // le numéro saisi ne reste pas dans le champ (OP-N235)
      return;
    }
    setInvalid(false);
    pending.current = v;
    search.mutate();
  }

  const limited = search.error instanceof ApiFailure && search.error.status === 429;
  const result = search.data;
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3 pt-6">
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3" autoComplete="off">
            <div className="min-w-64 flex-1 space-y-1">
              <Label htmlFor="customer-phone">{t('customer.phone')}</Label>
              <Input
                id="customer-phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder={t('customer.placeholder')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={search.isPending || wait > 0}>
              <Icon name="search" size={16} />
              {tc('actions.search')}
            </Button>
          </form>
          <p className="text-[12.5px] text-ink3">{t('customer.hint')}</p>
          {invalid ? (
            <p role="alert" className="text-sm text-red">
              {t('customer.invalid')}
            </p>
          ) : null}
        </CardContent>
      </Card>
      {limited ? (
        <Banner tone="warn">
          {wait > 0 ? t('customer.rateLimited', { s: wait }) : t('customer.rateLimitedNoDelay')}
        </Banner>
      ) : search.error ? (
        <ErrorBanner error={search.error} />
      ) : null}
      {search.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {result ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm">
              <span className="text-ink2">{t('customer.masked')} : </span>
              <span className="font-mono font-semibold">{result.masked_phone}</span>
            </p>
            <h3 className="mt-4 text-sm font-semibold">{t('customer.wallets')}</h3>
            {result.wallets.length === 0 ? (
              <p className="text-sm text-ink2">{t('customer.noWallets')}</p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-r2 border border-line text-sm">
                {result.wallets.map((w) => (
                  <li
                    key={w.wallet_id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                  >
                    {can('getWalletOverview') ? (
                      <Link
                        className="text-ink underline"
                        href={`/${locale}/search?tab=wallet&walletId=${w.wallet_id}`}
                      >
                        {t('customer.walletLink')} {w.wallet_id.slice(0, 8)}
                      </Link>
                    ) : (
                      <span>{w.wallet_id.slice(0, 8)}</span>
                    )}
                    <Uv minor={w.paid_balance} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
