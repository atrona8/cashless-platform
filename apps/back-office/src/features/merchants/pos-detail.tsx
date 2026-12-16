'use client';
// ORG-08 (détail) : un point de vente, renommable par l'`ORGANIZER_ADMIN` (`renamePointOfSale`). Seul le nom change.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { FieldsDialog } from './fields-dialog';
import { MERCHANT_MESSAGES } from './messages';

export function PosDetail({ operatorId, posId }: { operatorId: string; posId: string }) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const { can } = useStaff();
  const [renaming, setRenaming] = useState(false);
  const q = useQuery({
    queryKey: ['getPointOfSale', operatorId, posId],
    queryFn: () =>
      bffGet<Ok<'getPointOfSale'>>('getPointOfSale', { operator_id: operatorId, pos_id: posId }),
  });
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getPointOfSale'] });
  if (q.isPending) return <p className="mb-4 text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const pos = q.data;
  return (
    <Card className="mb-4">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t('posd.title')}</CardTitle>
        {can('renamePointOfSale') ? (
          <Button type="button" variant="secondary" onClick={() => setRenaming(true)}>
            {t('posd.rename.open')}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        <KeyValueList items={[{ label: t('pos.col.name'), value: pos.name }]} />
      </CardContent>
      {renaming ? (
        <FieldsDialog<boolean>
          title={t('posd.rename.title')}
          fields={[
            {
              name: 'name',
              label: t('posd.rename.name'),
              kind: 'text',
              required: true,
              maxLength: 120,
            },
          ]}
          initial={{ name: pos.name }}
          confirmLabel={t('posd.rename.confirm')}
          conflictMessage={t('edit.conflict')}
          call={async (body, idempotencyKey) => {
            if (body.name === pos.name) return false;
            try {
              await bffPost(
                'renamePointOfSale',
                { operator_id: operatorId, pos_id: posId },
                { name: body.name },
                { idempotencyKey },
              );
            } catch (e) {
              if (e instanceof ApiFailure && e.status === 409) reload();
              throw e;
            }
            return true;
          }}
          onDone={(changed) => {
            setRenaming(false);
            if (!changed) return;
            reload();
            void qc.invalidateQueries({ queryKey: ['listPointsOfSale'] });
          }}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </Card>
  );
}
