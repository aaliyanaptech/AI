import type { OfferTrack, TargetCountryCode } from "./offer-country";

export type { OfferTrack, TargetCountryCode };

export type EmailAngleStyle =
  | "quick_question"
  | "operational_hook"
  | "competitor_gap"
  | "auto_rotate";

export type DealStageOverride = "" | "PROPOSAL_SENT" | "WON" | "LOST";

export type DemoHostingMode = "built_in" | "vercel_api";

export type WebsiteStatus = "NO_WEBSITE" | "NEEDS_REDESIGN";

export type EmailStatus =
  | "NOT_SENT"
  | "EMAILED"
  | "FOLLOW_UP_SENT"
  | "REPLIED"
  | "MEETING_BOOKED"
  | "BOUNCED"
  | "UNSUBSCRIBED";

export type EmailDirection = "OUTBOUND" | "INBOUND";

export type EmailMessageType =
  | "INITIAL_OUTREACH"
  | "FOLLOW_UP"
  | "CLIENT_REPLY"
  | "AI_AGENT_REPLY"
  | "MANUAL_EMAIL";

export type SalesIntent =
  | "BOOKING_CONFIRMED"
  | "INTERESTED"
  | "QUESTION"
  | "OBJECTION"
  | "NOT_INTERESTED";

export interface ReviewSnippet {
  author: string;
  rating: number;
  text: string;
}

export interface WebsitePainPointAudit {
  loadTimeMs: number | null;
  hasHttps: boolean;
  hasViewportMeta: boolean;
  hasPhoneLink: boolean;
  hasQuoteForm: boolean;
  mentionsReviews: boolean;
  hasH1: boolean;
  hasMetaDesc: boolean;
  hasLiveChat?: boolean;
  hasOnlineBooking?: boolean;
  hasClientPortal?: boolean;
  hasPdfCatalog?: boolean;
  hooks: string[];
  primaryHook: string;
}

export interface ProposalPackage {
  id: string;
  name: string;
  price: string;
  badge?: string;
  tagline: string;
  deliverables: string[];
  turnaround: string;
  recommended?: boolean;
}

export interface LeadProposal {
  headline: string;
  summary: string;
  painPointsSolved: string[];
  packages: ProposalPackage[];
  timelineSteps: Array<{ day: string; title: string; detail: string }>;
  guarantee: string;
  generatedAt: string;
  modelUsed: string;
}

export interface AiWebsiteAudit {
  opportunityScore: number; // 0-100
  statusLabel: string;
  headlineRecommendation: string;
  summary: string;
  issues: string[];
  improvements: string[];
  estimatedConversionLift: string;
  animationEngine?: string;
  creativeDirectionReason?: string;
  modelUsed: string;
  auditedAt: string;
}

export interface EmailThreadDTO {
  id: string;
  leadId: string;
  direction: EmailDirection;
  messageType: EmailMessageType;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  provider: string;
  externalMessageId: string | null;
  aiIntent: string | null;
  createdAt: string;
}

export interface ClientBrandDna {
  logoUrl: string | null;
  brandColors: string[];
  detectedServices: string[];
  tagline: string | null;
  hoursHint: string | null;
}

export interface DemoQaReport {
  passed: boolean;
  score: number; // 0..100
  checks: {
    hasDoctypeAndHtml: boolean;
    hasViewportMeta: boolean;
    hasContactForm: boolean;
    hasBusinessName: boolean;
    hasBalancedTags: boolean;
    hasNoPlaceholderText: boolean;
    hasEnoughContent: boolean;
    hasNoBrokenExternalImages: boolean;
  };
  warnings: string[];
  checkedAt: string;
}

export interface LeadDTO {
  id: string;
  slug: string;
  businessName: string;
  category: string;
  city: string;
  address: string | null;
  phone: string | null;
  rating: number;
  reviewCount: number;
  reviewsSummary: ReviewSnippet[];
  existingWebsite: string | null;
  extractedEmail: string | null;
  emailSource: string | null;
  contactName?: string | null;
  contactTitle?: string | null;
  linkedinUrl?: string | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  leadScore?: number;
  mxValid?: boolean | null;
  demoQa?: DemoQaReport | null;
  brandDna?: ClientBrandDna | null;
  hasHeroImage?: boolean;
  hasSecondaryImage?: boolean;
  hasPitchAudio?: boolean;
  pitchScript?: string | null;
  openCount?: number;
  lastOpenedAt?: string | null;
  clickCount?: number;
  lastClickedAt?: string | null;
  businessDescription: string | null;
  scrapedPageTitle: string | null;
  scrapedMetaDescription: string | null;
  websiteStatus: WebsiteStatus;
  pipelineStage: number;
  aiAudit: AiWebsiteAudit | null;
  generatedHtml: string | null;
  hasGeneratedHtml?: boolean;
  demoUrl: string | null;
  vercelDeploymentId: string | null;
  vercelStatus: string | null;
  emailStatus: EmailStatus;
  replied: boolean;
  sequenceStep: number; // 0..4
  sequencePaused?: boolean;
  bouncedAt?: string | null;
  unsubscribedAt?: string | null;
  websitePainPoints: WebsitePainPointAudit | null;
  draftReplySubject: string | null;
  draftReplyBody: string | null;
  proposal: LeadProposal | null;
  followUpDueAt: string | null;
  followUpSentAt: string | null;
  meetingBookedAt: string | null;
  meetingNotes: string | null;
  offerType?: OfferTrack;
  targetCountry?: TargetCountryCode;
  dealValue?: number;
  dealStage?: DealStageOverride;
  privateNotes?: string | null;
  sourceProvider: string;
  createdAt: string;
  updatedAt: string;
  emails: EmailThreadDTO[];
}

