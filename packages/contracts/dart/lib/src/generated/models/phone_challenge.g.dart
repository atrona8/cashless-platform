// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_challenge.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneChallenge _$PhoneChallengeFromJson(Map<String, dynamic> json) =>
    PhoneChallenge(
      challengeId: json['challenge_id'] as String,
      expiresIn: (json['expires_in'] as num).toInt(),
    );

Map<String, dynamic> _$PhoneChallengeToJson(PhoneChallenge instance) =>
    <String, dynamic>{
      'challenge_id': instance.challengeId,
      'expires_in': instance.expiresIn,
    };
