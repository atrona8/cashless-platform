'use client';
import { use } from 'react';
import { CashSessionPage } from '@/features/finance/cash-session-page';

export default function Page({
  params,
}: {
  params: Promise<{ eventId: string; cashSessionId: string }>;
}) {
  const { eventId, cashSessionId } = use(params);
  return <CashSessionPage eventId={eventId} cashSessionId={cashSessionId} />;
}
