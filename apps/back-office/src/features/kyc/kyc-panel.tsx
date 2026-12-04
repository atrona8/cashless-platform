'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { KycForm } from './kyc-form';
import { KYC_MESSAGES } from './messages';
import { revokeKyc, type KycCreated, type KycRevocationRequest } from './use-kyc-write';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const REVOKE_REASON_MIN = 10;
export const REVOKE_REASON_MAX = 500; // le contrat ne fixe pas de maximum : plafond d'affichage

/**
 * Actions d'identification de la vue portefeuille. Le résultat de l'identification n'existe qu'en mémoire du
 * composant (jamais stocké) ; il sert à proposer la révocation de l'identification de la session.
 */
export function KycPanel({ walletId }: { walletId: string }) {
  const t = useT(KYC_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [created, setCreated] = useState<KycCreated | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [typedId, setTypedId] = useState('');
  const [invalidId, setInvalidId] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [request, setRequest] = useState<KycRevocationRequest | null>(null);
  const canCreate = can('createKycVerification');
  const canRevoke = can('revokeKycVerification');
  if (!canCreate && !canRevoke) return null;

  const candidate = typedId.trim() !== '' ? typedId.trim() : (created?.kyc_verification_id ?? '');

  function startRevoke(): void {
    if (!UUID.test(candidate)) {
      setInvalidId(true); // aucun appel avant un identifiant bien formé
      return;
    }
    setInvalidId(false);
    setRevokeId(candidate);
  }

  async function runRevoke(id: string, key: string, reason: string) {
    if (reason.length < REVOKE_REASON_MIN) {
      throw new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/reason', message: t('revoke.reasonShort') }],
      });
    }
    return revokeKyc(id, reason, key);
  }

  return (
    <div className="mt-6 space-y-4 border-t border-slate-200 pt-4">
      {canCreate ? (
        <Button type="button" onClick={() => setFormOpen(true)}>
          {t('identify.button')}
        </Button>
      ) : null}
      {formOpen ? (
        <KycForm
          walletId={walletId}
          onClose={() => setFormOpen(false)}
          onDone={(c) => {
            setCreated(c);
            setFormOpen(false);
            setShowDone(true);
            void queryClient.invalidateQueries({ queryKey: ['getWalletOverview', walletId] });
          }}
        />
      ) : null}
      {showDone && created ? (
        <Banner tone="info" role="status">
          <p className="font-medium">{t('done.title')}</p>
          <dl className="mt-1 text-sm">
            <div>
              {t('done.status')} : {t(`status.${created.status}`)}
            </div>
            <div>
              {t('done.type')} : {t(`idType.${created.id_type}`)}
            </div>
            <div>
              {t('done.country')} : {created.id_country}
            </div>
            <div>
              {t('done.expires')} : {created.id_expires_on}
            </div>
          </dl>
          <Button type="button" size="sm" variant="ghost" onClick={() => setShowDone(false)}>
            {t('done.close')}
          </Button>
        </Banner>
      ) : null}
      {canRevoke ? (
        <section aria-labelledby="kyc-revoke-title" className="space-y-2">
          <h3 id="kyc-revoke-title" className="text-sm font-medium">
            {t('revoke.section')}
          </h3>
          <p className="text-xs text-slate-600">{t('revoke.help')}</p>
          {created && typedId.trim() === '' ? (
            <p className="text-xs text-slate-600">{t('revoke.fromSession')}</p>
          ) : null}
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1 space-y-1">
              <Label htmlFor="kyc-revoke-id">{t('revoke.idLabel')}</Label>
              <Input
                id="kyc-revoke-id"
                value={typedId}
                autoComplete="off"
                onChange={(e) => setTypedId(e.target.value)}
              />
            </div>
            <Button type="button" variant="secondary" onClick={startRevoke}>
              {t('revoke.button')}
            </Button>
          </div>
          {invalidId ? (
            <p role="alert" className="text-sm text-red-700">
              {t('revoke.invalidId')}
            </p>
          ) : null}
        </section>
      ) : null}
      {revokeId ? (
        <WriteDialog
          key={revokeId}
          title={t('revoke.title')}
          summary={t('revoke.summary')}
          reason={{
            label: t('revoke.reason'),
            required: true,
            maxLength: REVOKE_REASON_MAX,
            pointer: '/reason',
          }}
          destructive
          confirmLabel={t('revoke.confirm')}
          run={(key, reason) => runRevoke(revokeId, key, reason)}
          onDone={(r) => {
            setRequest(r);
            setRevokeId(null);
            setTypedId(''); // champ vidé après l'envoi
            setCreated(null);
          }}
          onClose={() => setRevokeId(null)}
        />
      ) : null}
      {request ? (
        <Banner tone="info" role="status">
          <p className="font-medium">{t('revoke.created')}</p>
          <p className="text-sm">{t('revoke.createdText')}</p>
          <Link
            className="text-sm underline"
            href={`/${locale}/approvals/${request.approval_request_id}`}
          >
            {t('revoke.link')}
          </Link>
        </Banner>
      ) : null}
    </div>
  );
}