export interface PipelineStageDefinition {
  stage: number;
  key: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const PIPELINE_STAGES: PipelineStageDefinition[] = [
  {
    stage: 1,
    key: "find_leads",
    label: "Find Leads",
    shortLabel: "Find Leads",
    description: "Discover live local businesses via Google Places, SerpApi, or OpenStreetMap",
  },
  {
    stage: 2,
    key: "collect_data",
    label: "Collect Data",
    shortLabel: "Collect Data",
    description: "Crawl live websites for contact emails, metadata, and reviews",
  },
  {
    stage: 3,
    key: "ai_analysis",
    label: "AI Analysis",
    shortLabel: "AI Analysis",
    description: "Audit real conversion gaps using Gemini or OpenAI",
  },
  {
    stage: 4,
    key: "build_website",
    label: "Build Website",
    shortLabel: "Build Site",
    description: "Generate bespoke responsive HTML5 landing page via LLM",
  },
  {
    stage: 5,
    key: "go_live",
    label: "Go Live",
    shortLabel: "Go Live",
    description: "Publish live preview via Built-In Edge Hosting or Vercel API",
  },
  {
    stage: 6,
    key: "outreach_email",
    label: "Outreach Email",
    shortLabel: "Outreach",
    description: "Send personalized plain-text cold pitch via connected mailbox",
  },
  {
    stage: 7,
    key: "ai_conversation",
    label: "AI Conversation",
    shortLabel: "AI Sales Chat",
    description: "Autonomous AI drafts & replies to inbound client emails in real time",
  },
  {
    stage: 8,
    key: "auto_follow_up",
    label: "Auto Follow-Up",
    shortLabel: "Auto Follow-Up",
    description: "Day 3/6/10 automated follow-up sequence & booked discovery calls",
  },
];

export interface SettingsPayload {
  serperApiKey: string;
  serpApiKey: string;
  googlePlacesApiKey: string;
  openaiApiKey: string;
  geminiApiKey: string;
  groqApiKey: string;
  openRouterApiKey: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  aiProvider: "auto" | "groq" | "gemini" | "openrouter" | "ollama" | "openai";
  websiteDesignStyle: "3d_luxury" | "clean_editorial";
  defaultOfferType: OfferTrack;
  defaultCountry: TargetCountryCode;
  outreachStyle: "permission_first" | "direct_demo";
  plainTextColdMode: boolean;
  emailAngle: EmailAngleStyle;
  sendInBusinessHoursOnly: boolean;
  agencyCaseStudies: string;
  enableMailboxRotation: boolean;
  sendDelaySeconds: number;
  autoSyncReplies: boolean;
  alertEmail: string;
  enableEmailAlerts: boolean;
  demoHostingMode: DemoHostingMode;
  demoCustomBaseUrl: string;
  sheetsWebhookUrl: string;
  enableDemoAiImages: boolean;
  enableDemoVoiceAgent: boolean;
  vercelToken: string;
  vercelProjectId: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  resendApiKey: string;
  fromEmail: string;
  calendarBookingLink: string;
  agencyName: string;
  senderSignature: string;
  syncToEnvFile: boolean;
}

export interface IntegrationStatusSummary {
  leadScraper: "serper" | "google_places" | "serpapi" | "openstreetmap";
  aiModel: "groq" | "gemini" | "openrouter" | "ollama" | "openai" | "unconfigured";
  deployment: "built_in_edge" | "vercel" | "unconfigured";
  emailSender:
    | "oauth_gmail"
    | "oauth_outlook"
    | "oauth_yahoo"
    | "resend"
    | "smtp"
    | "unconfigured";
}

export interface ActivityLogItem {
  id: string;
  stage: number | null;
  level: "info" | "success" | "warning" | "error";
  message: string;
  leadId?: string;
  timestamp: string;
}

export type RealtimeEventPayload =
  | { type: "connected"; recentLogs: ActivityLogItem[]; timestamp: string }
  | { type: "activity"; log: ActivityLogItem }
  | { type: "stage"; stage: number | null; label?: string }
  | { type: "lead:created"; lead: LeadDTO }
  | { type: "lead:updated"; lead: LeadDTO }
  | { type: "lead:deleted"; leadId: string }
  | { type: "leads:cleared" }
  | { type: "settings:updated"; integrations: IntegrationStatusSummary };

export function slugifyBusiness(name: string, city: string, suffix?: string): string {
  const base = `${name}-${city}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const rand = suffix ?? Math.random().toString(36).slice(2, 6);
  return `${base || "business"}-${rand}`;
}

export function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
