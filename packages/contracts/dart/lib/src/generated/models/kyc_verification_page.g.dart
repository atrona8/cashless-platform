// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'kyc_verification_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

KycVerificationPage _$KycVerificationPageFromJson(Map<String, dynamic> json) =>
    KycVerificationPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => KycVerification.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$KycVerificationPageToJson(
  KycVerificationPage instance,
) => <String, dynamic>{
  'data': instance.data,
  'next_cursor': instance.nextCursor,
  'has_more': instance.hasMore,
};
