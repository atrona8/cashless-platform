'use client';
// Fiche du support (mission K, FR-015) : profil, numéro et photo d'un festivalier ou d'un membre du personnel.
// Chaque lecture est journalisée par l'API : la mention est affichée AVANT la lecture, qui ne part qu'au clic.
// Seuls des identifiants opaques sont dans l'adresse (type, identifiant, prestataire pour la plateforme) : jamais
// une valeur du profil. Rien n'est gardé au-delà de l'écran (`gcTime: 0`) ; aucun journal.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AccessDenied } from '@/components/access-denied';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loading } from '@/features/events/loading';
import type { OperationId } from '@/generated/operation-roles';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { BffOperationId } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { PROFILE_MESSAGES } from './messages';
import { photoSrc } from './photo';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SupportProfile {
  birth_date: string | null;
  sex: string | null;
  city: string | null;
  district: string | null;
  has_photo: boolean;
  complete: boolean;
  updated_at: string | null;
  phone?: string | null;
  phone_verified?: boolean;
}
interface Photo {
  media_type: string;
  data_base64: string;
}

type Kind = 'customer' | 'staff';
interface Route {
  profile: BffOperationId & OperationId;
  photo: BffOperationId & OperationId;
  params: Record<string, string>;
}

/** Opérations et paramètres selon le type de fiche et les droits ; `null` si aucune n'est permise. */
function routeFor(
  kind: Kind,
  id: string,
  operator: string | null,
  can: (op: OperationId) => boolean,
): Route | null {
  const key = kind === 'customer' ? 'customer_id' : 'user_id';
  const Name = kind === 'customer' ? 'Customer' : 'Staff';
  const direct = `get${Name}UserProfile` as const;
  if (can(direct))
    return {
      profile: direct,
      photo: `${direct}Photo` as Route['photo'],
      params: { [key]: id },
    };
  const viaOperator = `getOperator${Name}UserProfile` as const;
  if (can(viaOperator) && operator !== null)
    return {
      profile: viaOperator,
      photo: `${viaOperator}Photo` as Route['photo'],
      params: { operator_id: operator, [key]: id },
    };
  return null;
}

export function SupportProfileScreen({
  kind,
  id,
  operator = null,
}: {
  kind: string;
  id: string;
  operator?: string | null;
}) {
  const t = useT(PROFILE_MESSAGES);
  const { can } = useStaff();
  const valid = (kind === 'customer' || kind === 'staff') && UUID.test(id);
  const op = operator !== null && UUID.test(operator) ? operator : null;
  const anyRead =
    can('getCustomerUserProfile') ||
    can('getStaffUserProfile') ||
    can('getOperatorCustomerUserProfile') ||
    can('getOperatorStaffUserProfile');
  if (!anyRead) return <AccessDenied />;
  if (!valid) return <NotFoundProfile />;
  const route = routeFor(kind as Kind, id, op, can);
  if (!route) return <NotFoundProfile />;
  return (
    <Fiche
      kind={kind as Kind}
      route={route}
      title={t(kind === 'customer' ? 'support.titleCustomer' : 'support.titleStaff')}
    />
  );
}

function NotFoundProfile() {
  const t = useT(PROFILE_MESSAGES);
  return (
    <>
      <PageHeader title={t('support.notFound')} />
      <Banner tone="info">{t('support.notFound')}</Banner>
    </>
  );
}

function Fiche({ kind, route, title }: { kind: Kind; route: Route; title: string }) {
  const t = useT(PROFILE_MESSAGES);
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const back = {
    href: `/${locale}/${kind === 'customer' ? 'customers' : 'staff'}`,
    label: t('support.back'),
  };
  const profile = useQuery({
    queryKey: ['support-profile', route.profile, route.params],
    queryFn: () => bffGet<SupportProfile>(route.profile, route.params),
    enabled: open,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const hasPhoto = profile.data?.has_photo === true;
  const photo = useQuery({
    queryKey: ['support-profile-photo', route.photo, route.params],
    queryFn: () => bffGet<Photo>(route.photo, route.params),
    enabled: open && hasPhoto,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  if (!open)
    return (
      <>
        <PageHeader title={title} back={back} />
        <Banner tone="warn" role="note" className="mb-4">
          {t('support.notice')}
        </Banner>
        <Button onClick={() => setOpen(true)}>{t('support.open')}</Button>
      </>
    );
  if (profile.error instanceof ApiFailure && profile.error.status === 404)
    return (
      <>
        <PageHeader title={title} back={back} />
        <Banner tone="info">{t('support.notFound')}</Banner>
      </>
    );
  if (profile.error)
    return (
      <>
        <PageHeader title={title} back={back} />
        <ErrorBanner error={profile.error} onRetry={() => void profile.refetch()} />
      </>
    );
  if (!profile.data)
    return (
      <>
        <PageHeader title={title} back={back} />
        <Loading />
      </>
    );
  const p = profile.data;
  const src = photoSrc(photo.data);
  const empty = t('support.empty');
  const row = (label: string, value: string) => (
    <>
      <dt className="text-ink2">{label}</dt>
      <dd>{value}</dd>
    </>
  );
  return (
    <>
      <PageHeader title={title} back={back} />
      <Banner tone="warn" role="note" className="mb-4">
        {t('support.notice')}
      </Banner>
      <Card>
        <CardContent className="flex flex-col gap-4">
          {src ? (
            <img src={src} alt={t('photo.alt')} className="h-32 w-32 rounded-r2 object-cover" />
          ) : hasPhoto && photo.error ? (
            <p className="text-sm text-ink2">{t('photo.loadFailed')}</p>
          ) : null}
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
            {row(t('form.birthDate'), p.birth_date ?? empty)}
            {row(t('form.sex'), p.sex ? t(`sex.${p.sex}`) : empty)}
            {row(t('form.city'), p.city ?? empty)}
            {row(t('form.district'), p.district ?? empty)}
            {kind === 'staff'
              ? row(
                  t('phone.current'),
                  p.phone
                    ? `${p.phone} (${p.phone_verified ? t('phone.verified') : t('phone.unverified')})`
                    : empty,
                )
              : null}
            {row(t('support.updatedAt'), p.updated_at ?? empty)}
          </dl>
          <p className="text-sm text-ink2">
            {p.complete ? t('status.complete') : t('status.incomplete')}
          </p>
        </CardContent>
      </Card>
    </>
  );
}
