// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'audit_event.dart';

part 'audit_event_page.g.dart';

@JsonSerializable()
class AuditEventPage {
  const AuditEventPage({
    required this.data,
    required this.hasMore,
    this.nextCursor,
  });

  factory AuditEventPage.fromJson(Map<String, Object?> json) =>
      _$AuditEventPageFromJson(json);

  final List<AuditEvent> data;
  @JsonKey(name: 'next_cursor')
  final String? nextCursor;
  @JsonKey(name: 'has_more')
  final bool hasMore;

  Map<String, Object?> toJson() => _$AuditEventPageToJson(this);
}
