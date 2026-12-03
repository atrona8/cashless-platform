import { ApprovalDetail } from '@/features/approvals/approval-detail';

export default async function ApprovalPage({
  params,
}: {
  params: Promise<{ approvalRequestId: string }>;
}) {
  const { approvalRequestId } = await params;
  return <ApprovalDetail approvalRequestId={approvalRequestId} />;
}
