// Liste fermée : le registre du code est EXACTEMENT la liste de contracts/bff-operations.md (24 du premier lot +
// 27 du second + 22 de la mission 14d + 15 de la 14e + 31 de la 14f + 4 de la 14h + 16 de la 14i + 16 de la 14k + 18 de la 14m, ces dernières écrites en dur ci-dessous) ;
// ajouter ou retirer une opération sans mettre à jour le contrat fait échouer ce test (C-001).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { ADDED_14E } from './added-14e';
import { ADDED_RE } from './added-re';
import { ADDED_RS } from './added-rs';
import { ADDED_MU } from './added-mu';
import { ADDED_PE } from './added-pe';
import { ADDED_AL_SMS_POLICY } from './added-al';
import { ADDED_AU1 } from './added-au1';
import { ADDED_AU2 } from './added-au2';
import { ADDED_AU5 } from './added-au5';
import { ADDED_WP17 } from './added-wp17';
import { ADDED_AU3 } from './added-au3';
import { ADDED_AU } from './added-au';
import { ADDED_AU_MERCHANT_ADMINS } from './added-au-merchant-admins';
import { ADDED_14F } from './added-14f';
import { ADDED_14H } from './added-14h';
import { ADDED_14I } from './added-14i';
import { ADDED_14K } from './added-14k';
import { ADDED_14M } from './added-14m';
import { ADDED_E, TERMINAL_ONLY_E } from './added-e';
import { ADDED_14O } from './added-14o';
import { ADDED_K } from './added-k';
import { ADDED_UV } from './added-uv';
import { ADDED_STAFF_ACCOUNT } from './added-staff-account';
import { ADDED_PSP_SECRET } from './added-psp-secret';
import { ADDED_DESK_DEBT } from './added-desk-debt';

const FIRST_LOT = [
  'getStaffProfile',
  'listEvents',
  'getEvent',
  'getResolvedEventConfig',
  'listEventSales',
  'getSale',
  'listAnomalies',
  'classifyAnomaly',
  'searchMedia',
  'getWalletOverview',
  'searchCustomerByPhone',
  'listDevices',
  'getDevice',
  'listPhoneModels',
  'listApprovalRequests',
  'getApprovalRequest',
  'getPartyStatement',
  'getEventRemainingBalances',
  'listCashSessions',
  'getCashSession',
  'listPayoutEntitlements',
  'listPayouts',
  'getLedgerReconciliation',
  'exportAccounting',
];

/** Les 22 ajouts de la mission 14d (liste en dur : nom, méthode, chemin ; `listOrganizers` existe déjà). */
const ADDED_14D = [
  ['getPlatformCashPosition', 'GET', '/platform/cash-position'],
  ['listOperators', 'GET', '/operators'],
  ['createOperator', 'POST', '/operators'],
  ['getOperator', 'GET', '/operators/{operator_id}'],
  ['listPlatformContracts', 'GET', '/operators/{operator_id}/platform-contracts'],
  ['createPlatformContract', 'POST', '/operators/{operator_id}/platform-contracts'],
  [
    'createPlatformContractVersion',
    'POST',
    '/operators/{operator_id}/platform-contracts/{contract_id}/versions',
  ],
  ['listJurisdictionProfiles', 'GET', '/jurisdiction-profiles'],
  ['getJurisdictionProfile', 'GET', '/jurisdiction-profiles/{profile_id}'],
  ['createJurisdictionProfile', 'POST', '/jurisdiction-profiles'],
  ['createJurisdictionProfileVersion', 'POST', '/jurisdiction-profiles/{profile_id}/versions'],
  ['createOrganizer', 'POST', '/operators/{operator_id}/organizers'],
  ['getOrganizer', 'GET', '/operators/{operator_id}/organizers/{organizer_id}'],
  ['listOrganizerContracts', 'GET', '/operators/{operator_id}/organizers/{organizer_id}/contracts'],
  [
    'createOrganizerContract',
    'POST',
    '/operators/{operator_id}/organizers/{organizer_id}/contracts',
  ],
  [
    'createOrganizerContractVersion',
    'POST',
    '/operators/{operator_id}/contracts/{contract_id}/versions',
  ],
  ['listTagKeys', 'GET', '/operators/{operator_id}/tag-keys'],
  ['getTagKey', 'GET', '/operators/{operator_id}/tag-keys/{key_index}'],
  ['requestTagKey', 'POST', '/operators/{operator_id}/tag-keys'],
  ['requestDekRotation', 'POST', '/operators/{operator_id}/tag-keys/{key_index}/dek-rotations'],
  ['requestTagKeyRetirement', 'POST', '/operators/{operator_id}/tag-keys/{key_index}/retirement'],
  ['listTagKeyJobs', 'GET', '/operators/{operator_id}/tag-key-jobs'],
] as const;

