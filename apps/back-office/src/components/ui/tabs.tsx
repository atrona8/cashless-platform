'use client';
import Link from 'next/link';
import type { KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  key: string;
  label: string;
  href?: string;
  count?: number;
}

const BASE =
  '-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors';
const CURRENT = 'border-ink text-ink';
const IDLE = 'border-transparent text-ink2 hover:text-ink';

function Count({ n }: { n: number | undefined }) {
  return n === undefined ? null : <span className="text-[13px] font-normal text-ink3">{n}</span>;
}

export function Tabs({
  items,
  current,
  onSelect,
  label,
}: {
  items: TabItem[];
  current: string;
  onSelect?: (k: string) => void;
  label: string;
}) {
  if (!onSelect) {
    return (
      <nav aria-label={label} className="flex border-b border-line">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href ?? '#'}
            aria-current={item.key === current ? 'page' : undefined}
            className={cn(BASE, item.key === current ? CURRENT : IDLE)}
          >
            {item.label}
            <Count n={item.count} />
          </Link>
        ))}
      </nav>
    );
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const index = items.findIndex((i) => i.key === current);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = items[(index + step + items.length) % items.length];
    if (!next) return;
    e.preventDefault();
    onSelect(next.key);
    const tabs = e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs[items.indexOf(next)]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex border-b border-line"
      onKeyDown={onKeyDown}
    >
      {items.map((item) => {
        const selected = item.key === current;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(item.key)}
            className={cn(BASE, selected ? CURRENT : IDLE)}
          >
            {item.label}
            <Count n={item.count} />
          </button>
        );
      })}
    </div>
  );
}
