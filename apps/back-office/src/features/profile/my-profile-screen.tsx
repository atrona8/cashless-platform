'use client';
// Mon profil (mission K, FR-004) : date de naissance, sexe, ville, quartier, photo, numéro vérifié par code.
// Jamais bloquant. Les données ne vivent que dans l'état des composants et dans le corps des requêtes : ni URL,
// ni stockage, ni journal ; la photo s'affiche depuis la réponse authentifiée (URL `data:`).
import { useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { PROFILE_MESSAGES } from './messages';
import { PHOTO_TYPES, checkPhotoFile, photoSrc, readAsBase64, type PhotoType } from './photo';
import { WriteAction } from './write-action';

type Profile = Ok<'getMyStaffUserProfile'>;
const SEXES = ['FEMALE', 'MALE', 'UNDISCLOSED'] as const;
const PHONE = /^\+[1-9][0-9]{6,14}$/;
const CODE = /^[0-9]{6}$/;
export const PROFILE_KEY = ['getMyStaffUserProfile'] as const;

/** Date du jour au format `AAAA-MM-JJ` (fuseau local), borne haute du sélecteur. */
function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function MyProfileScreen() {
  const t = useT(PROFILE_MESSAGES);
  const locale = useLocale();
  const q = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: () => bffGet<Profile>('getMyStaffUserProfile'),
    retry: false,
  });
  return (
    <>
      <PageHeader
        title={t('my.title')}
        subtitle={t('my.subtitle')}
        back={{ href: `/${locale}/account`, label: t('my.back') }}
      />
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? (
        <div className="flex flex-col gap-6">
          <Badge tone={q.data.complete ? 'ok' : 'warn'}>
            {q.data.complete ? t('status.complete') : t('status.incomplete')}
          </Badge>
          <InfoCard profile={q.data} />
          <PhotoCard profile={q.data} />
          <PhoneCard profile={q.data} />
        </div>
      ) : null}
    </>
  );
}

