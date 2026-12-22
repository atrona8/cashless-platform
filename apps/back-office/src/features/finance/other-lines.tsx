'use client';
// ADR-351 : déclaré, attendu et écart par moyen « Autre » d'une session de caisse. Valeurs de l'API, sans recalcul.
// Tant que la session est ouverte, l'attendu et l'écart ne sont jamais montrés (comptage à l'aveugle), même si une
// réponse les portait.
import type { ReactNode } from 'react';
import { Money } from '@/components/money';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { FinanceTable } from './finance-table';
import { financeMessages } from './messages';

type Line = NonNullable<Ok<'getCashSession'>['other_lines']>[number];

export function OtherLines({
  lines,
  closed,
  currency,
}: {
  lines: readonly Line[] | null | undefined;
  closed: boolean;
  currency: string;
}) {
  const t = useT(financeMessages);
  if (!lines || lines.length === 0) return null;
  const money = (v: number | null | undefined): ReactNode =>
    v === null || v === undefined ? t('cash.none') : <Money minor={v} currency={currency} />;
  return (
    <Card className="mt-4 max-w-2xl">
      <CardHeader>
        <CardTitle>{t('otherLines.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <FinanceTable<Line>
          columns={[
            {
              key: 'method',
              header: t('otherLines.method'),
              cell: (l) => t(`otherMethod.${l.other_method}`),
            },
            {
              key: 'declared',
              align: 'right',
              header: t('otherLines.declared'),
              cell: (l) => money(l.amount),
            },
            {
              key: 'expected',
              align: 'right',
              header: t('cash.expected'),
              cell: (l) => money(closed ? l.expected_amount : null),
            },
            {
              key: 'difference',
              align: 'right',
              header: t('cash.difference'),
              cell: (l) => {
                const d = closed ? l.difference : null;
                return d ? <Badge tone="danger">{money(d)}</Badge> : money(d);
              },
            },
          ]}
          rows={lines}
          emptyText=""
          rowKey={(l) => l.other_method}
        />
      </CardContent>
    </Card>
  );
}
