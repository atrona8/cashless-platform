'use client';
import { Suspense } from 'react';
import { ApprovalsScreen } from '@/features/approvals/approvals-screen';

export default function ApprovalsPage() {
  return (
    <Suspense>
      <ApprovalsScreen />
    </Suspense>
  );
}
