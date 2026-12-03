// Sans 'use client' : utilisable par les composants serveur (layouts) comme par le client.
export type Locale = 'fr' | 'en';
export const LOCALES: readonly Locale[] = ['fr', 'en'];

export function isLocale(value: string): value is Locale {
  return value === 'fr' || value === 'en';
}
