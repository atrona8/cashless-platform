'use client';
import { Suspense } from 'react';
import { SearchScreen } from '@/features/search/search-screen';

export default function SearchPage() {
  return (
    <Suspense>
      <SearchScreen />
    </Suspense>
  );
}
