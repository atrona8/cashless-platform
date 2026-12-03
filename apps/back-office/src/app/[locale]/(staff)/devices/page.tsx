'use client';
import { Suspense } from 'react';
import { DevicesScreen } from '@/features/devices/devices-screen';

export default function DevicesPage() {
  return (
    <Suspense>
      <DevicesScreen />
    </Suspense>
  );
}
