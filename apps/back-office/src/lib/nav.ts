import type { OperationId } from '@/generated/operation-roles';
import type { Locale } from '@/lib/i18n';

export interface NavEntry {
  key: string;
  href(locale: Locale): string;
  op: OperationId;
  labelKey: string;
}

/** Menus du premier lot. Ventes et finances s'ouvrent depuis la fiche d'un événement. */
export const NAV: readonly NavEntry[] = [
  { key: 'events', href: (l) => `/${l}/events`, op: 'listEvents', labelKey: 'nav.events' },
  {
    key: 'anomalies',
    href: (l) => `/${l}/anomalies`,
    op: 'listAnomalies',
    labelKey: 'nav.anomalies',
  },
  { key: 'search', href: (l) => `/${l}/search`, op: 'searchMedia', labelKey: 'nav.search' },
  { key: 'devices', href: (l) => `/${l}/devices`, op: 'listDevices', labelKey: 'nav.devices' },
  {
    key: 'phoneModels',
    href: (l) => `/${l}/phone-models`,
    op: 'listPhoneModels',
    labelKey: 'nav.phoneModels',
  },
  {
    key: 'approvals',
    href: (l) => `/${l}/approvals`,
    op: 'listApprovalRequests',
    labelKey: 'nav.approvals',
  },
  { key: 'media', href: (l) => `/${l}/media`, op: 'listMedia', labelKey: 'nav.media' },
  {
    // Trois niveaux de configuration : `listOrganizerConfigVersions` couvre les rôles des deux autres
    // (PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN), la page ne propose que les niveaux permis.
    key: 'config',
    href: (l) => `/${l}/config`,
    op: 'listOrganizerConfigVersions',
    labelKey: 'nav.config',
  },
  { key: 'psp', href: (l) => `/${l}/psp`, op: 'listPspConfigurations', labelKey: 'nav.psp' },
];
