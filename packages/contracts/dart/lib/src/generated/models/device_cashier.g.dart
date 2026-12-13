// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'device_cashier.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeviceCashier _$DeviceCashierFromJson(Map<String, dynamic> json) =>
    DeviceCashier(
      cashierId: json['cashier_id'] as String,
      displayName: json['display_name'] as String,
      role: $enumDecode(_$DeviceCashierRoleEnumMap, json['role']),
      state: $enumDecode(_$CashierStateEnumMap, json['state']),
      lockedUntil: json['locked_until'] == null
          ? null
          : DateTime.parse(json['locked_until'] as String),
    );

Map<String, dynamic> _$DeviceCashierToJson(DeviceCashier instance) =>
    <String, dynamic>{
      'cashier_id': instance.cashierId,
      'display_name': instance.displayName,
      'role': instance.role,
      'state': instance.state,
      'locked_until': instance.lockedUntil?.toIso8601String(),
    };

const _$DeviceCashierRoleEnumMap = {
  DeviceCashierRole.cashier: 'CASHIER',
  DeviceCashierRole.supervisor: 'SUPERVISOR',
};

const _$CashierStateEnumMap = {
  CashierState.active: 'ACTIVE',
  CashierState.toActivate: 'TO_ACTIVATE',
  CashierState.locked: 'LOCKED',
};
