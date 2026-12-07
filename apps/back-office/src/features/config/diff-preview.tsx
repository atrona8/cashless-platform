'use client';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import type { SettingsDiff } from './diff';
import { CONFIG_MESSAGES } from './messages';

const show = (v: unknown): string => JSON.stringify(v) ?? 'null';

/** Aperçu des différences : ajoutés, modifiés, retirés (trois groupes), en tableau avant / après. */
export function DiffPreview({ diff }: { diff: SettingsDiff }) {
  const t = useT(CONFIG_MESSAGES);
  const head = (
    <THead>
      <TR>
        <TH>{t('diff.col.key')}</TH>
        <TH>{t('diff.col.before')}</TH>
        <TH>{t('diff.col.after')}</TH>
      </TR>
    </THead>
  );
  return (
    <div className="space-y-4" aria-label={t('diff.title')}>
      <Group title={t('diff.added')} count={diff.added.length} empty={t('diff.none')} head={head}>
        {diff.added.map((d) => (
          <Line key={d.key} k={d.key} before="" after={show(d.value)} />
        ))}
      </Group>
      <Group
        title={t('diff.changed')}
        count={diff.changed.length}
        empty={t('diff.none')}
        head={head}
      >
        {diff.changed.map((d) => (
          <Line key={d.key} k={d.key} before={show(d.from)} after={show(d.to)} />
        ))}
      </Group>
      <Group
        title={t('diff.removed')}
        count={diff.removed.length}
        empty={t('diff.none')}
        head={head}
      >
        {diff.removed.map((d) => (
          <Line key={d.key} k={d.key} before={show(d.value)} after="" />
        ))}
      </Group>
    </div>
  );
}

function Line({ k, before, after }: { k: string; before: string; after: string }) {
  return (
    <TR>
      <TD>
        <code>{k}</code>
      </TD>
      <TD className="break-all text-ink2">{before ? <code>{before}</code> : null}</TD>
      <TD className="break-all font-semibold">{after ? <code>{after}</code> : null}</TD>
    </TR>
  );
}

function Group({
  title,
  count,
  empty,
  head,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  head: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="text-sm font-semibold">
        {title} ({count})
      </h3>
      {count === 0 ? (
        <p className="text-[12.5px] text-ink3">{empty}</p>
      ) : (
        <div className="mt-1 rounded-r2 border border-line">
          <Table>
            {head}
            <TBody>{children}</TBody>
          </Table>
        </div>
      )}
    </section>
  );
}
