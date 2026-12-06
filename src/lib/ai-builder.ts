import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { resolveOutreachRecipient, sanitizeOutreachDraft } from "./contact-name";
import {
  enhanceDemoHtmlWith3DEngine,
  resolveNicheDesignProfile,
} from "./demo-3d-engine";
import { emitActivityLog } from "./realtime";
import type { EffectiveSettings } from "./settings";
import type {
  AiWebsiteAudit,
  EmailThreadDTO,
  LeadProposal,
  ReviewSnippet,
  SalesIntent,
  WebsitePainPointAudit,
  WebsiteStatus,
} from "./types";

export class ConfigurationError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ConfigurationError";
    this.statusCode = statusCode;
  }
}

export interface LeadAiContext {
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
  contactName?: string | null;
  businessDescription: string | null;
  scrapedPageTitle: string | null;
  scrapedMetaDescription: string | null;
  websitePainPoints?: WebsitePainPointAudit | null;
  websiteStatus: WebsiteStatus;
}

// High-quota Free-Tier Gemini models first (so 20/day gemini-4-hydrogen cap doesn't block free users!)
const GEMINI_MODEL_CASCADE = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemma-4-31b-it",
  "gemma-4-26b-a4b-it",
  "gemini-4-hydrogen",
  "gemini-4-argon",
] as const;

// Groq 100% Free Tier models (up to 14,400 requests/day!)
const GROQ_MODEL_CASCADE = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
] as const;

// OpenRouter 100% Free Tier models (:free)
const OPENROUTER_FREE_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-coder-32b-instruct:free",
  "google/gemma-3-27b-it:free",
] as const;

type ProviderSlot = "groq" | "gemini" | "openrouter" | "ollama" | "openai";

function buildProviderOrder(settings: EffectiveSettings): ProviderSlot[] {
  const available: Record<ProviderSlot, boolean> = {
    groq: Boolean(settings.groqApiKey),
    gemini: Boolean(settings.geminiApiKey),
    openrouter: Boolean(settings.openRouterApiKey),
    ollama: Boolean(settings.ollamaBaseUrl),
    openai: Boolean(settings.openaiApiKey),
  };

  if (settings.aiProvider !== "auto") {
    const chosen = settings.aiProvider as ProviderSlot;
    if (!available[chosen]) {
      throw new ConfigurationError(
        `Selected AI provider "${chosen}" is not configured yet. Add its API key / URL in /settings.`
      );
    }
    return [chosen];
  }

  // Auto order: prioritize highest-quota free providers first, then cascade through all configured providers
  const order: ProviderSlot[] = (["groq", "gemini", "openrouter", "ollama", "openai"] as const).filter(
    (p) => available[p]
  );

  if (order.length === 0) {
    throw new ConfigurationError(
      "No AI provider configured. Add a FREE Groq API key (14,400 req/day), Gemini API key, OpenRouter Free key, Local Ollama, or OpenAI key in /settings."
    );
  }
  return order;
}

async function runGeminiCascade(params: {
  apiKey: string;
  systemInstruction: string;
  prompt: string;
  jsonMode?: boolean;
}): Promise<{ text: string; modelUsed: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  let lastError: unknown = null;

  for (let i = 0; i < GEMINI_MODEL_CASCADE.length; i++) {
    const model = GEMINI_MODEL_CASCADE[i];
    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: params.systemInstruction,
        input: params.prompt,
        ...(params.jsonMode
          ? {
              response_format: {
                type: "text" as const,
                mime_type: "application/json",
              },
            }
          : {}),
      });
      const text = interaction.output_text?.trim();
      if (!text) throw new Error(`${model} returned an empty response.`);
      return { text, modelUsed: model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("401") || msg.includes("403") || msg.toLowerCase().includes("api_key_invalid")) {
        throw err;
      }
      const next = GEMINI_MODEL_CASCADE[i + 1];
      if (next) {
        emitActivityLog({
          stage: 3,
          level: "warning",
          message: `Gemini ${model} rate-limited/busy — auto-switching to ${next}...`,
        });
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini free-tier models reached their quota.");
}

