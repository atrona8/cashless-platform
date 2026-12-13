'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Uv } from '@/components/uv';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { CUSTOMER_WALLET_MESSAGES, enumLabel } from './messages';
import { WalletPanel } from './wallet-panel';

const E164 = /^\+[1-9][0-9]{7,14}$/;

export function CustomerWalletScreen() {
  return (
    <RequireOperation op="searchCustomerByPhone">
      <Screen />
    </RequireOperation>
  );
}

/**
 * Recherche par numéro (SUP-10). Donnée personnelle : le numéro ne vit que dans le champ et dans le CORPS de la
 * requête (mutation, pas requête) ; ni URL, ni clé de cache, ni stockage. Le champ est vidé dès la réponse.
 */
function Screen() {
  const t = useT(CUSTOMER_WALLET_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const [phone, setPhone] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [wait, setWait] = useState(0);
  const [walletId, setWalletId] = useState<string | null>(null);
  const pending = useRef('');

  const search = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const value = pending.current;
      pending.current = '';
      return bffPost<Ok<'searchCustomerByPhone'>>('searchCustomerByPhone', {}, { phone: value });
    },
    onSuccess: (r) =>
      setWalletId(r.wallets.length === 1 ? (r.wallets[0]?.wallet_id ?? null) : null),
    onSettled: () => setPhone(''),
    onError: (err) => {
      setWalletId(null);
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
      setPhone('');
      return;
    }
    setInvalid(false);
    pending.current = v;
    search.mutate();
  }

  const limited = search.error instanceof ApiFailure && search.error.status === 429;
  const result = search.data;
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-3 pt-6">
            <form onSubmit={submit} className="flex flex-wrap items-end gap-3" autoComplete="off">
              <div className="min-w-64 flex-1 space-y-1">
                <Label htmlFor="customers-phone">{t('phone')}</Label>
                <Input
                  id="customers-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder={t('placeholder')}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={search.isPending || wait > 0}>
                <Icon name="search" size={16} />
                {tc('actions.search')}
              </Button>
            </form>
            <p className="text-[12.5px] text-ink3">{t('hint')}</p>
            {invalid ? (
              <p role="alert" className="text-sm text-red">
                {t('invalid')}
              </p>
            ) : null}
          </CardContent>
        </Card>
        {limited ? (
          <Banner tone="warn">
            {wait > 0 ? t('rateLimited', { s: wait }) : t('rateLimitedNoDelay')}
          </Banner>
        ) : search.error ? (
          <ErrorBanner error={search.error} />
        ) : null}
        {search.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
        {result ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm">
                <span className="text-ink2">{t('masked')} : </span>
                <span className="font-mono font-semibold">{result.masked_phone}</span>
              </p>
              {result.customer_id ? (
                // E13 : fiche d'assistance, seulement si l'API rend l'identifiant (OPERATOR_ADMIN).
                <Link
                  className="mt-2 inline-block text-sm font-medium underline"
                  href={`/${locale}/profiles/customer/${encodeURIComponent(result.customer_id)}`}
                >
                  {t('profile.open')}
                </Link>
              ) : null}
              <h3 className="mt-4 text-sm font-semibold">{t('wallets')}</h3>
              {result.wallets.length === 0 ? (
                <p className="text-sm text-ink2">{t('noWallets')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-line rounded-r2 border border-line text-sm">
                  {result.wallets.map((w) => (
                    <li
                      key={w.wallet_id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <ObjectLabel type="event" id={w.event_id} />
                        <Badge>{enumLabel(t, 'walletStatus', w.status)}</Badge>
                        <span className="text-xs text-ink3" title={w.wallet_id}>
                          {w.wallet_id.slice(0, 8)}
                        </span>
                      </span>
                      <Uv minor={w.paid_balance} />
                      <Button
                        type="button"
                        variant="secondary"
                        aria-pressed={walletId === w.wallet_id}
                        onClick={() => setWalletId(w.wallet_id)}
                      >
                        {t('open')}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}
        {walletId ? <WalletPanel key={walletId} walletId={walletId} /> : null}
      </div>
    </>
  );
}
