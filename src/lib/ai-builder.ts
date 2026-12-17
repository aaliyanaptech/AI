import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { buildBrandDnaPromptBlock } from "./brand-dna";
import { resolveOutreachRecipient, sanitizeOutreachDraft } from "./contact-name";
import {
  ANIMATION_ENGINE_META,
  enhanceDemoHtmlWith3DEngine,
  getNicheCreativeMenu,
  resolveNicheDesignProfile,
  type AiCreativeOverride,
} from "./demo-3d-engine";
import {
  formatLocalCurrencyPrice,
  normalizeOfferTrack,
  OFFER_PROFILES,
  resolveLeadCountry,
  type OfferTrack,
  type TargetCountryCode,
} from "./offer-country";
import { emitActivityLog } from "./realtime";
import type { EffectiveSettings } from "./settings";
import type {
  AiWebsiteAudit,
  ClientBrandDna,
  EmailThreadDTO,
  LeadProposal,
  ReviewSnippet,
  SalesIntent,
  WebsitePainPointAudit,
  WebsiteStatus,
} from "./types";
import { pickOfferTailoredPainHook } from "./website-audit";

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
  brandDna?: ClientBrandDna | null;
  websiteStatus: WebsiteStatus;
  offerType?: OfferTrack;
  targetCountry?: TargetCountryCode;
}

// High-quota Free-Tier & ultra-low-latency Gemini models first
const GEMINI_MODEL_CASCADE = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite",
  "gemini-4-argon",
  "gemma-4-31b-it",
  "gemini-4-hydrogen",
] as const;

export function getFastThinkingLevelForModel(model: string): "minimal" | "low" | undefined {
  if (model.startsWith("gemma")) return undefined;
  if (model.startsWith("gemini-4")) return "low";
  return "minimal";
}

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

function withAttemptTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms)
    ),
  ]);
}

