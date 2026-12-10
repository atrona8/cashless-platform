// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merchant_admin_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MerchantAdminPage _$MerchantAdminPageFromJson(Map<String, dynamic> json) =>
    MerchantAdminPage(
      data: (json['data'] as List<dynamic>)
          .map((e) => MerchantAdmin.fromJson(e as Map<String, dynamic>))
          .toList(),
      hasMore: json['has_more'] as bool,
      nextCursor: json['next_cursor'] as String?,
    );

Map<String, dynamic> _$MerchantAdminPageToJson(MerchantAdminPage instance) =>
    <String, dynamic>{
      'data': instance.data,
      'next_cursor': instance.nextCursor,
      'has_more': instance.hasMore,
    };
