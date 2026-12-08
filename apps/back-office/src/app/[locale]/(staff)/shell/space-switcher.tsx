'use client';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useCommonT, useLocale } from '@/lib/i18n';
import { buildNav, type Space } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';
import { useShell } from './shell-context';

const BOX = 'mx-3 mb-1.5 mt-3.5 rounded-r border border-shellline px-3 py-2.5';

/** Un seul espace : libellé sans menu. Plusieurs : liste au clavier. Le choix ne change aucun droit. */
export function SpaceSwitcher() {
  const t = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? `/${locale}`;
  const search = useSearchParams()?.toString() ?? '';
  const { can } = useStaff();
  const { spaces, space, chooseSpace } = useShell();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }, [open]);

  if (!space) return null;
  const label = (s: Space) => t(`shell.space.${s.profile}`);
  const head = (
    <>
      <span className="block text-xs text-shellmuted">{t('shell.space.label')}</span>
      <span className="flex items-center justify-between text-[13.5px] font-semibold text-ondark">
        {label(space)}
        {spaces.length > 1 ? <Icon name="chevron-down" size={14} /> : null}
      </span>
    </>
  );
  if (spaces.length < 2) return <div className={BOX}>{head}</div>;

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (s: Space) => {
    chooseSpace(s.key);
    close();
    // Si la page courante n'est pas dans la nouvelle barre, retour au tableau de bord.
    const next = buildNav(s.profile, can, pathname, locale, t, search);
    if (!next.some((i) => i.state === 'current')) router.push(`/${locale}`);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const options = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
    const at = options.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      options[Math.min(at + 1, options.length - 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      options[Math.max(at - 1, 0)]?.focus();
    }
  };

  return (
    <div className={cn(BOX, 'relative')}>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('shell.space.change')}
        onClick={() => setOpen((v) => !v)}
        className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {head}
      </button>
      {open ? (
        <ul
          ref={list}
          role="listbox"
          aria-label={t('shell.space.label')}
          onKeyDown={onKeyDown}
          className="absolute inset-x-0 top-full z-10 mt-1 rounded-r border border-shellline bg-shell py-1"
        >
          {spaces.map((s) => (
            <li
              key={s.key}
              role="option"
              aria-selected={s.key === space.key}
              tabIndex={-1}
              onClick={() => pick(s)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pick(s);
                }
              }}
              className="cursor-pointer px-3 py-2 text-[13.5px] text-shelltext hover:bg-shellactive aria-selected:font-semibold aria-selected:text-ondark focus-visible:outline-2 focus-visible:outline-white"
            >
              {label(s)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
