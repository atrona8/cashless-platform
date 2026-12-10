'use client';
import { useId } from 'react';
import { Uv } from '@/components/uv';
import type { HourlyBucket } from '@/lib/hourly';
import { useCommonT, useLocale } from '@/lib/i18n';

const W = 600;
const H = 160;
/** Hauteur réservée aux montants (en haut) et aux heures (en bas). */
const TOP = 18;
const BOTTOM = 22;
/** Une barre ne s'étale jamais sur toute la largeur (une seule heure de ventes : un bloc illisible, 10/12/2026). */
const MAX_BAR = 44;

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
  const locale = useLocale();
  const slot = buckets.length ? W / buckets.length : W;
  const bar = Math.min(slot * 0.8, MAX_BAR);
  // Au-delà de 12 heures, une étiquette d'heure sur deux (ou trois…) pour rester lisible.
  const every = Math.max(1, Math.ceil(buckets.length / 12));
  const amount = (minor: number): string => new Intl.NumberFormat(locale).format(minor);
  const plot = H - TOP - BOTTOM;
  return (
    <figure className="space-y-2">
      <figcaption className="sr-only">{title}</figcaption>
      {buckets.length === 0 ? (
        <p className="text-sm text-ink2">{t('hourly.empty')}</p>
      ) : (
        <>
          <svg role="img" aria-labelledby={titleId} viewBox={`0 0 ${W} ${H}`} className="w-full">
            <title id={titleId}>
              {t('hourly.summary', {
                hours: buckets.length,
                peak: peak ? peak.hourStart.replace('T', ' ') : '',
                count: total,
              })}
            </title>
            <line
              x1="0"
              y1={H - BOTTOM}
              x2={W}
              y2={H - BOTTOM}
              className="stroke-line"
              strokeWidth="1"
            />
            {buckets.map((b, i) => {
              const h = (b.amountMinor / max) * plot;
              const x = i * slot + (slot - bar) / 2;
              const mid = i * slot + slot / 2;
              return (
                <g key={b.hourStart}>
                  <rect
                    x={x}
                    y={H - BOTTOM - h}
                    width={bar}
                    height={h}
                    rx="3"
                    className={b.amountMinor > 0 ? 'fill-ink' : 'fill-line'}
                  />
                  {b.amountMinor > 0 && (buckets.length <= 12 || b === peak) ? (
                    <text
                      x={mid}
                      y={H - BOTTOM - h - 5}
                      textAnchor="middle"
                      className="fill-ink2 text-[11px]"
                    >
                      {amount(b.amountMinor)}
                    </text>
                  ) : null}
                  {i % every === 0 ? (
                    <text x={mid} y={H - 6} textAnchor="middle" className="fill-ink3 text-[11px]">
                      {t('hourly.hourLabel', { hour: b.hourStart.slice(11, 13) })}
                    </text>
                  ) : null}
                </g>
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
