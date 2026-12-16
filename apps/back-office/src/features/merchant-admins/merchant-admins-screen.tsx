'use client';
// MCH-08 : administrateurs du commerçant. Le `MERCHANT_ADMIN` les invite (lien), leur renvoie le lien ou les retire
// (ADR-380). Tout ce que l'écran propose vient de l'API (`can_remove`, `can_resend_invitation`, `is_self`) et de
// `operation-roles.ts` : aucune règle de droit n'est recopiée ici.
import { useState } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { useMerchantId } from '@/features/merchant-space/use-merchant-space';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { InviteMerchantAdminDialog } from './invite-merchant-admin-dialog';
import { MerchantAdminActions, type MerchantAdminRow } from './merchant-admin-actions';
import { MERCHANT_ADMINS_MESSAGES } from './messages';

export function MerchantAdminsScreen() {
  return (
    <RequireOperation op="listMerchantAdmins">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(MERCHANT_ADMINS_MESSAGES);
  const merchantId = useMerchantId();
  return merchantId ? (
    <Admins merchantId={merchantId} />
  ) : (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <Banner tone="info">{t('noMerchant')}</Banner>
    </>
  );
}

function Admins({ merchantId }: { merchantId: string }) {
  const t = useT(MERCHANT_ADMINS_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const list = useCursorList<MerchantAdminRow>('listMerchantAdmins', { merchant_id: merchantId });
  const [inviting, setInviting] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);
  const header = (
    <PageHeader
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        // Seulement une fois la liste lue sans erreur (404 d'un commerçant interne compris) : l'API juge, l'écran suit.
        can('inviteMerchantAdmin') && !list.loading && !list.error ? (
          <Button type="button" onClick={() => setInviting(true)}>
            {t('invite.button')}
          </Button>
        ) : undefined
      }
    />
  );
  const dialog = inviting ? (
    <InviteMerchantAdminDialog
      merchantId={merchantId}
      onClose={() => setInviting(false)}
      onInvited={(email) => {
        setInviting(false);
        setNotice({ tone: 'success', text: t('invite.sent', { email }) });
        list.reload();
      }}
    />
  ) : null;
  if (list.error)
    return (
      <>
        {header}
        <ErrorBanner error={list.error} onRetry={list.reload} />
        {dialog}
      </>
    );
  const onlyMe = !list.hasMore && list.items.length === 1 && list.items[0]!.is_self;
  return (
    <>
      {header}
      {notice ? (
        <Banner tone={notice.tone} className="mb-4">
          {notice.text}
        </Banner>
      ) : null}
      {onlyMe ? (
        <Banner tone="warn" className="mb-4">
          {t('sole.warning')}
        </Banner>
      ) : null}
      {!list.loading && list.items.length === 0 ? (
        <Banner tone="info">{t('empty')}</Banner>
      ) : (
        <>
          <Card>
            <Table>
              <THead>
                <TR>
                  <TH>{t('col.name')}</TH>
                  <TH>{t('col.granted')}</TH>
                  <TH>{t('col.actions')}</TH>
                </TR>
              </THead>
              <TBody>
                {list.items.map((a) => (
                  <TR key={a.assignment_id}>
                    <TD>
                      {a.display_name}
                      {a.is_self ? <span className="ml-2 text-ink2">{t('self')}</span> : null}
                    </TD>
                    <TD>{formatDate(a.granted_at, undefined, locale)}</TD>
                    <TD>
                      <MerchantAdminActions
                        merchantId={merchantId}
                        row={a}
                        onChanged={list.reload}
                        onGone={() => {
                          setNotice({ tone: 'warn', text: t('gone') });
                          list.reload();
                        }}
                        onDone={(text) => setNotice({ tone: 'success', text })}
                      />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
          <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
        </>
      )}
      {dialog}
    </>
  );
}