function InfoCard({ profile }: { profile: Profile }) {
  const t = useT(PROFILE_MESSAGES);
  const qc = useQueryClient();
  const id = useId();
  const [birth, setBirth] = useState<string | null>(profile.birth_date);
  const [sex, setSex] = useState<string>(profile.sex ?? '');
  const [city, setCity] = useState(profile.city ?? '');
  const [district, setDistrict] = useState(profile.district ?? '');
  const [errors, setErrors] = useState<{ birth?: string; sex?: string }>({});
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState(0);
  const form = useRef({ birth, sex, city, district });
  form.current = { birth, sex, city, district };

  const validate = (): boolean => {
    const f = form.current;
    const next: { birth?: string; sex?: string } = {};
    if (!f.birth) next.birth = t('form.birthDate.required');
    else if (f.birth > today()) next.birth = t('form.birthDate.future');
    else if (f.birth < '1900-01-01') next.birth = t('form.birthDate.old');
    if (!(SEXES as readonly string[]).includes(f.sex)) next.sex = t('form.sex.required');
    setErrors(next);
    return !next.birth && !next.sex;
  };
  const run = async (idempotencyKey: string) => {
    const f = form.current;
    await bffPost(
      'putMyStaffUserProfile',
      {},
      {
        birth_date: f.birth,
        sex: f.sex,
        city: f.city.trim() === '' ? null : f.city.trim(),
        district: f.district.trim() === '' ? null : f.district.trim(),
      },
      { idempotencyKey },
    );
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('form.title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex max-w-md flex-col gap-4">
        <DateField
          id={`${id}-birth`}
          label={t('form.birthDate')}
          value={birth}
          max={today()}
          min="1900-01-01"
          error={errors.birth ?? null}
          onChange={(v) => {
            setBirth(v);
            setSaved(false);
          }}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-sex`}>{t('form.sex')}</Label>
          <select
            id={`${id}-sex`}
            className="h-9 rounded-r border border-line2 bg-surface px-3 text-sm"
            value={sex}
            aria-invalid={errors.sex ? true : undefined}
            onChange={(e) => {
              setSex(e.target.value);
              setSaved(false);
            }}
          >
            <option value="">{t('form.sex.choose')}</option>
            {SEXES.map((s) => (
              <option key={s} value={s}>
                {t(`sex.${s}`)}
              </option>
            ))}
          </select>
          {errors.sex ? (
            <p role="alert" className="text-xs text-red">
              {errors.sex}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-city`}>{t('form.city')}</Label>
          <Input
            id={`${id}-city`}
            maxLength={80}
            value={city}
            autoComplete="off"
            onChange={(e) => {
              setCity(e.target.value);
              setSaved(false);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-district`}>{t('form.district')}</Label>
          <Input
            id={`${id}-district`}
            maxLength={80}
            value={district}
            autoComplete="off"
            onChange={(e) => {
              setDistrict(e.target.value);
              setSaved(false);
            }}
          />
        </div>
        <WriteAction
          key={version}
          label={t('form.save')}
          run={run}
          onBeforeSubmit={validate}
          onDone={() => {
            setSaved(true);
            setVersion((v) => v + 1);
            void qc.invalidateQueries({ queryKey: PROFILE_KEY });
          }}
        />
        {saved ? (
          <Banner tone="success" role="status">
            {t('form.saved')}
          </Banner>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PhotoCard({ profile }: { profile: Profile }) {
  const t = useT(PROFILE_MESSAGES);
  const qc = useQueryClient();
  const id = useId();
  const file = useRef<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  // La photo n'est lue que si elle existe ; aucune mise en cache au-delà de l'écran.
  const photo = useQuery({
    queryKey: ['getMyStaffProfilePhoto'],
    queryFn: () => bffGet<Ok<'getMyStaffProfilePhoto'>>('getMyStaffProfilePhoto'),
    enabled: profile.has_photo,
    retry: false,
    gcTime: 0,
  });
  const src = profile.has_photo ? photoSrc(photo.data) : null;
  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: PROFILE_KEY });
    void qc.removeQueries({ queryKey: ['getMyStaffProfilePhoto'] });
  };
  const upload = async (idempotencyKey: string) => {
    const f = file.current;
    if (!f) return;
    const data = await readAsBase64(f);
    await bffPost(
      'putMyStaffProfilePhoto',
      {},
      { media_type: f.type as PhotoType, data_base64: data },
      { idempotencyKey },
    );
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('photo.title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex max-w-md flex-col gap-4">
        {src ? (
          <img src={src} alt={t('photo.alt')} className="h-32 w-32 rounded-r2 object-cover" />
        ) : (
          <p className="text-sm text-ink2">
            {profile.has_photo && photo.error ? t('photo.loadFailed') : t('photo.none')}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-file`}>{t('photo.choose')}</Label>
          <input
            ref={input}
            id={`${id}-file`}
            type="file"
            accept={PHOTO_TYPES.join(',')}
            className="text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setNotice(null);
              file.current = null;
              setChosen(false);
              if (!f) return setError(null);
              const check = checkPhotoFile(f);
              if (check !== 'ok') return setError(t(`photo.${check}`));
              setError(null);
              file.current = f;
              setChosen(true);
            }}
          />
          {error ? (
            <p role="alert" className="text-xs text-red">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <WriteAction
            key={`up-${version}`}
            label={t('photo.send')}
            run={upload}
            disabled={!chosen}
            onDone={() => {
              file.current = null;
              setChosen(false);
              if (input.current) input.current.value = '';
              setNotice(t('photo.saved'));
              setVersion((v) => v + 1);
              refresh();
            }}
          />
          {profile.has_photo ? (
            <WriteAction
              key={`rm-${version}`}
              label={t('photo.remove')}
              variant="destructive"
              run={(idempotencyKey) =>
                bffPost('deleteMyStaffProfilePhoto', {}, undefined, { idempotencyKey })
              }
              onDone={() => {
                setNotice(t('photo.removed'));
                setVersion((v) => v + 1);
                refresh();
              }}
            />
          ) : null}
        </div>
        {notice ? (
          <Banner tone="success" role="status">
            {notice}
          </Banner>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PhoneCard({ profile }: { profile: Profile }) {
  const t = useT(PROFILE_MESSAGES);
  const qc = useQueryClient();
  const id = useId();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [version, setVersion] = useState(0);
  const state = useRef({ phone, code, challenge });
  state.current = { phone, code, challenge };
  const reset = (): void => {
    setPhone('');
    setCode('');
    setChallenge(null);
    setError(null);
    setVersion((v) => v + 1);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('phone.title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex max-w-md flex-col gap-4">
        <p className="flex items-center gap-2 text-sm">
          <span className="text-ink2">{t('phone.current')}</span>
          <span>{profile.phone ?? t('phone.none')}</span>
          {profile.phone ? (
            <Badge tone={profile.phone_verified ? 'ok' : 'warn'}>
              {profile.phone_verified ? t('phone.verified') : t('phone.unverified')}
            </Badge>
          ) : null}
        </p>
        {challenge === null ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-phone`}>{t('phone.label')}</Label>
              <Input
                id={`${id}-phone`}
                type="tel"
                autoComplete="off"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setDone(false);
                }}
              />
            </div>
            <WriteAction
              key={`req-${version}`}
              label={t('phone.send')}
              onBeforeSubmit={() => {
                const ok = PHONE.test(state.current.phone.trim());
                setError(ok ? null : t('phone.invalid'));
                return ok;
              }}
              run={(idempotencyKey) =>
                bffPost<Ok<'requestStaffPhoneVerification'>>(
                  'requestStaffPhoneVerification',
                  {},
                  { phone: state.current.phone.trim() },
                  { idempotencyKey },
                )
              }
              onDone={(r) => {
                const c = (r as Ok<'requestStaffPhoneVerification'>).challenge_id;
                setChallenge(c);
                setVersion((v) => v + 1);
              }}
            />
          </>
        ) : (
          <>
            <Banner tone="info" role="status">
              {t('phone.sent')}
            </Banner>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-code`}>{t('phone.code')}</Label>
              <Input
                id={`${id}-code`}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <WriteAction
                key={`cf-${version}`}
                label={t('phone.confirm')}
                onBeforeSubmit={() => {
                  const ok = CODE.test(state.current.code.trim());
                  setError(ok ? null : t('phone.codeInvalid'));
                  return ok;
                }}
                run={(idempotencyKey) =>
                  bffPost(
                    'confirmStaffPhoneVerification',
                    {},
                    { challenge_id: state.current.challenge, code: state.current.code.trim() },
                    { idempotencyKey },
                  )
                }
                onDone={() => {
                  reset();
                  setDone(true);
                  void qc.invalidateQueries({ queryKey: PROFILE_KEY });
                }}
              />
              <Button type="button" variant="ghost" onClick={reset}>
                {t('phone.cancel')}
              </Button>
            </div>
          </>
        )}
        {error ? (
          <p role="alert" className="text-xs text-red">
            {error}
          </p>
        ) : null}
        {done ? (
          <Banner tone="success" role="status">
            {t('phone.done')}
          </Banner>
        ) : null}
      </CardContent>
    </Card>
  );
}
