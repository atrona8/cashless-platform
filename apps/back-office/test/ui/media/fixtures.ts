export const MEDIA_ID = 'bbbbbbbb-0000-4000-8000-000000000001';
const BATCH = 'aaaaaaaa-0000-4000-8000-000000000001';

export const media = (status = 'ACTIVE') => ({
  media_id: MEDIA_ID,
  status,
  kind: 'NFC_TAG',
  key_index: 1,
  personalized_at: '2026-12-01T10:00:00Z',
  batch_id: BATCH,
  batch_kind: 'PUBLIC',
  event_id: null,
  deposit_status: 'HELD',
  deposit_held: 2000,
  has_claim_code: true,
  claim_code_used_at: null,
  wallets: [
    {
      wallet_id: 'cccccccc-0000-4000-8000-000000000001',
      currency: 'XOF',
      spendable: 1500,
      attached_to_account: false,
    },
  ],
});
