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

/** Lignes d'un classeur (en-tête compris) à partir des mêmes colonnes que le CSV : export Excel. */
export function tableRows<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
): (string | number | null | undefined)[][] {
  return [columns.map((c) => c.header), ...rows.map((row) => columns.map((c) => c.value(row)))];
}

/**
 * Lecture d'un CSV (RFC 4180, séparateur `;` ou `,` deviné sur l'en-tête, BOM ignoré) pour le convertir en Excel.
 * Les nombres simples redeviennent des nombres ; la neutralisation des formules (`'=…`) est retirée, une cellule
 * Excel écrite en texte n'étant jamais une formule.
 */
export function parseCsv(text: string): (string | number)[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) =>
    r.map((v) => {
      if (/^'[=+\-@\t\r]/.test(v)) return v.slice(1);
      // Nombre simple, sans zéro de tête (un numéro de téléphone ou un code reste du texte).
      if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v)) return Number(v);
      return v;
    }),
  );
}
