'use client';
import { ConfigLevel } from '@/features/config/config-level';
import { ProfileList } from '@/features/jurisdictions/profile-list';

// PLT-05 : profils de législation, puis le niveau PLATFORM de la configuration (ancien BO-06 et BO-07).
export default function JurisdictionsPage() {
  return (
    <>
      <ProfileList />
      <ConfigLevel level="platform" embedded />
    </>
  );
}
