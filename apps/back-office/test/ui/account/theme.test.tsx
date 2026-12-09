import { fireEvent, screen } from '@testing-library/react';
import { AccountScreen } from '@/features/account/account-screen';
import { THEME_COOKIE, parseThemePreference, themeAttribute, themeCookieString } from '@/lib/theme';
import type { StaffProfile } from '@/lib/api/types';
import { renderWithShell } from '../support/render';

const profile: StaffProfile = {
  user_id: '22222222-2222-4222-8222-222222222222',
  display_name: 'Awa Plateforme',
  operator_id: null,
  assignments: [{ role: 'PLATFORM_ADMIN', scope_type: 'PLATFORM', scope_id: null }],
};
const ISSUER = 'https://id.example.test/realms/cashless';

describe('préférence de thème (fonction pure, liste fermée)', () => {
  it('valeurs valides conservées', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
  });
  it('absente ou invalide : système', () => {
    for (const v of [undefined, null, '', 'DARK', 'Light', 'blue', '<script>', 42, {}]) {
      expect(parseThemePreference(v)).toBe('system');
    }
  });
  it('attribut data-theme seulement pour un choix explicite', () => {
    expect(themeAttribute('system')).toBeUndefined();
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('dark')).toBe('dark');
  });
  it('cookie : Path=/, SameSite=Lax, un an, Secure selon le contexte, ni HttpOnly ni Domain', () => {
    const https = themeCookieString('dark', true);
    expect(https).toBe(`${THEME_COOKIE}=dark; Path=/; Max-Age=31536000; SameSite=Lax; Secure`);
    expect(themeCookieString('dark', false)).not.toContain('Secure');
    expect(https).not.toMatch(/Domain|HttpOnly/);
  });
});

describe('section Apparence de Mon compte', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
    document.cookie = `${THEME_COOKIE}=; Path=/; Max-Age=0`;
  });

  it('groupe de 3 boutons radio dans un fieldset nommé, système coché par défaut', () => {
    renderWithShell(<AccountScreen issuer={ISSUER} />, { profile });
    const group = screen.getByRole('group', { name: /Choisissez l'apparence/ });
    expect(group.tagName).toBe('FIELDSET');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Système' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Clair' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Sombre' })).not.toBeChecked();
  });

  it('coche le choix lu côté serveur', () => {
    renderWithShell(<AccountScreen issuer={ISSUER} theme="dark" />, { profile });
    expect(screen.getByRole('radio', { name: 'Sombre' })).toBeChecked();
  });

  it("un choix s'applique tout de suite et s'écrit dans le cookie", () => {
    renderWithShell(<AccountScreen issuer={ISSUER} />, { profile });
    fireEvent.click(screen.getByRole('radio', { name: 'Sombre' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.cookie).toContain(`${THEME_COOKIE}=dark`);
    expect(screen.getByRole('radio', { name: 'Sombre' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Clair' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.cookie).toContain(`${THEME_COOKIE}=light`);
    fireEvent.click(screen.getByRole('radio', { name: 'Système' }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(document.cookie).toContain(`${THEME_COOKIE}=system`);
  });

  it('libellés en anglais', () => {
    renderWithShell(<AccountScreen issuer={ISSUER} />, { profile, locale: 'en' });
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Light' })).toBeInTheDocument();
  });
});
