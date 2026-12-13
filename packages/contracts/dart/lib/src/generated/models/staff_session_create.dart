// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'staff_session_create.g.dart';

@JsonSerializable()
class StaffSessionCreate {
  const StaffSessionCreate({required this.cashierId, required this.pin});

  factory StaffSessionCreate.fromJson(Map<String, Object?> json) =>
      _$StaffSessionCreateFromJson(json);

  @JsonKey(name: 'cashier_id')
  final String cashierId;
  final String pin;

  Map<String, Object?> toJson() => _$StaffSessionCreateToJson(this);
}
