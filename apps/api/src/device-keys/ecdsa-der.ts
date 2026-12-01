// Conversion de signature ECDSA P-256 : DER (X9.62, rendu par `kms:Sign`) <-> JOSE `r||s` de 64 octets (RFC 7518
// §3.4). Refus strict (mission 12b-2, research R-02) : une signature de KMS qui n'est pas exactement la forme
// canonique minimale n'est pas convertie. Aucun message d'erreur ne reproduit un octet de la signature.
const COMPONENT_BYTES = 32;
const JOSE_BYTES = 2 * COMPONENT_BYTES;
/** Ordre n du groupe P-256 : une composante r ou s valide est dans [1, n-1] (FIPS 186-5). */
const P256_ORDER = Buffer.from(
  'ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551',
  'hex',
);
const TAG_SEQUENCE = 0x30;
const TAG_INTEGER = 0x02;
const SHORT_FORM_LIMIT = 0x80;

function refuse(reason: string): never {
  throw new Error(`Signature ECDSA DER refusée : ${reason}`);
}

/** Lit un INTEGER à `offset` ; rend les 32 octets de la composante et l'offset suivant. */
function readComponent(der: Uint8Array, offset: number): { value: Buffer; next: number } {
  if (der[offset] !== TAG_INTEGER) refuse('entier attendu');
  const length = der[offset + 1];
  if (length === undefined || length >= SHORT_FORM_LIMIT) refuse('longueur d’entier non permise');
  if (length === 0 || length > COMPONENT_BYTES + 1) refuse('taille d’entier hors borne');
  const start = offset + 2;
  const end = start + length;
  if (end > der.length) refuse('séquence tronquée');
  const first = der[start]!;
  if ((first & 0x80) !== 0) refuse('entier négatif');
  let body = der.subarray(start, end);
  if (body.length > 1 && first === 0x00) {
    if ((body[1]! & 0x80) === 0) refuse('zéro de tête superflu');
    body = body.subarray(1);
  }
  if (body.length > COMPONENT_BYTES) refuse('composante trop longue');
  if (body.every((byte) => byte === 0)) refuse('composante nulle');
  const value = Buffer.alloc(COMPONENT_BYTES);
  Buffer.from(body).copy(value, COMPONENT_BYTES - body.length);
  if (Buffer.compare(value, P256_ORDER) >= 0) refuse('composante hors de l’ordre du groupe');
  return { value, next: end };
}

/** DER `SEQUENCE { INTEGER r, INTEGER s }` -> `r||s` (64 octets, copie neuve). */
export function derToJose(der: Uint8Array): Buffer {
  if (der.length < 8) refuse('trop courte');
  if (der[0] !== TAG_SEQUENCE) refuse('séquence attendue');
  const sequenceLength = der[1]!;
  if (sequenceLength >= SHORT_FORM_LIMIT) refuse('longueur de séquence non permise');
  if (sequenceLength !== der.length - 2) refuse('longueur de séquence incohérente');
  const r = readComponent(der, 2);
  const s = readComponent(der, r.next);
  if (s.next !== der.length) refuse('octets en trop');
  return Buffer.concat([r.value, s.value]);
}

function encodeInteger(component: Uint8Array): Buffer {
  let start = 0;
  while (start < component.length && component[start] === 0) start += 1;
  if (start === component.length) throw new Error('Signature JOSE refusée : composante nulle');
  const body = Buffer.from(component.subarray(start));
  const signed = (body[0]! & 0x80) !== 0 ? Buffer.concat([Buffer.from([0x00]), body]) : body;
  return Buffer.concat([Buffer.from([TAG_INTEGER, signed.length]), signed]);
}

/** `r||s` (64 octets) -> DER canonique minimal. Sert aux tests et au faux. */
export function joseToDer(raw: Uint8Array): Buffer {
  if (raw.length !== JOSE_BYTES) throw new Error('Signature JOSE refusée : 64 octets attendus');
  const r = encodeInteger(raw.subarray(0, COMPONENT_BYTES));
  const s = encodeInteger(raw.subarray(COMPONENT_BYTES));
  return Buffer.concat([Buffer.from([TAG_SEQUENCE, r.length + s.length]), r, s]);
}
