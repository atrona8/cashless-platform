'use client';
import Link from 'next/link';
import { forgetOwnEntries } from '@/features/payouts/entered-results';
import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useCommonT, useLocale } from '@/lib/i18n';
import type { NavItem } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';
import { SpaceSwitcher } from './space-switcher';
import { useNavItems, useShell } from './shell-context';

const GROUP_ORDER = [
  'main',
  'event',
  'people',
  'field',
  'money',
  'control',
  'settings',
  'staff',
] as const;

const ROW = 'relative flex items-center gap-2.5 rounded-r px-2.5 py-2 text-sm';

function Entry({ item }: { item: NavItem }) {
  const t = useCommonT();
  if (item.state === 'forbidden') {
    const reason = t('shell.forbidden');
    return (
      <li>
        <span
          aria-disabled="true"
          title={reason}
          className={cn(ROW, 'cursor-default text-shellmuted')}
        >
          <Icon name={item.icon} size={18} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <span className="sr-only">{`: ${reason}`}</span>
        </span>
      </li>
    );
  }
  const current = item.state === 'current';
  return (
    <li>
      <Link
        href={item.href ?? '#'}
        aria-current={current ? 'page' : undefined}
        className={cn(
          ROW,
          'text-shelltext hover:bg-shellactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
          current && 'bg-shellactive font-semibold text-ondark',
        )}
      >
        {current ? (
          <span
            aria-hidden="true"
            className="absolute -left-3 bottom-1.5 top-1.5 w-[3px] rounded-r-sm bg-gold"
          />
        ) : null}
        <Icon name={item.icon} size={18} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      </Link>
    </li>
  );
}

export function SideNav() {
  const t = useCommonT();
  const locale = useLocale();
  const { profile } = useStaff();
  const { space, eventName } = useShell();
  const items = useNavItems();
  const initials = profile.display_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col border-r border-black bg-shell text-shelltext">
      <div className="flex h-14 items-center gap-2.5 border-b border-shellline px-5">
        <span className="rounded-[5px] bg-white px-1.5 py-0.5">
          <BrandLogo className="h-7 w-auto" />
        </span>
        <small className="ml-auto text-xs text-shellmuted">{t('shell.brand')}</small>
      </div>
      <SpaceSwitcher />
      <nav aria-label={t('nav.label')} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {GROUP_ORDER.map((group) => {
          // Les écrans non servis (état `soon`) ne figurent pas au menu.
          const rows = items.filter((i) => i.group === group && i.state !== 'soon');
          if (rows.length === 0) return null;
          const title =
            group === 'main'
              ? null
              : group === 'event'
                ? (eventName ?? t('shell.group.event'))
                : t(`shell.group.${group}`);
          return (
            <div key={group}>
              {title ? (
                <p className="px-2.5 pb-1.5 pt-3.5 text-xs text-shellmuted">{title}</p>
              ) : null}
              <ul className="flex flex-col gap-px">
                {rows.map((i) => (
                  <Entry key={i.id} item={i} />
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="space-y-3 border-t border-shellline px-5 py-3">
        {/* COM-07 : Mon compte s'ouvre depuis l'avatar de la barre latérale (maquette). */}
        <Link
          href={`/${locale}/account`}
          title={t('shell.account')}
          className="-mx-2 flex items-center gap-2.5 rounded-r px-2 py-1.5 hover:bg-shellactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span
            aria-hidden="true"
            className="grid size-[30px] shrink-0 place-items-center rounded-full bg-shellline text-xs font-semibold text-ondark"
          >
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-ondark">
              {profile.display_name}
            </span>
            <span className="block truncate text-xs text-shellmuted">
              {space ? t(`roles.${space.role}`) : t('shell.account')}
            </span>
          </span>
          <span className="sr-only">{`: ${t('shell.account')}`}</span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-shellmuted" />
        </Link>
        <form method="post" action="/auth/logout" onSubmit={forgetOwnEntries}>
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="secondary" size="sm">
            {t('actions.logout')}
          </Button>
        </form>
      </div>
    </aside>
  );
}
