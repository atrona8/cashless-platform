import { SupportProfileScreen } from '@/features/profile/support-profile-screen';

// `operator` (identifiant opaque du prestataire) n'est lu que pour la plateforme ; aucune donnée du profil ici.
export default async function SupportProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ operator?: string | string[] }>;
}) {
  const { kind, id } = await params;
  const { operator } = await searchParams;
  return (
    <SupportProfileScreen
      kind={kind}
      id={id}
      operator={typeof operator === 'string' ? operator : null}
    />
  );
}
