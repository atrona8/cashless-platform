// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timestamp.dart';
import 'failure_code.dart';

part 'last_test.g.dart';

@JsonSerializable()
class LastTest {
  const LastTest({
    required this.testedAt,
    required this.ok,
    required this.failureCode,
  });

  factory LastTest.fromJson(Map<String, Object?> json) =>
      _$LastTestFromJson(json);

  @JsonKey(name: 'tested_at')
  final Timestamp testedAt;
  final bool ok;
  @JsonKey(name: 'failure_code')
  final FailureCode? failureCode;

  Map<String, Object?> toJson() => _$LastTestToJson(this);
}
