'use client';
// Section « Apparence » de Mon compte : trois vrais boutons radio (système, clair, sombre).
// Le choix s'applique tout de suite (attribut `data-theme` de <html>) et s'écrit dans un
// cookie non sensible ; aucun appel réseau.
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCommonT } from '@/lib/i18n';
import {
  THEME_PREFERENCES,
  parseThemePreference,
  themeAttribute,
  themeCookieString,
  type ThemePreference,
} from '@/lib/theme';

const OPTION = [
  'flex cursor-pointer items-center gap-2 rounded-r border border-line2 bg-surface px-3 py-2',
  'has-[:checked]:border-ink has-[:checked]:font-medium',
  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
  'has-[:focus-visible]:outline-ink',
].join(' ');

export function ThemeSetting({ initial = 'system' }: { initial?: ThemePreference }) {
  const t = useCommonT();
  const [pref, setPref] = useState<ThemePreference>(initial);

  function choose(value: string) {
    const next = parseThemePreference(value);
    setPref(next);
    const attr = themeAttribute(next);
    if (attr) document.documentElement.dataset.theme = attr;
    else delete document.documentElement.dataset.theme;
    document.cookie = themeCookieString(next, window.location.protocol === 'https:');
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('theme.title')}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-ink2">{t('theme.hint')}</legend>
          <div className="flex flex-wrap gap-2">
            {THEME_PREFERENCES.map((value) => (
              <label key={value} className={OPTION}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={pref === value}
                  onChange={(e) => choose(e.target.value)}
                  className="size-4 accent-ink"
                />
                {t(`theme.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  );
}
