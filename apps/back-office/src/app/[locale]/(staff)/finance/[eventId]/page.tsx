'use client';
import { Suspense, use } from 'react';
import { FinancePage } from '@/features/finance/finance-page';

export default function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = use(params);
  return (
    <Suspense fallback={null}>
      <FinancePage eventId={eventId} />
    </Suspense>
  );
}
