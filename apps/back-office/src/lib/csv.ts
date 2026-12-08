// Sérialisation CSV des lignes affichées (RFC 4180, anti-injection de formules). Aucun envoi réseau.
export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

const FORMULA_START = /^[=+\-@\t\r]/;

function cell(raw: string | number | null | undefined, separator: string): string {
  if (raw === null || raw === undefined) return '';
  let text = String(raw);
  // Les nombres restent des nombres (un montant négatif n'est pas une formule) ; le texte est neutralisé.
  if (typeof raw === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  if (text.includes(separator) || /["\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
  { separator }: { separator: ';' | ',' },
): string {
  const lines = [
    columns.map((c) => cell(c.header, separator)).join(separator),
    ...rows.map((row) => columns.map((c) => cell(c.value(row), separator)).join(separator)),
  ];
  return lines.join('\r\n') + '\r\n';
}

/** Le point-virgule pour les langues à virgule décimale ; la virgule pour l'anglais. */
export function csvSeparatorFor(locale: string): ';' | ',' {
  return locale === 'en' ? ',' : ';';
}

export function downloadCsv(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
