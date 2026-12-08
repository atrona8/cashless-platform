'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useCommonT, useLocale } from '@/lib/i18n';
import type { NavItem } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';
import { SpaceSwitcher } from './space-switcher';
import { useNavItems, useShell } from './shell-context';

const GROUP_ORDER = ['main', 'event', 'control', 'staff'] as const;

const ROW = 'relative flex items-center gap-2.5 rounded-r px-2.5 py-2 text-sm';

function Entry({ item }: { item: NavItem }) {
  const t = useCommonT();
  if (item.state === 'soon' || item.state === 'forbidden') {
    const reason = t(item.state === 'soon' ? 'shell.soon' : 'shell.forbidden');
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
        <span
          aria-hidden="true"
          className="grid size-[22px] place-items-center rounded-[5px] bg-gold font-figures text-sm font-bold text-ongold"
        >
          X
        </span>
        <span className="font-figures text-lg font-semibold text-ondark">Xaamga</span>
        <small className="ml-auto text-xs text-shellmuted">{t('shell.brand')}</small>
      </div>
      <SpaceSwitcher />
      <nav aria-label={t('nav.label')} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {GROUP_ORDER.map((group) => {
          const rows = items.filter((i) => i.group === group);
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
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-[30px] shrink-0 place-items-center rounded-full bg-shellline text-xs font-semibold text-ondark"
          >
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ondark">{profile.display_name}</p>
            {space ? (
              <p className="truncate text-xs text-shellmuted">{t(`roles.${space.role}`)}</p>
            ) : null}
          </div>
        </div>
        <form method="post" action="/auth/logout">
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="secondary" size="sm">
            {t('actions.logout')}
          </Button>
        </form>
      </div>
    </aside>
  );
}
