'use client';
// Barres SVG d'une seule série (ADR-409) : une encre du thème, aucune bibliothèque, aucun attribut `style` (CSP). Le détail
// au survol est écrit au-dessus du graphe ; tous les chiffres sont dans le tableau de la carte (`ChartCard`).
import { useId, useState } from 'react';

export interface Bar {
  key: string;
  /** Étiquette courte, sous la barre ou à sa gauche. */
  label: string;
  value: number;
  /** Lecture complète d'une barre : « 1 juin, 20 h : 12 ventes, 5 000 UV ». */
  detail: string;
}

const W = 1000;
const H = 260;
const TOP = 12;
const BOTTOM = 24;
const LEFT = 64;
const MAX_BAR = 44;
const MAX_LABELS = 12;

/** Graduation ronde (1, 2 ou 5 × 10ⁿ) donnant quatre intervalles au plus. */
export function tickStep(max: number): number {
  if (max <= 4) return 1;
  const raw = max / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
}

/** Barres verticales dans l'ordre reçu (temps, heures de la journée). */
export function TimeBars({
  bars,
  title,
  format,
}: {
  bars: readonly Bar[];
  /** Résumé lu par les lecteurs d'écran. */
  title: string;
  format: (value: number) => string;
}) {
  const titleId = useId();
  const [active, setActive] = useState<string | null>(null);
  const step = tickStep(Math.max(0, ...bars.map((b) => b.value)));
  const top = Math.max(step, Math.ceil(Math.max(0, ...bars.map((b) => b.value)) / step) * step);
  const plot = H - TOP - BOTTOM;
  const y = (value: number): number => TOP + plot - (value / top) * plot;
  const slot = (W - LEFT) / Math.max(1, bars.length);
  const width = Math.min(Math.max(slot - 2, slot * 0.7), MAX_BAR);
  const every = Math.max(1, Math.ceil(bars.length / MAX_LABELS));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  return (
    <div>
      <p aria-hidden="true" className="h-5 text-right text-xs tabular-nums text-ink2">
        {bars.find((b) => b.key === active)?.detail}
      </p>
      <svg
        role="img"
        aria-labelledby={titleId}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        onMouseLeave={() => setActive(null)}
      >
        <title id={titleId}>{title}</title>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={LEFT} x2={W} y1={y(tick)} y2={y(tick)} className="stroke-line" />
            <text
              x={LEFT - 8}
              y={y(tick) + 4}
              textAnchor="end"
              className="fill-ink3 text-[11px] tabular-nums"
            >
              {format(tick)}
            </text>
          </g>
        ))}
        {bars.map((b, i) => {
          const middle = LEFT + i * slot + slot / 2;
          return (
            <g key={b.key}>
              {b.value > 0 ? (
                <rect
                  x={middle - width / 2}
                  y={y(b.value)}
                  width={width}
                  height={(b.value / top) * plot}
                  rx={Math.min(3, width / 4)}
                  className={active === b.key ? 'fill-gold' : 'fill-ink'}
                />
              ) : null}
              {i % every === 0 ? (
                <text x={middle} y={H - 6} textAnchor="middle" className="fill-ink3 text-[11px]">
                  {b.label}
                </text>
              ) : null}
              {/* Zone de survol : toute la colonne, plus large que la barre. */}
              <rect
                data-bar={b.key}
                x={middle - slot / 2}
                y={TOP}
                width={slot}
                height={plot}
                className="fill-transparent"
                onMouseEnter={() => setActive(b.key)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const ROW = 34;

/** Barres horizontales d'un classement : nom et valeur écrits, dix lignes au plus (le tableau porte le reste). */
export function RankBars({
  bars,
  title,
  format,
}: {
  bars: readonly Bar[];
  title: string;
  format: (value: number) => string;
}) {
  const titleId = useId();
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <svg
      role="img"
      aria-labelledby={titleId}
      viewBox={`0 0 ${W} ${bars.length * ROW}`}
      className="w-full"
    >
      <title id={titleId}>{title}</title>
      {bars.map((b, i) => (
        <g key={b.key}>
          <title>{b.detail}</title>
          <rect x="0" y={i * ROW} width={W} height={ROW} className="fill-transparent" />
          <text x="0" y={i * ROW + 14} className="fill-ink text-[13px]">
            {b.label.length > 100 ? `${b.label.slice(0, 99)}…` : b.label}
          </text>
          <text
            x={W}
            y={i * ROW + 14}
            textAnchor="end"
            className="fill-ink2 text-[13px] tabular-nums"
          >
            {format(b.value)}
          </text>
          <rect x="0" y={i * ROW + 20} width={W} height="6" rx="3" className="fill-sunk" />
          {b.value > 0 ? (
            <rect
              x="0"
              y={i * ROW + 20}
              width={Math.max(3, (b.value / max) * W)}
              height="6"
              rx="3"
              className="fill-ink"
            />
          ) : null}
        </g>
      ))}
    </svg>
  );
}
