// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'sms_providers.g.dart';

@JsonSerializable()
class SmsProviders {
  const SmsProviders({required this.name, required this.fake});

  factory SmsProviders.fromJson(Map<String, Object?> json) =>
      _$SmsProvidersFromJson(json);

  final String name;
  final bool fake;

  Map<String, Object?> toJson() => _$SmsProvidersToJson(this);
}
