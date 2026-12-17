import type { EmailThread, Lead } from "@prisma/client";
import { computeGoldLeadScore } from "./lead-quality";
import { normalizeOfferTrack, resolveLeadCountry } from "./offer-country";
import {
  safeJsonParse,
  type AiWebsiteAudit,
  type ClientBrandDna,
  type DealStageOverride,
  type DemoQaReport,
  type EmailDirection,
  type EmailMessageType,
  type EmailStatus,
  type LeadDTO,
  type LeadProposal,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "./types";

type LeadWithEmails = Omit<
  Lead,
  "generatedHtml" | "heroImageBase64" | "secondaryImageBase64" | "pitchAudioBase64"
> & {
  generatedHtml?: string | null;
  heroImageBase64?: string | null;
  secondaryImageBase64?: string | null;
  pitchAudioBase64?: string | null;
  emails?: EmailThread[];
};

export function serializeLead(
  lead: LeadWithEmails,
  options?: {
    includeHtml?: boolean;
    hasGeneratedHtml?: boolean;
    hasHeroImage?: boolean;
    hasSecondaryImage?: boolean;
    hasPitchAudio?: boolean;
  }
): LeadDTO {
  const emails = lead.emails ?? [];
  const outboundCount = emails.filter((e) => e.direction === "OUTBOUND").length;

  // Self-heal status if outbound emails exist on a lead still marked NOT_SENT
  const rawStatus = lead.emailStatus as EmailStatus;
  const effectiveEmailStatus: EmailStatus =
    rawStatus === "NOT_SENT" && outboundCount > 0
      ? outboundCount >= 2
        ? "FOLLOW_UP_SENT"
        : "EMAILED"
      : rawStatus;

  const effectiveSequenceStep =
    effectiveEmailStatus === "NOT_SENT"
      ? 0
      : lead.sequenceStep > 0
        ? lead.sequenceStep
        : Math.min(4, Math.max(1, outboundCount || (effectiveEmailStatus === "FOLLOW_UP_SENT" ? 2 : 1)));

  const includeHtml = options?.includeHtml !== false;
  const hasHtml =
    options?.hasGeneratedHtml !== undefined
      ? options.hasGeneratedHtml || Boolean(lead.demoUrl)
      : Boolean((lead.generatedHtml && lead.generatedHtml.length > 0) || lead.demoUrl);
  const hasHeroImage =
    options?.hasHeroImage !== undefined
      ? options.hasHeroImage
      : Boolean(lead.heroImageBase64 && lead.heroImageBase64.length > 0);
  const hasSecondaryImage =
    options?.hasSecondaryImage !== undefined
      ? options.hasSecondaryImage
      : Boolean(lead.secondaryImageBase64 && lead.secondaryImageBase64.length > 0);
  const hasPitchAudio =
    options?.hasPitchAudio !== undefined
      ? options.hasPitchAudio
      : Boolean(lead.pitchAudioBase64 && lead.pitchAudioBase64.length > 0);

  const painPoints = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);
  const websiteStatus = (lead.websiteStatus === "NEEDS_REDESIGN"
    ? "NEEDS_REDESIGN"
    : "NO_WEBSITE") as WebsiteStatus;
  const computedScore =
    typeof lead.leadScore === "number" && lead.leadScore > 0
      ? lead.leadScore
      : computeGoldLeadScore({
          businessName: lead.businessName,
          extractedEmail: lead.extractedEmail,
          mxValid: lead.mxValid ?? null,
          phone: lead.phone,
          existingWebsite: lead.existingWebsite,
          websiteStatus,
          rating: lead.rating,
          reviewCount: lead.reviewCount,
          websitePainPoints: painPoints,
          facebookUrl: lead.facebookUrl ?? null,
          instagramUrl: lead.instagramUrl ?? null,
        });

  return {
    id: lead.id,
    slug: lead.slug,
    businessName: lead.businessName,
    category: lead.category,
    city: lead.city,
    address: lead.address,
    phone: lead.phone,
    rating: lead.rating,
    reviewCount: lead.reviewCount,
    reviewsSummary: safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []),
    existingWebsite: lead.existingWebsite,
    extractedEmail: lead.extractedEmail,
    emailSource: lead.emailSource,
    businessDescription: lead.businessDescription,
    scrapedPageTitle: lead.scrapedPageTitle,
    scrapedMetaDescription: lead.scrapedMetaDescription,
    websiteStatus,
    pipelineStage: lead.pipelineStage,
    aiAudit: safeJsonParse<AiWebsiteAudit | null>(lead.aiAuditSummary, null),
    generatedHtml: includeHtml ? (lead.generatedHtml ?? null) : null,
    hasGeneratedHtml: hasHtml,
    demoUrl: lead.demoUrl,
    vercelDeploymentId: lead.vercelDeploymentId,
    vercelStatus: lead.vercelStatus,
    emailStatus: effectiveEmailStatus,
    replied: lead.replied,
    sequenceStep: effectiveSequenceStep,
    sequencePaused: Boolean(lead.sequencePaused),
    bouncedAt: lead.bouncedAt ? lead.bouncedAt.toISOString() : null,
    unsubscribedAt: lead.unsubscribedAt ? lead.unsubscribedAt.toISOString() : null,
    websitePainPoints: painPoints,
    draftReplySubject: lead.draftReplySubject ?? null,
    draftReplyBody: lead.draftReplyBody ?? null,
    proposal: safeJsonParse<LeadProposal | null>(lead.proposalJson, null),
    followUpDueAt: lead.followUpDueAt ? lead.followUpDueAt.toISOString() : null,
    followUpSentAt: lead.followUpSentAt ? lead.followUpSentAt.toISOString() : null,
    meetingBookedAt: lead.meetingBookedAt ? lead.meetingBookedAt.toISOString() : null,
    meetingNotes: lead.meetingNotes,
    offerType: normalizeOfferTrack(lead.offerType),
    targetCountry: resolveLeadCountry(lead.targetCountry, lead.city).code,
    dealValue: typeof lead.dealValue === "number" ? lead.dealValue : 0,
    dealStage: (lead.dealStage === "WON" ||
    lead.dealStage === "LOST" ||
    lead.dealStage === "PROPOSAL_SENT"
      ? lead.dealStage
      : "") as DealStageOverride,
    privateNotes: lead.privateNotes ?? null,
    sourceProvider: lead.sourceProvider,
    leadScore: computedScore,
    mxValid: typeof lead.mxValid === "boolean" ? lead.mxValid : null,
    facebookUrl: lead.facebookUrl ?? null,
    instagramUrl: lead.instagramUrl ?? null,
    demoQa: safeJsonParse<DemoQaReport | null>(lead.demoQaJson, null),
    brandDna: safeJsonParse<ClientBrandDna | null>(lead.brandDnaJson, null),
    hasHeroImage,
    hasSecondaryImage,
    hasPitchAudio,
    pitchScript: lead.pitchScript ?? null,
    createdAt: lead.createdAt.toISOString(),
    updatedAt: lead.updatedAt.toISOString(),
    emails: (lead.emails ?? []).map((e) => ({
      id: e.id,
      leadId: e.leadId,
      direction: e.direction as EmailDirection,
      messageType: e.messageType as EmailMessageType,
      sender: e.sender,
      recipient: e.recipient,
      subject: e.subject,
      body: e.body,
      provider: e.provider,
      externalMessageId: e.externalMessageId,
      aiIntent: e.aiIntent,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}
