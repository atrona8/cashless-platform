'use client';
// ORG-13b, import des associations code ↔ puce (`importClaimCodeAssociations`). Le CSV de l'imprimeur part tel quel
// en corps `csv` : il n'est jamais relu, affiché ni gardé (A11). Le résultat ne montre que des numéros de ligne et
// des motifs de refus (jamais le contenu d'une ligne ni un code).
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES } from './messages';

const MAX_BYTES = 1024 * 1024;
const SHOWN_REJECTED = 50;

type Result = Ok<'importClaimCodeAssociations'>;

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

export function ClaimAssociations({
  batchId,
  codesOrdered,
  readOnly,
}: {
  batchId: string;
  codesOrdered: boolean;
  readOnly: boolean;
}) {
  const t = useT(BATCH_MESSAGES);
  const { operatorId, can } = useStaff();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  // Le fichier lui-même (jamais son texte) ; lu au moment de l'envoi, sans copie gardée.
  const file = useRef<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  if (!can('importClaimCodeAssociations')) return null;

  const choose = (f: File | undefined): void => {
    file.current = null;
    setFileError(null);
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setFileError(t('assoc.tooLarge'));
      return;
    }
    file.current = f;
  };
  const close = (): void => {
    file.current = null;
    setFileError(null);
    setOpen(false);
  };
  const reason = (code: string): string => {
    const key = `assoc.reason.${code}`;
    const text = t(key);
    return text === key ? t('assoc.reason.unknown') : text;
  };

  return (
    <div className="mt-4">
      {codesOrdered && !readOnly ? (
        <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
          {t('assoc.open')}
        </Button>
      ) : null}
      {result ? (
        <div className="mt-3" role="status">
          <p className="text-sm">
            {t('assoc.result', { accepted: result.accepted, rejected: result.rejected.length })}
          </p>
          {result.rejected.length > 0 ? (
            <>
              <h3 className="mt-2 text-sm font-semibold">{t('assoc.rejected.title')}</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-ink2">
                {result.rejected.slice(0, SHOWN_REJECTED).map((r) => (
                  <li key={`${r.line}-${r.reason}`}>
                    {t('assoc.rejected.line', { line: r.line, reason: reason(r.reason) })}
                  </li>
                ))}
              </ul>
              {result.rejected.length > SHOWN_REJECTED ? (
                <p className="mt-1 text-xs text-ink3">
                  {t('assoc.rejected.more', { n: result.rejected.length - SHOWN_REJECTED })}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      {open ? (
        <WriteDialog<Result>
          title={t('assoc.title')}
          summary={
            <>
              <p>{t('assoc.summary')}</p>
              <div className="mt-3 space-y-1">
                <Label htmlFor="assoc-file">{t('assoc.file')}</Label>
                <Input
                  id="assoc-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => choose(e.target.files?.[0])}
                />
                {fileError ? (
                  <p role="alert" className="text-xs text-red">
                    {fileError}
                  </p>
                ) : null}
              </div>
            </>
          }
          confirmLabel={t('assoc.confirm')}
          run={async (idempotencyKey) => {
            const f = file.current;
            if (!f) {
              setFileError((e) => e ?? t('assoc.noFile'));
              throw new ApiFailure({ status: 400, code: 'VALIDATION_FAILED' });
            }
            try {
              return await bffPost<Result>(
                'importClaimCodeAssociations',
                { operator_id: operatorId, batch_id: batchId },
                undefined,
                { idempotencyKey, csv: await readText(f) },
              );
            } catch (err) {
              if (err instanceof ApiFailure && (err.status === 400 || err.status === 422)) {
                setFileError(t('assoc.malformed'));
              }
              throw err;
            }
          }}
          onDone={(r) => {
            setResult({ accepted: r.accepted, rejected: r.rejected });
            close();
          }}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
