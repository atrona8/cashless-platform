import type { ComponentType } from 'react';
import { LayoutDashboardPaths } from './icons/layout-dashboard';
import { CalendarPaths } from './icons/calendar';
import { StorePaths } from './icons/store';
import { MonitorSmartphonePaths } from './icons/monitor-smartphone';
import { UsersPaths } from './icons/users';
import { NfcPaths } from './icons/nfc';
import { TriangleAlertPaths } from './icons/triangle-alert';
import { FlagPaths } from './icons/flag';
import { BanknotePaths } from './icons/banknote';
import { FileTextPaths } from './icons/file-text';
import { SettingsPaths } from './icons/settings';
import { ShieldCheckPaths } from './icons/shield-check';
import { ScrollTextPaths } from './icons/scroll-text';
import { SearchPaths } from './icons/search';
import { BellPaths } from './icons/bell';
import { ChevronRightPaths } from './icons/chevron-right';
import { ChevronDownPaths } from './icons/chevron-down';
import { ArrowLeftPaths } from './icons/arrow-left';
import { CheckPaths } from './icons/check';
import { XPaths } from './icons/x';
import { ClockPaths } from './icons/clock';
import { LockPaths } from './icons/lock';
import { LogOutPaths } from './icons/log-out';
import { GlobePaths } from './icons/globe';
import { SmartphonePaths } from './icons/smartphone';
import { CreditCardPaths } from './icons/credit-card';
import { BuildingPaths } from './icons/building';
import { InfoPaths } from './icons/info';
import { CircleCheckPaths } from './icons/circle-check';
import { CircleXPaths } from './icons/circle-x';
import { DownloadPaths } from './icons/download';
import { UploadPaths } from './icons/upload';

export type IconName =
  | 'layout-dashboard'
  | 'calendar'
  | 'store'
  | 'monitor-smartphone'
  | 'users'
  | 'nfc'
  | 'triangle-alert'
  | 'flag'
  | 'banknote'
  | 'file-text'
  | 'settings'
  | 'shield-check'
  | 'scroll-text'
  | 'search'
  | 'bell'
  | 'chevron-right'
  | 'chevron-down'
  | 'arrow-left'
  | 'check'
  | 'x'
  | 'clock'
  | 'lock'
  | 'log-out'
  | 'globe'
  | 'smartphone'
  | 'credit-card'
  | 'building'
  | 'info'
  | 'circle-check'
  | 'circle-x'
  | 'download'
  | 'upload';

const PATHS: Record<IconName, ComponentType> = {
  'layout-dashboard': LayoutDashboardPaths,
  calendar: CalendarPaths,
  store: StorePaths,
  'monitor-smartphone': MonitorSmartphonePaths,
  users: UsersPaths,
  nfc: NfcPaths,
  'triangle-alert': TriangleAlertPaths,
  flag: FlagPaths,
  banknote: BanknotePaths,
  'file-text': FileTextPaths,
  settings: SettingsPaths,
  'shield-check': ShieldCheckPaths,
  'scroll-text': ScrollTextPaths,
  search: SearchPaths,
  bell: BellPaths,
  'chevron-right': ChevronRightPaths,
  'chevron-down': ChevronDownPaths,
  'arrow-left': ArrowLeftPaths,
  check: CheckPaths,
  x: XPaths,
  clock: ClockPaths,
  lock: LockPaths,
  'log-out': LogOutPaths,
  globe: GlobePaths,
  smartphone: SmartphonePaths,
  'credit-card': CreditCardPaths,
  building: BuildingPaths,
  info: InfoPaths,
  'circle-check': CircleCheckPaths,
  'circle-x': CircleXPaths,
  download: DownloadPaths,
  upload: UploadPaths,
};

/**
 * Icône Lucide servie par l'application (aucune dépendance, aucun attribut `style`).
 * Décorative (`aria-hidden`) sauf si `label` est donné.
 */
export function Icon({
  name,
  size = 18,
  className,
  label,
}: {
  name: IconName;
  size?: 14 | 16 | 18;
  className?: string;
  label?: string;
}) {
  const Paths = PATHS[name];
  const a11y = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...a11y}
    >
      <Paths />
    </svg>
  );
}
