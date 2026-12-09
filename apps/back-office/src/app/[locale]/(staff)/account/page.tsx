import { cookies } from 'next/headers';
import { AccountScreen } from '@/features/account/account-screen';
import { getBoConfig } from '@/server/config';
import { THEME_COOKIE, parseThemePreference } from '@/lib/theme';

// L'émetteur et le thème choisi sont lus côté serveur à chaque requête (le cookie du thème n'est pas sensible).
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const theme = parseThemePreference((await cookies()).get(THEME_COOKIE)?.value);
  return <AccountScreen issuer={getBoConfig().oidcIssuer} theme={theme} />;
}
