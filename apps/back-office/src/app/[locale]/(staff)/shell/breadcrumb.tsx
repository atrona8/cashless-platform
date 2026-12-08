'use client';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui/icon';
import { useCommonT, useLocale } from '@/lib/i18n';
import { SHARED_ROUTE, TAB_SERVED, findByRoute } from '@/lib/nav';
import { useNavItems, useShell } from './shell-context';
import { LOCALE_PREFIX } from '@/lib/i18n/locales';

/** Groupe ou profil, puis l'entrée de barre, puis « Détail » sur un écran de détail (sans identifiant). */
export function Breadcrumb() {
  const t = useCommonT();
  const locale = useLocale();
  const pathname = usePathname() ?? `/${locale}`;
  const { space, eventName } = useShell();
  const items = useNavItems();
  const current = items.find((i) => i.state === 'current');
  const levels: string[] = [];
  if (space) {
    levels.push(
      current?.group === 'event'
        ? (eventName ?? t('shell.group.event'))
        : t(`shell.space.${space.profile}`),
    );
  }
  if (current) {
    levels.push(current.label);
    const screen = findByRoute(pathname.replace(LOCALE_PREFIX, ''));
    if (
      screen &&
      screen.id !== current.id &&
      !TAB_SERVED[current.id] &&
      !SHARED_ROUTE[current.id]
    ) {
      levels.push(t('shell.breadcrumb.detail'));
    }
  }
  return (
    <nav aria-label={t('shell.breadcrumb.label')} className="min-w-0">
      <ol className="flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[13px] text-ink3">
        {levels.map((level, i) => {
          const last = i === levels.length - 1;
          return (
            <li key={`${i}-${level}`} className="flex items-center gap-1.5">
              {i > 0 ? <Icon name="chevron-right" size={14} className="text-line2" /> : null}
              <span
                aria-current={last ? 'page' : undefined}
                className={last ? 'font-medium text-ink' : undefined}
              >
                {level}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
