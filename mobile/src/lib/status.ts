import type { ApprovalStatus } from '@/api/types';
import { colors } from '@/theme';

export const approvalStatuses: ApprovalStatus[] = [
  'draft',
  'submitted',
  'recommended',
  'approved',
  'rejected',
];

type Tone = { bg: string; fg: string; label: string };

export const statusTones: Record<ApprovalStatus, Tone> = {
  draft: { bg: colors.neutralSoft, fg: colors.textMuted, label: 'Draft' },
  submitted: { bg: colors.infoSoft, fg: colors.info, label: 'Submitted' },
  recommended: { bg: colors.warningSoft, fg: colors.warning, label: 'Recommended' },
  approved: { bg: colors.successSoft, fg: colors.success, label: 'Approved' },
  rejected: { bg: colors.dangerSoft, fg: colors.danger, label: 'Rejected' },
};

export const statusFilters: { value: 'all' | ApprovalStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'recommended', label: 'Recommended' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

export const roleTones: Record<string, Tone> = {
  officer: { bg: colors.primarySoft, fg: colors.primaryDark, label: 'EDO Officer' },
  company: { bg: colors.accentSoft, fg: colors.accent, label: 'Company' },
  rep: { bg: colors.warningSoft, fg: colors.warning, label: 'Sales Rep' },
};
