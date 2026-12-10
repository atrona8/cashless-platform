// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'operator_sms_account_state.g.dart';

@JsonSerializable()
class OperatorSmsAccountState {
  const OperatorSmsAccountState({required this.active});

  factory OperatorSmsAccountState.fromJson(Map<String, Object?> json) =>
      _$OperatorSmsAccountStateFromJson(json);

  final bool active;

  Map<String, Object?> toJson() => _$OperatorSmsAccountStateToJson(this);
}
