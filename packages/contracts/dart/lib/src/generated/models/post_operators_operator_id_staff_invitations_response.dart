// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'staff_user.dart';

part 'post_operators_operator_id_staff_invitations_response.g.dart';

@JsonSerializable()
class PostOperatorsOperatorIdStaffInvitationsResponse {
  const PostOperatorsOperatorIdStaffInvitationsResponse({
    required this.user,
    required this.login,
  });

  factory PostOperatorsOperatorIdStaffInvitationsResponse.fromJson(
    Map<String, Object?> json,
  ) => _$PostOperatorsOperatorIdStaffInvitationsResponseFromJson(json);

  final StaffUser user;

  /// Identifiant de connexion (e-mail en minuscules).
  final String login;

  Map<String, Object?> toJson() =>
      _$PostOperatorsOperatorIdStaffInvitationsResponseToJson(this);
}
