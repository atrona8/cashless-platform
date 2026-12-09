'use client';
// SUP-04 : deux demandes à deux personnes au détail d'un terminal (levée d'un numéro manquant, import du journal
// d'un terminal révoqué). Rien n'est exécuté à l'envoi : l'API répond 202 (demande `PENDING`), jamais présenté
// comme fait. Les refus de l'API (400, 409) sont affichés sous le champ motif, dans la langue de la personne.
import { useRef, useState } from 'react';
import Link from 'next/link';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { DEVICES_MESSAGES } from './messages';
import { reasonFailure, REASON_MAX, REASON_MIN } from './use-device-action';

/** Plafond du corps JSON de cette seule opération au relais (256 Kio, décision du porteur du 09/12/2026). */
export const JOURNAL_MAX_BYTES = 256 * 1024;
/** Fichier lu en mémoire : au-delà, refus avant lecture (le relais refuserait de toute façon). */
const FILE_READ_MAX_BYTES = 2 * JOURNAL_MAX_BYTES;
const SEQ_MAX = 9007199254740991;

interface Created {
  approval_request_id: string;
}
type Kind = 'waive' | 'import';

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

function is(err: unknown, code: string): err is ApiFailure {
  return err instanceof ApiFailure && (err.code === code || err.reason === code);
}

