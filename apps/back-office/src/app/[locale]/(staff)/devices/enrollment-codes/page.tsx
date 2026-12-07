'use client';
import { Suspense } from 'react';
import { EnrollmentCodesScreen } from '@/features/enrollment/enrollment-codes-screen';

export default function EnrollmentCodesPage() {
  return (
    <Suspense>
      <EnrollmentCodesScreen />
    </Suspense>
  );
}
