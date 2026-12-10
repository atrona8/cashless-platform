// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'blocked_app_wallet.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BlockedAppWallet _$BlockedAppWalletFromJson(Map<String, dynamic> json) =>
    BlockedAppWallet(
      walletId: json['wallet_id'] as String,
      eventId: json['event_id'] as String,
      ledgerId: json['ledger_id'] as String,
      currency: json['currency'] as String,
      blockedAt: DateTime.parse(json['blocked_at'] as String),
      cause: $enumDecode(_$BlockedAppWalletCauseEnumMap, json['cause']),
      chargebackCount: (json['chargeback_count'] as num).toInt(),
      chargebackAmount: (json['chargeback_amount'] as num).toInt(),
      unblockable: json['unblockable'] as bool,
      pendingRequestId: json['pending_request_id'] as String?,
    );

Map<String, dynamic> _$BlockedAppWalletToJson(BlockedAppWallet instance) =>
    <String, dynamic>{
      'wallet_id': instance.walletId,
      'event_id': instance.eventId,
      'ledger_id': instance.ledgerId,
      'currency': instance.currency,
      'blocked_at': instance.blockedAt.toIso8601String(),
      'cause': instance.cause,
      'chargeback_count': instance.chargebackCount,
      'chargeback_amount': instance.chargebackAmount,
      'unblockable': instance.unblockable,
      'pending_request_id': instance.pendingRequestId,
    };

const _$BlockedAppWalletCauseEnumMap = {
  BlockedAppWalletCause.chargeback: 'CHARGEBACK',
  BlockedAppWalletCause.chargebackAndOther: 'CHARGEBACK_AND_OTHER',
};
