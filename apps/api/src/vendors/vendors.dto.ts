// Corps et réponses des routes des vendeurs (mission 5b, lot WP09 ; mission AL, WP10 :
// `VendorPosAccess` ; contrat : `Vendor`, `VendorPage`, `VendorCreate`, `VendorPinChange`,
// `VendorStatusChange`, `VendorSessionOpen`, `VendorSession`, `TerminalVendorList` ;
// contracts/vendors.md).
//
// Règles tenues ici :
// - le PIN fait exactement 6 chiffres (`PIN_PATTERN` du lot WP08) ; tout refus est rendu SANS
//   ÉCHO : ni la valeur reçue, ni un nom de champ inconnu (qui pourrait être la valeur) dans
//   `detail` ;
// - les réponses sont des listes blanches : jamais `pin`, `pin_hash`, `failed_attempts`,
//   `locked_at` (la vue `vendor_public` ne les expose d'ailleurs pas, A20).
import type { components } from '@cashless/contracts';
import { isUuid, objectBody, unprocessable } from '../organization/platform/platform.dto';
import { PIN_PATTERN } from '../common/pin-pattern';

export type Vendor = components['schemas']['Vendor'];
export type VendorStatus = components['schemas']['VendorStatus'];
export type VendorSession = components['schemas']['VendorSession'];
export type TerminalVendor = components['schemas']['TerminalVendor'];
export type TerminalVendorList = components['schemas']['TerminalVendorList'];
export type VendorCreated = components['schemas']['VendorCreated'];
export type VendorPinSelfChange = components['schemas']['VendorPinSelfChange'];
export type VendorPosAccess = components['schemas']['VendorPosAccess'];

/** Points de vente au plus d'une habilitation `SELECTED` (contrat). */
export const POS_ACCESS_MAX = 100;

export const VENDOR_STATUSES: readonly VendorStatus[] = ['ACTIVE', 'DISABLED'];
/** Longueur maximale du nom (contrat et contrainte `vendor_display_name`). */
export const DISPLAY_NAME_MAX = 80;

/** Colonnes de la vue `vendor_public` (alias `v`) et les points de vente des habilitations
 * ouvertes. */
export const VENDOR_COLUMNS = `v.id, v.merchant_id, v.display_name, v.status, v.locked,
  v.pos_access, ARRAY(SELECT a.pos_id::text FROM vendor_pos_authorization a
         WHERE a.vendor_id = v.id AND a.revoked_at IS NULL ORDER BY a.pos_id) AS pos_ids`;

export interface VendorRow {
  id: string;
  merchant_id: string;
  display_name: string;
  status: VendorStatus;
  locked: boolean;
  pos_access: VendorPosAccess['access'];
  pos_ids: string[];
}

/** Ligne de `vendor_public` → `Vendor` : liste blanche des champs. */
export function vendorDto(row: VendorRow): Vendor {
  return {
    vendor_id: row.id,
    merchant_id: row.merchant_id,
    display_name: row.display_name,
    status: row.status,
    locked: row.locked,
    pos_access: posAccessDto(row),
  };
}

export function posAccessDto(row: Pick<VendorRow, 'pos_access' | 'pos_ids'>): VendorPosAccess {
  return row.pos_access === 'SELECTED'
    ? { access: 'SELECTED', pos_ids: row.pos_ids }
    : { access: 'ALL' };
}

export interface TerminalVendorRow {
  id: string;
  display_name: string;
  locked: boolean;
  pin_set: boolean;
}

/** Vendeur de l'écran de connexion : identifiant, nom et état, rien d'autre (A22 ; jamais
 * d'empreinte). */
export function terminalVendorDto(row: TerminalVendorRow): TerminalVendor {
  return {
    vendor_id: row.id,
    display_name: row.display_name,
    state: row.locked ? 'LOCKED' : row.pin_set ? 'ACTIVE' : 'TO_ACTIVATE',
  };
}

export interface VendorSessionRow {
  vendor_session_id: string;
  vendor_id: string;
  vendor_display_name: string;
  expires_at: Date;
}

export function vendorSessionDto(row: VendorSessionRow): VendorSession {
  return {
    vendor_session_id: row.vendor_session_id,
    vendor_id: row.vendor_id,
    vendor_display_name: row.vendor_display_name,
    expires_at: row.expires_at.toISOString(),
  };
}

// ------------------------------------------------------------------ Corps

/** Champs inconnus refusés (`additionalProperties: false`), sans citer leur nom. */
function onlyFields(body: Record<string, unknown>, allowed: readonly string[]): void {
  if (Object.keys(body).some((key) => !allowed.includes(key)))
    throw unprocessable('Champ inconnu dans le corps de la requête.');
}

/** PIN de 6 chiffres (chaîne) ; sinon `422 VALIDATION_FAILED`, sans écho de la valeur. */
export function pinField(body: Record<string, unknown>): string {
  const pin = body.pin;
  if (typeof pin !== 'string' || !PIN_PATTERN.test(pin))
    throw unprocessable('pin : exactement 6 chiffres attendus.');
  return pin;
}

