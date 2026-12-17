import { GoogleGenAI } from "@google/genai";
import { runLiveTextGeneration } from "./ai-builder";
import { normalizeOfferTrack, OFFER_PROFILES } from "./offer-country";
import type { EffectiveSettings } from "./settings";
import type { OfferTrack } from "./types";

interface InteractionMediaShape {
  output_image?: { data?: string; mime_type?: string };
  output_audio?: { data?: string; mime_type?: string };
  outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; data?: string; mime_type?: string }>;
  }>;
}

function extractMediaFromInteraction(
  interaction: unknown,
  mediaType: "image" | "audio"
): { data: string; mimeType: string } | null {
  const obj = (interaction ?? {}) as InteractionMediaShape;
  const direct = mediaType === "image" ? obj.output_image : obj.output_audio;
  if (direct?.data && direct.data.length > 500) {
    return {
      data: direct.data,
      mimeType: direct.mime_type || (mediaType === "image" ? "image/jpeg" : "audio/wav"),
    };
  }

  for (const step of obj.steps ?? []) {
    for (const part of step.content ?? []) {
      if (part.type === mediaType && part.data && part.data.length > 500) {
        return {
          data: part.data,
          mimeType: part.mime_type || (mediaType === "image" ? "image/jpeg" : "audio/wav"),
        };
      }
    }
  }

  for (const out of obj.outputs ?? []) {
    if (out.type === mediaType && out.data && out.data.length > 500) {
      return {
        data: out.data,
        mimeType: out.mime_type || (mediaType === "image" ? "image/jpeg" : "audio/wav"),
      };
    }
  }

  return null;
}

