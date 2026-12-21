// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'method.dart';

part 'online_attempts.g.dart';

@JsonSerializable()
class OnlineAttempts {
  const OnlineAttempts({
    required this.method,
    required this.succeeded,
    required this.failed,
    required this.expired,
    required this.cancelled,
    required this.pending,
  });

  factory OnlineAttempts.fromJson(Map<String, Object?> json) =>
      _$OnlineAttemptsFromJson(json);

  final Method method;
  final int succeeded;
  final int failed;
  final int expired;
  final int cancelled;
  final int pending;

  Map<String, Object?> toJson() => _$OnlineAttemptsToJson(this);
}
