'use client';
import { useT } from '@/lib/i18n';
import type { SettingsDiff } from './diff';
import { CONFIG_MESSAGES } from './messages';

const show = (v: unknown): string => JSON.stringify(v) ?? 'null';

/** Aperçu des différences : ajoutés, modifiés, retirés (trois groupes). */
export function DiffPreview({ diff }: { diff: SettingsDiff }) {
  const t = useT(CONFIG_MESSAGES);
  return (
    <div className="space-y-3" aria-label={t('diff.title')}>
      <Group title={t('diff.added')} count={diff.added.length} empty={t('diff.none')}>
        {diff.added.map((d) => (
          <li key={d.key}>
            <code>{d.key}</code> = <code>{show(d.value)}</code>
          </li>
        ))}
      </Group>
      <Group title={t('diff.changed')} count={diff.changed.length} empty={t('diff.none')}>
        {diff.changed.map((d) => (
          <li key={d.key}>
            <code>{d.key}</code> : <code>{show(d.from)}</code> → <code>{show(d.to)}</code>
          </li>
        ))}
      </Group>
      <Group title={t('diff.removed')} count={diff.removed.length} empty={t('diff.none')}>
        {diff.removed.map((d) => (
          <li key={d.key}>
            <code>{d.key}</code> (<code>{show(d.value)}</code>)
          </li>
        ))}
      </Group>
    </div>
  );
}

function Group({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="text-sm font-medium">
        {title} ({count})
      </h3>
      {count === 0 ? (
        <p className="text-xs text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs break-all">{children}</ul>
      )}
    </section>
  );
}
