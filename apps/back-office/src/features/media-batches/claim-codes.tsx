'use client';
// ORG-13b, commande des codes de rattachement (`issueClaimCodeOrder`). RÈGLE A11, à faire relire par une personne :
// la réponse est le fichier des codes imprimés, un secret. Elle est transformée en fichier téléchargé aussitôt
// (`Blob` + lien temporaire révoqué) puis OUBLIÉE : aucun état React, aucun stockage du navigateur, aucune adresse,
// aucune trace en console. Le serveur n'en garde que l'empreinte ; une seconde commande rend `409` (« codes déjà commandés »).
import { useState } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES } from './messages';

type Batch = Ok<'getMediaBatch'>;

/**
 * Télécharge `text` puis ne le garde pas : la fonction ne renvoie rien et le lien temporaire est révoqué.
 * Exportée pour le test qui prouve l'oubli.
 */
export function downloadOnce(text: string, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Révocation après le tour de boucle courant : le navigateur a déjà pris le fichier en charge.
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function ClaimCodeOrder({
  batch,
  readOnly,
  onOrdered,
}: {
  batch: Batch;
  readOnly: boolean;
  onOrdered: () => void;
}) {
  const t = useT(BATCH_MESSAGES);
  const { operatorId, can } = useStaff();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<'done' | 'already' | 'unexpected' | null>(null);
  if (batch.kind !== 'PUBLIC' || !can('issueClaimCodeOrder')) return null;
  const ordered = batch.claim_codes_issued || notice === 'already';

  const run = async (idempotencyKey: string): Promise<true> => {
    let data: unknown;
    try {
      data = await bffPost<unknown>(
        'issueClaimCodeOrder',
        { operator_id: operatorId, batch_id: batch.batch_id },
        undefined,
        { idempotencyKey },
      );
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) {
        // Second appel : aucun fichier n'est rendu. On le dit et on recharge le lot.
        setOpen(false);
        setNotice('already');
        onOrdered();
      }
      throw err;
    }
    // Le fichier du contrat est du CSV ; toute autre forme est quand même remise telle quelle, une seule fois.
    if (typeof data === 'string' && data.length > 0) {
      downloadOnce(data, `codes-rattachement-${batch.batch_id.slice(0, 8)}.csv`, 'text/csv');
    } else if (data !== undefined && data !== null) {
      downloadOnce(
        JSON.stringify(data),
        `codes-rattachement-${batch.batch_id.slice(0, 8)}.json`,
        'application/json',
      );
    } else {
      setOpen(false);
      setNotice('unexpected');
      throw new ApiFailure({ status: 502, code: 'UNEXPECTED_RESPONSE' });
    }
    data = undefined;
    return true;
  };

  return (
    <div className="mt-4">
      {notice === 'done' ? (
        <Banner tone="gold" className="mb-3" role="status">
          {t('claim.order.done')}
        </Banner>
      ) : null}
      {notice === 'unexpected' ? (
        <Banner tone="danger" className="mb-3" role="alert">
          {t('claim.order.unexpected')}
        </Banner>
      ) : null}
      {ordered ? (
        <Banner tone="info" role="status">
          {t('claim.order.already')}
        </Banner>
      ) : !readOnly ? (
        <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
          {t('claim.order.open')}
        </Button>
      ) : null}
      {open ? (
        <WriteDialog<true>
          title={t('claim.order.title')}
          summary={<p>{t('claim.order.warn')}</p>}
          confirmLabel={t('claim.order.confirm')}
          run={run}
          onDone={() => {
            setOpen(false);
            setNotice('done');
            onOrdered();
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}
