'use client';
import { useState } from 'react';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import type { OperationId } from '@/generated/operation-roles';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { DEVICES_MESSAGES } from './messages';
import { REASON_MAX, useDeviceAction, type DeviceActionOp } from './use-device-action';

/** Actions proposées selon le statut lu (confort d'affichage : l'API juge). Statut inconnu : aucune. */
const ACTIONS: Record<string, readonly DeviceActionOp[]> = {
  ACTIVE: ['suspendDevice', 'revokeDevice'],
  SUSPENDED: ['reactivateDevice', 'revokeDevice'],
  REVOKED: [],
};
const KEY: Record<DeviceActionOp, string> = {
  suspendDevice: 'suspend',
  reactivateDevice: 'reactivate',
  revokeDevice: 'revoke',
};

export function DeviceActions({ deviceId, status }: { deviceId: string; status: string }) {
  const t = useT(DEVICES_MESSAGES);
  const { can } = useStaff();
  const [open, setOpen] = useState<DeviceActionOp | null>(null);
  if (status === 'REVOKED') {
    return (
      <Banner tone="warn" className="mt-4">
        {t('revoked.final')}
      </Banner>
    );
  }
  const ops = (ACTIONS[status] ?? []).filter((op) => can(op as OperationId));
  if (ops.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {ops.map((op) => (
        <Button
          key={op}
          type="button"
          variant={op === 'revokeDevice' ? 'destructive' : 'default'}
          onClick={() => setOpen(op)}
        >
          {t(`action.${KEY[op]}`)}
        </Button>
      ))}
      {/* Fermé de lui-même si le statut relu ne permet plus l'action (409) ; `key` : une clé par action. */}
      {open && ops.includes(open) ? (
        <ActionDialog key={open} deviceId={deviceId} op={open} onClose={() => setOpen(null)} />
      ) : null}
    </div>
  );
}

function ActionDialog({
  deviceId,
  op,
  onClose,
}: {
  deviceId: string;
  op: DeviceActionOp;
  onClose: () => void;
}) {
  const t = useT(DEVICES_MESSAGES);
  const k = KEY[op];
  const { run, onDone } = useDeviceAction(deviceId, op, {
    tooShort: t('reason.tooShort'),
    conflict: t('conflict'),
  });
  const destructive = op === 'revokeDevice';
  return (
    <WriteDialog
      title={t(`${k}.title`)}
      summary={
        <>
          {destructive ? (
            <Banner tone="danger" className="mb-2">
              {t('revoke.warning')}
            </Banner>
          ) : null}
          <p>{t(`${k}.summary`)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {t('reason.hint', { min: 10, max: REASON_MAX })}
          </p>
        </>
      }
      reason={{
        label: t('reason.label'),
        required: true,
        maxLength: REASON_MAX,
        pointer: '/reason',
      }}
      destructive={destructive}
      confirmLabel={t(`${k}.confirm`)}
      run={run}
      onDone={(detail) => {
        onDone(detail);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
