"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { CampaignDetail, CampaignSummary, CommunicationsStatus } from "@/lib/api/communications";
import type { MemberListItem } from "@/lib/api/members";
import type { MembershipPlanDto } from "@/lib/api/memberships";

export type PreviewAudienceInput = {
  allMembers: boolean;
  filters: { planIds: string[]; statuses: string[]; paymentSources: string[] };
  includeUserIds: string[];
  excludeUserIds: string[];
};

export type PreviewAudienceResult = {
  recipients: Array<{
    userId: string;
    email: string;
    name: string;
    planName: string | null;
    lifecycleStatus: string | null;
    paymentSource: string | null;
  }>;
  recipientCount: number;
  suppressedCount: number;
  previewFingerprint: string;
};

/** Development-only stand-in. The live page leaves this unset and calls the API. */
export type CommunicationsPreviewAdapter = {
  studioId: string;
  plans: MembershipPlanDto[];
  members: MemberListItem[];
  campaigns: CampaignSummary[];
  campaignDetails: Record<string, CampaignDetail>;
  status: CommunicationsStatus;
  resolveAudience: (input: PreviewAudienceInput) => PreviewAudienceResult;
  renderEmail: (input: { subject: string; bodyText: string }) => Promise<{ html: string }>;
  initialSubject?: string;
  initialBody?: string;
};

const CommunicationsPreviewContext = createContext<CommunicationsPreviewAdapter | null>(null);

export function CommunicationsPreviewProvider({
  value,
  children,
}: {
  value: CommunicationsPreviewAdapter;
  children: ReactNode;
}) {
  return <CommunicationsPreviewContext.Provider value={value}>{children}</CommunicationsPreviewContext.Provider>;
}

export function useCommunicationsPreview() {
  return useContext(CommunicationsPreviewContext);
}
