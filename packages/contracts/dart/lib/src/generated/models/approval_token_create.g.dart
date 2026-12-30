// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'approval_token_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ApprovalTokenCreate _$ApprovalTokenCreateFromJson(Map<String, dynamic> json) =>
    ApprovalTokenCreate(
      approverId: json['approver_id'] as String,
      pin: json['pin'] as String,
      operationId: $enumDecode(
        _$ApprovalTokenCreateOperationIdEnumMap,
        json['operation_id'],
      ),
      actHash: json['act_hash'] as String,
    );

Map<String, dynamic> _$ApprovalTokenCreateToJson(
  ApprovalTokenCreate instance,
) => <String, dynamic>{
  'approver_id': instance.approverId,
  'pin': instance.pin,
  'operation_id': instance.operationId,
  'act_hash': instance.actHash,
};

const _$ApprovalTokenCreateOperationIdEnumMap = {
  ApprovalTokenCreateOperationId.releaseMedia: 'releaseMedia',
  ApprovalTokenCreateOperationId.reversePayment: 'reversePayment',
  ApprovalTokenCreateOperationId.unlockVendor: 'unlockVendor',
  ApprovalTokenCreateOperationId.unlockCashier: 'unlockCashier',
  ApprovalTokenCreateOperationId.createDeskTopup: 'createDeskTopup',
  ApprovalTokenCreateOperationId.correctDeskTopup: 'correctDeskTopup',
};
