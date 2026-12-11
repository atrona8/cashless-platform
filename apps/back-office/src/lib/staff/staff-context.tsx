'use client';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { OperationId } from '@/generated/operation-roles';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok, StaffProfile } from '@/lib/api/types';
import { useLocale } from '@/lib/i18n';
import { canCall } from '@/lib/roles';
import { Spinner } from '@/components/ui/spinner';
import { ErrorBanner } from '@/components/error-banner';
import { useCommonT } from '@/lib/i18n';

export interface StaffValue {
  profile: StaffProfile;
  roles: ReadonlySet<string>;
  /** `''` pour la plateforme (`operator_id` nul dans le profil). */
  operatorId: string;
  can(op: OperationId): boolean;
  onForbidden(): void;
}

const StaffContext = createContext<StaffValue | null>(null);

export function useStaff(): StaffValue {
  const value = useContext(StaffContext);
  if (!value) throw new Error('useStaff hors de StaffProvider');
  return value;
}

/**
 * Prestataire choisi par la plateforme (son profil n'en a pas) : tout ce qui est dessous lit `operatorId` comme
 * s'il venait du profil. L'API reste l'arbitre des droits.
 */
export function StaffOperatorScope({
  operatorId,
  children,
}: {
  operatorId: string;
  children: ReactNode;
}) {
  const base = useStaff();
  const value = useMemo(() => ({ ...base, operatorId }), [base, operatorId]);
  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}

/** Version qui ne lève pas : pour `ErrorBanner`, utilisable aussi hors du gabarit du personnel. */
export function useStaffOptional(): StaffValue | null {
  return useContext(StaffContext);
}

export function buildStaffValue(profile: StaffProfile, onForbidden: () => void): StaffValue {
  const roles = new Set(profile.assignments.map((a) => a.role));
  return {
    profile,
    roles,
    operatorId: profile.operator_id ?? '',
    can: (op) => canCall(roles, op),
    onForbidden,
  };
}

/** Fournisseur de test : un profil donné, aucun appel réseau (voir `test/ui/support/render.tsx`). */
export function TestStaffProvider({
  profile,
  onForbidden = () => undefined,
  children,
}: {
  profile: StaffProfile;
  onForbidden?: () => void;
  children: ReactNode;
}) {
  const value = useMemo(() => buildStaffValue(profile, onForbidden), [profile, onForbidden]);
  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}

export function StaffProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useCommonT();
  const query = useQuery({
    queryKey: ['staff'],
    queryFn: () => bffGet<Ok<'getStaffProfile'>>('getStaffProfile'),
  });
  const profile = query.data;
  const noAccess =
    (profile !== undefined && profile.assignments.length === 0) ||
    (query.error instanceof ApiFailure && query.error.status === 403);

  useEffect(() => {
    if (noAccess) router.replace(`/${locale}/no-access`);
  }, [noAccess, router, locale]);

  // Rôles retirés en cours de session : on relit le profil ; l'effet ci-dessus redirige s'il est vide ou en 403.
  const onForbidden = useMemo(
    () => () => void queryClient.invalidateQueries({ queryKey: ['staff'] }),
    [queryClient],
  );
  const value = useMemo(
    () => (profile ? buildStaffValue(profile, onForbidden) : null),
    [profile, onForbidden],
  );

  if (noAccess || query.isPending) return <Spinner aria-label={t('loading')} className="m-8" />;
  if (query.error || !value) {
    return (
      <div className="p-8">
        <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />
      </div>
    );
  }
  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}
