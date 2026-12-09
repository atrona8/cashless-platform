// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

/// Motif de l'appel du stand.
@JsonEnum()
enum StandCallReason {
  @JsonValue('CANCELLATION')
  cancellation('CANCELLATION'),
  @JsonValue('WRISTBAND_REFUSED')
  wristbandRefused('WRISTBAND_REFUSED'),
  @JsonValue('TERMINAL')
  terminal('TERMINAL'),
  @JsonValue('CASH')
  cash('CASH'),
  @JsonValue('OTHER')
  other('OTHER');

  const StandCallReason(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