const MISSION = resolve(__dirname, '../../../../../kitty-specs/back-office-ecritures-01M90MS5');
const doc = readFileSync(resolve(MISSION, 'contracts/bff-operations.md'), 'utf8');
// Lignes de table : | Famille | `operationId` | `METHODE chemin` | É | rôles |
const rows = [...doc.matchAll(/^\|[^|]*\|\s*`(\w+)`\s*\|\s*`(GET|POST) ([^`]+)`\s*\|([^|]*)\|/gm)];

describe('liste fermée du relais : égalité avec contracts/bff-operations.md', () => {
  it('le contrat du second lot liste 27 opérations', () => {
    expect(rows).toHaveLength(27);
  });

  it('registre = 24 + 27 du contrat + 22 de la 14d + 15 de la 14e + 31 de la 14f + 4 de la 14h + 16 de la 14i + 16 de la 14k + 18 de la 14m + 1 de la mission J + 1 du compte du personnel + 1 du dépôt de secret PSP + 16 de la mission K + 5 de la mission E + 1 de l’audit AU-1 + 1 de l’AU-2 + 3 de l’AU-5 + 2 de l’AU-3 + 27 du lot WP06 de l’AU + 3 du lot WP16 de l’AU (administrateurs du commerçant) + 1 du lot WP17 (version du catalogue) + 4 de la 14o + 7 de la RS + 2 de la MU + 5 de l’AL (1 résolution d’anomalie, 1 points de vente du vendeur, 2 comptes SMS, 1 relevé par article) + 1 de la RE + 3 de la PE, ni plus ni moins', () => {
    const expected = [
      ...FIRST_LOT,
      ...rows.map((r) => r[1]!),
      ...ADDED_14D.map((a) => a[0]),
      ...ADDED_14E.map((a) => a[0]),
      ...ADDED_14F.map((a) => a[0]),
      ...ADDED_14H.map((a) => a[0]),
      ...ADDED_14I.map((a) => a[0]),
      ...ADDED_14K.map((a) => a[0]),
      ...ADDED_14M.map((a) => a[0]),
      ...ADDED_E.map((a) => a[0]),
      ...ADDED_UV.map((a) => a[0]),
      ...ADDED_STAFF_ACCOUNT.map((a) => a[0]),
      ...ADDED_PSP_SECRET.map((a) => a[0]),
      ...ADDED_DESK_DEBT.map((a) => a[0]),
      ...ADDED_K.map((a) => a[0]),
      ...ADDED_14O.map((a) => a[0]),
      ...ADDED_AU1.map((a) => a[0]),
      ...ADDED_AU2.map((a) => a[0]),
      ...ADDED_AU5.map((a) => a[0]),
      ...ADDED_AU3.map((a) => a[0]),
      ...ADDED_AU.map((a) => a[0]),
      ...ADDED_AU_MERCHANT_ADMINS.map((a) => a[0]),
      ...ADDED_WP17.map((a) => a[0]),
      ...ADDED_RS.map((a) => a[0]),
      ...ADDED_RE.map((a) => a[0]),
      ...ADDED_PE.map((a) => a[0]),
      ...ADDED_MU.map((a) => a[0]),
      // Mission AL (WP09) : demande de résolution d'une anomalie.
      'requestAnomalyResolution',
      // Mission AL (WP11) : points de vente d'un vendeur.
      'setVendorPosAccess',
      // Mission AL (WP13) : autorisation des comptes SMS des prestataires.
      ...ADDED_AL_SMS_POLICY.map((a) => a[0]),
      // Mission AL (WP16) : relevé par article et par taux.
      'getMerchantArticleStatement',
    ].sort();
    expect(expected).toHaveLength(260);
    expect(new Set(expected).size).toBe(260);
    expect(Object.keys(BFF_OPERATIONS).sort()).toEqual(expected);
  });

  it('contrôle positif : une 261e opération fictive fait échouer l’égalité', () => {
    const expected = [
      ...FIRST_LOT,
      ...rows.map((r) => r[1]!),
      ...ADDED_14D.map((a) => a[0]),
      ...ADDED_14E.map((a) => a[0]),
      ...ADDED_14F.map((a) => a[0]),
      ...ADDED_14H.map((a) => a[0]),
      ...ADDED_14I.map((a) => a[0]),
      ...ADDED_14K.map((a) => a[0]),
      ...ADDED_14M.map((a) => a[0]),
      ...ADDED_E.map((a) => a[0]),
      ...ADDED_UV.map((a) => a[0]),
      ...ADDED_STAFF_ACCOUNT.map((a) => a[0]),
      ...ADDED_PSP_SECRET.map((a) => a[0]),
      ...ADDED_DESK_DEBT.map((a) => a[0]),
      ...ADDED_K.map((a) => a[0]),
      ...ADDED_14O.map((a) => a[0]),
      ...ADDED_AU1.map((a) => a[0]),
      ...ADDED_AU2.map((a) => a[0]),
      ...ADDED_AU5.map((a) => a[0]),
      ...ADDED_AU3.map((a) => a[0]),
      ...ADDED_AU.map((a) => a[0]),
      ...ADDED_AU_MERCHANT_ADMINS.map((a) => a[0]),
      ...ADDED_WP17.map((a) => a[0]),
      ...ADDED_RS.map((a) => a[0]),
      ...ADDED_RE.map((a) => a[0]),
      ...ADDED_PE.map((a) => a[0]),
      ...ADDED_MU.map((a) => a[0]),
      // Mission AL (WP09) : demande de résolution d'une anomalie.
      'requestAnomalyResolution',
      // Mission AL (WP11) : points de vente d'un vendeur.
      'setVendorPosAccess',
      // Mission AL (WP13) : autorisation des comptes SMS des prestataires.
      ...ADDED_AL_SMS_POLICY.map((a) => a[0]),
      // Mission AL (WP16) : relevé par article et par taux.
      'getMerchantArticleStatement',
    ].sort();
    const withExtra = Object.keys({ ...BFF_OPERATIONS, operationFictive: {} }).sort();
    expect(withExtra).toHaveLength(261);
    expect(withExtra).not.toEqual(expected);
  });

  it.each(ADDED_14F)(
    '14f : %s est %s %s, écriture sous garde et idempotente',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as BffOperation;
      const isRead = method === 'GET';
      expect(op.upstream ?? op.method).toBe(method);
      expect(op.path).toBe(path);
      expect(op.method).toBe(isRead ? 'GET' : 'POST');
      // ADR-424 : seule lecture de ce lot sous garde, le fichier porte les numéros en clair.
      const guarded = !isRead || name === 'exportPayoutBatch';
      expect([op.write === true, op.idempotent === true]).toEqual([guarded, !isRead]);
      expect(op.upstream !== undefined).toBe(method === 'PUT');
    },
  );

  it.each(ADDED_MU)(
    'MU : %s est %s %s, l’écriture sous garde et idempotente',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as BffOperation;
      expect(op.method).toBe(method);
      expect(op.path).toBe(path);
      expect([op.write === true, op.idempotent === true]).toEqual([
        method !== 'GET',
        method !== 'GET',
      ]);
    },
  );

  it.each(ADDED_14H)('14h : %s est une lecture %s %s', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    expect(op.method).toBe(method);
    expect(op.path).toBe(path);
    expect(op.write).toBeUndefined();
  });

  it.each(ADDED_14I)(
    '14i : %s est %s %s, écriture sous garde et idempotente',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as BffOperation;
      const isRead = method === 'GET';
      expect(op.upstream ?? op.method).toBe(method);
      expect(op.path).toBe(path);
      expect(op.method).toBe(isRead ? 'GET' : 'POST');
      expect([op.write === true, op.idempotent === true]).toEqual([!isRead, !isRead]);
      expect(op.upstream !== undefined).toBe(method === 'PUT' || method === 'DELETE');
    },
  );

  it.each(ADDED_14K)('14k : %s est %s %s, écriture sous garde', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const isRead = method === 'GET';
    expect(op.upstream ?? op.method).toBe(method);
    expect(op.path).toBe(path);
    expect(op.method).toBe(isRead ? 'GET' : 'POST');
    expect(op.write === true).toBe(!isRead);
    // Seule `createPlatformAdmin` n'a pas de clé d'idempotence au contrat.
    expect(op.idempotent === true).toBe(!isRead && name !== 'createPlatformAdmin');
    expect(op.upstream !== undefined).toBe(method === 'PUT');
  });

  it('14k : le journal importé et les corps des écritures sont relayés en JSON, le retrait sans corps', () => {
    expect(BFF_OPERATIONS.importDeviceJournal.body).toBe('json');
    expect(BFF_OPERATIONS.revokePlatformAdmin.body).toBe('none');
    expect(BFF_OPERATIONS.setEventPspSelection.enumParams.method).toEqual([
      'WAVE',
      'ORANGE_MONEY',
      'CARD',
    ]);
  });

  it.each(ADDED_14M)('14m : %s est %s %s', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const isRead = method === 'GET';
    expect(op.upstream ?? op.method).toBe(method);
    expect(op.path).toBe(path);
    expect(op.method).toBe(isRead ? 'GET' : 'POST');
    // `listOperatorAuditEvents` : lecture croisée, seule lecture sous la garde d'authentification récente (ADR-337).
    const guardedRead = name === 'listOperatorAuditEvents';
    expect(op.write === true).toBe(!isRead || guardedRead);
    expect(op.idempotent === true).toBe(!isRead);
    expect(op.upstream !== undefined).toBe(method === 'PUT');
    expect(op.auditReason === true).toBe(guardedRead);
  });

  it('14m : les deux opérations du terminal (DEVICE) n’entrent pas au relais', () => {
    for (const n of ['createSaleReversalRequest', 'listDeviceSaleReversalRequests']) {
      expect(Object.keys(BFF_OPERATIONS)).not.toContain(n);
    }
  });

  it('14i : les trois opérations du terminal (DEVICE) n’entrent pas au relais', () => {
    for (const n of ['createStandCall', 'getCurrentStandCall', 'cancelStandCall']) {
      expect(Object.keys(BFF_OPERATIONS)).not.toContain(n);
    }
  });

  it('14f : exports CSV en flux borné, closeCashSession, revokeRole et sendOperatorTestEmail sans corps', () => {
    expect(BFF_OPERATIONS.exportPayoutBatch.csv).toBe(true);
    expect(BFF_OPERATIONS.exportAccounting.csv).toBe(true);
    for (const n of ['closeCashSession', 'revokeRole', 'sendOperatorTestEmail'] as const) {
      expect(BFF_OPERATIONS[n].body).toBe('none');
    }
    expect(BFF_OPERATIONS.setOperatorEmailSettings.body).toBe('json');
  });

  it.each(ADDED_14D)('14d : %s est %s %s, sous garde si POST', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as {
      method: string;
      path: string;
      write?: true;
      idempotent?: true;
    };
    expect(op.method).toBe(method);
    expect(op.path).toBe(path);
    expect([op.write === true, op.idempotent === true]).toEqual([
      method === 'POST',
      method === 'POST',
    ]);
  });

  it.each(ADDED_14E)(
    '14e : %s est %s %s, écriture sous garde et idempotente',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as {
        method: string;
        upstream?: string;
        path: string;
        write?: true;
        idempotent?: true;
      };
      const isRead = method === 'GET';
      expect(op.upstream ?? op.method).toBe(method);
      expect(op.path).toBe(path);
      // le navigateur n'envoie que GET ou POST
      expect(op.method).toBe(isRead ? 'GET' : 'POST');
      expect([op.write === true, op.idempotent === true]).toEqual([!isRead, !isRead]);
      expect(op.upstream !== undefined).toBe(method === 'PATCH' || method === 'PUT');
    },
  );

  it('14d : rotation et retrait sans corps, key_index entier borné sur les trois opérations', () => {
    expect(BFF_OPERATIONS.requestDekRotation.body).toBe('none');
    expect(BFF_OPERATIONS.requestTagKeyRetirement.body).toBe('none');
    for (const n of ['getTagKey', 'requestDekRotation', 'requestTagKeyRetirement'] as const) {
      expect(BFF_OPERATIONS[n].intParams).toEqual({ key_index: { min: 0, max: 65535 } });
    }
    const withInt = Object.entries(BFF_OPERATIONS).filter(([, o]) => 'intParams' in o);
    expect(withInt.map(([n]) => n).sort()).toEqual([
      'getCatalogVersion', // WP17 : `version` du catalogue, 1 à 99999
      'getTagKey',
      'requestDekRotation',
      'requestTagKeyRetirement',
      'waiveSeqGap', // 14k : `seq` entier du contrat (1 à 2^53 - 1)
    ]);
  });

  it.each(rows.map((r) => [r[1]!, r[2]!, r[3]!, r[4]!.trim() === 'É'] as const))(
    '%s : méthode, chemin et marque d’écriture conformes au contrat',
    (name, method, path, isWrite) => {
      const op = BFF_OPERATIONS[name as keyof typeof BFF_OPERATIONS] as {
        method: string;
        path: string;
        write?: true;
        idempotent?: true;
      };
      expect(op.method).toBe(method);
      expect(op.path).toBe(path);
      expect(op.write === true).toBe(isWrite);
      expect(op.idempotent === true).toBe(isWrite);
    },
  );

  it('classifyAnomaly et blacklistMedia passent sous la garde', () => {
    expect(BFF_OPERATIONS.classifyAnomaly.write).toBe(true);
    expect(BFF_OPERATIONS.blacklistMedia.write).toBe(true);
  });

  it('corps : recoverMedia sans corps, importAccountStatement en CSV avec ses trois paramètres', () => {
    expect(BFF_OPERATIONS.recoverMedia.body).toBe('none');
    expect(BFF_OPERATIONS.importAccountStatement.body).toBe('csv');
    expect([...BFF_OPERATIONS.importAccountStatement.query]).toEqual([
      'source',
      'statement_date',
      'closing_balance',
    ]);
  });
});

describe('mission E : personnel et droits', () => {
  it.each(ADDED_E)('%s est %s %s, sous garde si POST', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    expect([op.method, op.path, op.write === true, op.idempotent === true]).toEqual([
      method,
      path,
      method === 'POST',
      method === 'POST',
    ]);
    if (method === 'POST') expect(op.body).toBe('none');
  });

  it.each(TERMINAL_ONLY_E)('%s (terminal seul) n’entre pas au relais', (name) => {
    expect(Object.keys(BFF_OPERATIONS)).not.toContain(name);
  });
});

describe('compte de connexion du personnel', () => {
  it.each(ADDED_STAFF_ACCOUNT)(
    '%s est %s %s, écriture sous garde et idempotente',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as BffOperation;
      expect([op.method, op.path, op.write === true, op.idempotent === true]).toEqual([
        method,
        path,
        true,
        true,
      ]);
    },
  );
});

describe('dette du guichet par le prestataire du chemin (ADR-350)', () => {
  it.each(ADDED_DESK_DEBT)('%s est %s %s, lecture sans garde', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    expect([op.method, op.path, op.write === true]).toEqual([method, path, false]);
  });
});

describe('dépôt du secret PSP (ADR-348)', () => {
  it.each(ADDED_PSP_SECRET)(
    '%s est %s %s, écriture sous garde et idempotente',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as BffOperation;
      expect([op.method, op.path, op.write === true, op.idempotent === true]).toEqual([
        method,
        path,
        true,
        true,
      ]);
    },
  );
});

describe('mission J : couverture des UV au relais', () => {
  it.each(ADDED_UV)('%s est %s %s, lecture sans garde', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    expect([op.method, op.path, [...op.query]]).toEqual([method, path, []]);
    expect(op.write).toBeUndefined();
  });
});

describe('profil de l’utilisateur (mission K)', () => {
  it.each(ADDED_K)(
    '%s est %s %s, écriture sous garde et idempotente seulement si non GET',
    (name, method, path) => {
      const op = BFF_OPERATIONS[name] as BffOperation;
      expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
      expect([op.write === true, op.idempotent === true]).toEqual(
        method === 'GET' ? [false, false] : [true, true],
      );
    },
  );
  it('seuls les deux dépôts de photo ont un plafond de corps, à 3 Mio', () => {
    const capped = Object.entries(BFF_OPERATIONS)
      .filter(([, o]) => (o as BffOperation).maxBodyBytes !== undefined)
      .map(([n, o]) => [n, (o as BffOperation).maxBodyBytes]);
    expect(capped).toEqual([
      ['importDeviceJournal', 262144],
      ['putMyStaffProfilePhoto', 3_145_728],
    ]);
  });
  it('aucun paramètre de requête ni de chemin ne porte une donnée du profil', () => {
    for (const [name] of ADDED_K) {
      const op = BFF_OPERATIONS[name] as BffOperation;
      expect(op.query).toEqual([]);
      for (const p of op.pathParams)
        expect(['operator_id', 'customer_id', 'user_id', 'event_id']).toContain(p);
    }
  });
});

describe('graphes d’un événement (mission 14o, ADR-409)', () => {
  it.each(ADDED_14O)('%s est %s %s, lecture seule', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    expect([op.method, op.path, op.write === true]).toEqual([method, path, false]);
  });
});

describe('mission PE : pertes « Autre »', () => {
  it.each(ADDED_PE)('%s est %s %s, l’écriture sous garde et idempotente', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const isWrite = method === 'POST';
    expect([op.method, op.path, op.write === true, op.idempotent === true]).toEqual([
      method,
      path,
      isWrite,
      isWrite,
    ]);
  });
});
