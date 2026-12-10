// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'post_webhooks_whatsapp_response.g.dart';

@JsonSerializable()
class PostWebhooksWhatsappResponse {
  const PostWebhooksWhatsappResponse({
    required this.received,
    required this.duplicate,
  });

  factory PostWebhooksWhatsappResponse.fromJson(Map<String, Object?> json) =>
      _$PostWebhooksWhatsappResponseFromJson(json);

  final bool received;
  final bool duplicate;

  Map<String, Object?> toJson() => _$PostWebhooksWhatsappResponseToJson(this);
}
