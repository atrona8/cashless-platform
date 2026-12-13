'use client';
// Mon compte (COM-07) : profil déjà chargé par la coque, aucune lecture nouvelle. Les changements de mot de passe,
// de double authentification et de sessions se font sur le serveur d'identité : on y renvoie, rien n'est saisi ici.
import Link from 'next/link';
import { Inject, MARK } from '@/features/coherence/inject';
import { ObjectLabel } from '@/components/object-label';
import type { ObjectType } from '@/lib/names/types';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { enumLabel } from '@/features/staff/messages';
import type { ThemePreference } from '@/lib/theme';
import { ACCOUNT_MESSAGES } from './messages';
import { ThemeSetting } from './theme-setting';

/** `<émetteur>/account` : console de compte de Keycloak (ancres de la version non vérifiées : un seul lien). */
export function accountConsoleUrl(issuer: string): string {
  return `${issuer.replace(/\/+$/, '')}/account`;
}

export function AccountScreen({
  issuer,
  theme = 'system',
}: {
  issuer: string;
  theme?: ThemePreference;
}) {
  const t = useT(ACCOUNT_MESSAGES);
  const locale = useLocale();
  const { profile, can } = useStaff();
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('profile.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-ink2">{t('profile.name')}</dt>
              <dd>{profile.display_name}</dd>
              <dt className="text-ink2">{t('profile.operator')}</dt>
              <dd title={profile.operator_id ?? undefined}>
                {profile.operator_id ? (
                  <ObjectLabel type="operator" id={profile.operator_id} />
                ) : (
                  t('profile.platform')
                )}
              </dd>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('roles.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {profile.assignments.length === 0 ? (
              <p className="text-sm text-ink2">{t('roles.empty')}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {profile.assignments.map((a) => {
                  const scope = enumLabel(t, 'scope', a.scope_type);
                  return (
                    <li key={`${a.role}:${a.scope_type}:${a.scope_id ?? ''}`}>
                      <span className="font-medium">{enumLabel(t, 'role', a.role)}</span>
                      {' · '}
                      <span title={a.scope_id ?? undefined}>
                        {a.scope_id ? (
                          <Inject
                            text={t('roles.scope.one', { scope, id: MARK })}
                            node={<ScopeName type={a.scope_type} id={a.scope_id} />}
                          />
                        ) : (
                          t('roles.scope.all', { scope })
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
        {can('getMyStaffUserProfile') ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('profile.link')}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="text-ink2">{t('profile.linkHint')}</p>
              <Link className="font-medium text-ink underline" href={`/${locale}/account/profile`}>
                {t('profile.link')}
              </Link>
            </CardContent>
          </Card>
        ) : null}
        <ThemeSetting initial={theme} />
        <Card>
          <CardHeader>
            <CardTitle>{t('security.title')}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="text-ink2">{t('security.hint')}</p>
            <a
              className="font-medium text-ink underline"
              href={accountConsoleUrl(issuer)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('security.link')} {t('security.newTab')}
            </a>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

const SCOPE_TYPES: Record<string, ObjectType> = {
  OPERATOR: 'operator',
  ORGANIZER: 'organizer',
  EVENT: 'event',
  MERCHANT: 'merchant',
};

/** Objet de la portée d'un rôle : son nom si le type est lisible, sinon 8 caractères. */
function ScopeName({ type, id }: { type: string; id: string }) {
  const known = SCOPE_TYPES[type];
  return known ? <ObjectLabel type={known} id={id} /> : <span title={id}>{id.slice(0, 8)}</span>;
}
