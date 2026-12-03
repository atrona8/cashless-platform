'use client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCommonT, useLocale } from '@/lib/i18n';

/** Hors du groupe `(staff)` : aucun menu métier, aucun appel au relais (pas de boucle de redirection). */
export default function NoAccessPage() {
  const t = useCommonT();
  const locale = useLocale();
  return (
    <main className="mx-auto mt-24 max-w-md p-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('noAccess.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-slate-700">{t('noAccess.text')}</p>
          <form method="post" action="/auth/logout">
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit">{t('actions.logout')}</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
