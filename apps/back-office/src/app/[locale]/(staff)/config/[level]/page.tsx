import { notFound, permanentRedirect } from 'next/navigation';
import { replacementOf } from '@/features/config/old-routes';

// Ancien BO-07 : redirection permanente vers l'écran qui porte le niveau (PLT-05, OPE-07, ORG-01).
export default async function ConfigLevelPage({
  params,
}: {
  params: Promise<{ locale: string; level: string }>;
}) {
  const { locale, level } = await params;
  const to = replacementOf(locale, level);
  if (to === null) notFound();
  permanentRedirect(to);
}
