import { screen } from '@testing-library/react';
import { HourlyBars } from '@/components/hourly-bars';
import { hourlyBuckets, type HourlyBucket } from '@/lib/hourly';
import { renderWithShell } from '../support/render';

const sale = (occurred_at: string, amount: number, status = 'VALID') => ({
  occurred_at,
  amount,
  status,
});

describe('hourlyBuckets', () => {
  it("utilise le fuseau de l'événement", () => {
    const s = [sale('2026-12-04T23:30:00Z', 100)];
    expect(hourlyBuckets(s, 'Africa/Dakar')[0]!.hourStart).toBe('2026-12-04T23:00');
    expect(hourlyBuckets(s, 'Europe/Paris')[0]!.hourStart).toBe('2026-12-05T00:00');
  });

  it('exclut les ventes annulées', () => {
    const r = hourlyBuckets([
      sale('2026-12-04T10:10:00Z', 100),
      sale('2026-12-04T10:20:00Z', 900, 'REVERSED'),
    ]);
    expect(r).toEqual([{ hourStart: '2026-12-04T10:00', amountMinor: 100, count: 1 }]);
  });

  it('remplit les heures vides', () => {
    const r = hourlyBuckets([sale('2026-12-04T10:10:00Z', 100), sale('2026-12-04T13:10:00Z', 50)]);
    expect(r.map((b) => [b.hourStart, b.amountMinor])).toEqual([
      ['2026-12-04T10:00', 100],
      ['2026-12-04T11:00', 0],
      ['2026-12-04T12:00', 0],
      ['2026-12-04T13:00', 50],
    ]);
  });

  it('un fuseau invalide ou absent donne UTC', () => {
    const s = [sale('2026-12-04T23:30:00Z', 100)];
    expect(hourlyBuckets(s, 'Pas/UnFuseau')[0]!.hourStart).toBe('2026-12-04T23:00');
    expect(hourlyBuckets(s)[0]!.hourStart).toBe('2026-12-04T23:00');
  });

  it('coupe aux 168 dernières heures et rend [] sans vente', () => {
    const r = hourlyBuckets([sale('2026-11-01T00:00:00Z', 1), sale('2026-12-04T10:00:00Z', 2)]);
    expect(r).toHaveLength(168);
    expect(r[167]!.hourStart).toBe('2026-12-04T10:00');
    expect(hourlyBuckets([])).toEqual([]);
  });
});

describe('HourlyBars', () => {
  const buckets: HourlyBucket[] = [
    { hourStart: '2026-12-04T10:00', amountMinor: 100, count: 2 },
    { hourStart: '2026-12-04T11:00', amountMinor: 0, count: 0 },
  ];

  it('rend un graphique accessible avec tableau de repli, sans style', () => {
    const { container } = renderWithShell(
      <HourlyBars buckets={buckets} capped={false} timeZoneKnown title="Ventes par heure" />,
      { roles: ['ORGANIZER_ADMIN'] },
    );
    expect(
      screen.getByRole('img', { name: '2 heures, pic à 2026-12-04 10:00, 2 ventes' }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('table tbody tr')).toHaveLength(2);
    expect(screen.queryByText(/plafond de 500/)).toBeNull();
    expect(screen.queryByText(/fuseau de l'événement inconnu/)).toBeNull();
    expect(container.innerHTML).not.toContain('style=');
  });

  it('affiche les mentions plafond et UTC', () => {
    renderWithShell(<HourlyBars buckets={buckets} capped timeZoneKnown={false} title="t" />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(screen.getByText(/plafond de 500 ventes lues/)).toBeInTheDocument();
    expect(screen.getByText(/Heures en UTC/)).toBeInTheDocument();
  });

  it("affiche l'état vide", () => {
    const { container } = renderWithShell(
      <HourlyBars buckets={[]} capped={false} timeZoneKnown title="t" />,
      { roles: ['ORGANIZER_ADMIN'] },
    );
    expect(screen.getByText('Aucune vente sur la période')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
    expect(container.innerHTML).not.toContain('style=');
  });
});