function displayNameField(body: Record<string, unknown>): string {
  const value = body.display_name;
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length < 1 || trimmed.length > DISPLAY_NAME_MAX)
    throw unprocessable(`display_name : texte de 1 à ${DISPLAY_NAME_MAX} caractères.`);
  return trimmed;
}

export interface VendorCreateInput {
  displayName: string;
}

/**
 * Corps `VendorCreate` : le nom seul (ADR-307). Un `pin` envoyé est un champ inconnu : `422`, sans
 * écho. Un administrateur ne tape jamais le PIN d'un vendeur.
 */
export function parseVendorCreate(raw: unknown): VendorCreateInput {
  const body = objectBody(raw);
  onlyFields(body, ['display_name']);
  return { displayName: displayNameField(body) };
}

/** Corps `VendorPinChange` (réinitialisation, R-28) : aucun champ ; tout champ, `pin` compris,
 * est refusé. */
export function parseVendorPinReset(raw: unknown): void {
  onlyFields(raw === undefined || raw === null ? {} : objectBody(raw), []);
}

const CODE_PATTERN = /^[0-9]{8}$/;

/** Corps `VendorActivation` : `code` (8 chiffres) et `pin` (6 chiffres), rien d'autre ; sans
 * écho. */
export function parseVendorActivation(raw: unknown): { code: string; pin: string } {
  const body = objectBody(raw);
  onlyFields(body, ['code', 'pin']);
  if (typeof body.code !== 'string' || !CODE_PATTERN.test(body.code))
    throw unprocessable('code : exactement 8 chiffres attendus.');
  return { code: body.code, pin: pinField(body) };
}

/** Corps `VendorPinSelfChange` : `old_pin` et `new_pin` (6 chiffres chacun) ; sans écho. */
export function parseVendorPinSelfChange(raw: unknown): { oldPin: string; newPin: string } {
  const body = objectBody(raw);
  onlyFields(body, ['old_pin', 'new_pin']);
  const one = (name: 'old_pin' | 'new_pin'): string => {
    const value = body[name];
    if (typeof value !== 'string' || !PIN_PATTERN.test(value))
      throw unprocessable(`${name} : exactement 6 chiffres attendus.`);
    return value;
  };
  return { oldPin: one('old_pin'), newPin: one('new_pin') };
}

/** Corps `VendorPosAccess` : `ALL` sans `pos_ids`, ou `SELECTED` avec 1 à 100 points de vente
 * distincts. */
export function parseVendorPosAccess(raw: unknown): VendorPosAccess {
  const body = objectBody(raw);
  onlyFields(body, ['access', 'pos_ids']);
  const { access, pos_ids: ids } = body;
  if (access === 'ALL' && ids === undefined) return { access };
  if (access !== 'SELECTED')
    throw unprocessable('access : ALL sans pos_ids, ou SELECTED avec pos_ids.');
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > POS_ACCESS_MAX || !ids.every(isUuid))
    throw unprocessable(`pos_ids : de 1 à ${POS_ACCESS_MAX} identifiants de points de vente.`);
  const posIds = (ids as string[]).map((id) => id.toLowerCase());
  if (new Set(posIds).size !== posIds.length) throw unprocessable('pos_ids : sans doublon.');
  return { access, pos_ids: posIds };
}

/** Corps `VendorStatusChange`. */
export function parseVendorStatusChange(raw: unknown): VendorStatus {
  const body = objectBody(raw);
  onlyFields(body, ['status']);
  const status = body.status;
  if (typeof status !== 'string' || !(VENDOR_STATUSES as readonly string[]).includes(status))
    throw unprocessable(`status : valeurs permises ${VENDOR_STATUSES.join(', ')}.`);
  return status as VendorStatus;
}

export interface VendorSessionOpenInput {
  vendorId: string;
  pin: string;
}

/**
 * Corps `VendorSessionOpen`. PIN mal formé : `422 VALIDATION_FAILED` sans écho (openapi.yaml,
 * `openVendorSession` et `VendorSessionOpen.pin`), contrôlé AVANT toute lecture : le refus ne dit
 * rien du vendeur, et aucun essai n'est compté.
 */
export function parseVendorSessionOpen(raw: unknown): VendorSessionOpenInput {
  const body = objectBody(raw);
  onlyFields(body, ['vendor_id', 'pin']);
  const vendorId = body.vendor_id;
  if (!isUuid(vendorId)) throw unprocessable('vendor_id : identifiant attendu.');
  return { vendorId: vendorId.toLowerCase(), pin: pinField(body) };
}

/** Filtre `status` de `listVendors` (400 sur une valeur inconnue). */
export function parseVendorStatusFilter(raw: string | undefined): VendorStatus | undefined {
  if (raw === undefined) return undefined;
  if (!(VENDOR_STATUSES as readonly string[]).includes(raw))
    throw unprocessable('status : valeur inconnue.');
  return raw as VendorStatus;
}
