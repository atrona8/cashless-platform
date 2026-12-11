// Libellés clairs des conditions de passage de statut (`StatusCondition.code`) et des types d'anomalie (demande du
// porteur du 10/12/2026 : plus de code brut à l'écran). Un code que le back-office ne connaît pas encore garde le texte
// de l'API (condition) ou s'affiche tel quel (anomalie).
import type { TFunction } from '@/lib/i18n';

export function conditionLabel(t: TFunction, code: string): string {
  const key = `condition.${code}`;
  const text = t(key);
  return text === key ? code : text;
}

export function conditionAction(
  t: TFunction,
  code: string,
  detail: string | null | undefined,
): string {
  const key = `condition.${code}.action`;
  const text = t(key);
  return text === key ? (detail ?? '') : text;
}

export function anomalyLabel(t: TFunction, kind: string): string {
  const key = `kind.${kind}`;
  const text = t(key);
  return text === key ? kind : text;
}
