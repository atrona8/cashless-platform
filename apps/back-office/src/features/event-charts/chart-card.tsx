'use client';
// Carte d'un graphe : dessin, tableau de tous ses chiffres et export CSV et Excel. Les mêmes colonnes servent au tableau et
// aux deux fichiers : l'export ne contient que ce que la carte affiche.
import { createContext, useContext, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { csvSeparatorFor, downloadCsv, tableRows, toCsv, type CsvColumn } from '@/lib/csv';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { XLSX_TYPE, downloadBytes, toXlsx } from '@/lib/xlsx';
import { EVENT_CHARTS_MESSAGES } from './messages';

export interface ChartColumn<T> extends CsvColumn<T> {
  /** Affichage à l'écran ; par défaut, la valeur exportée. */
  cell?: (row: T) => ReactNode;
}

/** Période des chiffres, ajoutée au nom des fichiers exportés (un export sans période ne se relit pas). */
export const ChartFileSuffix = createContext('');

export function ChartCard<T>({
  title,
  note,
  rows,
  columns,
  fileName,
  empty,
  children,
}: {
  title: string;
  note?: string;
  rows: readonly T[];
  columns: readonly ChartColumn<T>[];
  /** Nom du fichier sans extension. */
  fileName: string;
  /** Vrai si la période n'a aucun chiffre : ni dessin, ni tableau, ni export. */
  empty: boolean;
  children?: ReactNode;
}) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const suffix = useContext(ChartFileSuffix);
  const file = suffix ? `${fileName}-${suffix}` : fileName;
  const numeric = (c: ChartColumn<T>): boolean => rows.some((r) => typeof c.value(r) === 'number');
  return (
    <Card className="mb-6">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{title}</CardTitle>
          {empty ? null : (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`${tc('csv.export')} : ${title}`}
                onClick={() =>
                  downloadCsv(
                    `${file}.csv`,
                    toCsv(rows, columns, { separator: csvSeparatorFor(locale) }),
                  )
                }
              >
                CSV
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`${tc('xlsx.export')} : ${title}`}
                onClick={() =>
                  downloadBytes(`${file}.xlsx`, toXlsx(tableRows(rows, columns), title), XLSX_TYPE)
                }
              >
                Excel
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="text-sm text-ink2">{t('empty')}</p>
        ) : (
          <>
            {children}
            {note ? <p className="mt-2 text-xs text-ink2">{note}</p> : null}
            <details className="mt-3" open={!children}>
              <summary className="cursor-pointer text-sm text-ink2">{t('table')}</summary>
              <Table className="mt-2">
                <caption className="sr-only">{title}</caption>
                <THead>
                  <TR>
                    {columns.map((c) => (
                      <TH
                        key={c.header}
                        scope="col"
                        className={numeric(c) ? 'text-right' : undefined}
                      >
                        {c.header}
                      </TH>
                    ))}
                  </TR>
                </THead>
                <TBody>
                  {rows.map((row, i) => (
                    <TR key={i}>
                      {columns.map((c) => (
                        <TD
                          key={c.header}
                          className={numeric(c) ? 'text-right tabular-nums' : undefined}
                        >
                          {c.cell ? c.cell(row) : c.value(row)}
                        </TD>
                      ))}
                    </TR>
                  ))}
                </TBody>
              </Table>
            </details>
          </>
        )}
      </CardContent>
    </Card>
  );
}
