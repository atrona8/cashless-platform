'use client';
import { Suspense } from 'react';
import { MediaList } from '@/features/media/media-list';

export default function MediaPage() {
  return (
    <Suspense>
      <MediaList />
    </Suspense>
  );
}
