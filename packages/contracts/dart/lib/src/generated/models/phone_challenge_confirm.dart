// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'phone_challenge_confirm.g.dart';

@JsonSerializable()
class PhoneChallengeConfirm {
  const PhoneChallengeConfirm({required this.challengeId, required this.code});

  factory PhoneChallengeConfirm.fromJson(Map<String, Object?> json) =>
      _$PhoneChallengeConfirmFromJson(json);

  @JsonKey(name: 'challenge_id')
  final String challengeId;
  final String code;

  Map<String, Object?> toJson() => _$PhoneChallengeConfirmToJson(this);
}
