'use client';
import { useId } from 'react';
import { Uv } from '@/components/uv';
import type { HourlyBucket } from '@/lib/hourly';
import { useCommonT } from '@/lib/i18n';

const W = 600;
const H = 120;

/** Histogramme SVG des ventes par heure (aucune bibliothèque, aucun `style`), avec tableau de repli. */
export function HourlyBars({
  buckets,
  capped,
  timeZoneKnown,
  title,
}: {
  buckets: HourlyBucket[];
  capped: boolean;
  timeZoneKnown: boolean;
  title: string;
}) {
  const t = useCommonT();
  const titleId = useId();
  const max = Math.max(1, ...buckets.map((b) => b.amountMinor));
  const peak = buckets.reduce<HourlyBucket | undefined>(
    (p, b) => (!p || b.amountMinor > p.amountMinor ? b : p),
    undefined,
  );
  const total = buckets.reduce((n, b) => n + b.count, 0);
  const slot = buckets.length ? W / buckets.length : W;
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-medium text-ink">{title}</figcaption>
      {buckets.length === 0 ? (
        <p className="text-sm text-ink2">{t('hourly.empty')}</p>
      ) : (
        <>
          <svg
            role="img"
            aria-labelledby={titleId}
            viewBox={`0 0 ${W} ${H}`}
            className="h-32 w-full"
            preserveAspectRatio="none"
          >
            <title id={titleId}>
              {t('hourly.summary', {
                hours: buckets.length,
                peak: peak ? peak.hourStart.replace('T', ' ') : '',
                count: total,
              })}
            </title>
            <line x1="0" y1={H} x2={W} y2={H} className="stroke-line" strokeWidth="1" />
            {buckets.map((b, i) => {
              const h = (b.amountMinor / max) * (H - 2);
              return (
                <rect
                  key={b.hourStart}
                  x={i * slot + slot * 0.1}
                  y={H - h}
                  width={slot * 0.8}
                  height={h}
                  className={b.amountMinor > 0 ? 'fill-ink' : 'fill-line'}
                />
              );
            })}
          </svg>
          <details>
            <summary className="cursor-pointer text-sm text-ink2">{t('hourly.table')}</summary>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-ink3">
                  <th scope="col">{t('hourly.col.hour')}</th>
                  <th scope="col">{t('hourly.col.count')}</th>
                  <th scope="col">{t('hourly.col.amount')}</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((b) => (
                  <tr key={b.hourStart} className="border-t border-line">
                    <td>{b.hourStart.replace('T', ' ')}</td>
                    <td className="tabular-nums">{b.count}</td>
                    <td>
                      <Uv minor={b.amountMinor} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
      {capped ? <p className="text-xs text-ink3">{t('hourly.capped')}</p> : null}
      {!timeZoneKnown ? <p className="text-xs text-ink3">{t('hourly.utc')}</p> : null}
    </figure>
  );
}
