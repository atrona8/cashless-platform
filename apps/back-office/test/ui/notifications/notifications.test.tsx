jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { BELL_REFRESH_MS, NotificationBell } from '@/features/notifications/notification-bell';
import { NotificationsScreen } from '@/features/notifications/notifications-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '33333333-3333-4333-8333-333333333333';
const note = (over: Record<string, unknown> = {}) => ({
  id: '44444444-4444-4444-8444-444444444441',
  kind: 'CLOSING_REMINDER',
  event_id: EVENT,
  event_name: 'Nuits de Gorée 2026',
  expected_step: 'CLOSING',
  reminder_no: 2,
  reminders_before_escalation: 3,
  created_at: '2026-12-09T08:00:00Z',
  read_at: null,
  ...over,
});
const page = (data: unknown[], hasMore = false) => ({
  data,
  has_more: hasMore,
  next_cursor: hasMore ? 'c2' : null,
});

beforeEach(() => jest.clearAllMocks());

describe('cloche (COM-08)', () => {
  it('affiche le nombre non lu et mène à la page', async () => {
    get.mockResolvedValue({ count: 3 });
    renderWithShell(<NotificationBell />, { roles: ['ORGANIZER_ADMIN'] });
    const link = await screen.findByRole('link', { name: 'Notifications, 3 non lues' });
    expect(link).toHaveAttribute('href', '/fr/notifications');
    expect(link).toHaveTextContent('3');
    expect(get).toHaveBeenCalledWith('getStaffNotificationUnreadCount');
  });

  it('plus de 99 : « 99+ »', async () => {
    get.mockResolvedValue({ count: 250 });
    renderWithShell(<NotificationBell />, { roles: ['SUPERVISOR'] });
    await waitFor(() => expect(screen.getByRole('link')).toHaveTextContent('99+'));
  });

  it('plateforme ou erreur de lecture : cloche vide, aucune erreur affichée', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    const r = renderWithShell(<NotificationBell />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    const link = await screen.findByRole('link', { name: 'Notifications, aucune non lue' });
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(link.textContent).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('relue toutes les 60 secondes', async () => {
    jest.useFakeTimers();
    try {
      get.mockResolvedValue({ count: 1 });
      renderWithShell(<NotificationBell />, { roles: ['ORGANIZER_ADMIN'] });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(10);
      });
      expect(get).toHaveBeenCalledTimes(1);
      expect(BELL_REFRESH_MS).toBe(60_000);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(BELL_REFRESH_MS + 10);
      });
      expect(get).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('page Notifications (COM-08)', () => {
  it('sépare non lues et lues, libellés « Rappel n sur 3 » et « Escalade », lien vers la clôture', async () => {
    get.mockResolvedValue(
      page([
        note(),
        note({
          id: '44444444-4444-4444-8444-444444444442',
          kind: 'CLOSING_ESCALATION',
          event_name: 'Dakar Sound Week',
          reminder_no: 3,
        }),
        note({
          id: '44444444-4444-4444-8444-444444444443',
          reminder_no: 1,
          read_at: '2026-12-09T09:00:00Z',
        }),
      ]),
    );
    renderWithShell(<NotificationsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(
      await screen.findByText('Rappel 2 sur 3 : clôture de Nuits de Gorée 2026'),
    ).toBeVisible();
    expect(screen.getByText('Escalade : clôture de Dakar Sound Week')).toBeVisible();
    expect(screen.getByText('Rappel 1 sur 3 : clôture de Nuits de Gorée 2026')).toBeVisible();
    expect(screen.getByText('Rappel 2 sur 3')).toBeVisible();
    expect(screen.getByText('Escalade')).toBeVisible();
    expect(screen.getByText('Lu')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Marquer comme lu' })).toHaveLength(2);
    const links = screen.getAllByRole('link', { name: 'Ouvrir la clôture' });
    expect(links[0]).toHaveAttribute('href', `/fr/events/${EVENT}/closing`);
    expect(screen.getByRole('heading', { name: /Non lues/ })).toHaveTextContent('(2)');
    expect(screen.getByRole('heading', { name: /Lues/ })).toHaveTextContent('(1)');
  });

  it('vide : texte explicatif', async () => {
    get.mockResolvedValue(page([]));
    renderWithShell(<NotificationsScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Aucune notification pour le moment/)).toBeVisible();
  });

  it('« Marquer comme lu » : appel avec clé, liste et cloche relues', async () => {
    get
      .mockResolvedValueOnce(page([note()]))
      .mockResolvedValue(page([note({ read_at: '2026-12-10T09:00:00Z' })]));
    post.mockResolvedValue(note({ read_at: '2026-12-10T09:00:00Z' }));
    const user = userEvent.setup();
    renderWithShell(<NotificationsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Marquer comme lu' }));
    expect(post).toHaveBeenCalledWith(
      'markStaffNotificationRead',
      { notification_id: '44444444-4444-4444-8444-444444444441' },
      undefined,
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Lu')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Marquer comme lu' })).toBeNull();
    expect(screen.getByText('Aucune notification non lue.')).toBeVisible();
  });

  it('échec du marquage : message, bouton de nouveau disponible', async () => {
    get.mockResolvedValue(page([note()]));
    post.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    const user = userEvent.setup();
    renderWithShell(<NotificationsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Marquer comme lu' }));
    // Le message vient de l'API (messageForFailure), pas d'un texte fixe de l'écran.
    expect(await screen.findByText('Cet élément est introuvable.')).toBeVisible();
    expect(screen.queryByText(/n'a pas pu être marquée comme lue/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Marquer comme lu' })).toBeEnabled();
  });

  it('échec inattendu du marquage : texte de repli de l’écran', async () => {
    get.mockResolvedValue(page([note()]));
    post.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderWithShell(<NotificationsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await user.click(await screen.findByRole('button', { name: 'Marquer comme lu' }));
    expect(await screen.findByText(/n'a pas pu être marquée comme lue/)).toBeVisible();
  });

  it('erreur de lecture : bandeau avec reprise', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<NotificationsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByRole('alert')).toBeVisible();
  });

  it('en anglais', async () => {
    get.mockResolvedValue(page([note()]));
    renderWithShell(<NotificationsScreen />, { roles: ['ORGANIZER_ADMIN'], locale: 'en' });
    expect(
      await screen.findByText('Reminder 2 of 3: closing of Nuits de Gorée 2026'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mark as read' })).toBeVisible();
  });
});