async function runGeminiImageGeneration(params: {
  prompt: string;
  geminiApiKey: string;
  timeoutMs: number;
  label: string;
}): Promise<{ base64: string; mimeType: string; model: string } | null> {
  const apiKey = params.geminiApiKey.trim();
  if (!apiKey) return null;

  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1"] as const;
  const deadline = Date.now() + params.timeoutMs;

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 2500) break;
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model,
          input: params.prompt,
          response_modalities: ["image"],
          generation_config: {
            image_config: {
              aspect_ratio: "16:9",
              image_size: "512",
            },
          },
        } as unknown as Parameters<typeof ai.interactions.create>[0]),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`${params.label}_TIMEOUT`)), remaining)
        ),
      ]);

      const found = extractMediaFromInteraction(interaction, "image");
      if (found) {
        return { base64: found.data, mimeType: found.mimeType, model };
      }
    } catch (err) {
      console.warn(
        `[gemini-media] ${params.label} model ${model} skipped:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  return null;
}

/**
 * Generates a compact, bespoke 16:9 editorial hero image for a prospect's niche
 * using Google Gemini Image Generation (`gemini-3.1-flash-lite-image` with fallback to
 * `gemini-nano-banana-2.1`). Runs in parallel with HTML generation so it adds zero latency.
 */
export async function generateNicheHeroImage(params: {
  businessName: string;
  category: string;
  city: string;
  offerType: OfferTrack;
  geminiApiKey: string;
  timeoutMs?: number;
}): Promise<{ base64: string; mimeType: string; model: string } | null> {
  const offerMeta = OFFER_PROFILES[normalizeOfferTrack(params.offerType)];
  const prompt =
    params.offerType === "website"
      ? `Ultra-clean modern architectural editorial photography for a top-rated ${params.category} business in ${params.city}. Warm cinematic natural light, crisp high-end commercial aesthetic, subtle depth of field, luxury studio quality. Strictly NO text, NO logos, NO watermarks, NO letters, NO UI overlays.`
      : `Sleek dark-glass executive workspace and modern architectural interior showcasing a ${params.category} company operating with modern ${offerMeta.label} technology in ${params.city}. Warm dramatic rim lighting, architectural photography style. Strictly NO text, NO letters, NO numbers, NO watermarks.`;

  return runGeminiImageGeneration({
    prompt,
    geminiApiKey: params.geminiApiKey,
    timeoutMs: params.timeoutMs ?? 14_000,
    label: "HERO_IMAGE",
  });
}

/**
 * Generates a second bespoke editorial showcase photograph (Services / Work / Craftsmanship view)
 * so demos feature multi-section real photography rather than a single hero image.
 */
export async function generateSecondaryShowcaseImage(params: {
  businessName: string;
  category: string;
  city: string;
  offerType: OfferTrack;
  geminiApiKey: string;
  timeoutMs?: number;
}): Promise<{ base64: string; mimeType: string; model: string } | null> {
  const prompt =
    params.offerType === "website"
      ? `Editorial close-up photography showing authentic craftsmanship, precision equipment, or welcoming client consultation space for a premier ${params.category} company in ${params.city}. Soft architectural lighting, ultra-sharp luxury commercial photo. Strictly NO text, NO words, NO logos, NO watermarks.`
      : `Modern minimalist team operations center with sleek glass displays and warm studio ambiance for a ${params.category} enterprise in ${params.city}. Clean architectural photo. Strictly NO readable text, NO logos, NO watermarks.`;

  return runGeminiImageGeneration({
    prompt,
    geminiApiKey: params.geminiApiKey,
    timeoutMs: params.timeoutMs ?? 14_000,
    label: "SECONDARY_IMAGE",
  });
}

/**
 * Generates a punchy 25-second spoken walkthrough script (60-75 words) tailored to the prospect
 * and synthesizes natural studio-quality voice audio via Gemini 3.8 TTS (`v1beta` Interactions API).
 * Falls back cleanly to script-only (Web Speech API in browser) if Gemini TTS key is absent.
 */
export async function generatePersonalizedPitchMedia(params: {
  businessName: string;
  category: string;
  city: string;
  contactName?: string | null;
  offerType: OfferTrack;
  painPoints?: string[];
  agencyName: string;
  settings: EffectiveSettings;
}): Promise<{ script: string; audioBase64: string | null; ttsModel: string | null }> {
  const offerMeta = OFFER_PROFILES[normalizeOfferTrack(params.offerType)];
  const greetingName = params.contactName?.trim()
    ? params.contactName.trim().split(/\s+/)[0]
    : `${params.businessName} team`;
  const topPain = params.painPoints?.[0] || "capturing more mobile quote requests faster";

  const fallbackScript = `Hey ${greetingName}, quick 25-second walkthrough from ${params.agencyName}. I was looking at ${params.businessName} in ${params.city} and noticed a huge opportunity around ${topPain.toLowerCase()}. Instead of sending a boring pitch, we already built this working custom ${offerMeta.shortBadge.toLowerCase()} preview for you. Check out the interactive estimate section and live mobile layout on screen — if you like it, just tap Claim or reply and we'll customize it for your team in days.`;

  let script = fallbackScript;
  try {
    const { text: generated } = await runLiveTextGeneration({
      systemInstruction:
        "You write natural, friendly, zero-hype 25-second founder voiceover scripts (strictly 60 to 75 words) for a personalized video/audio walkthrough of a live custom demo built for a local business. Output ONLY the spoken script text with zero markdown, zero stage directions, and zero quotation marks.",
      prompt: `Business: ${params.businessName}
Category: ${params.category}
City: ${params.city}
Recipient first name or team: ${greetingName}
Offer: ${offerMeta.label} (${offerMeta.shortBadge})
Top observed gap: ${topPain}
Agency: ${params.agencyName}

Write a warm, human 25-second voice walkthrough (60-75 words) referencing ${params.businessName} and inviting them to explore the live preview on screen and click Claim or reply if they'd like tweaks.`,
      settings: params.settings,
      maxTokens: 240,
    });
    const cleaned = generated
      .replace(/^["'`]+|["'`]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 120 && cleaned.length <= 750) {
      script = cleaned;
    }
  } catch {
    // Keep warm human fallback script
  }

  const geminiKey = params.settings.geminiApiKey.trim();
  if (!geminiKey) {
    return { script, audioBase64: null, ttsModel: null };
  }

  const aiBeta = new GoogleGenAI({
    apiKey: geminiKey,
    httpOptions: { apiVersion: "v1beta" },
  });

  const ttsModels = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"] as const;
  for (const model of ttsModels) {
    try {
      const interaction = await Promise.race([
        aiBeta.interactions.create({
          model,
          input: script,
          response_modalities: ["audio"],
          generation_config: {
            speech_config: [{ voice: "Puck", language: "en-US" }],
          },
        } as unknown as Parameters<typeof aiBeta.interactions.create>[0]),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("TTS_TIMEOUT")), 18_000)
        ),
      ]);

      const found = extractMediaFromInteraction(interaction, "audio");
      if (found) {
        return { script, audioBase64: found.data, ttsModel: model };
      }
    } catch (err) {
      console.warn(
        `[gemini-media] TTS model ${model} skipped:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  return { script, audioBase64: null, ttsModel: null };
}

/**
 * Injects a sleek, responsive custom AI hero photograph showcase into the generated demo HTML
 * right below the hero headline / top section without disturbing interactive controls or scripts.
 */
export function injectHeroImageIntoDemoHtml(params: {
  html: string;
  imageUrl: string;
  businessName: string;
  category: string;
}): string {
  const { html, imageUrl, businessName, category } = params;
  if (!html || !imageUrl || html.includes('id="lf-ai-hero-visual"')) return html;

  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const figureSnippet = `
<figure id="lf-ai-hero-visual" style="margin:28px auto 0;max-width:1120px;border-radius:20px;overflow:hidden;border:1px solid rgba(148,163,184,0.22);box-shadow:0 24px 60px -20px rgba(2,6,23,0.45);position:relative;background:#0f172a;">
  <img src="${esc(imageUrl)}" alt="${esc(businessName)} — ${esc(category)} showcase" loading="eager" decoding="async" style="display:block;width:100%;aspect-ratio:16/9;max-height:460px;object-fit:cover;" />
  <figcaption style="position:absolute;left:16px;bottom:14px;padding:6px 12px;border-radius:999px;background:rgba(2,6,23,0.72);backdrop-filter:blur(8px);color:#f8fafc;font-size:12px;font-weight:600;letter-spacing:0.02em;">Custom Concept Visual · ${esc(businessName)}</figcaption>
</figure>`;

  const heroSectionEnd = html.search(/<\/section>/i);
  if (heroSectionEnd > 0) {
    return `${html.slice(0, heroSectionEnd)}${figureSnippet}${html.slice(heroSectionEnd)}`;
  }
  const h1End = html.search(/<\/h1>/i);
  if (h1End > 0) {
    const pos = h1End + 5;
    return `${html.slice(0, pos)}${figureSnippet}${html.slice(pos)}`;
  }
  return html;
}

/**
 * Injects the secondary editorial photography showcase right inside the #services or #why-us section
 * so scrolling down reveals authentic multi-section photography.
 */
export function injectSecondaryImageIntoDemoHtml(params: {
  html: string;
  imageUrl: string;
  businessName: string;
  category: string;
}): string {
  const { html, imageUrl, businessName, category } = params;
  if (!html || !imageUrl || html.includes('id="lf-ai-secondary-visual"')) return html;

  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const cardSnippet = `
<figure id="lf-ai-secondary-visual" style="margin:28px auto;max-width:1120px;border-radius:20px;overflow:hidden;border:1px solid rgba(148,163,184,0.2);box-shadow:0 20px 50px -18px rgba(2,6,23,0.4);position:relative;background:#0f172a;">
  <img src="${esc(imageUrl)}" alt="${esc(businessName)} — ${esc(category)} craftsmanship &amp; studio" loading="lazy" decoding="async" style="display:block;width:100%;aspect-ratio:16/9;max-height:380px;object-fit:cover;" />
  <figcaption style="position:absolute;right:16px;bottom:14px;padding:6px 12px;border-radius:999px;background:rgba(2,6,23,0.72);backdrop-filter:blur(8px);color:#f8fafc;font-size:12px;font-weight:600;">Craftsmanship &amp; Service Showcase · ${esc(businessName)}</figcaption>
</figure>`;

  const servicesIdx = html.search(/<section[^>]+id=["']services["'][^>]*>/i);
  if (servicesIdx >= 0) {
    const afterServicesEnd = html.indexOf("</section>", servicesIdx);
    if (afterServicesEnd > servicesIdx) {
      return `${html.slice(0, afterServicesEnd)}${cardSnippet}${html.slice(afterServicesEnd)}`;
    }
  }
  const contactIdx = html.search(/<section[^>]+id=["']contact["'][^>]*>/i);
  if (contactIdx > 0) {
    return `${html.slice(0, contactIdx)}${cardSnippet}${html.slice(contactIdx)}`;
  }
  return html;
}
