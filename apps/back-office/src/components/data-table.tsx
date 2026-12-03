'use client';
import type { ReactNode } from 'react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';

export interface Column<T> {
  key: string;
  /** Déjà traduit par l'écran. */
  header: string;
  cell(row: T): ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  emptyKey,
  emptyText,
  rowKey,
}: {
  columns: ReadonlyArray<Column<T>>;
  rows: readonly T[];
  /** Clé commune du texte d'état vide (`empty.default` par défaut). */
  emptyKey?: string;
  /** Texte d'état vide déjà traduit par l'écran (prime sur `emptyKey`). */
  emptyText?: string;
  rowKey?: (row: T, index: number) => string;
}) {
  if (rows.length === 0) return <EmptyState messageKey={emptyKey} text={emptyText} />;
  return (
    <Table>
      <THead>
        <TR>
          {columns.map((c) => (
            <TH key={c.key}>{c.header}</TH>
          ))}
        </TR>
      </THead>
      <TBody>
        {rows.map((row, i) => (
          <TR key={rowKey ? rowKey(row, i) : i}>
            {columns.map((c) => (
              <TD key={c.key}>{c.cell(row)}</TD>
            ))}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
