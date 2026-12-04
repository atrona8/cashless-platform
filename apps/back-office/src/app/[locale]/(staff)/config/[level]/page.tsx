import { notFound } from 'next/navigation';
import { ConfigLevel } from '@/features/config/config-level';
import { isLevel } from '@/features/config/levels';

// `organizer` sans identifiant : choix de l'organisateur ; tout autre niveau inconnu : introuvable.
export default async function ConfigLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isLevel(level)) notFound();
  return <ConfigLevel level={level} />;
}
