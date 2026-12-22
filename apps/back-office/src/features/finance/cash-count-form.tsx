'use client';
// ADR-422 : comptage d'une caisse dont le terminal est révoqué, par un superviseur, à l'aveugle. Aucun théorique
// n'est lu ni montré ici ; un autre superviseur ferme la session.
import { useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fractionDigitsOf, parseAmountMinor } from '@/features/cash-deposits/amount';
import { bffPost } from '@/lib/api/bff-client';
import type { components } from '@cashless/contracts';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { financeMessages } from './messages';

type OtherMethod = components['schemas']['OtherMethod'];
const METHODS: readonly OtherMethod[] = [
  'WAVE',
  'ORANGE_MONEY',
  'CARD_TPE',
  'BANK_TRANSFER',
  'OTHER',
];
/** Borne de l'API et de la base ; le contrat annonce 500, la plus stricte l'emporte. */
const NOTE_MAX = 200;

/** Une caisse vide se compte : zéro est admis, contrairement à un dépôt en banque. */
function parseCount(text: string, currency: string): number | null {
  const zero = /^0+(?:[.,](0+))?$/.exec(text.trim());
  if (zero) return (zero[1] ?? '').length <= fractionDigitsOf(currency) ? 0 : null;
  return parseAmountMinor(text, currency);
}

interface CountBody {
  counted_amount: number;
  counted_at: string;
  note?: string;
  other_totals?: { other_method: OtherMethod; amount: number }[];
}

export function CashCountForm({
  cashSessionId,
  currency,
  onCounted,
}: {
  cashSessionId: string;
  currency: string;
  onCounted: () => void;
}) {
  const t = useT(financeMessages);
  const tc = useCommonT();
  const [cash, setCash] = useState('');
  const [note, setNote] = useState('');
  const [others, setOthers] = useState<Partial<Record<OtherMethod, string>>>({});
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(new Set());
  const [done, setDone] = useState(false);
  // Corps figé à l'envoi : la reprise après la reconnexion porte la même clé, donc le même contenu.
  const body = useRef<CountBody | null>(null);
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<Ok<'countCashSession'>>(
        'countCashSession',
        { cash_session_id: cashSessionId },
        body.current!,
        { idempotencyKey },
      ),
    {
      onSuccess: () => {
        setDone(true);
        onCounted();
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  function onSubmit(ev: FormEvent): void {
    ev.preventDefault();
    if (pending) return;
    const wrong = new Set<string>();
    const amount = parseCount(cash, currency);
    if (amount === null) wrong.add('cash');
    const totals: { other_method: OtherMethod; amount: number }[] = [];
    for (const m of METHODS) {
      const text = others[m] ?? '';
      if (text.trim() === '') continue;
      const value = parseCount(text, currency);
      if (value === null) wrong.add(m);
      else totals.push({ other_method: m, amount: value });
    }
    setInvalid(wrong);
    if (amount === null || wrong.size > 0) return; // aucun appel
    const input = {
      counted_amount: amount,
      ...(note.trim() === '' ? {} : { note: note.trim() }),
      ...(totals.length === 0 ? {} : { other_totals: totals }),
    };
    // Même saisie renvoyée (coupure réseau) : même heure, donc même corps sous la même clé.
    if (
      !body.current ||
      JSON.stringify({ ...body.current, counted_at: undefined }) !== JSON.stringify(input)
    )
      body.current = { ...input, counted_at: new Date().toISOString() };
    void submit();
  }

  const field = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div key={id}>
      <Label htmlFor={`count-${id}`}>{label}</Label>
      <Input
        id={`count-${id}`}
        inputMode="decimal"
        value={value}
        disabled={pending}
        aria-invalid={invalid.has(id)}
        aria-describedby={invalid.has(id) ? `count-${id}-error` : undefined}
        onChange={(e) => set(e.target.value)}
      />
      {invalid.has(id) ? (
        <p id={`count-${id}-error`} role="alert" className="mt-1 text-xs text-red">
          {t('cash.count.invalid', { currency })}
        </p>
      ) : null}
    </div>
  );

  if (done)
    return (
      <Banner tone="success" className="mt-4 max-w-2xl" role="status">
        {t('cash.count.done')}
      </Banner>
    );
  return (
    <Card className="mt-4 max-w-2xl">
      <CardHeader>
        <CardTitle>{t('cash.count.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form noValidate autoComplete="off" onSubmit={onSubmit} className="space-y-3">
          <p className="text-sm text-ink2">{t('cash.count.help')}</p>
          {field('cash', t('cash.count.amount', { currency }), cash, setCash)}
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">{t('cash.count.others')}</legend>
            <p className="text-sm text-ink2">{t('cash.count.othersHelp', { currency })}</p>
            {METHODS.map((m) =>
              field(m, t(`otherMethod.${m}`), others[m] ?? '', (v) =>
                setOthers((o) => ({ ...o, [m]: v })),
              ),
            )}
          </fieldset>
          <div>
            <Label htmlFor="count-note">{t('cash.count.note')}</Label>
            <Input
              id="count-note"
              value={note}
              maxLength={NOTE_MAX}
              disabled={pending}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
          {failure && !needsReauth ? (
            <Banner tone={failure.status === 409 ? 'warn' : 'danger'}>
              {failure.status === 409 && failure.code === 'CONFLICT_STATE'
                ? t('cash.count.conflict')
                : messageForFailure(failure, tc)}
            </Banner>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? t('cash.count.sending') : t('cash.count.button')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
