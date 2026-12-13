'use client';
// Invitation non bloquante (mission K) : si le profil est incomplet, un bandeau discret propose de le compléter.
// Une lecture par session ; « Plus tard » masque le bandeau pour la session ; une erreur de lecture n'affiche rien ;
// aucun écran n'est jamais bloqué. Aucune valeur du profil n'est stockée : seul un drapeau « masqué » l'est.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { PROFILE_MESSAGES } from './messages';

const DISMISSED = 'bo-profile-reminder-dismissed';
const PROFILE_KEY = ['getMyStaffUserProfile'] as const;

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISSED) === '1';
  } catch {
    return false;
  }
}

export function ProfileReminder() {
  const t = useT(PROFILE_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(readDismissed()), []);
  const q = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: () => bffGet<Ok<'getMyStaffUserProfile'>>('getMyStaffUserProfile'),
    enabled: can('getMyStaffUserProfile'),
    staleTime: Infinity,
    retry: false,
  });
  if (hidden || q.isError || !q.data || q.data.complete !== false) return null;
  return (
    <div className="px-7 pt-4">
      <Banner tone="info" role="region" aria-label={t('reminder.aria')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{t('reminder.text')}</span>
          <span className="flex items-center gap-2">
            <Link className="text-sm font-medium underline" href={`/${locale}/account/profile`}>
              {t('reminder.link')}
            </Link>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                try {
                  window.sessionStorage.setItem(DISMISSED, '1');
                } catch {
                  // stockage refusé : le bandeau ne revient qu'au prochain chargement
                }
                setHidden(true);
              }}
            >
              {t('reminder.later')}
            </Button>
          </span>
        </div>
      </Banner>
    </div>
  );
}
