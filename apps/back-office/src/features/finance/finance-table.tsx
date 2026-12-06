import type { ReactNode } from 'react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

export interface FinanceColumn<T> {
  key: string;
  /** Déjà traduit par l'écran. */
  header: string;
  cell(row: T): ReactNode;
  /** Montants : alignés à droite, chiffres tabulaires. */
  align?: 'right';
}

/** Tableau des finances : DataTable avec colonnes de montants à droite, rendu dans une carte. */
export function FinanceTable<T>({
  columns,
  rows,
  emptyText,
  rowKey,
}: {
  columns: ReadonlyArray<FinanceColumn<T>>;
  rows: readonly T[];
  emptyText: string;
  rowKey: (row: T, index: number) => string;
}) {
  if (rows.length === 0) return <p className="p-8 text-center text-sm text-ink2">{emptyText}</p>;
  return (
    <Table>
      <THead>
        <TR>
          {columns.map((c) => (
            <TH key={c.key} className={c.align === 'right' ? 'text-right' : undefined}>
              {c.header}
            </TH>
          ))}
        </TR>
      </THead>
      <TBody>
        {rows.map((row, i) => (
          <TR key={rowKey(row, i)}>
            {columns.map((c) => (
              <TD
                key={c.key}
                className={
                  c.align === 'right' ? 'whitespace-nowrap text-right tabular-nums' : undefined
                }
              >
                {c.cell(row)}
              </TD>
            ))}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
