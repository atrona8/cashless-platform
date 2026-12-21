// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'jurisdiction_profile_create.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

JurisdictionProfileCreate _$JurisdictionProfileCreateFromJson(
  Map<String, dynamic> json,
) => JurisdictionProfileCreate(
  validFrom: DateTime.parse(json['valid_from'] as String),
  countryCode: json['country_code'] as String?,
  breakageDestination: $enumDecodeNullable(
    _$JurisdictionProfileCreateBreakageDestinationEnumMap,
    json['breakage_destination'],
  ),
  maxWalletBalance: (json['max_wallet_balance'] as num?)?.toInt(),
  kycThreshold: (json['kyc_threshold'] as num?)?.toInt(),
  unidentifiedMaxBalance: (json['unidentified_max_balance'] as num?)?.toInt(),
  unidentifiedMonthlyLimit: (json['unidentified_monthly_limit'] as num?)
      ?.toInt(),
  identifiedMonthlyLimit: (json['identified_monthly_limit'] as num?)?.toInt(),
  rules: json['rules'],
  defaultPayoutDelay: (json['default_payout_delay'] as num?)?.toInt(),
  defaultPayoutDayType: $enumDecodeNullable(
    _$JurisdictionProfileCreateDefaultPayoutDayTypeEnumMap,
    json['default_payout_day_type'],
  ),
  payoutDelayMax: (json['payout_delay_max'] as num?)?.toInt(),
);

Map<String, dynamic> _$JurisdictionProfileCreateToJson(
  JurisdictionProfileCreate instance,
) => <String, dynamic>{
  'country_code': instance.countryCode,
  'valid_from': instance.validFrom.toIso8601String(),
  'breakage_destination': instance.breakageDestination,
  'max_wallet_balance': instance.maxWalletBalance,
  'kyc_threshold': instance.kycThreshold,
  'unidentified_max_balance': instance.unidentifiedMaxBalance,
  'unidentified_monthly_limit': instance.unidentifiedMonthlyLimit,
  'identified_monthly_limit': instance.identifiedMonthlyLimit,
  'rules': instance.rules,
  'default_payout_delay': instance.defaultPayoutDelay,
  'default_payout_day_type': instance.defaultPayoutDayType,
  'payout_delay_max': instance.payoutDelayMax,
};

const _$JurisdictionProfileCreateBreakageDestinationEnumMap = {
  JurisdictionProfileCreateBreakageDestination.organizer: 'ORGANIZER',
  JurisdictionProfileCreateBreakageDestination.valueOperator: 'OPERATOR',
  JurisdictionProfileCreateBreakageDestination.legalAccount: 'LEGAL_ACCOUNT',
};

const _$JurisdictionProfileCreateDefaultPayoutDayTypeEnumMap = {
  JurisdictionProfileCreateDefaultPayoutDayType.business: 'BUSINESS',
  JurisdictionProfileCreateDefaultPayoutDayType.calendar: 'CALENDAR',
};
