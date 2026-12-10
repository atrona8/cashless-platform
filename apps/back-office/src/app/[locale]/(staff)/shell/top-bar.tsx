'use client';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { Breadcrumb } from './breadcrumb';
import { EventSwitcher } from './event-switcher';
import { LanguageSwitcher } from './language-switcher';

export function TopBar() {
  return (
    <header className="flex h-14 items-center gap-4 border-b border-line bg-surface px-6">
      <Breadcrumb />
      <div className="ml-auto flex items-center gap-3.5">
        <EventSwitcher />
        <NotificationBell />
        <LanguageSwitcher />
      </div>
    </header>
  );
}
