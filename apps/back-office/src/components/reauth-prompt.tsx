'use client';
// Invite de réauthentification : le bouton ouvre `/auth/reauth` sur un vrai clic (jamais bloqué par le navigateur).
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { useCommonT } from '@/lib/i18n';

export function ReauthPrompt({ onReauthenticate }: { onReauthenticate: () => void }) {
  const tc = useCommonT();
  return (
    <Banner tone="warn" role="alert">
      <div className="flex items-center justify-between gap-3">
        <span>{tc('write.reauth.required')}</span>
        <Button type="button" size="sm" variant="secondary" onClick={onReauthenticate}>
          {tc('write.reauth.button')}
        </Button>
      </div>
    </Banner>
  );
}
