// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'operator_app_ledger.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OperatorAppLedger _$OperatorAppLedgerFromJson(Map<String, dynamic> json) =>
    OperatorAppLedger(
      generatedAt: DateTime.parse(json['generated_at'] as String),
      customerAppMode: $enumDecode(
        _$OperatorAppLedgerCustomerAppModeEnumMap,
        json['customer_app_mode'],
      ),
      byMethod: (json['by_method'] as List<dynamic>)
          .map((e) => ByMethod.fromJson(e as Map<String, dynamic>))
          .toList(),
      byEvent: (json['by_event'] as List<dynamic>)
          .map((e) => ByEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      toRefund: ToRefund.fromJson(json['to_refund'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$OperatorAppLedgerToJson(OperatorAppLedger instance) =>
    <String, dynamic>{
      'generated_at': instance.generatedAt.toIso8601String(),
      'customer_app_mode': instance.customerAppMode,
      'by_method': instance.byMethod,
      'by_event': instance.byEvent,
      'to_refund': instance.toRefund,
    };

const _$OperatorAppLedgerCustomerAppModeEnumMap = {
  OperatorAppLedgerCustomerAppMode.none: 'NONE',
  OperatorAppLedgerCustomerAppMode.mediaTopup: 'MEDIA_TOPUP',
  OperatorAppLedgerCustomerAppMode.mediaTopupQr: 'MEDIA_TOPUP_QR',
  OperatorAppLedgerCustomerAppMode.appWallet: 'APP_WALLET',
};