async function runOpenAiCompatible(params: {
  apiKey: string;
  baseURL?: string;
  models: readonly string[];
  providerLabel: string;
  extraHeaders?: Record<string, string>;
  systemInstruction: string;
  prompt: string;
  jsonMode?: boolean;
  maxTokens?: number;
}): Promise<{ text: string; modelUsed: string }> {
  const client = new OpenAI({
    apiKey: params.apiKey || "ollama",
    ...(params.baseURL ? { baseURL: params.baseURL } : {}),
    ...(params.extraHeaders ? { defaultHeaders: params.extraHeaders } : {}),
  });

  let lastError: unknown = null;

  for (let i = 0; i < params.models.length; i++) {
    const model = params.models[i];
    try {
      const completion = await client.chat.completions.create({
        model,
        temperature: 0.65,
        ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
        ...(params.jsonMode ? { response_format: { type: "json_object" as const } } : {}),
        messages: [
          { role: "system", content: params.systemInstruction },
          { role: "user", content: params.prompt },
        ],
      });
      const text = completion.choices[0]?.message?.content?.trim();
      if (!text) throw new Error(`${model} returned an empty response.`);
      return { text, modelUsed: `${params.providerLabel}:${model}` };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("401") || msg.toLowerCase().includes("invalid api key")) {
        throw err;
      }
      const next = params.models[i + 1];
      if (next) {
        emitActivityLog({
          stage: 3,
          level: "warning",
          message: `${params.providerLabel} ${model} busy — switching to ${next}...`,
        });
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`${params.providerLabel} request failed.`);
}

async function runLiveTextGeneration(params: {
  systemInstruction: string;
  prompt: string;
  settings: EffectiveSettings;
  jsonMode?: boolean;
  maxTokens?: number;
}): Promise<{ text: string; modelUsed: string }> {
  const providers = buildProviderOrder(params.settings);
  let lastError: unknown = null;

  for (let i = 0; i < providers.length; i++) {
    const slot = providers[i];
    try {
      if (slot === "groq") {
        return await runOpenAiCompatible({
          apiKey: params.settings.groqApiKey,
          baseURL: "https://api.groq.com/openai/v1",
          models: GROQ_MODEL_CASCADE,
          providerLabel: "groq",
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonMode: params.jsonMode,
          maxTokens: params.maxTokens,
        });
      }
      if (slot === "gemini") {
        return await runGeminiCascade({
          apiKey: params.settings.geminiApiKey,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonMode: params.jsonMode,
        });
      }
      if (slot === "openrouter") {
        return await runOpenAiCompatible({
          apiKey: params.settings.openRouterApiKey,
          baseURL: "https://openrouter.ai/api/v1",
          models: OPENROUTER_FREE_MODELS,
          providerLabel: "openrouter",
          extraHeaders: {
            "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
            "X-Title": "LeadForge AI",
          },
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonMode: false, // Some free OpenRouter models reject response_format
          maxTokens: params.maxTokens,
        });
      }
      if (slot === "ollama") {
        const cleanUrl = params.settings.ollamaBaseUrl.replace(/\/$/, "");
        const baseURL = cleanUrl.endsWith("/v1") ? cleanUrl : `${cleanUrl}/v1`;
        return await runOpenAiCompatible({
          apiKey: "ollama",
          baseURL,
          models: [params.settings.ollamaModel || "llama3.2"],
          providerLabel: "ollama",
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonMode: false,
          maxTokens: params.maxTokens,
        });
      }
      if (slot === "openai") {
        return await runOpenAiCompatible({
          apiKey: params.settings.openaiApiKey,
          models: ["gpt-4o-mini"],
          providerLabel: "openai",
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonMode: params.jsonMode,
          maxTokens: params.maxTokens,
        });
      }
    } catch (err) {
      lastError = err;
      const nextSlot = providers[i + 1];
      if (nextSlot) {
        emitActivityLog({
          stage: 3,
          level: "warning",
          message: `Provider "${slot}" hit a limit/error — failing over live to "${nextSlot}"...`,
        });
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All configured AI providers failed. Try adding a FREE Groq API key in /settings.");
}

function stripMarkdownFences(raw: string): string {
  const cleaned = raw.trim();
  const match = cleaned.match(/^```(?:html|json)?\s*([\s\S]*?)```$/i);
  return match ? match[1].trim() : cleaned;
}

function parseJsonObjectLoose<T>(raw: string): T {
  const cleaned = stripMarkdownFences(raw);
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error("AI response did not contain valid JSON.");
  }
}

function extractHtmlDocument(raw: string): string {
  const stripped = stripMarkdownFences(raw);
  const doctypeIdx = stripped.search(/<!doctype\s+html/i);
  if (doctypeIdx >= 0) return stripped.slice(doctypeIdx).trim();
  const htmlIdx = stripped.search(/<html[\s>]/i);
  if (htmlIdx >= 0) return `<!DOCTYPE html>\n${stripped.slice(htmlIdx).trim()}`;
  return stripped;
}

function phoneToWhatsappDigits(phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits : "";
}

function ensureClosedHtmlDocument(html: string): string {
  let out = html.trim();
  if (!/<\/body>/i.test(out)) {
    out += "\n</body>";
  }
  if (!/<\/html>/i.test(out)) {
    out += "\n</html>";
  }
  return out;
}

/**
 * Single-call combined Audit + Award-Winning 3D Interactive HTML5 Landing Page builder
 * Cuts free-tier API quota usage by 50% while generating niche-matched 3D luxury demos!
 */
export async function analyzeAndBuildWebsite(
  lead: LeadAiContext,
  settings: EffectiveSettings
): Promise<{ audit: AiWebsiteAudit; html: string; modelUsed: string }> {
  const isRedesign = lead.websiteStatus === "NEEDS_REDESIGN";
  const is3dLuxury = settings.websiteDesignStyle !== "clean_editorial";
  const profile = resolveNicheDesignProfile({
    category: lead.category,
    businessName: lead.businessName,
    city: lead.city,
    businessDescription: lead.businessDescription,
  });

  const ratingLine =
    lead.rating > 0
      ? `${lead.rating} stars (${lead.reviewCount} verified Google reviews)`
      : "Local directory listing (no verified star rating scraped — NEVER invent fake stars or review counts)";

  const painPointsBlock =
    lead.websitePainPoints && lead.websitePainPoints.hooks.length > 0
      ? `Measured Live Website Gaps (Load ${lead.websitePainPoints.loadTimeMs ?? "N/A"}ms, HTTPS: ${lead.websitePainPoints.hasHttps ? "Yes" : "No"}, Click-to-Call: ${lead.websitePainPoints.hasPhoneLink ? "Yes" : "No"}, Quote Form: ${lead.websitePainPoints.hasQuoteForm ? "Yes" : "No"}): ${lead.websitePainPoints.hooks.join(" | ")}`
      : isRedesign
        ? "Existing website appears outdated and lacks interactive mobile conversion polish."
        : "Business currently has NO website — losing high-intent local searchers every day.";

  const telDigits = phoneToWhatsappDigits(lead.phone);
  const telHref = telDigits ? `tel:+${telDigits.length === 10 ? `1${telDigits}` : telDigits}` : "#contact";

  const combinedPrompt = `You are a Principal Brand Designer at a boutique $10,000+ web studio (Awwwards + Apple + Linear caliber).
Do TWO tasks in ONE single response for this specific real local business:
- Business Name: ${lead.businessName}
- Industry / Niche: ${lead.category}
- City: ${lead.city}
- Street Address: ${lead.address ?? lead.city}
- Phone: ${lead.phone ?? "Available via instant inquiry form"} (tel link: ${telHref})
- Email: ${lead.extractedEmail ?? "Available via instant inquiry form"}
- Existing Website Context: ${isRedesign ? `Existing site (${lead.existingWebsite} | Title: ${lead.scrapedPageTitle ?? "N/A"} | Meta: ${lead.scrapedMetaDescription ?? "N/A"}) — Redesign into a flagship modern website tailored uniquely to ${lead.businessName}.` : "NO website yet — Design a flagship custom local business website from scratch."}
- Real Website Audit Findings: ${painPointsBlock}
- Verified Rating: ${ratingLine}
- Scraped Reviews: ${JSON.stringify(lead.reviewsSummary)}
- Business Description: ${lead.businessDescription ?? "N/A"}

UNIQUE BESPOKE ART DIRECTION FOR ${lead.businessName.toUpperCase()} (MUST FOLLOW STRICTLY SO EVERY CLIENT SITE LOOKS ONE-OF-A-KIND):
- Default Visual Mode: ${profile.defaultTheme.toUpperCase()} MODE FIRST (automatically styled via CSS variables --lf-bg, --lf-bg-elevated, --lf-surface, --lf-border, --lf-text, --lf-muted, --lf-accent, --lf-accent-2, with a live Light/Dark toggle in the navbar!).
- Brand Tone: ${profile.brandTonePrompt}
- Assigned Layout Structure (${profile.layout.name}):
  * HERO LAYOUT: ${profile.layout.heroInstructions}
  * SECTION RHYTHM: ${profile.layout.sectionRhythmInstructions}
- Assigned Copy & Headline Angle: ${profile.headlineAngle}
  * NEVER write cliché generic headlines like "Precision [Category] for [City]". Write a fresh, memorable, human-sounding headline specific to ${lead.businessName}'s name, craft, and ${lead.city} audience!
- Story Chapters: ${profile.storyChapters.join(" · ")}

ABSOLUTE QUALITY & ANTI-SLOP RULES (VIOLATING THESE RUINS THE SITE):
1. NEVER print technical/meta/internal words like "WebGL", "Three.js", "Active Renderer", "v2026", "3D Sculpture", "Rendering in your browser", or theme preset names anywhere on the visible webpage! Every single box and headline must read 100% like a real human-designed website for ${lead.businessName}.
2. NEVER create an empty or fake "3D preview card" box in the hero! Our runtime already renders a subtle atmospheric 3D ambient backdrop behind <section id="lf-3d-hero"> automatically — your hero layout should contain ONLY real, crisp, high-value business content & CTAs per the Assigned Layout Structure above.
3. NEVER use external <img> URLs (no Unsplash/Pexels links that can break). Use crisp inline Lucide-style SVG icons, clean inline SVG mini-charts/visuals, and refined CSS typography/glass hierarchy.
4. ALWAYS style surfaces and text using our CSS variables: style="background:var(--lf-bg);color:var(--lf-text)" or Tailwind arbitrary classes bg-[var(--lf-bg)], bg-[var(--lf-bg-elevated)], text-[var(--lf-text)], text-[var(--lf-muted)], border-[var(--lf-border)] so BOTH Light Mode and Dark Mode look razor-sharp!

BUILT-IN RUNTIME HOOKS (ALREADY POWERED AUTOMATICALLY):
- <section id="lf-3d-hero" class="lf-hero-3d-host ...">: Hosts the subtle ambient 3D hero backdrop automatically. Keep comfortable top/bottom padding (pt-28 pb-24).
- class="lf-font-display": Applies this client's bespoke display font.
- class="lf-gradient-text": Refined 2-tone brand accent text (use sparingly on 1-3 words max).
- class="lf-glass-card" + data-tilt + data-reveal: Adds subtle 3D hover lift + glossy cursor spotlight.
- class="lf-btn-primary": Signature gradient primary CTA button.
- data-counter="VALUE": Smoothly animates KPI numbers on scroll.
- data-lf-tab-group / data-lf-tab="k" / data-lf-panel="k": Zero-JS interactive tabs.
- data-lf-theme-toggle: Place on a clean Sun/Moon icon button inside the navbar to switch Light <-> Dark live.
- id="lf-estimate-summary" & data-lf-apply-estimate: Place id="lf-estimate-summary" on the live calculated estimate output inside the interactive estimator, and put data-lf-apply-estimate on the "Use This Estimate" button!

OUTPUT FORMAT (STRICT — EXACT DELIMITERS, ZERO MARKDOWN CODE FENCES):

<<<AUDIT_JSON>>>
{
  "opportunityScore": 88,
  "statusLabel": "short status label",
  "headlineRecommendation": "one strong conversion-focused sentence",
  "summary": "two concise sentences about their exact conversion gap",
  "issues": ["gap 1", "gap 2", "gap 3", "gap 4"],
  "improvements": ["upgrade 1", "upgrade 2", "upgrade 3", "upgrade 4"],
  "estimatedConversionLift": "+55% to +95% inquiries"
}
<<<HTML_START>>>
<!DOCTYPE html>
<html lang="en">
...complete standalone production HTML5 landing page...
</html>
<<<HTML_END>>>

PAGE SECTIONS TO CRAFT CLEANLY:
1. **Minimal Sticky Navbar**: Crisp monogram + ${lead.businessName}, 3-4 clean nav links, Light/Dark toggle button (data-lf-theme-toggle), direct Call link (${telHref}), and Primary CTA (.lf-btn-primary).
2. **Bespoke Hero (<section id="lf-3d-hero" class="lf-hero-3d-host pt-28 pb-24 ...">)**: Follow the Assigned Hero Layout (${profile.layout.name}) and Headline Angle closely! Include clear above-the-fold Call + Quote CTAs and authentic local proof (ONLY real rating/review counts if > 0; never invent fake reviews).
3. **Interactive Process / Craft Story Showcase**: Use data-lf-tab-group with the 3 chapters (${profile.storyChapters.join(" · ")}) and rich visual cards (e.g. clean inline SVG quality/turnaround bars, local checklist, transparent standards). ${profile.layout.id === "contrast_band" ? 'Wrap this section in class="lf-contrast-dark bg-slate-950 text-white" for dramatic Light-to-Dark editorial pacing!' : ""}
4. **Tailored Services Showcase**: 4 genuinely distinct services specific to ${lead.businessName} (${lead.category} in ${lead.city}), styled per ${profile.layout.name}, with crisp inline SVG icons and direct #contact anchor links.
5. **Working Interactive Widget — ${profile.interactiveWidgetTitle}**: ${profile.interactiveWidgetSpec} Ensure the button with data-lf-apply-estimate ALSO runs vanilla JS to write the formatted summary directly into the textarea inside #contact and smooth-scrolls to #contact!
6. **Verified Local Reviews / Local Trust Standards**: Showcase real scraped reviews if provided (with author names); if none were scraped, present a sharp 3-pillar local quality & turnaround guarantee specific to ${lead.city} (zero fabricated star counts!).
7. **High-Converting Split Contact / Booking Section (#contact) + Clean Footer**: Business address (${lead.address ?? lead.city}), direct phone (${lead.phone ?? "Request callback"}), interactive form with vanilla JS submit confirmation showing a clean booking reference ID, and minimal footer crediting ${settings.agencyName}. Do NOT add any bottom fixed floating banner (handled externally).`;

  const res = await runLiveTextGeneration({
    systemInstruction:
      "You are an elite boutique brand web designer. Every website you create must look unmistakably tailored to that single business's identity, layout archetype, and default Light/Dark palette — never generic, never containing developer/WebGL/renderer labels. Follow <<<AUDIT_JSON>>> and <<<HTML_START>>> ... <<<HTML_END>>> strictly without markdown code fences.",
    prompt: combinedPrompt,
    settings,
    jsonMode: false,
    maxTokens: 7400,
  });

  const raw = res.text;
  let parsedAudit: Partial<AiWebsiteAudit> = {};
  let rawHtml = raw;

  const auditMatch = raw.match(/<<<AUDIT_JSON>>>([\s\S]*?)<<<HTML_START>>>/i);
  if (auditMatch) {
    try {
      parsedAudit = parseJsonObjectLoose<Partial<AiWebsiteAudit>>(auditMatch[1]);
    } catch {
      parsedAudit = {};
    }
  }

  const htmlMatch = raw.match(/<<<HTML_START>>>([\s\S]*?)(?:<<<HTML_END>>>|$)/i);
  if (htmlMatch) {
    rawHtml = htmlMatch[1];
  }

  const cleanedHtml = ensureClosedHtmlDocument(extractHtmlDocument(rawHtml));
  if (
    !cleanedHtml.toLowerCase().includes("<!doctype html") &&
    !cleanedHtml.toLowerCase().includes("<html")
  ) {
    throw new Error(`AI model (${res.modelUsed}) did not return valid HTML5. Please click AI Build again.`);
  }

  const finalHtml = enhanceDemoHtmlWith3DEngine({
    html: cleanedHtml,
    profile,
    businessName: lead.businessName,
    enable3D: is3dLuxury,
  });

  const audit: AiWebsiteAudit = {
    opportunityScore: Math.min(100, Math.max(1, Number(parsedAudit.opportunityScore) || 86)),
    statusLabel:
      parsedAudit.statusLabel ||
      (isRedesign ? "Existing Site — High Redesign Potential" : "No Website — High Opportunity"),
    headlineRecommendation:
      parsedAudit.headlineRecommendation ||
      `Upgrade ${lead.businessName} in ${lead.city} with a bespoke ${profile.layout.name} website`,
    summary:
      parsedAudit.summary ||
      `Live AI analysis & custom ${profile.fingerprintLabel} landing page built for ${lead.businessName} (${lead.category} in ${lead.city}).`,
    issues:
      Array.isArray(parsedAudit.issues) && parsedAudit.issues.length > 0
        ? parsedAudit.issues.map(String)
        : [
            isRedesign
              ? "Existing website lacks modern interactive motion & clear mobile CTA hierarchy"
              : "Missing dedicated web presence for high-intent local searchers",
            "No instant interactive quote estimator or frictionless mobile booking funnel",
          ],
    improvements:
      Array.isArray(parsedAudit.improvements) && parsedAudit.improvements.length > 0
        ? parsedAudit.improvements.map(String)
        : [
            `Bespoke ${profile.fingerprintLabel} design tailored to ${lead.businessName}`,
            `Live ${profile.interactiveWidgetTitle} + Light/Dark mode`,
          ],
    estimatedConversionLift: parsedAudit.estimatedConversionLift || "+55% to +95% inquiries",
    modelUsed: `${res.modelUsed} · ${profile.fingerprintLabel}`,
    auditedAt: new Date().toISOString(),
  };

  return { audit, html: finalHtml, modelUsed: res.modelUsed };
}

export async function generateColdOutreachEmail(params: {
  lead: LeadAiContext;
  demoUrl: string;
  audit: AiWebsiteAudit | null;
  settings: EffectiveSettings;
}): Promise<{ subject: string; body: string }> {
  const { lead, demoUrl, audit, settings } = params;
  const isRedesign = lead.websiteStatus === "NEEDS_REDESIGN";
  const isPermissionFirst = settings.outreachStyle !== "direct_demo";
  const recipient = resolveOutreachRecipient({
    storedContactName: lead.contactName,
    businessName: lead.businessName,
    category: lead.category,
    extractedEmail: lead.extractedEmail,
    businessDescription: lead.businessDescription,
    scrapedPageTitle: lead.scrapedPageTitle,
    scrapedMetaDescription: lead.scrapedMetaDescription,
  });

  const painPointsBlock =
    lead.websitePainPoints?.primaryHook
      ? `VERIFIED LIVE WEBSITE PAIN POINTS (use ONE concrete observation as your personalized opening line right after the greeting — do NOT be generic):
Primary Observation: ${lead.websitePainPoints.primaryHook}
${lead.websitePainPoints.hooks.length > 1 ? `Additional Measured Findings:\n- ${lead.websitePainPoints.hooks.slice(1, 3).join("\n- ")}` : ""}`
      : `Observation Hint: ${isRedesign ? `Their current website (${lead.existingWebsite}) can convert more mobile & local Google visitors.` : "They show up locally without a dedicated high-converting quote website."}`;

  const styleInstructions = isPermissionFirst
    ? `STRATEGY: PERMISSION-FIRST (HIGHEST PRIMARY INBOX & REPLY RATE):
- Write an ultra-short, warm, human email of ONLY 38-58 words total (excluding signature).
- DO NOT include ANY URLs, links, http://, https://, or domain links in the body (zero links keeps the email in Primary Inbox instead of Promotions/Spam).
- Open immediately after the greeting with the SPECIFIC measured observation from the pain points below (shows you genuinely checked ${lead.businessName}), then mention you already mocked up a custom live homepage preview fixing it.
- End with a soft, zero-pressure question like: "Mind if I send the preview link over to take a quick look?"`
    : `STRATEGY: DIRECT LIVE DEMO PREVIEW:
- Write a super crisp, human email of 65-95 words total (excluding signature).
- Open immediately after the greeting with the SPECIFIC measured observation from the pain points below, then share the custom live demo link directly: ${demoUrl}
- End with a soft question asking if they'd like a quick 10-minute walkthrough (or ${settings.calendarBookingLink || "to reply if they'd like tweaks"}).`;

  const llm = await runLiveTextGeneration({
    systemInstruction:
      'You are an elite B2B outbound copywriter who maximizes cold email reply rates. Rules: (1) Subject line MUST be boring, natural, lowercase-friendly, 3-6 words (e.g. "quick question about Acme Dental" or "Acme Dental homepage idea") — NEVER use ALL CAPS, emojis, exclamation marks, or spam words like FREE, OFFER, GUARANTEED, 100%, CLICK HERE. (2) NEVER use square brackets, curly braces, or placeholders like [Name], [Last Name], [First Name], or [Clinic]. (3) Start with the exact greeting line provided. Return ONLY valid JSON: { "subject": string, "body": string }.',
    prompt: `Write a high-reply cold outreach email to ${lead.businessName} (${lead.category} in ${lead.city}).
EXACT Opening Greeting Line (MUST start the email body with this exact line — DO NOT change it):
${recipient.greetingLine}

${painPointsBlock}

${styleInstructions}

Recipient Context: ${recipient.usedRealName ? `Verified contact person name: ${recipient.contactName}` : `No individual contact name found — address them naturally as the ${lead.businessName} team.`}
Website Situation: ${isRedesign ? `Has an existing website (${lead.existingWebsite}) that can be modernized` : "Currently has no website"}.
Rating Info: ${lead.rating > 0 ? `${lead.rating} stars across ${lead.reviewCount} reviews` : "Local business listing"}.
Audit Highlight: ${audit?.headlineRecommendation ?? "Custom responsive website preview ready"}.
Sender Signature (keep minimal, signature card is appended automatically):
${settings.agencyName}

STRICT RULES:
- Never output brackets like [Last Name], [First Name], [Name], or {name}.
- No exclamation marks in subject, no emojis, no spam words.
Return strict JSON with keys "subject" and "body".`,
    settings,
    jsonMode: true,
  });

  const parsed = parseJsonObjectLoose<{ subject?: string; body?: string }>(llm.text);
  if (!parsed.subject || !parsed.body) {
    throw new Error("AI model returned incomplete cold email draft.");
  }

  let bodyText = parsed.body;
  if (isPermissionFirst) {
    // Enforce zero URLs in Email #1 body so Primary Inbox deliverability stays maximal
    bodyText = bodyText.replace(/https?:\/\/\S+/gi, "").replace(/[ \t]{2,}/g, " ");
  }

  const cleanSubject = parsed.subject
    .replace(/[!🚀🔥✨💥🎉]+/g, "")
    .replace(/\bFREE\b/g, "quick")
    .trim();

  return sanitizeOutreachDraft({
    subject: cleanSubject || `quick question about ${lead.businessName}`,
    body: bodyText,
    recipient,
    businessName: lead.businessName,
    city: lead.city,
    agencyName: settings.agencyName,
  });
}

export async function generateSequenceFollowUpEmail(params: {
  lead: LeadAiContext;
  demoUrl: string;
  step: 2 | 3 | 4;
  originalSubject?: string | null;
  openCount?: number;
  settings: EffectiveSettings;
}): Promise<{ subject: string; body: string }> {
  const { lead, demoUrl, step, originalSubject, openCount = 0, settings } = params;
  const recipient = resolveOutreachRecipient({
    storedContactName: lead.contactName,
    businessName: lead.businessName,
    category: lead.category,
    extractedEmail: lead.extractedEmail,
    businessDescription: lead.businessDescription,
    scrapedPageTitle: lead.scrapedPageTitle,
    scrapedMetaDescription: lead.scrapedMetaDescription,
  });

  const baseSubj = (originalSubject || `quick question about ${lead.businessName}`).trim();
  const threadedSubject = /^re:/i.test(baseSubj) ? baseSubj : `Re: ${baseSubj}`;
  const painHook =
    lead.websitePainPoints?.primaryHook ||
    (lead.reviewCount > 15
      ? `showcasing your ${lead.reviewCount} Google reviews alongside a fast 1-tap quote form`
      : `giving local ${lead.city} searchers an instant mobile-first quote experience`);

  let stepDirective = "";
  if (step === 2) {
    stepDirective = `SEQUENCE TOUCH #2 (Day 3 — LIVE DEMO REVEAL IN SAME THREAD):
- Write 40-65 words max.
- Briefly bump your earlier note ("Bumping this up so it doesn't get buried — went ahead and published the live preview so you don't even have to reply to see it:")
- Include the EXACT live demo URL: ${demoUrl}
- Tie in 1 concrete win: ${painHook}
- End softly: "Worth a quick 20-second look? Happy to tweak colors/copy if you want."${openCount > 0 ? "\n- Note: Keep the tone warm and conversational — never mention tracking or opens." : ""}`;
  } else if (step === 3) {
    stepDirective = `SEQUENCE TOUCH #3 (Day 6 — SPECIFIC CONVERSION/SPEED ANGLE):
- Write 35-55 words max.
- Focus on ONE practical angle for ${lead.businessName} in ${lead.city}: ${painHook}.
- Mention the preview is still live at ${demoUrl} and takes zero engineering work from their side.
- End with a simple yes/no question: "Want me to record a 90-second Loom walkthrough or send over how it works?"`;
  } else {
    stepDirective = `SEQUENCE TOUCH #4 (Day 10 — POLITE 2-LINE BREAKUP EMAIL):
- Write ONLY 25-42 words total — super respectful, zero guilt, zero pressure.
- DO NOT include URLs in the breakup email (or at most reference "the mockup I built for ${lead.businessName}").
- Ask politely if they've already got website updates covered right now so you know whether to archive their preview link or keep it live for later.
- Breakup emails often get the highest reply rate — keep it effortless to answer in 2 words.`;
  }

  const llm = await runLiveTextGeneration({
    systemInstruction:
      'You write high-reply B2B follow-up emails in an existing email thread. Always keep the subject prefixed with "Re:". NEVER use exclamation marks in the subject, emojis, spam words (FREE, OFFER, GUARANTEE), or bracket placeholders like [Name] or [Last Name]. Always start with the exact greeting line provided. Return ONLY valid JSON: { "subject": string, "body": string }.',
    prompt: `Write follow-up step ${step}/4 for ${lead.businessName} (${lead.category} in ${lead.city}).
EXACT Opening Greeting Line (MUST start the body with this exact line):
${recipient.greetingLine}

REQUIRED Threaded Subject: ${threadedSubject}

${stepDirective}

Booking Link (optional, only if natural): ${settings.calendarBookingLink || "reply here"}
Return strict JSON { "subject": string, "body": string }.`,
    settings,
    jsonMode: true,
  });

  const parsed = parseJsonObjectLoose<{ subject?: string; body?: string }>(llm.text);
  if (!parsed.body) {
    throw new Error(`AI model returned incomplete follow-up step ${step} draft.`);
  }

  let bodyText = parsed.body;
  if (step === 4) {
    bodyText = bodyText.replace(/https?:\/\/\S+/gi, "").replace(/[ \t]{2,}/g, " ");
  }

  const finalSubject = parsed.subject?.trim()
    ? /^re:/i.test(parsed.subject.trim())
      ? parsed.subject.trim()
      : threadedSubject
    : threadedSubject;

  return sanitizeOutreachDraft({
    subject: finalSubject.replace(/[!🚀🔥✨]+/g, "").trim(),
    body: bodyText,
    recipient,
    businessName: lead.businessName,
    city: lead.city,
    agencyName: settings.agencyName,
  });
}

export async function generateFollowUpEmail(params: {
  lead: LeadAiContext;
  demoUrl: string;
  settings: EffectiveSettings;
}): Promise<{ subject: string; body: string }> {
  return generateSequenceFollowUpEmail({
    lead: params.lead,
    demoUrl: params.demoUrl,
    step: 2,
    settings: params.settings,
  });
}

export async function generateSalesAgentReply(params: {
  lead: LeadAiContext;
  demoUrl: string;
  conversation: EmailThreadDTO[];
  latestClientReply: string;
  latestSubject: string;
  settings: EffectiveSettings;
}): Promise<{
  intent: SalesIntent;
  replySubject: string;
  replyBody: string;
  meetingNotes: string | null;
}> {
  const { lead, demoUrl, conversation, latestClientReply, latestSubject, settings } = params;
  const recipient = resolveOutreachRecipient({
    storedContactName: lead.contactName,
    businessName: lead.businessName,
    category: lead.category,
    extractedEmail: lead.extractedEmail,
    businessDescription: lead.businessDescription,
    scrapedPageTitle: lead.scrapedPageTitle,
    scrapedMetaDescription: lead.scrapedMetaDescription,
  });

  const transcript = conversation
    .map((m) => `[${m.direction} | ${m.messageType}]: ${m.body}`)
    .join("\n---\n");

  const llm = await runLiveTextGeneration({
    systemInstruction: `You are the Autonomous AI Sales Specialist for ${settings.agencyName}.
Your instructions:
1. Respond enthusiastically, warmly, and concisely (under 150 words) to the prospect's email. Start with "${recipient.greetingLine}" and NEVER use bracket placeholders like [Name] or [Last Name].
2. Answer questions accurately, highlight the custom live demo already built for them (${demoUrl}), and guide them to book a 15-minute discovery call via ${settings.calendarBookingLink || "replying with a convenient time"}.
3. If the prospect confirms a specific meeting time or confirms they booked on the calendar, set intent to "BOOKING_CONFIRMED" and populate meetingNotes with the time/details.
4. Return ONLY strictly valid JSON:
{
  "intent": "BOOKING_CONFIRMED" | "INTERESTED" | "QUESTION" | "OBJECTION" | "NOT_INTERESTED",
  "replySubject": string,
  "replyBody": string,
  "meetingNotes": string | null
}`,
    prompt: `Business: ${lead.businessName} (${lead.category} in ${lead.city})
EXACT Greeting Line: ${recipient.greetingLine}
Live Demo URL: ${demoUrl}
Booking Link: ${settings.calendarBookingLink || "Not configured"}
Signature:
${settings.senderSignature}

Conversation History:
${transcript}

Latest Client Reply (Subject: ${latestSubject}):
${latestClientReply}

Return strict JSON.`,
    settings,
    jsonMode: true,
  });

  const parsed = parseJsonObjectLoose<{
    intent?: SalesIntent;
    replySubject?: string;
    replyBody?: string;
    meetingNotes?: string | null;
  }>(llm.text);

  if (!parsed.replyBody) {
    throw new Error("AI Sales Agent returned an empty reply body.");
  }

  const validIntents: SalesIntent[] = [
    "BOOKING_CONFIRMED",
    "INTERESTED",
    "QUESTION",
    "OBJECTION",
    "NOT_INTERESTED",
  ];

  const intent: SalesIntent =
    parsed.intent && validIntents.includes(parsed.intent) ? parsed.intent : "INTERESTED";

  const sanitized = sanitizeOutreachDraft({
    subject:
      parsed.replySubject ||
      (latestSubject.toLowerCase().startsWith("re:") ? latestSubject : `Re: ${latestSubject}`),
    body: parsed.replyBody,
    recipient,
    businessName: lead.businessName,
    city: lead.city,
    agencyName: settings.agencyName,
  });

  return {
    intent,
    replySubject: sanitized.subject,
    replyBody: sanitized.body,
    meetingNotes: parsed.meetingNotes ?? null,
  };
}

export async function generateLeadProposal(params: {
  lead: LeadAiContext;
  demoUrl: string | null;
  audit: AiWebsiteAudit | null;
  settings: EffectiveSettings;
}): Promise<LeadProposal> {
  const { lead, demoUrl, audit, settings } = params;
  const fallbackPainPoints =
    lead.websitePainPoints?.hooks && lead.websitePainPoints.hooks.length > 0
      ? lead.websitePainPoints.hooks
      : audit?.issues && audit.issues.length > 0
        ? audit.issues
        : [
            `Turn mobile local searchers in ${lead.city} into instant quote & call leads`,
            `Highlight your ${lead.reviewCount > 0 ? `${lead.reviewCount} Google reviews` : "local reputation"} above the fold`,
            "Sub-1s loading speed + click-to-call & lead capture form",
          ];

  const defaultPackages: LeadProposal["packages"] = [
    {
      id: "starter",
      name: "Launch Website",
      price: "$499",
      tagline: `Launch your custom ${lead.businessName} site on your domain in 48 hours`,
      deliverables: [
        "Complete responsive landing page tailored for " + lead.category,
        "Connected to your custom domain + free SSL",
        "1-tap Click-to-Call & Quote Request Email Alerts",
        "Mobile speed optimization & basic Google SEO tags",
      ],
      turnaround: "48 Hours",
      recommended: false,
    },
    {
      id: "growth",
      name: "Growth + Local SEO",
      price: "$999",
      badge: "Most Popular",
      tagline: `Built to rank higher in ${lead.city} and convert more callers`,
      deliverables: [
        "Everything in Launch Website + multi-section service showcase",
        "Live Google Reviews integration & trust conversion blocks",
        "Local SEO schema markup + Google Business Profile sync",
        "Booking calendar + SMS/Email lead instant routing",
        "30 days priority copy & photo updates",
      ],
      turnaround: "3–4 Days",
      recommended: true,
    },
    {
      id: "partner",
      name: "Full Digital Partner",
      price: "$1,499",
      tagline: "Complete website, ongoing updates, hosting & conversion tracking",
      deliverables: [
        "Full custom multi-page web experience for " + lead.businessName,
        "Dedicated high-speed hosting, backups & uptime monitoring",
        "Monthly conversion & speed tune-ups + unlimited small edits",
        "Priority WhatsApp/Email support directly with our senior team",
      ],
      turnaround: "5 Days",
      recommended: false,
    },
  ];

  const defaultTimeline = [
    {
      day: "Day 1",
      title: "Quick 10-Min Kickoff & Brand Check",
      detail: "Confirm your logo, service list, phone number, and any copy tweaks you want.",
    },
    {
      day: "Day 2",
      title: "Domain, Quote Form & Review Integration",
      detail: `Connect your custom domain, SSL security, and wire instant lead notifications for ${lead.businessName}.`,
    },
    {
      day: "48h Launch",
      title: "Go Live & Handover",
      detail: "Full mobile speed & lead-form testing before flipping the switch live.",
    },
  ];

  try {
    const llm = await runLiveTextGeneration({
      systemInstruction:
        "You are a senior web agency strategist writing concise, transparent, high-converting proposal copy for a local US business owner. Never invent fake statistics; keep pricing clear and realistic ($499 / $999 / $1,499). Return ONLY strictly valid JSON.",
      prompt: `Generate a tailored client proposal JSON for ${lead.businessName} (${lead.category} in ${lead.city}).
Agency: ${settings.agencyName}
Live Preview Already Built: ${demoUrl || "Custom homepage preview ready"}
Measured Findings / Audit:
- ${fallbackPainPoints.join("\n- ")}

Return JSON with exact keys:
{
  "headline": string,
  "summary": string (2 concise sentences tailored to ${lead.businessName}),
  "painPointsSolved": string[] (3-4 crisp items),
  "packages": [
    { "id": "starter", "name": "Launch Website", "price": "$499", "tagline": string, "deliverables": string[4], "turnaround": "48 Hours", "recommended": false },
    { "id": "growth", "name": "Growth + Local SEO", "price": "$999", "badge": "Most Popular", "tagline": string, "deliverables": string[4..5], "turnaround": "3-4 Days", "recommended": true },
    { "id": "partner", "name": "Full Digital Partner", "price": "$1,499", "tagline": string, "deliverables": string[4], "turnaround": "5 Days", "recommended": false }
  ],
  "guarantee": string (1 crisp zero-risk guarantee sentence)
}`,
      settings,
      jsonMode: true,
    });

    const parsed = parseJsonObjectLoose<Partial<LeadProposal>>(llm.text);
    const validPackages =
      Array.isArray(parsed.packages) && parsed.packages.length >= 2
        ? parsed.packages.slice(0, 3).map((p, idx) => ({
            id: p.id || defaultPackages[idx]?.id || `pkg_${idx}`,
            name: p.name || defaultPackages[idx]?.name || "Website Package",
            price: p.price || defaultPackages[idx]?.price || "$999",
            badge: p.badge || (idx === 1 ? "Most Popular" : undefined),
            tagline: p.tagline || defaultPackages[idx]?.tagline || "",
            deliverables:
              Array.isArray(p.deliverables) && p.deliverables.length > 0
                ? p.deliverables.map(String)
                : defaultPackages[idx]?.deliverables ?? [],
            turnaround: p.turnaround || defaultPackages[idx]?.turnaround || "48 Hours",
            recommended: typeof p.recommended === "boolean" ? p.recommended : idx === 1,
          }))
        : defaultPackages;

    return {
      headline:
        parsed.headline ||
        `Custom Website & Lead Growth Proposal for ${lead.businessName}`,
      summary:
        parsed.summary ||
        `We already built a live custom preview for ${lead.businessName} to help convert more local ${lead.city} searchers into booked calls and quote requests.`,
      painPointsSolved:
        Array.isArray(parsed.painPointsSolved) && parsed.painPointsSolved.length > 0
          ? parsed.painPointsSolved.map(String)
          : fallbackPainPoints,
      packages: validPackages,
      timelineSteps: defaultTimeline,
      guarantee:
        parsed.guarantee ||
        "Zero-risk launch: you review and approve every pixel on your live preview before going live on your domain.",
      generatedAt: new Date().toISOString(),
      modelUsed: llm.modelUsed,
    };
  } catch {
    return {
      headline: `Custom Website & Lead Growth Proposal for ${lead.businessName}`,
      summary: `We already built a live custom preview for ${lead.businessName} designed to turn local ${lead.city} visitors into direct calls and quote requests.`,
      painPointsSolved: fallbackPainPoints,
      packages: defaultPackages,
      timelineSteps: defaultTimeline,
      guarantee:
        "Zero-risk launch: review and approve your finished site on our staging link before connecting your domain.",
      generatedAt: new Date().toISOString(),
      modelUsed: "template-fallback",
    };
  }
}
