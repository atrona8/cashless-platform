import { ProfileDetail } from '@/features/jurisdictions/profile-detail';

export default async function JurisdictionProfilePage({
  params,
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;
  return <ProfileDetail profileId={profileId} />;
}
