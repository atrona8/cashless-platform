// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'post_webhooks_whatsapp_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PostWebhooksWhatsappResponse _$PostWebhooksWhatsappResponseFromJson(
  Map<String, dynamic> json,
) => PostWebhooksWhatsappResponse(
  received: json['received'] as bool,
  duplicate: json['duplicate'] as bool,
);

Map<String, dynamic> _$PostWebhooksWhatsappResponseToJson(
  PostWebhooksWhatsappResponse instance,
) => <String, dynamic>{
  'received': instance.received,
  'duplicate': instance.duplicate,
};
