// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'phone_challenge.g.dart';

/// Défi de numéro créé ; le code part au numéro demandé.
@JsonSerializable()
class PhoneChallenge {
  const PhoneChallenge({required this.challengeId, required this.expiresIn});

  factory PhoneChallenge.fromJson(Map<String, Object?> json) =>
      _$PhoneChallengeFromJson(json);

  @JsonKey(name: 'challenge_id')
  final String challengeId;

  /// Secondes de validité du code (300).
  @JsonKey(name: 'expires_in')
  final int expiresIn;

  Map<String, Object?> toJson() => _$PhoneChallengeToJson(this);
}
