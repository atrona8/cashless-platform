'use client';
import type { ReactNode } from 'react';
import { ShellProvider } from './shell-context';
import { SideNav } from './side-nav';
import { TopBar } from './top-bar';
import { OfflineBoundary } from './offline-boundary';
import { ProfileReminder } from '@/features/profile/profile-reminder';

export function Shell({ children }: { children: ReactNode }) {
  return (
    <ShellProvider>
      <div className="grid min-h-screen grid-cols-[248px_minmax(0,1fr)]">
        <SideNav />
        <div className="flex min-w-0 flex-col">
          <TopBar />
          <OfflineBoundary>
            <ProfileReminder />
            <main className="w-full max-w-[1360px] px-7 pb-8 pt-6">{children}</main>
          </OfflineBoundary>
        </div>
      </div>
    </ShellProvider>
  );
}
