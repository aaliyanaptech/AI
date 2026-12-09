import type { OfferTrack, WebsitePainPointAudit, WebsiteStatus } from "./types";

/**
 * Inspects a real live business website's HTML and response latency to produce
 * objective, verifiable conversion, automation & operational/ERP pain points used in
 * Stage 3 audits and hyper-personalized Stage 6 cold outreach first lines.
 */
export function analyzeHtmlPainPoints(params: {
  url: string;
  html: string;
  loadTimeMs: number | null;
  businessName?: string;
  rating?: number;
  reviewCount?: number;
}): WebsitePainPointAudit {
  const { url, html, loadTimeMs, businessName, rating = 0, reviewCount = 0 } = params;
  const lower = html.toLowerCase();

  const hasHttps = url.toLowerCase().startsWith("https://");
  const hasViewportMeta = /<meta[^>]+name=["']viewport["']/i.test(html);
  const hasPhoneLink = /href=["']tel:/i.test(html);
  const hasQuoteForm =
    /<form\b(?![^>]*(?:search|newsletter|subscribe|login|signin))[^>]*>/i.test(html) ||
    /(?:request\s+(?:a\s+)?(?:free\s+)?(?:quote|estimate)|book\s+(?:now|online)|schedule\s+(?:an?\s+)?(?:appointment|call|estimate)|calendly\.com|acuityscheduling|housecallpro|jobber|servicetitan)/i.test(
      lower
    );
  const mentionsReviews =
    /(?:google\s+reviews?|5[\s-]?star|five[\s-]?star|verified\s+reviews?|customer\s+reviews?|testimonials?|rated\s+4\.|rated\s+5\.0)/i.test(
      lower
    );
  const hasH1 = /<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html);
  const hasMetaDesc =
    /<meta[^>]+name=["']description["'][^>]+content=["'][^"']{15,}/i.test(html) ||
    /<meta[^>]+content=["'][^"']{15,}["'][^>]+name=["']description["']/i.test(html);

  // Strip scripts & styles before testing visible portal text so JS auth bundles don't suppress ERP/Portal pain hooks
  const visibleLower = lower
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");

  // Operational, AI Automation & ERP signals
  const hasLiveChat =
    /(?:intercom|drift\.com|tawk\.to|crisp\.chat|tidio|livechatinc|podium\.com|birdeye|hubspot\.com\/conversations|zendesk|chat-widget|ai\s+assistant|live\s+chat)/i.test(
      lower
    );
  const hasOnlineBooking =
    /(?:calendly\.com|acuityscheduling|squareup\.com\/appointments|jobber|housecallpro|servicetitan|mindbody|janeapp|opentable|vagaro|book\s+online|schedule\s+online|instant\s+booking)/i.test(
      lower
    );
  const hasClientPortal =
    /(?:client\s+portal|customer\s+portal|track\s+(?:your\s+)?order|customer\s+login|order\s+online|pay\s+invoice|pay\s+bill)/i.test(
      visibleLower
    );
  const hasPdfCatalog = /href=["'][^"']*\.pdf(?:[?#][^"']*)?["']/i.test(html);

  const hooks: string[] = [];
  const label = businessName ? `${businessName}'s site` : "your website";

  // Prioritize the most concrete, undeniable conversion gaps first
  if (reviewCount >= 25 && rating >= 4.4 && !mentionsReviews) {
    hooks.push(
      `You have ${reviewCount.toLocaleString()} ${rating.toFixed(1)}-star Google reviews, yet none of that social proof is highlighted on ${label} for new visitors.`
    );
  }
  if (!hasHttps) {
    hooks.push(
      `${businessName ? `${businessName}'s website` : "Your website"} currently loads over HTTP without SSL, so Chrome flags it as "Not Secure" to local searchers.`
    );
  }
  if (!hasViewportMeta) {
    hooks.push(
      `${businessName ? `${businessName}'s site` : "Your site"} is missing a mobile viewport tag, which makes it pinch-and-zoom on phones where most local calls start.`
    );
  }
  if (loadTimeMs !== null && loadTimeMs >= 2600) {
    hooks.push(
      `Your homepage took ${(loadTimeMs / 1000).toFixed(1)}s just to respond on first load — slow mobile loads usually lose 35–40% of callers before the page renders.`
    );
  }
  if (!hasQuoteForm) {
    hooks.push(
      `There's no quick online quote or booking form on the homepage to capture after-hours leads when nobody can answer the phone.`
    );
  }
  if (!hasPhoneLink) {
    hooks.push(
      `Mobile visitors don't have a 1-tap click-to-call button above the fold to reach your team immediately.`
    );
  }
  if (hasPdfCatalog && !hasClientPortal) {
    hooks.push(
      `Product/pricing info is still served as static PDFs with no self-serve customer ordering, stock, or billing portal.`
    );
  } else if (!hasLiveChat && !hasOnlineBooking) {
    hooks.push(
      `There's no 24/7 automated chat or instant online booking widget to qualify and capture evening/weekend enquiries automatically.`
    );
  }
  if (!hasH1 || !hasMetaDesc) {
    hooks.push(
      `Key local SEO tags (${!hasH1 ? "main H1 headline" : "meta description"}) are missing on the homepage, which holds back local Google rankings.`
    );
  }

  if (hooks.length === 0) {
    hooks.push(
      reviewCount >= 15
        ? `With ${reviewCount.toLocaleString()} strong Google reviews (${rating.toFixed(1)}★), putting an instant quote CTA + review proof above the fold can turn more local traffic into booked jobs.`
        : `Tightening the mobile above-the-fold layout with a direct 1-tap quote button could noticeably lift calls from local Google searchers.`
    );
  }

  return {
    loadTimeMs,
    hasHttps,
    hasViewportMeta,
    hasPhoneLink,
    hasQuoteForm,
    mentionsReviews,
    hasH1,
    hasMetaDesc,
    hasLiveChat,
    hasOnlineBooking,
    hasClientPortal,
    hasPdfCatalog,
    hooks: hooks.slice(0, 5),
    primaryHook: hooks[0],
  };
}

/** Returns the sharpest offer-specific opening observation for Website, ERP, AI Automation, or Client Portal outreach */
export function pickOfferTailoredPainHook(params: {
  audit?: WebsitePainPointAudit | null;
  offerType: OfferTrack;
  businessName: string;
  city: string;
  category: string;
}): string {
  const { audit, offerType, businessName, city, category } = params;

  if (offerType === "erp_system") {
    if (audit?.hasPdfCatalog && !audit?.hasClientPortal) {
      return `I noticed ${businessName} still shares catalog/order info via static PDFs without an online inventory, quote, or customer billing portal.`;
    }
    if (audit && audit.hasClientPortal === false) {
      return `It looks like ${businessName} doesn't have a live customer order, stock, or billing portal yet — which usually means staff spend hours chasing quotes, dispatch sheets, and invoices manually.`;
    }
    return `Most ${category} operations in ${city} still juggle spreadsheets, phone orders, and separate billing tools instead of one unified stock-to-invoice portal.`;
  }

  if (offerType === "ai_automation") {
    if (audit && audit.hasLiveChat === false && audit.hasOnlineBooking === false) {
      return `I checked ${businessName}'s site and noticed there's no 24/7 AI chat or instant online booking flow — meaning after-hours and missed-call leads have to wait until the next business day.`;
    }
    if (audit && audit.hasLiveChat === false) {
      return `${businessName}'s site doesn't have an instant 24/7 AI assistant to answer pricing questions and qualify leads in under 15 seconds while your team is busy.`;
    }
    return `Automating missed-call text-backs, instant lead qualification, and follow-ups helps ${category} teams in ${city} book jobs before leads call a competitor.`;
  }

  if (offerType === "client_portal") {
    if (audit && audit.hasClientPortal === false) {
      return `I noticed ${businessName} doesn't offer a branded client portal yet where customers can track job progress, approve quotes, and pay invoices without phoning the office.`;
    }
    return `Giving ${businessName}'s ${city} customers a sleek self-serve booking, live status-tracking, and billing portal cuts admin calls in half.`;
  }

  return (
    audit?.primaryHook ||
    `Giving local ${city} searchers a fast mobile-first quote experience on ${businessName}'s site can noticeably lift calls and bookings.`
  );
}

export function buildNoWebsitePainPointAudit(params: {
  businessName: string;
  city: string;
  rating?: number;
  reviewCount?: number;
  websiteStatus: WebsiteStatus;
}): WebsitePainPointAudit {
  const { businessName, city, rating = 0, reviewCount = 0, websiteStatus } = params;
  const hooks: string[] = [];

  if (websiteStatus === "NO_WEBSITE") {
    if (reviewCount >= 10 && rating >= 4.2) {
      hooks.push(
        `${businessName} already has ${reviewCount.toLocaleString()} strong Google reviews (${rating.toFixed(1)}★) in ${city}, but there's no dedicated website linked to capture those visitors.`
      );
    } else {
      hooks.push(
        `Right now ${businessName} shows up in ${city} local listings without a dedicated website, so mobile searchers often bounce to competitors with online quote pages.`
      );
    }
  } else {
    hooks.push(
      `Putting a fast mobile quote button and your Google reviews right above the fold on ${businessName}'s site can capture more local inquiries in ${city}.`
    );
  }

  return {
    loadTimeMs: null,
    hasHttps: websiteStatus !== "NO_WEBSITE",
    hasViewportMeta: false,
    hasPhoneLink: false,
    hasQuoteForm: false,
    mentionsReviews: false,
    hasH1: false,
    hasMetaDesc: false,
    hooks,
    primaryHook: hooks[0],
  };
}
