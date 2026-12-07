import type { ReactNode } from 'react';

export interface KeyFigure {
  label: string;
  value: ReactNode;
  hint?: string;
}

// Table de classes : pas de variable CSS en ligne (CSP).
const COLUMNS: Record<number, string> = {
  1: 'grid-cols-2',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

function columnsFor(n: number): string {
  return COLUMNS[Math.min(Math.max(n, 1), 5)] ?? 'grid-cols-2';
}

export function KeyFigures({ items }: { items: KeyFigure[] }) {
  return (
    <dl className={`grid gap-4 ${columnsFor(items.length)}`}>
      {items.map((item) => (
        <div key={item.label} className="rounded-r2 border border-line bg-surface px-[18px] py-4">
          <dt className="text-[13px] text-ink2">{item.label}</dt>
          <dd className="mt-1 font-figures text-2xl/8 font-semibold text-ink">{item.value}</dd>
          {item.hint ? <dd className="mt-1 text-[12.5px] text-ink3">{item.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