async function runGeminiCascade(params: {
  apiKey: string;
  systemInstruction: string;
  prompt: string;
  jsonMode?: boolean;
  maxTokens?: number;
  deadlineAt?: number;
  perAttemptMs?: number;
  maxModels?: number;
}): Promise<{ text: string; modelUsed: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  let lastError: unknown = null;
  const maxAttempts = params.maxModels
    ? Math.min(GEMINI_MODEL_CASCADE.length, params.maxModels)
    : GEMINI_MODEL_CASCADE.length;

  for (let i = 0; i < maxAttempts; i++) {
    const model = GEMINI_MODEL_CASCADE[i];
    const remaining = params.deadlineAt ? params.deadlineAt - Date.now() : 60_000;
    if (remaining < 4500) {
      break;
    }
    const timeoutMs = Math.min(params.perAttemptMs ?? 20_000, Math.max(4000, remaining - 500));

    try {
      const useJsonMime = Boolean(params.jsonMode) && !model.startsWith("gemma");
      const thinkingLevel = getFastThinkingLevelForModel(model);
      const generationConfig: {
        max_output_tokens?: number;
        thinking_level?: "minimal" | "low";
      } = {};
      if (params.maxTokens) generationConfig.max_output_tokens = params.maxTokens;
      if (thinkingLevel) generationConfig.thinking_level = thinkingLevel;

      const interaction = await withAttemptTimeout(
        ai.interactions.create({
          model,
          system_instruction: params.systemInstruction,
          input: params.prompt,
          ...(Object.keys(generationConfig).length > 0
            ? { generation_config: generationConfig }
            : {}),
          ...(useJsonMime
            ? {
                response_format: {
                  type: "text" as const,
                  mime_type: "application/json",
                },
              }
            : {}),
        }),
        timeoutMs,
        `Gemini ${model}`
      );
      const text = interaction.output_text?.trim();
      if (!text) throw new Error(`${model} returned an empty response.`);
      return { text, modelUsed: model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("401") || msg.includes("403") || msg.toLowerCase().includes("api_key_invalid")) {
        throw err;
      }
      if (params.deadlineAt && params.deadlineAt - Date.now() < 4500) {
        break;
      }
      const next = i + 1 < maxAttempts ? GEMINI_MODEL_CASCADE[i + 1] : undefined;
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
    : new Error("Gemini timed out or reached free-tier quota.");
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
  deadlineAt?: number;
  perAttemptMs?: number;
  maxModels?: number;
}): Promise<{ text: string; modelUsed: string }> {
  const maxAttempts = params.maxModels
    ? Math.min(params.models.length, params.maxModels)
    : params.models.length;

  let lastError: unknown = null;

  for (let i = 0; i < maxAttempts; i++) {
    const model = params.models[i];
    const remaining = params.deadlineAt ? params.deadlineAt - Date.now() : 60_000;
    if (remaining < 4500) {
      break;
    }
    const timeoutMs = Math.min(params.perAttemptMs ?? 20_000, Math.max(4000, remaining - 500));

    const client = new OpenAI({
      apiKey: params.apiKey || "ollama",
      timeout: timeoutMs,
      maxRetries: 0,
      ...(params.baseURL ? { baseURL: params.baseURL } : {}),
      ...(params.extraHeaders ? { defaultHeaders: params.extraHeaders } : {}),
    });

    try {
      const completion = await withAttemptTimeout(
        client.chat.completions.create({
          model,
          temperature: 0.65,
          ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
          ...(params.jsonMode ? { response_format: { type: "json_object" as const } } : {}),
          messages: [
            { role: "system", content: params.systemInstruction },
            { role: "user", content: params.prompt },
          ],
        }),
        timeoutMs,
        `${params.providerLabel}:${model}`
      );
      const text = completion.choices[0]?.message?.content?.trim();
      if (!text) throw new Error(`${model} returned an empty response.`);
      return { text, modelUsed: `${params.providerLabel}:${model}` };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("401") || msg.toLowerCase().includes("invalid api key")) {
        throw err;
      }
      if (params.deadlineAt && params.deadlineAt - Date.now() < 4500) {
        break;
      }
      const next = i + 1 < maxAttempts ? params.models[i + 1] : undefined;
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

export async function runLiveTextGeneration(params: {
  systemInstruction: string;
  prompt: string;
  settings: EffectiveSettings;
  jsonMode?: boolean;
  maxTokens?: number;
  deadlineAt?: number;
  perAttemptMs?: number;
  maxModelsPerProvider?: number;
}): Promise<{ text: string; modelUsed: string }> {
  const providers = buildProviderOrder(params.settings);
  let lastError: unknown = null;

  for (let i = 0; i < providers.length; i++) {
    if (params.deadlineAt && params.deadlineAt - Date.now() < 4500) {
      break;
    }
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
          deadlineAt: params.deadlineAt,
          perAttemptMs: params.perAttemptMs,
          maxModels: params.maxModelsPerProvider,
        });
      }
      if (slot === "gemini") {
        return await runGeminiCascade({
          apiKey: params.settings.geminiApiKey,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonMode: params.jsonMode,
          maxTokens: params.maxTokens,
          deadlineAt: params.deadlineAt,
          perAttemptMs: params.perAttemptMs,
          maxModels: params.maxModelsPerProvider,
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
          deadlineAt: params.deadlineAt,
          perAttemptMs: params.perAttemptMs,
          maxModels: params.maxModelsPerProvider,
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
          deadlineAt: params.deadlineAt,
          perAttemptMs: params.perAttemptMs,
          maxModels: params.maxModelsPerProvider,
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
          deadlineAt: params.deadlineAt,
          perAttemptMs: params.perAttemptMs,
          maxModels: params.maxModelsPerProvider,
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
  const fenced = cleaned.match(/```(?:html|json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  return cleaned;
}

function parseJsonObjectLoose<T>(raw: string): T {
  const cleaned = stripMarkdownFences(raw);
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    if (start >= 0) {
      // Walk balanced braces so trailing explanation text containing "{...}" never breaks JSON.parse
      let depth = 0;
      let inStr = false;
      let esc = false;
      for (let i = start; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (inStr) {
          if (esc) esc = false;
          else if (ch === "\\") esc = true;
          else if (ch === '"') inStr = false;
        } else if (ch === '"') {
          inStr = true;
        } else if (ch === "{") {
          depth++;
        } else if (ch === "}") {
          depth--;
          if (depth === 0) {
            const candidate = cleaned.slice(start, i + 1);
            try {
              return JSON.parse(candidate) as T;
            } catch {
              // Escape raw newlines inside JSON string values produced by non-strict models
              const fixed = candidate.replace(/\r?\n/g, "\\n");
              return JSON.parse(fixed) as T;
            }
          }
        }
      }
      const end = cleaned.lastIndexOf("}");
      if (end > start) {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      }
    }
    throw new Error("AI response did not contain valid JSON.");
  }
}

function extractHtmlDocument(raw: string): string {
  const stripped = stripMarkdownFences(raw);
  const doctypeIdx = stripped.search(/<!doctype\s+html/i);
  let slice = stripped;
  if (doctypeIdx >= 0) {
    slice = stripped.slice(doctypeIdx);
  } else {
    const htmlIdx = stripped.search(/<html[\s>]/i);
    if (htmlIdx >= 0) {
      slice = `<!DOCTYPE html>\n${stripped.slice(htmlIdx)}`;
    }
  }
  // Cut cleanly right after the closing </html> tag so trailing LLM prose or ``` fences never leak onto demos!
  const endHtmlIdx = slice.toLowerCase().lastIndexOf("</html>");
  if (endHtmlIdx >= 0) {
    slice = slice.slice(0, endHtmlIdx + "</html>".length);
  }
  return slice.trim();
}

function phoneToWhatsappDigits(phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 9 ? digits : "";
}

function formatInternationalTelHref(phone: string | null, countryCode: string): string {
  const raw = (phone ?? "").trim();
  if (!raw) return "#contact";
  if (raw.startsWith("+")) {
    const d = raw.replace(/\D/g, "");
    return d.length >= 9 ? `tel:+${d}` : "#contact";
  }
  const d = phoneToWhatsappDigits(raw);
  if (!d) return "#contact";
  if (countryCode === "gb") {
    return d.startsWith("44") ? `tel:+${d}` : `tel:+44${d.replace(/^0+/, "")}`;
  }
  if (countryCode === "au") {
    return d.startsWith("61") ? `tel:+${d}` : `tel:+61${d.replace(/^0+/, "")}`;
  }
  if (countryCode === "ae") {
    return d.startsWith("971") ? `tel:+${d}` : `tel:+971${d.replace(/^0+/, "")}`;
  }
  // US & Canada (+1)
  return d.length === 10 ? `tel:+1${d}` : `tel:+${d}`;
}

function ensureClosedHtmlDocument(html: string): string {
  let out = html.trim();
  // Close any truncated <script> or <style> tag before appending </body></html> so banner/engine never inject inside <script>!
  const openScripts = (out.match(/<script\b/gi) ?? []).length;
  const closeScripts = (out.match(/<\/script>/gi) ?? []).length;
  if (openScripts > closeScripts) {
    out += "\n</script>";
  }
  const openStyles = (out.match(/<style\b/gi) ?? []).length;
  const closeStyles = (out.match(/<\/style>/gi) ?? []).length;
  if (openStyles > closeStyles) {
    out += "\n</style>";
  }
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
/**
 * Phase A: Live AI Creative Director
 * Analyzes this specific client's niche, services, reviews, existing site tone, and market presence
 * to choose the single best-fitting interactive animation engine, palette, Light/Dark default,
 * layout archetype, typography, and bespoke copy angle — ensuring zero cloned websites even inside the same niche!
 */
async function planCreativeDirection(
  lead: LeadAiContext,
  settings: EffectiveSettings
): Promise<AiCreativeOverride | null> {
  const menu = getNicheCreativeMenu({
    category: lead.category,
    businessName: lead.businessName,
    city: lead.city,
    businessDescription: lead.businessDescription,
  });

  const engineCatalog = Object.values(ANIMATION_ENGINE_META)
    .map((m) => `- "${m.id}" (${m.shortBadge}): ${m.bestFor}`)
    .join("\n");

  const prompt = `You are an Executive Creative Director planning a one-of-a-kind website animation & design strategy for this real business:
- Business Name: ${lead.businessName}
- Category / Niche: ${lead.category}
- City: ${lead.city}
- Existing Website: ${lead.existingWebsite ?? "None (first flagship website)"}
- Scraped Page Title: ${lead.scrapedPageTitle ?? "N/A"}
- Scraped Meta Description: ${lead.scrapedMetaDescription ?? "N/A"}
- Business Description: ${lead.businessDescription ?? "N/A"}
- Verified Rating: ${lead.rating > 0 ? `${lead.rating} stars (${lead.reviewCount} reviews)` : "No scraped star rating"}
- Website Audit Gaps: ${lead.websitePainPoints?.hooks?.join(" | ") ?? "N/A"}

AVAILABLE INTERACTIVE ANIMATION ENGINES (choose the SINGLE best match for THIS business's niche & presence):
${engineCatalog}

CURATED DESIGN MENUS FOR THIS NICHE:
- Palettes (pick index): ${JSON.stringify(menu.palettes)}
- Layouts (pick id): ${JSON.stringify(menu.layouts)}
- Font Pairings (pick index): ${JSON.stringify(menu.fonts)}
- Anti-Cloning Diversity Hint for this specific business: strongly consider "${menu.suggestedEngine}" + palette index ${menu.suggestedPaletteIndex} unless another engine clearly fits this business's specific offerings much better!

RETURN STRICT JSON ONLY:
{
  "animationEngine": "morph_stage" | "motion_bento" | "scroll_story" | "spotlight_architect" | "ambient_silk",
  "creativeReason": "1 crisp sentence explaining WHY this animation style matches ${lead.businessName}'s specific niche & customer presence.",
  "paletteIndex": 0,
  "defaultTheme": "light" | "dark",
  "layoutId": "editorial_split" | "bento_studio" | "centered_luxury" | "swiss_editorial" | "contrast_band" | "kinetic_modern",
  "fontIndex": 0,
  "bespokeHeadline": "Fresh, memorable 4-8 word brand headline tailored to ${lead.businessName} (NEVER generic 'Precision X for Y')",
  "bespokeSubheadline": "1 concise sentence tailored to ${lead.city} customers",
  "morphSlides": [
    {
      "label": "Short Package Name (2 words max)",
      "watermark": "ONEWORD",
      "title": "Compelling 3-5 word showcase title",
      "subtitle": "1 concise sentence describing this specific service/product",
      "basePrice": 25,
      "unitLabel": "per unit or package",
      "bgDark": "#0a1612",
      "bgLight": "#f2faf6",
      "accent": "#10b981",
      "highlight1": "Short Benefit 1",
      "highlight2": "Short Benefit 2",
      "turnaround": "e.g. 3–5 Days"
    }
  ],
  "beforeAfter": {
    "title": "Tailored transformation headline for ${lead.businessName}",
    "beforeLabel": "BEFORE · SHORT LABEL",
    "afterLabel": "AFTER · SHORT LABEL",
    "beforePoints": ["pain point 1", "pain point 2", "pain point 3"],
    "afterPoints": ["upgrade 1", "upgrade 2", "upgrade 3"]
  }
}

RULES:
- If you choose "morph_stage", you MUST provide 4 distinct tailored objects inside "morphSlides" with 4 noticeably different dark/light background tints & accent hex colors (like FROTH's multi-flavor morph!).
- If you choose "spotlight_architect", you MUST tailor "beforeAfter" specifically to ${lead.businessName}'s actual trade/service.
- Keep JSON clean and valid with zero markdown fences.`;

  try {
    const res = await runLiveTextGeneration({
      systemInstruction:
        "You are an Awwwards Creative Director. Analyze each business's real presence and return valid JSON choosing the exact right interactive animation system and visual identity.",
      prompt,
      settings,
      jsonMode: true,
      maxTokens: 900,
      deadlineAt: Date.now() + 5500,
      perAttemptMs: 5000,
      maxModelsPerProvider: 1,
    });
    return parseJsonObjectLoose<AiCreativeOverride>(res.text);
  } catch {
    return null;
  }
}

export async function analyzeAndBuildWebsite(
  lead: LeadAiContext,
  settings: EffectiveSettings
): Promise<{ audit: AiWebsiteAudit; html: string; modelUsed: string }> {
  // Reserve strict 50s budget inside Vercel's 60s maxDuration so timeouts return clean JSON errors instead of Vercel 504 "An error occurred..."
  const buildDeadlineAt = Date.now() + 50_000;
  const isRedesign = lead.websiteStatus === "NEEDS_REDESIGN";
  const is3dLuxury = settings.websiteDesignStyle !== "clean_editorial";
  const offerTrack = normalizeOfferTrack(lead.offerType);
  const offerProfile = OFFER_PROFILES[offerTrack];
  const country = resolveLeadCountry(lead.targetCountry, lead.city);

  const ratingLine =
    lead.rating > 0
      ? `${lead.rating} stars (${lead.reviewCount} verified Google reviews)`
      : "Local directory listing (no verified star rating scraped — NEVER invent fake stars or review counts)";

  const painPointsBlock =
    lead.websitePainPoints && lead.websitePainPoints.hooks.length > 0
      ? `Measured Live Gaps (Load ${lead.websitePainPoints.loadTimeMs ?? "N/A"}ms, HTTPS: ${lead.websitePainPoints.hasHttps ? "Yes" : "No"}, Live Chat: ${lead.websitePainPoints.hasLiveChat ? "Yes" : "No"}, Client Portal: ${lead.websitePainPoints.hasClientPortal ? "Yes" : "No"}): ${lead.websitePainPoints.hooks.join(" | ")}`
      : pickOfferTailoredPainHook({
          audit: lead.websitePainPoints,
          offerType: offerTrack,
          businessName: lead.businessName,
          city: lead.city,
          category: lead.category,
        });

  const telHref = formatInternationalTelHref(lead.phone, country.code);

  // Dedicated high-ticket interactive software/automation prototype tracks (ERP / AI Automation / Client Portal)
  if (offerTrack !== "website") {
    const softwareProfile = resolveNicheDesignProfile(
      {
        category: lead.category,
        businessName: lead.businessName,
        city: lead.city,
        businessDescription: lead.businessDescription,
      },
      {
        animationEngine: "motion_bento",
        creativeReason: `Interactive ${offerProfile.label} prototype built for ${lead.businessName} (${country.name}, ${country.currencyCode}) with live clickable workflows, @CODE.XR sliding tabs, and Light/Dark mode.`,
      }
    );

    emitActivityLog({
      stage: 3,
      level: "info",
      message: `Building ${offerProfile.label} interactive prototype (${country.shortLabel} · ${country.currencyCode}) for ${lead.businessName}...`,
    });

    const trackSpecificSpec =
      offerTrack === "erp_system"
        ? `BUILD A LIVE INTERACTIVE MINI-ERP & OPERATIONS PORTAL PROTOTYPE FOR ${lead.businessName} (${lead.category}):
- Design this like a jaw-dropping modern SaaS operations dashboard (@CODE.XR Dashboard V64 caliber — sleek top bar + sidebar/tab workspace, glass bento KPI cards with data-tilt & data-counter, self-drawing SVG chart with data-lf-draw-svg, animated utilization bars with data-lf-bar, and Light/Dark toggle via data-lf-theme-toggle!).
- Use data-lf-tab-group with 4 interactive tabs that smoothly glide with our sliding spring pill:
  1) **Operations Overview**: 4 real-feeling KPI Bento cards tailored to ${lead.category} (e.g. Active Orders/Jobs, Items/Stock Value in ${country.currencySymbol}, Pending Invoices in ${country.currencySymbol}, On-Time Dispatch %), an inline SVG monthly revenue/throughput chart (path with data-lf-draw-svg), and live low-stock / bottleneck alert cards.
  2) **Live Inventory & Job Queue**: Real working vanilla-JS search input + status filter chips (All / In Stock / Low Stock / In Progress) dynamically filtering 8 realistic ${lead.category} SKUs/jobs with live stock counts, reorder alerts, and clickable "+ Restock" / "Advance Status" buttons that update the DOM live!
  3) **1-Click Quote & Invoice Builder**: Real working vanilla-JS interactive invoice calculator tailored to ${lead.category} — owner clicks 4-5 realistic industry line items, adjusts quantities, watches live Subtotal, Tax, and Grand Total update in ${country.currencySymbol} inside id="lf-estimate-summary", and clicks "Generate Invoice Preview" to show a crisp formatted invoice confirmation (plus a data-lf-apply-estimate CTA button to request this exact custom ERP!).
  4) **Dispatch & Accounts**: Interactive order cards where clicking "Move to Next Stage" smoothly advances orders across Ordered -> Scheduled -> Out for Delivery -> Invoiced.
- Include a crisp bottom #contact section ("Want this custom ERP built around ${lead.businessName}'s exact SKUs & QuickBooks/Xero?") with a working inquiry form.`
        : offerTrack === "ai_automation"
          ? `BUILD A LIVE INTERACTIVE 24/7 AI RECEPTIONIST & AUTOMATION SIMULATOR FOR ${lead.businessName} (${lead.category}):
- Design a sleek, high-trust interactive AI experience (Light/Dark toggle via data-lf-theme-toggle, glass bento cards with data-tilt & data-counter, sliding tabs via data-lf-tab-group).
- HERO & MAIN INTERACTIVE SIMULATOR (right above the fold!):
  * Left/Center: **Working Interactive AI Receptionist Chat Simulator** branded specifically as "${lead.businessName} 24/7 AI Assistant" — include 4 clickable realistic customer question buttons specific to ${lead.category} (e.g. pricing estimate, urgent same-week booking, after-hours enquiry, warranty/turnaround) PLUS a working text input where the owner can type ANY question and hit Send!
  * Write clean, self-contained vanilla JS so clicking a prompt or sending text shows realistic typing dots (600ms) -> replies with a helpful, tailored ${lead.category} response using ${country.currencySymbol} pricing ranges -> AND dynamically updates a live **"Autonomous Actions Triggered"** side feed showing checkmarks: "✓ Lead Qualified (12s) -> ✓ SMS Confirmation Sent -> ✓ Calendar Slot Held -> ✓ Synced to CRM"!
- **Interactive Missed-Call & Speed-to-Lead ROI Calculator**: 2 sliders (Missed Calls / Enquiries per week + Average Job Value in ${country.currencySymbol}) dynamically calculating Monthly & Annual Recovered Revenue inside id="lf-estimate-summary" + button with data-lf-apply-estimate!
- **4-Step Autonomous Workflow Bento**: Visual cards (1. Instant 15s Reply -> 2. Smart Qualification -> 3. Auto Booking -> 4. 7-Day Quote Follow-Up & Review Request) with animated data-lf-bar progress indicators.
- Clean #contact section to book a custom AI setup call for ${lead.businessName}.`
          : `BUILD A LIVE INTERACTIVE BRANDED CLIENT PORTAL & BOOKING APP PROTOTYPE FOR ${lead.businessName} (${lead.category}):
- Design an ultra-crisp, mobile-ready customer portal app branded "${lead.businessName} Client Portal" (Light/Dark toggle via data-lf-theme-toggle, glass bento cards with data-tilt & data-counter, sliding spring-pill tabs via data-lf-tab-group).
- Include 4 interactive portal tabs:
  1) **Live Job / Order Tracker**: Interactive clickable milestone stepper (Booked -> In Progress -> Quality Check -> Ready/Complete) where clicking any stage updates a live animated progress bar, active status badge, and customer update timeline!
  2) **Instant Booking & Reschedule**: Interactive date/time-slot picker + service type selector specific to ${lead.category} that confirms a live booking with confirmation code!
  3) **Quotes & Online Billing**: Crisp itemized quote & invoice card in ${country.currencySymbol} with a working "Approve Quote & Pay Deposit" interactive button showing an instant paid/approved receipt state and updating id="lf-estimate-summary"!
  4) **Messages & Photo Proof**: Clean client-to-team update thread where the user can post a sample message and see it appear immediately.
- Clean #contact section ("Launch this branded portal on portal.${lead.businessName.toLowerCase().replace(/[^a-z0-9]/g, "")}.com in 10 days") with working inquiry form.`;

    const softwarePrompt = `You are a Principal Product Designer & Full-Stack Prototype Engineer crafting a bespoke interactive software demo for a real business:
- Business Name: ${lead.businessName}
- Industry: ${lead.category}
- Location: ${lead.city} (${country.name})
- Local Currency: ${country.currencySymbol} (${country.currencyCode}) — ALL prices/estimates/invoices MUST use ${country.currencySymbol}!
- Regional Spelling & Tone: ${country.spellingNote} ${country.toneGuidance}
- Address: ${lead.address ?? lead.city} | Phone: ${lead.phone ?? "Available via form"} (${telHref})
- Real Operational Context: ${painPointsBlock}
- Verified Reviews/Reputation: ${ratingLine}
- Existing Website: ${lead.existingWebsite ?? "None"} (${lead.scrapedPageTitle ?? "N/A"})

${trackSpecificSpec}

ABSOLUTE QUALITY RULES:
1. NEVER print technical meta words like "WebGL", "Three.js", "Active Renderer", "Motion Bento", or "Demo Template". Make it feel 100% like a bespoke live software prototype engineered exclusively for ${lead.businessName}.
2. NEVER use external <img> URLs — use crisp inline SVG icons and inline SVG charts (data-lf-draw-svg).
3. Style surfaces/text using our CSS variables (bg-[var(--lf-bg)], bg-[var(--lf-bg-elevated)], text-[var(--lf-text)], text-[var(--lf-muted)], border-[var(--lf-border)]) so BOTH Light & Dark mode look immaculate!
4. Include Tailwind CSS CDN (<script src="https://cdn.tailwindcss.com"></script>), a clean Light/Dark toggle button (data-lf-theme-toggle) in the top header, and do NOT add any fixed bottom floating banner (our Claim Bar attaches externally).

OUTPUT FORMAT (STRICT — EXACT DELIMITERS, ZERO MARKDOWN CODE FENCES):

<<<AUDIT_JSON>>>
{
  "opportunityScore": 91,
  "statusLabel": "${offerProfile.label} Opportunity",
  "headlineRecommendation": "one crisp sentence about the operational/revenue upgrade for ${lead.businessName}",
  "summary": "two concise sentences about how this ${offerProfile.label} removes bottlenecks for ${lead.businessName}",
  "issues": ["operational gap 1", "gap 2", "gap 3", "gap 4"],
  "improvements": ["upgrade 1", "upgrade 2", "upgrade 3", "upgrade 4"],
  "estimatedConversionLift": "${offerTrack === "erp_system" ? "10–18 hrs/wk saved" : offerTrack === "ai_automation" ? "+40% to +75% booked leads" : "50% fewer status calls"}"
}
<<<HTML_START>>>
<!DOCTYPE html>
<html lang="en">
...complete standalone interactive HTML5 prototype...
</html>
<<<HTML_END>>>`;

    const res = await runLiveTextGeneration({
      systemInstruction:
        "You are an elite SaaS UI/UX engineer building ultra-polished, fully interactive single-file HTML5 software & automation prototypes tailored to a real business. Every tab, filter, calculator, and simulator must genuinely work with clean vanilla JavaScript. Follow <<<AUDIT_JSON>>> and <<<HTML_START>>> ... <<<HTML_END>>> strictly with zero markdown fences.",
      prompt: softwarePrompt,
      settings,
      jsonMode: false,
      maxTokens: 5200,
      deadlineAt: buildDeadlineAt,
      perAttemptMs: 32_000,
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
    if (htmlMatch) rawHtml = htmlMatch[1];

    const cleanedHtml = ensureClosedHtmlDocument(extractHtmlDocument(rawHtml));
    if (
      !cleanedHtml.toLowerCase().includes("<!doctype html") &&
      !cleanedHtml.toLowerCase().includes("<html")
    ) {
      throw new Error(`AI model (${res.modelUsed}) did not return valid HTML5. Please click AI Build again.`);
    }

    const finalHtml = enhanceDemoHtmlWith3DEngine({
      html: cleanedHtml,
      profile: softwareProfile,
      businessName: lead.businessName,
      enable3D: false, // Clean SaaS/Dashboard clarity — motion_bento sliding tabs, tilt & charts stay 100% active!
      currencySymbol: country.currencySymbol,
    });

    const audit: AiWebsiteAudit = {
      opportunityScore: Math.min(100, Math.max(1, Number(parsedAudit.opportunityScore) || 90)),
      statusLabel: parsedAudit.statusLabel || `${offerProfile.label} · High ROI`,
      headlineRecommendation:
        parsedAudit.headlineRecommendation ||
        `Launch a bespoke ${offerProfile.label} for ${lead.businessName} in ${lead.city}`,
      summary:
        parsedAudit.summary ||
        `Interactive ${offerProfile.label} prototype built specifically for ${lead.businessName} (${country.name}, ${country.currencyCode}).`,
      issues:
        Array.isArray(parsedAudit.issues) && parsedAudit.issues.length > 0
          ? parsedAudit.issues.map(String)
          : [painPointsBlock],
      improvements:
        Array.isArray(parsedAudit.improvements) && parsedAudit.improvements.length > 0
          ? parsedAudit.improvements.map(String)
          : [`Custom ${offerProfile.label} prototype with live interactive workflows in ${country.currencyCode}`],
      estimatedConversionLift:
        parsedAudit.estimatedConversionLift ||
        (offerTrack === "erp_system" ? "10–18 hrs/wk saved" : "+45% to +80% captured leads"),
      animationEngine: `${offerProfile.shortBadge} Interactive App (${country.shortLabel})`,
      creativeDirectionReason: softwareProfile.creativeReason,
      modelUsed: `${res.modelUsed} · ${offerProfile.shortBadge} (${country.shortLabel})`,
      auditedAt: new Date().toISOString(),
    };

    return { audit, html: finalHtml, modelUsed: res.modelUsed };
  }

  // Standard Website Offer Track -> Live AI Creative Director + 5-Engine Adaptive Motion System
  const aiCreative = await planCreativeDirection(lead, settings);
  const profile = resolveNicheDesignProfile(
    {
      category: lead.category,
      businessName: lead.businessName,
      city: lead.city,
      businessDescription: lead.businessDescription,
    },
    aiCreative
  );
  const engineMeta = ANIMATION_ENGINE_META[profile.animationEngine];

  emitActivityLog({
    stage: 3,
    level: "info",
    message: `AI Creative Director picked "${profile.animationEngineName}" (${profile.paletteName}, ${profile.defaultTheme}-first, ${country.shortLabel}) for ${lead.businessName}: ${profile.creativeReason}`,
  });

  const engineExtraContext =
    profile.animationEngine === "morph_stage"
      ? `\nTAILORED 4-SLIDE MORPH STAGE DATA (already loaded in runtime — render slide 0 initially as default HTML and put 4 switcher dots [data-lf-morph-dot="0".."3"] labeled with these exact slide labels):\n${JSON.stringify(
          profile.morphSlides.map((s, idx) => ({
            index: idx,
            label: s.label,
            watermark: s.watermark,
            title: s.title,
            subtitle: s.subtitle,
            basePrice: s.basePrice,
            unitLabel: s.unitLabel,
            highlight1: s.highlight1,
            highlight2: s.highlight2,
            turnaround: s.turnaround,
          })),
          null,
          2
        )}`
      : profile.animationEngine === "spotlight_architect"
        ? `\nTAILORED BEFORE / AFTER COMPARISON CONTENT (render inside [data-lf-compare]):\n${JSON.stringify(profile.beforeAfter, null, 2)}`
        : "";

  const combinedPrompt = `You are a Principal Brand Designer at a boutique $10,000+ web studio (Awwwards + Apple + Linear caliber).
Do TWO tasks in ONE single response for this specific real local business:
- Business Name: ${lead.businessName}
- Industry / Niche: ${lead.category}
- City & Country: ${lead.city} (${country.name})
- Local Currency & Spelling: ${country.currencySymbol} (${country.currencyCode}). ${country.spellingNote}
- Street Address: ${lead.address ?? lead.city}
- Phone: ${lead.phone ?? "Available via instant inquiry form"} (tel link: ${telHref})
- Email: ${lead.extractedEmail ?? "Available via instant inquiry form"}
- Existing Website Context: ${isRedesign ? `Existing site (${lead.existingWebsite} | Title: ${(lead.scrapedPageTitle ?? "N/A").slice(0, 140)} | Meta: ${(lead.scrapedMetaDescription ?? "N/A").slice(0, 260)}) — Redesign into a flagship modern website tailored uniquely to ${lead.businessName}.` : "NO website yet — Design a flagship custom local business website from scratch."}
- Cloned Client Brand DNA (real colors, services & hours from their live site):
  ${buildBrandDnaPromptBlock(lead.brandDna, lead.businessName)}
- Real Website Audit Findings: ${painPointsBlock.slice(0, 700)}
- Verified Rating: ${ratingLine}
- Scraped Reviews: ${JSON.stringify((lead.reviewsSummary ?? []).slice(0, 3))}
- Business Description: ${(lead.businessDescription ?? "N/A").slice(0, 500)}

CREATIVE DIRECTOR BRIEF FOR ${lead.businessName.toUpperCase()} (STRICTLY EXECUTE THIS EXACT EXPERIENCE):
- Default Visual Mode: ${profile.defaultTheme.toUpperCase()} MODE FIRST (automatically powered by CSS variables --lf-bg, --lf-bg-elevated, --lf-surface, --lf-border, --lf-text, --lf-muted, --lf-accent, --lf-accent-2 + live Light/Dark navbar toggle!).
- Brand Tone: ${profile.brandTonePrompt} ${country.toneGuidance}
- Headline Direction: ${profile.bespokeHeadline ? `Use or refine this bespoke brand headline: "${profile.bespokeHeadline}" (${profile.bespokeSubheadline ?? profile.headlineAngle})` : profile.headlineAngle}
- Assigned Layout Structure (${profile.layout.name}): ${profile.layout.sectionRhythmInstructions}
- Story Chapters: ${profile.storyChapters.join(" · ")}

CHOSEN INTERACTIVE ANIMATION ENGINE BLUEPRINT (CRITICAL — BUILD THESE EXACT DATA ATTRIBUTES SO THE MOTION RUNTIME POWERS EVERYTHING!):
${engineMeta.promptBlueprint}${engineExtraContext}

ABSOLUTE QUALITY & ANTI-SLOP RULES (VIOLATING THESE RUINS THE SITE):
1. NEVER print technical/meta/internal words like "WebGL", "Three.js", "Active Renderer", "Morph Stage", "Motion Bento", "v2026", "3D Sculpture", "Rendering in your browser", or preset names ANYWHERE in visible webpage text! Every headline, badge, and card must read 100% like a real human-designed website for ${lead.businessName}.
2. NEVER create a fake placeholder "3D renderer preview box"! Every hero block must contain genuine, high-value client content.
3. NEVER use external <img> URLs (no Unsplash/Pexels links that can break). Use crisp inline Lucide-style SVG icons, custom inline SVG brand graphics/charts, and refined typography/glass hierarchy.
4. ALWAYS style surfaces and text using our CSS variables (bg-[var(--lf-bg)], bg-[var(--lf-bg-elevated)], text-[var(--lf-text)], text-[var(--lf-muted)], border-[var(--lf-border)]) so BOTH Light Mode and Dark Mode look razor-sharp!
5. ALL prices/estimates shown on the site MUST use ${country.currencySymbol} (${country.currencyCode}).
6. Common runtime hooks you can freely use across sections: class="lf-font-display", class="lf-gradient-text", class="lf-glass-card" + data-tilt + data-reveal, class="lf-btn-primary" + data-lf-magnetic, data-counter="VALUE", data-parallax="0.08", data-lf-tab-group / data-lf-tab / data-lf-panel, data-lf-theme-toggle (in navbar), id="lf-estimate-summary" & data-lf-apply-estimate (for quote pre-fill!).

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

PAGE SECTIONS TO CRAFT CLEANLY (use exact anchor IDs so every navbar link scrolls smoothly):
1. **Minimal Sticky Navbar**: Crisp monogram + ${lead.businessName}, 3-4 clean nav links strictly matching section IDs below (e.g. href="#services", href="#quote", href="#why-us", href="#contact"), Light/Dark toggle button (data-lf-theme-toggle), direct Call link (${telHref}), and Primary CTA (.lf-btn-primary href="#contact").
2. **Signature Animated Hero (<section id="lf-3d-hero" ...>)**: Execute the Chosen Animation Engine Blueprint above accurately! Include clear Call + Quote CTAs and authentic local proof (ONLY real rating/review counts if > 0; never invent fake reviews). Do NOT hide key below-the-fold sections behind complex nested overflow clipping.
3. **Interactive Feature / Story / Comparison Section (id="why-us")**: Execute the signature interactive showcase for this chosen animation engine (Sticky Scroll Chapters for scroll_story with all 3 complete <div data-lf-story-visual="0/1/2"> SVG cards filled, Draggable Before/After Slider for spotlight_architect, Sliding-Pill Motion Bento Tabs for motion_bento, or Craft Process Tabs for morph_stage / ambient_silk).
4. **Tailored Services Showcase (id="services")**: 4 genuinely distinct services specific to ${lead.businessName} (${lead.category} in ${lead.city}) with crisp inline SVG icons and direct #contact anchor links.
5. **Working Interactive Widget (id="quote") — ${profile.interactiveWidgetTitle}**: ${profile.interactiveWidgetSpec} (Use ${country.currencySymbol} pricing! If morph_stage already has the live hero customizer, keep a compact quick-quote jump card with id="quote" syncing cleanly with #contact textarea via data-lf-apply-estimate!)
6. **Verified Local Reviews / Local Trust Standards**: Showcase real scraped reviews if provided; otherwise a sharp 3-pillar local quality & turnaround guarantee specific to ${lead.city} (zero fabricated ratings!).
7. **High-Converting Split Contact / Booking Section (id="contact") + Clean Footer**: Address (${lead.address ?? lead.city}), direct phone (${lead.phone ?? "Request callback"}), interactive quote form with vanilla JS submit confirmation showing a clean booking reference ID, and minimal footer crediting ${settings.agencyName}. Do NOT add any bottom fixed floating banner (handled externally).`;

  const res = await runLiveTextGeneration({
    systemInstruction:
      "You are an elite boutique brand web designer. Execute the Creative Director's chosen animation engine and exact data-lf-* hooks cleanly so every client website feels genuinely custom-built for their niche, country, and presence — zero generic templates, zero developer/WebGL labels. Follow <<<AUDIT_JSON>>> and <<<HTML_START>>> ... <<<HTML_END>>> strictly without markdown code fences.",
    prompt: combinedPrompt,
    settings,
    jsonMode: false,
    maxTokens: 5000,
    deadlineAt: buildDeadlineAt,
    perAttemptMs: 32_000,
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
    currencySymbol: country.currencySymbol,
  });

  const audit: AiWebsiteAudit = {
    opportunityScore: Math.min(100, Math.max(1, Number(parsedAudit.opportunityScore) || 86)),
    statusLabel:
      parsedAudit.statusLabel ||
      (isRedesign ? "Existing Site — High Redesign Potential" : "No Website — High Opportunity"),
    headlineRecommendation:
      parsedAudit.headlineRecommendation ||
      `Upgrade ${lead.businessName} in ${lead.city} with ${profile.animationEngineName}`,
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
            `Custom ${profile.animationEngineName} tailored to ${lead.businessName}`,
            `Live ${profile.interactiveWidgetTitle} + Light/Dark mode`,
          ],
    estimatedConversionLift: parsedAudit.estimatedConversionLift || "+55% to +95% inquiries",
    animationEngine: `${profile.animationEngineName} (${country.shortLabel})`,
    creativeDirectionReason: profile.creativeReason,
    modelUsed: `${res.modelUsed} · ${profile.fingerprintLabel}`,
    auditedAt: new Date().toISOString(),
  };

  return { audit, html: finalHtml, modelUsed: res.modelUsed };
}

function resolveEffectiveEmailAngle(
  configured: EffectiveSettings["emailAngle"] | undefined,
  businessName: string
): "quick_question" | "operational_hook" | "competitor_gap" {
  if (
    configured === "quick_question" ||
    configured === "operational_hook" ||
    configured === "competitor_gap"
  ) {
    return configured;
  }
  const pool: Array<"quick_question" | "operational_hook" | "competitor_gap"> = [
    "quick_question",
    "operational_hook",
    "competitor_gap",
  ];
  let h = 0;
  for (let i = 0; i < businessName.length; i++) {
    h = (h * 31 + businessName.charCodeAt(i)) >>> 0;
  }
  return pool[h % pool.length];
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
  const offerTrack = normalizeOfferTrack(lead.offerType);
  const offer = OFFER_PROFILES[offerTrack];
  const country = resolveLeadCountry(lead.targetCountry, lead.city);
  const effectiveAngle = resolveEffectiveEmailAngle(settings.emailAngle, lead.businessName);

  const recipient = resolveOutreachRecipient({
    storedContactName: lead.contactName,
    businessName: lead.businessName,
    category: lead.category,
    extractedEmail: lead.extractedEmail,
    businessDescription: lead.businessDescription,
    scrapedPageTitle: lead.scrapedPageTitle,
    scrapedMetaDescription: lead.scrapedMetaDescription,
  });

  const primaryOfferHook = pickOfferTailoredPainHook({
    audit: lead.websitePainPoints,
    offerType: offerTrack,
    businessName: lead.businessName,
    city: lead.city,
    category: lead.category,
  });

  const painPointsBlock = `VERIFIED OBSERVATION FOR THIS OFFER (${offer.label} — use ONE concrete observation as your personalized opening line right after the greeting):
Primary Observation: ${primaryOfferHook}${
    lead.websitePainPoints?.hooks && lead.websitePainPoints.hooks.length > 1
      ? `\nAdditional Findings:\n- ${lead.websitePainPoints.hooks.slice(1, 3).join("\n- ")}`
      : ""
  }`;

  const subjectExamples = offer.emailSubjectExamples
    .map((ex) => `"${ex.replace("{business}", lead.businessName)}"`)
    .join(" or ");

  let angleDirective = "";
  if (effectiveAngle === "quick_question" && isPermissionFirst) {
    const sampleQuestion =
      offerTrack === "erp_system"
        ? `is ${lead.businessName} still handling quotes, inventory & billing manually or have you already moved to a custom portal?`
        : offerTrack === "ai_automation"
          ? `how is ${lead.businessName} handling after-hours & missed-call ${country.code === "gb" ? "enquiries" : "leads"} right now?`
          : offerTrack === "client_portal"
            ? `do your ${lead.city} clients track job updates & invoices online or still call/email the office for status?`
            : `are you taking on new ${lead.category.toLowerCase()} jobs in ${lead.city} this month, or mostly booked out?`;

    angleDirective = `ANGLE A — 2-LINE PATTERN-INTERRUPT "QUICK QUESTION" (HIGHEST COLD REPLY RATE — 8–12%):
- Write ONLY 22–38 words TOTAL (excluding greeting & signature)! Ultra-short, zero pitch, zero links, zero "I redesigned your homepage" clichés!
- Line 1 (after exact greeting): Ask ONE hyper-natural, effortless-to-reply business question tailored to ${lead.businessName}, like: "Quick question — ${sampleQuestion}"
- Line 2: Add ONE tiny low-pressure context line ("I put together a quick ${offer.demoAssetNoun} idea for ${lead.businessName} — happy to share it if it's relevant right now.").
- DO NOT include ANY URLs or links anywhere in the body!`;
  } else if (effectiveAngle === "competitor_gap") {
    angleDirective = `ANGLE C — LOCAL COMPETITOR / MARKET GAP:
- Write 40–62 words total (excluding signature).
- ${isPermissionFirst ? "DO NOT include ANY URLs or links in the body." : `Include the direct preview URL naturally: ${demoUrl}`}
- Open right after the greeting by pointing out a real local market gap in ${lead.city} (e.g., top local ${lead.category} competitors now let customers get instant online quotes/bookings on mobile, whereas ${primaryOfferHook}).
- Mention you already mocked up a ${offer.demoAssetNoun} closing that gap for ${lead.businessName} and end with a soft 1-line question.`;
  } else {
    angleDirective = isPermissionFirst
      ? `ANGLE B — OPERATIONAL / OFFER HOOK (PERMISSION-FIRST, ZERO LINKS):
- Write an ultra-short, warm, human email of ONLY 38–56 words total (excluding signature).
- DO NOT include ANY URLs, links, http://, https://, or domain links in the body (zero links keeps the email in Primary Inbox).
- Open immediately after the greeting with the SPECIFIC operational/conversion observation above (zero generic "homepage redesign" clichés), then mention you already mocked up a ${offer.demoAssetNoun} tailored for ${lead.businessName}.
- End with a soft, zero-pressure question like: "${country.code === "gb" ? "Would it be alright if I sent the preview link across for a quick look?" : "Mind if I send the preview link over to take a quick look?"}"`
      : `ANGLE B — DIRECT LIVE PROTOTYPE PREVIEW:
- Write a super crisp, human email of 60–90 words total (excluding signature).
- Open immediately after the greeting with the SPECIFIC observation above, then share the ${offer.demoAssetNoun} directly: ${demoUrl}
- End with a soft question asking if they'd like a quick 10-minute walkthrough (or ${settings.calendarBookingLink || "to reply if they'd like tweaks"}).`;
  }

  const styleInstructions = angleDirective;

  const llm = await runLiveTextGeneration({
    systemInstruction:
      `You are an elite B2B outbound copywriter pitching ${offer.label} (${offer.tagline}) in ${country.name}. Rules: (1) Subject line MUST be boring, natural, lowercase-friendly, 3-7 words (e.g. ${subjectExamples}) — NEVER use ALL CAPS, emojis, exclamation marks, or spam words like FREE, OFFER, GUARANTEED, 100%, CLICK HERE. (2) NEVER use square brackets, curly braces, or placeholders like [Name], [Last Name], or [Company]. (3) Start with the exact greeting line provided. (4) ${country.toneGuidance} ${country.spellingNote} Return ONLY valid JSON: { "subject": string, "body": string }.`,
    prompt: `Write a high-reply cold outreach email to ${lead.businessName} (${lead.category} in ${lead.city}, ${country.name}).
OFFER TRACK: ${offer.label} — ${offer.tagline}
EXACT Opening Greeting Line (MUST start the email body with this exact line — DO NOT change it):
${recipient.greetingLine}

${painPointsBlock}

${styleInstructions}

Recipient Context: ${recipient.usedRealName ? `Verified contact person name: ${recipient.contactName}` : `No individual contact name found — address them naturally as the ${lead.businessName} team.`}
Website Situation: ${isRedesign ? `Has an existing website (${lead.existingWebsite})` : "Currently has no website"}.
Rating Info: ${lead.rating > 0 ? `${lead.rating} stars across ${lead.reviewCount} reviews` : "Local business listing"}.
Prototype Highlight: ${audit?.headlineRecommendation ?? `Custom ${offer.demoAssetNoun} ready`}.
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
  const offerTrack = normalizeOfferTrack(lead.offerType);
  const offer = OFFER_PROFILES[offerTrack];
  const country = resolveLeadCountry(lead.targetCountry, lead.city);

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
  const painHook = pickOfferTailoredPainHook({
    audit: lead.websitePainPoints,
    offerType: offerTrack,
    businessName: lead.businessName,
    city: lead.city,
    category: lead.category,
  });

  const caseStudySnippet = (settings.agencyCaseStudies ?? "").trim();

  let stepDirective = "";
  if (step === 2) {
    stepDirective = `SEQUENCE TOUCH #2 (Day 3 — LIVE ${offer.shortBadge.toUpperCase()} PROTOTYPE REVEAL IN SAME THREAD):
- Write 40-65 words max.
- Briefly bump your earlier note ("Bumping this up so it doesn't get buried — went ahead and published the ${offer.demoAssetNoun} so you can test it directly:")
- Include the EXACT live preview URL: ${demoUrl}
- Tie in 1 concrete win: ${painHook}
- End softly: "Worth a quick 30-second look? Happy to tailor it around your exact workflow if useful."${openCount > 0 ? "\n- Note: Keep the tone warm and conversational — never mention tracking or opens." : ""}`;
  } else if (step === 3) {
    stepDirective = `SEQUENCE TOUCH #3 (Day 6 — SPECIFIC ROI / PROOF ANGLE FOR ${offer.label.toUpperCase()}):
- Write 38-62 words max.
- Focus on ONE practical outcome for ${lead.businessName} in ${lead.city}: ${painHook}.${caseStudySnippet ? `\n- Naturally weave ONE relevant proof point from our agency's real case studies (do NOT exaggerate beyond these facts):\n${caseStudySnippet}` : ""}
- Mention the ${offer.demoAssetNoun} is still live at ${demoUrl} and requires zero technical lift from their team.
- End with a simple yes/no question: "Want me to share a quick breakdown of timeline & pricing?"`;
  } else {
    stepDirective = `SEQUENCE TOUCH #4 (Day 10 — POLITE 2-LINE BREAKUP EMAIL):
- Write ONLY 25-42 words total — super respectful, zero guilt, zero pressure.
- DO NOT include URLs in the breakup email (at most reference "the ${offer.demoAssetNoun} I put together for ${lead.businessName}").
- Ask politely if they already have ${offer.label.toLowerCase()} covered right now so you know whether to archive the preview or keep it open for later.`;
  }

  const llm = await runLiveTextGeneration({
    systemInstruction:
      `You write high-reply B2B follow-up emails in an existing email thread for ${offer.label} in ${country.name}. ${country.toneGuidance} ${country.spellingNote} Always keep the subject prefixed with "Re:". NEVER use exclamation marks in the subject, emojis, spam words (FREE, OFFER, GUARANTEE), or bracket placeholders like [Name]. Always start with the exact greeting line provided. Return ONLY valid JSON: { "subject": string, "body": string }.`,
    prompt: `Write follow-up step ${step}/4 for ${lead.businessName} (${lead.category} in ${lead.city}, ${country.name}).
OFFER TRACK: ${offer.label}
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
  } else if ((step === 2 || step === 3) && demoUrl && !bodyText.includes(demoUrl)) {
    // Guarantee Step 2 (Live Demo Reveal) & Step 3 always deliver the live demo link!
    bodyText = `${bodyText.trim()}\n\nLive preview: ${demoUrl}`;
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

  const offer = OFFER_PROFILES[normalizeOfferTrack(lead.offerType)];
  const country = resolveLeadCountry(lead.targetCountry, lead.city);

  const llm = await runLiveTextGeneration({
    systemInstruction: `You are the Autonomous AI Sales Specialist for ${settings.agencyName} handling a ${offer.label} prospect in ${country.name}. ${country.toneGuidance} ${country.spellingNote}
Your instructions:
1. If the prospect says "not interested", "unsubscribe", "stop emailing", "remove me", or declines politely, set intent to "NOT_INTERESTED" and write a brief, polite 1-sentence apology confirming they have been removed (NEVER pitch or push a call on NOT_INTERESTED!).
2. Otherwise, respond warmly and concisely (under 140 words). Start with "${recipient.greetingLine}" and NEVER use bracket placeholders like [Name] or [Last Name].
3. Answer questions accurately about the ${offer.label} (${offer.demoAssetNoun} live at ${demoUrl}), use ${country.currencyCode} (${country.currencySymbol.trim()}) when discussing pricing, and guide them to book a 15-minute call via ${settings.calendarBookingLink || "replying with a convenient time"}.
4. If the prospect confirms a specific meeting time or confirms they booked on the calendar, set intent to "BOOKING_CONFIRMED" and populate meetingNotes with the time/details.
5. Return ONLY strictly valid JSON:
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
  const offerTrack = normalizeOfferTrack(lead.offerType);
  const offer = OFFER_PROFILES[offerTrack];
  const country = resolveLeadCountry(lead.targetCountry, lead.city);

  const primaryOfferHook = pickOfferTailoredPainHook({
    audit: lead.websitePainPoints,
    offerType: offerTrack,
    businessName: lead.businessName,
    city: lead.city,
    category: lead.category,
  });

  const fallbackPainPoints =
    lead.websitePainPoints?.hooks && lead.websitePainPoints.hooks.length > 0
      ? [primaryOfferHook, ...lead.websitePainPoints.hooks.filter((h) => h !== primaryOfferHook)].slice(0, 4)
      : audit?.issues && audit.issues.length > 0
        ? audit.issues
        : [primaryOfferHook];

  const defaultPackages: LeadProposal["packages"] = offer.usdProposalTiers.map((tier, idx) => ({
    id: tier.id,
    name: tier.name,
    price: formatLocalCurrencyPrice(tier.usd, country),
    badge: idx === 1 ? "Most Popular" : undefined,
    tagline: tier.tagline,
    deliverables: tier.deliverables,
    turnaround: tier.turnaround,
    recommended: idx === 1,
  }));

  const defaultTimeline =
    offerTrack === "erp_system"
      ? [
          {
            day: "Week 1",
            title: "Workflow Discovery & Data Import",
            detail: `Map ${lead.businessName}'s exact SKUs, pricing tiers, billing rules, and team roles.`,
          },
          {
            day: "Week 2–3",
            title: "Core Inventory, Quote & Billing Build",
            detail: "Live staging portal with your real catalog, invoice templates, and accounting sync.",
          },
          {
            day: "Go-Live",
            title: "Team Onboarding & Handover",
            detail: "Staff training, live switch-over, and dedicated post-launch engineering support.",
          },
        ]
      : offerTrack === "ai_automation"
        ? [
            {
              day: "Day 1–2",
              title: "AI Training & Script Alignment",
              detail: `Train your 24/7 AI assistant on ${lead.businessName}'s services, FAQ, and pricing boundaries.`,
            },
            {
              day: "Day 3–5",
              title: "Calendar, SMS & CRM Integration",
              detail: "Wire missed-call text-backs, instant lead routing, and automated follow-up triggers.",
            },
            {
              day: "Day 7+",
              title: "Live Launch & Conversion Tuning",
              detail: "Monitor real conversations and optimize booking conversion rates automatically.",
            },
          ]
        : [
            {
              day: "Day 1",
              title: "Quick 10-Min Kickoff & Brand Check",
              detail: "Confirm your logo, service list, phone number, and any copy or workflow tweaks.",
            },
            {
              day: "Day 2–3",
              title: "Domain, Integrations & Live Setup",
              detail: `Connect your custom domain, SSL security, and wire instant notifications for ${lead.businessName}.`,
            },
            {
              day: "Launch",
              title: "Go Live & Handover",
              detail: "Full mobile, speed & workflow verification before flipping the switch live.",
            },
          ];

  const tierPriceSpec = defaultPackages.map((p) => `${p.name}: ${p.price} (${p.turnaround})`).join(" | ");
  const agencyProofBlock = (settings.agencyCaseStudies ?? "").trim()
    ? `\nAgency Real Case Studies / Proof Points (weave subtly into summary or guarantee without inventing numbers):\n${settings.agencyCaseStudies.trim()}`
    : "";

  try {
    const llm = await runLiveTextGeneration({
      systemInstruction: `You are a senior digital agency & software strategist writing concise, transparent, high-converting proposal copy for a ${country.name} business owner pitching ${offer.label}. ${country.toneGuidance} ${country.spellingNote} Keep pricing strictly in ${country.currencyCode} (${country.currencySymbol}) matching these exact tiers: ${tierPriceSpec}. Never invent fake statistics. Return ONLY strictly valid JSON.`,
      prompt: `Generate a tailored client proposal JSON for ${lead.businessName} (${lead.category} in ${lead.city}, ${country.name}).
Agency: ${settings.agencyName}
Offer Track: ${offer.label} — ${offer.tagline}
Live Interactive Preview Already Built: ${demoUrl || `Custom ${offer.demoAssetNoun} ready`}
Currency: ${country.currencySymbol} (${country.currencyCode})
Measured Findings / Audit:
- ${fallbackPainPoints.join("\n- ")}${agencyProofBlock}

Return JSON with exact keys:
{
  "headline": string,
  "summary": string (2 concise sentences tailored to ${lead.businessName}),
  "painPointsSolved": string[] (3-4 crisp items),
  "packages": [
    { "id": "${defaultPackages[0].id}", "name": "${defaultPackages[0].name}", "price": "${defaultPackages[0].price}", "tagline": string, "deliverables": string[4], "turnaround": "${defaultPackages[0].turnaround}", "recommended": false },
    { "id": "${defaultPackages[1].id}", "name": "${defaultPackages[1].name}", "price": "${defaultPackages[1].price}", "badge": "Most Popular", "tagline": string, "deliverables": string[4..5], "turnaround": "${defaultPackages[1].turnaround}", "recommended": true },
    { "id": "${defaultPackages[2].id}", "name": "${defaultPackages[2].name}", "price": "${defaultPackages[2].price}", "tagline": string, "deliverables": string[4], "turnaround": "${defaultPackages[2].turnaround}", "recommended": false }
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
            name: p.name || defaultPackages[idx]?.name || offer.label,
            price: p.price || defaultPackages[idx]?.price || formatLocalCurrencyPrice(999, country),
            badge: p.badge || (idx === 1 ? "Most Popular" : undefined),
            tagline: p.tagline || defaultPackages[idx]?.tagline || "",
            deliverables:
              Array.isArray(p.deliverables) && p.deliverables.length > 0
                ? p.deliverables.map(String)
                : defaultPackages[idx]?.deliverables ?? [],
            turnaround: p.turnaround || defaultPackages[idx]?.turnaround || "1 Week",
            recommended: typeof p.recommended === "boolean" ? p.recommended : idx === 1,
          }))
        : defaultPackages;

    return {
      headline:
        parsed.headline ||
        `Custom ${offer.label} Proposal for ${lead.businessName}`,
      summary:
        parsed.summary ||
        `We already built a live ${offer.demoAssetNoun} for ${lead.businessName} tailored to your ${lead.city} operations.`,
      painPointsSolved:
        Array.isArray(parsed.painPointsSolved) && parsed.painPointsSolved.length > 0
          ? parsed.painPointsSolved.map(String)
          : fallbackPainPoints,
      packages: validPackages,
      timelineSteps: defaultTimeline,
      guarantee:
        parsed.guarantee ||
        "Zero-risk launch: review and approve every screen on your live interactive staging preview before go-live.",
      generatedAt: new Date().toISOString(),
      modelUsed: llm.modelUsed,
    };
  } catch {
    return {
      headline: `Custom ${offer.label} Proposal for ${lead.businessName}`,
      summary: `We already built a live ${offer.demoAssetNoun} for ${lead.businessName} designed for ${lead.city} operations.`,
      painPointsSolved: fallbackPainPoints,
      packages: defaultPackages,
      timelineSteps: defaultTimeline,
      guarantee:
        "Zero-risk launch: review and approve every screen on your live interactive staging preview before go-live.",
      generatedAt: new Date().toISOString(),
      modelUsed: "template-fallback",
    };
  }
}
