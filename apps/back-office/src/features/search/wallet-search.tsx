'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { SEARCH_MESSAGES } from './messages';
import { WalletView } from './wallet-view';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function WalletSearch({ initialWalletId }: { initialWalletId: string }) {
  const t = useT(SEARCH_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const [typed, setTyped] = useState(initialWalletId);
  const [invalid, setInvalid] = useState(false);
  const active = UUID.test(initialWalletId) ? initialWalletId : '';

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = typed.trim();
    if (!UUID.test(v)) {
      setInvalid(true); // aucun appel avant un identifiant bien formé
      return;
    }
    setInvalid(false);
    router.push(`/${locale}/search?tab=wallet&walletId=${v}`);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1 space-y-1">
              <Label htmlFor="wallet-id">{t('wallet.id')}</Label>
              <Input
                id="wallet-id"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
              />
            </div>
            <Button type="submit">
              <Icon name="search" size={16} />
              {tc('actions.search')}
            </Button>
          </form>
        </CardContent>
      </Card>
      {invalid ? (
        <p role="alert" className="text-sm text-red">
          {t('wallet.invalid')}
        </p>
      ) : null}
      {active ? (
        <WalletView walletId={active} />
      ) : (
        <p className="text-sm text-ink2">{t('wallet.empty')}</p>
      )}
    </div>
  );
}
