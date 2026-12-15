// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'post_operators_operator_id_staff_invitations_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PostOperatorsOperatorIdStaffInvitationsResponse
_$PostOperatorsOperatorIdStaffInvitationsResponseFromJson(
  Map<String, dynamic> json,
) => PostOperatorsOperatorIdStaffInvitationsResponse(
  user: StaffUser.fromJson(json['user'] as Map<String, dynamic>),
  login: json['login'] as String,
);

Map<String, dynamic> _$PostOperatorsOperatorIdStaffInvitationsResponseToJson(
  PostOperatorsOperatorIdStaffInvitationsResponse instance,
) => <String, dynamic>{'user': instance.user, 'login': instance.login};
