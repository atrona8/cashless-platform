import { AccountScreen } from '@/features/account/account-screen';
import { getBoConfig } from '@/server/config';

// L'émetteur est lu côté serveur à chaque requête ; lui seul est transmis au navigateur.
export const dynamic = 'force-dynamic';

export default function AccountPage() {
  return <AccountScreen issuer={getBoConfig().oidcIssuer} />;
}