export function SupervisorActions({ deviceId, status }: { deviceId: string; status: string }) {
  const t = useT(DEVICES_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const [open, setOpen] = useState<Kind | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const showWaive = can('waiveSeqGap');
  const showImport = can('importDeviceJournal') && status === 'REVOKED';
  if (!showWaive && !showImport) return null;
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2">
        {showWaive ? (
          <Button type="button" variant="secondary" onClick={() => setOpen('waive')}>
            {t('waive.action')}
          </Button>
        ) : null}
        {showImport ? (
          <Button type="button" variant="secondary" onClick={() => setOpen('import')}>
            {t('import.action')}
          </Button>
        ) : null}
      </div>
      {created ? (
        <Banner tone="info" className="mt-3" role="status">
          {t('request.created')}{' '}
          <Link
            className="font-semibold underline"
            href={`/${locale}/approvals/${created.approval_request_id}`}
          >
            {t('request.link')}
          </Link>
        </Banner>
      ) : null}
      {open === 'waive' ? (
        <WaiveDialog
          deviceId={deviceId}
          onDone={(c) => {
            setCreated(c);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'import' ? (
        <ImportDialog
          deviceId={deviceId}
          onDone={(c) => {
            setCreated(c);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

interface DialogProps {
  deviceId: string;
  onDone: (c: Created) => void;
  onClose: () => void;
}

function WaiveDialog({ deviceId, onDone, onClose }: DialogProps) {
  const t = useT(DEVICES_MESSAGES);
  const [seq, setSeq] = useState('');
  const seqRef = useRef('');
  seqRef.current = seq;
  return (
    <WriteDialog<Created>
      title={t('waive.title')}
      summary={
        <>
          <p>{t('waive.summary')}</p>
          <div className="mt-3 space-y-1">
            <Label htmlFor="waive-seq">{t('waive.seq')}</Label>
            <Input
              id="waive-seq"
              type="number"
              inputMode="numeric"
              min={1}
              max={SEQ_MAX}
              step={1}
              value={seq}
              onChange={(e) => setSeq(e.target.value)}
            />
          </div>
          <p className="mt-2 text-xs text-ink3">
            {t('reason.hint', { min: REASON_MIN, max: REASON_MAX })}
          </p>
        </>
      }
      reason={{
        label: t('reason.label'),
        required: true,
        maxLength: REASON_MAX,
        pointer: '/reason',
      }}
      confirmLabel={t('waive.confirm')}
      run={async (idempotencyKey, reason) => {
        const n = Number(seqRef.current);
        if (!/^[0-9]+$/.test(seqRef.current) || !Number.isSafeInteger(n) || n < 1) {
          throw reasonFailure(400, 'VALIDATION_FAILED', t('waive.seqInvalid'));
        }
        if (reason.length < REASON_MIN) {
          throw reasonFailure(400, 'VALIDATION_FAILED', t('reason.tooShort'));
        }
        try {
          return await bffPost<Created>(
            'waiveSeqGap',
            { device_id: deviceId, seq: String(n) },
            { reason },
            { idempotencyKey },
          );
        } catch (err) {
          if (is(err, 'SEQ_GAP_NOT_FOUND')) {
            throw reasonFailure(409, 'SEQ_GAP_NOT_FOUND', t('waive.notFound'));
          }
          if (is(err, 'BATCH_IN_PROGRESS')) {
            throw reasonFailure(409, 'BATCH_IN_PROGRESS', t('batchInProgress'));
          }
          throw err;
        }
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}

function ImportDialog({ deviceId, onDone, onClose }: DialogProps) {
  const t = useT(DEVICES_MESSAGES);
  const batches = useRef<unknown[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    batches.current = null;
    setFileError(null);
    if (!file) return;
    if (file.size > FILE_READ_MAX_BYTES) {
      setFileError(t('import.tooLarge'));
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readText(file));
    } catch {
      setFileError(t('import.notJson'));
      return;
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      setFileError(t('import.notBatches'));
      return;
    }
    batches.current = parsed;
  }

  return (
    <WriteDialog<Created>
      title={t('import.title')}
      summary={
        <>
          <p>{t('import.summary')}</p>
          <div className="mt-3 space-y-1">
            <Label htmlFor="import-file">{t('import.file')}</Label>
            <Input
              id="import-file"
              type="file"
              accept="application/json,.json"
              onChange={(e) => void choose(e.target.files?.[0])}
            />
            {fileError ? (
              <p role="alert" className="text-xs text-red">
                {fileError}
              </p>
            ) : null}
            <p className="text-xs text-ink3">
              {t('import.limit', { kib: JOURNAL_MAX_BYTES / 1024 })}
            </p>
          </div>
          <p className="mt-2 text-xs text-ink3">
            {t('reason.hint', { min: REASON_MIN, max: REASON_MAX })}
          </p>
        </>
      }
      reason={{
        label: t('reason.label'),
        required: true,
        maxLength: REASON_MAX,
        pointer: '/reason',
      }}
      confirmLabel={t('import.confirm')}
      run={async (idempotencyKey, reason) => {
        if (!batches.current) {
          throw reasonFailure(400, 'VALIDATION_FAILED', fileError ?? t('import.noFile'));
        }
        if (reason.length < REASON_MIN) {
          throw reasonFailure(400, 'VALIDATION_FAILED', t('reason.tooShort'));
        }
        // Les lots partent tels que lus (aucune modification) ; seul le plafond du relais est contrôlé d'avance.
        const body = { batches: batches.current, reason };
        if (new Blob([JSON.stringify(body)]).size > JOURNAL_MAX_BYTES) {
          throw reasonFailure(413, 'PAYLOAD_TOO_LARGE', t('import.tooLarge'));
        }
        try {
          return await bffPost<Created>('importDeviceJournal', { device_id: deviceId }, body, {
            idempotencyKey,
          });
        } catch (err) {
          if (is(err, 'BATCH_IN_PROGRESS')) {
            throw reasonFailure(409, 'BATCH_IN_PROGRESS', t('batchInProgress'));
          }
          if (err instanceof ApiFailure && err.status === 409) {
            throw reasonFailure(409, err.code, t('import.conflict'));
          }
          if (err instanceof ApiFailure && err.status === 413) {
            throw reasonFailure(413, err.code, t('import.tooLarge'));
          }
          if (err instanceof ApiFailure && err.status === 400 && err.fieldErrors.length === 0) {
            throw reasonFailure(400, err.code, t('import.rejected'));
          }
          throw err;
        }
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
