import type { Ok } from '@/lib/api/types';

export type AuditRow = Ok<'listAuditEvents'>['data'][number];
