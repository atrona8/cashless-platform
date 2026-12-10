// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'kyc_verification.dart';

part 'kyc_verification_page.g.dart';

@JsonSerializable()
class KycVerificationPage {
  const KycVerificationPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory KycVerificationPage.fromJson(Map<String, Object?> json) =>
      _$KycVerificationPageFromJson(json);

  final List<KycVerification> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$KycVerificationPageToJson(this);
}
