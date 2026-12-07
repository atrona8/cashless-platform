import type { ReactNode } from 'react';

export function KeyValueList({
  items,
  variant = 'dl',
}: {
  items: { label: string; value: ReactNode }[];
  variant?: 'dl' | 'rows';
}) {
  if (variant === 'rows') {
    return (
      <dl className="divide-y divide-line">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-ink2">{item.label}</dt>
            <dd className="text-right font-semibold text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="grid grid-cols-[200px_1fr] gap-x-6 gap-y-3 text-sm">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-ink2">{item.label}</dt>
          <dd className="text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
