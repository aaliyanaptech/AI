import assert from "node:assert/strict";
import {
  formatRfc5322From,
  injectBeforeLastTag,
  isSafePublicHttpUrl,
  safeJsonForScript,
  sanitizeHttpHref,
  stripHeaderCrlf,
} from "../src/lib/security";
import {
  buildShortLinkedInDm,
  classifyEmailInboxType,
  resolveLeadCountry,
} from "../src/lib/offer-country";
import { getLeadLocalTimeInfo } from "../src/lib/timezone";
import { injectClaimBannerIntoHtml } from "../src/lib/demo-banner";
import { buildFinalEmailBodies } from "../src/lib/email-sender";
import { resolveImapHostForReplySync, resolveImapHostForSentSync } from "../src/lib/imap-sent-sync";
import { resolveOutreachRecipient, sanitizeOutreachDraft } from "../src/lib/contact-name";
import {
  enhanceDemoHtmlWith3DEngine,
  resolveNicheDesignProfile,
} from "../src/lib/demo-3d-engine";
import { getFastThinkingLevelForModel } from "../src/lib/ai-builder";
import { readApiJson } from "../src/lib/safe-fetch";
import {
  buildObjectionPlaybook,
  buildWhatsAppPitchUrl,
  cleanScrapedBusinessName,
  computeGoldLeadScore,
  isRoleOrTitleOnlyName,
} from "../src/lib/lead-quality";
import { runDemoHtmlQa } from "../src/lib/demo-qa";
import { extractSocialLinksFromHtml } from "../src/lib/scraper";
import {
  getEffectiveDailyLimit,
  shouldTriggerBounceCircuitBreaker,
} from "../src/lib/deliverability";
import { extractClientBrandDna } from "../src/lib/brand-dna";
import {
  applyDesignCriticPatchToHtml,
  ensureContactFormSection,
  ensureInteractiveNicheCalculator,
} from "../src/lib/demo-critic";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

async function testAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log("\nLeadForge AI — Automated Verification Suite\n");

// 1. Security hardening utilities
test("safeJsonForScript escapes </script>, &, and line separators", () => {
  const out = safeJsonForScript('</script><script>alert("xss")</script>');
  assert.ok(!out.includes("</script>"), "must escape closing script tags");
  assert.ok(out.includes("\\u003c/script\\u003e"));
});

test("isSafePublicHttpUrl blocks SSRF private/loopback/metadata IPs & allows public domains", () => {
  assert.equal(isSafePublicHttpUrl("http://127.0.0.1/admin"), false);
  assert.equal(isSafePublicHttpUrl("http://localhost:3000/api/settings"), false);
  assert.equal(isSafePublicHttpUrl("http://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isSafePublicHttpUrl("http://10.0.0.5/internal"), false);
  assert.equal(isSafePublicHttpUrl("http://192.168.1.1/router"), false);
  assert.equal(isSafePublicHttpUrl("http://172.16.0.2/vpc"), false);
  assert.equal(isSafePublicHttpUrl("http://[::1]/local"), false);
  assert.equal(isSafePublicHttpUrl("http://metadata.google.internal"), false);
  assert.equal(isSafePublicHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafePublicHttpUrl("https://summitroofing.com"), true);
  assert.equal(isSafePublicHttpUrl("summitroofing.com/contact"), true);
});

test("sanitizeHttpHref blocks javascript:/data: protocols", () => {
  assert.equal(sanitizeHttpHref("javascript:alert(1)"), null);
  assert.equal(sanitizeHttpHref("data:text/html,hi"), null);
  assert.equal(sanitizeHttpHref("https://cal.com/agency"), "https://cal.com/agency");
});

test("formatRfc5322From quotes special chars and strips CRLF", () => {
  assert.equal(
    formatRfc5322From("LeadForge, LLC\r\nBcc: evil@x.com", "hi@agency.com"),
    '"LeadForge, LLC Bcc: evil@x.com" <hi@agency.com>'
  );
  assert.equal(stripHeaderCrlf("Hello\r\nBcc: bad@x.com"), "Hello Bcc: bad@x.com");
});

test("injectBeforeLastTag avoids String.replace $& and $$ corruption", () => {
  const html = "<html><body><h1>Price $100</h1></body></html>";
  const snippet = '<div data-price="$& $$ $1">Claim $999</div>';
  const out = injectBeforeLastTag(html, "</body>", snippet);
  assert.ok(out.includes('data-price="$& $$ $1"'), "must preserve literal $& and $$");
  assert.ok(out.endsWith("</body></html>"));
});

// 2. Country & City resolution (US city collision fix)
test("resolveLeadCountry respects explicit US targetCountry for Cambridge MA, Melbourne FL, Manchester NH, Ontario CA", () => {
  assert.equal(resolveLeadCountry("us", "Cambridge, MA").code, "us");
  assert.equal(resolveLeadCountry("us", "Melbourne, FL").code, "us");
  assert.equal(resolveLeadCountry("us", "Manchester, NH").code, "us");
  assert.equal(resolveLeadCountry("us", "Ontario, CA").code, "us");
  assert.equal(resolveLeadCountry("", "London, UK").code, "gb");
  assert.equal(resolveLeadCountry("", "Toronto, ON").code, "ca");
  assert.equal(resolveLeadCountry("", "Sydney, NSW").code, "au");
  assert.equal(resolveLeadCountry("", "Dubai, UAE").code, "ae");
});

// 3. Timezone handling
test("getLeadLocalTimeInfo handles lowercase cities and maps Phoenix to America/Phoenix", () => {
  const phx = getLeadLocalTimeInfo("phoenix, az", "us");
  assert.equal(phx.timeZone, "America/Phoenix");
  const van = getLeadLocalTimeInfo("vancouver, bc", "ca");
  assert.equal(van.timeZone, "America/Vancouver");
  const lon = getLeadLocalTimeInfo("manchester", "gb");
  assert.equal(lon.timeZone, "Europe/London");
});

// 4. Demo banner XSS escaping, ?preview=1 skip, r.ok error check, offer-specific modal copy
test("injectClaimBannerIntoHtml escapes XSS, skips tracking on ?preview=1, checks r.ok", () => {
  const injected = injectClaimBannerIntoHtml({
    html: "<!doctype html><html><body><main>Hello</main></body></html>",
    slug: "acme-roofing",
    businessName: 'Acme </script><script>alert(1)</script> $& Roofing',
    agencyName: "LeadForge Digital",
    bookingLink: "https://cal.com/leadforge",
    appOrigin: "https://ai-bice-chi-26.vercel.app",
    offerType: "erp_system",
  });
  assert.ok(!injected.includes("</script><script>alert(1)"), "must escape closing script tag");
  assert.ok(injected.includes("preview") && injected.includes("notrack"), "must skip tracking on ?preview=1");
  assert.ok(injected.includes("r.ok"), "must verify HTTP ok before showing success");
  assert.ok(injected.includes("Book ERP Walkthrough"), "must use offer-specific CTA copy");
});

// 5. Demo 3D engine localized currency symbol
test("enhanceDemoHtmlWith3DEngine injects localized currency symbol for UK/UAE demos", () => {
  const profile = resolveNicheDesignProfile(
    {
      businessName: "London Dental Studio",
      category: "Dentist",
      city: "London, UK",
    },
    { animationEngine: "morph_stage" }
  );
  const out = enhanceDemoHtmlWith3DEngine({
    html: "<html><head></head><body><section><h1>Demo</h1></section></body></html>",
    profile,
    businessName: "London Dental Studio",
    currencySymbol: "£",
  });
  assert.ok(out.includes("\\u00a3") || out.includes("£"), "must inject £ symbol");
  assert.ok(!out.includes('prefix:"$ "'), "must not hardcode $ on UK demos");
  assert.ok(out.includes(".lf-gradient-text .lf-kw-in"), "must preserve gradient fill on kinetic spans");
  assert.ok(out.includes("[data-lf-apply-estimate]"), "must enforce wrap/nowrap on estimate CTA");
});

// 6. Primary-Inbox Pure Plain-Text Cold Mode
test("buildFinalEmailBodies produces pure plain text (zero HTML, zero pixels, zero links) in cold mode", () => {
  const out = buildFinalEmailBodies(
    "Hi Sarah,\n\nQuick question about Summit Roofing.",
    {
      fullName: "Aaliyan",
      title: "Founder",
      company: "LeadForge Digital",
      website: "https://leadforge.example",
      phone: "+1 555 0100",
      customNote: "",
      includeHtml: true,
    },
    {
      openPixelUrl: "https://ai-bice-chi-26.vercel.app/api/track/open/abc",
      clickTrackUrl: "https://ai-bice-chi-26.vercel.app/api/track/click/abc",
      trackedTargetUrl: "https://ai-bice-chi-26.vercel.app/demo/summit",
    },
    { plainTextOnly: true, fallbackCompany: "LeadForge Digital" }
  );
  assert.equal(out.finalHtml, "", "plainTextOnly must emit empty HTML");
  assert.equal(out.finalHtmlWithoutPixel, "", "plainTextOnly must emit empty HTML without pixel");
  assert.ok(!out.finalText.includes("https://leadforge.example"), "cold signature must strip website URL");
  assert.ok(out.finalText.includes("Aaliyan"));
  assert.ok(out.finalText.includes("Founder, LeadForge Digital"));
});

// 7. IMAP host routing (Titan, Outlook, Gmail, Hostinger)
test("resolveImapHostForReplySync routes Titan, Gmail, Outlook, Hostinger correctly", () => {
  assert.equal(resolveImapHostForReplySync("hostinger", "smtp.titan.email"), "imap.titan.email");
  assert.equal(resolveImapHostForReplySync("hostinger", "smtp.hostinger.com"), "imap.hostinger.com");
  assert.equal(resolveImapHostForReplySync("gmail", "smtp.gmail.com"), "imap.gmail.com");
  assert.equal(resolveImapHostForReplySync("outlook", "smtp.office365.com"), "outlook.office365.com");
  assert.equal(resolveImapHostForSentSync("gmail", "smtp.gmail.com"), null);
  assert.equal(resolveImapHostForSentSync("hostinger", "smtp.titan.email"), "imap.titan.email");
});

// 8. Contact name & greeting sanitization
test("resolveOutreachRecipient accepts international explicit names & sanitizeOutreachDraft keeps single-line body + [Video]", () => {
  const recipient = resolveOutreachRecipient({
    storedContactName: "José García",
    businessName: "Garcia Dental",
    category: "Dentist",
  });
  assert.equal(recipient.contactName, "José García");
  assert.equal(recipient.greetingLine, "Hi José García,");

  const sanitized = sanitizeOutreachDraft({
    subject: "Quick idea for [Business Name] [Video]",
    body: "Hi [First Name], I noticed your mobile form is slow. Here is a [2 min] preview.",
    recipient,
    businessName: "Garcia Dental",
    city: "Austin, TX",
    agencyName: "LeadForge Digital",
  });
  assert.equal(sanitized.subject, "Quick idea for Garcia Dental [Video]");
  assert.ok(sanitized.body.startsWith("Hi José García,"));
  assert.ok(
    sanitized.body.includes("I noticed your mobile form is slow."),
    "must not erase text on same line as greeting"
  );
  assert.ok(sanitized.body.includes("[2 min]"), "must preserve non-placeholder brackets like [2 min]");
});

// 9. Owner direct inbox classification & LinkedIn DM <= 200 chars
test("classifyEmailInboxType and buildShortLinkedInDm stay accurate and <= 200 chars", () => {
  assert.equal(classifyEmailInboxType("sarah@summitroofing.com", "Sarah"), "owner_direct");
  assert.equal(classifyEmailInboxType("info@summitroofing.com", "Sarah"), "generic_role");
  const dm = buildShortLinkedInDm({
    businessName: "Very Long Premium Roofing And Commercial Restoration Contractors LLC",
    contactName: "Alexander",
    demoUrl: "https://ai-bice-chi-26.vercel.app/demo/very-long-premium-roofing",
    offerType: "erp_system",
    targetCountry: "us",
    city: "Austin, TX",
    maxChars: 200,
  });
  assert.ok(dm.length <= 200, `LinkedIn DM exceeded 200 chars (${dm.length})`);
});

test("getFastThinkingLevelForModel uses minimal for Flash 3.x, low for Gemini 4, undefined for Gemma", () => {
  assert.equal(getFastThinkingLevelForModel("gemini-3.5-flash-lite"), "minimal");
  assert.equal(getFastThinkingLevelForModel("gemini-3.6-flash"), "minimal");
  assert.equal(getFastThinkingLevelForModel("gemini-3.1-flash-lite"), "minimal");
  assert.equal(getFastThinkingLevelForModel("gemini-4-argon"), "low");
  assert.equal(getFastThinkingLevelForModel("gemini-4-hydrogen"), "low");
  assert.equal(getFastThinkingLevelForModel("gemma-4-31b-it"), undefined);
});

test("Smart Lead Cleaner rejects role-only titles & recovers real company name from domain", () => {
  assert.equal(isRoleOrTitleOnlyName("Managing Partner and Founder"), true);
  assert.equal(isRoleOrTitleOnlyName("Founder & CEO"), true);
  assert.equal(isRoleOrTitleOnlyName("Summit Roofing LLC"), false);

  const cleaned = cleanScrapedBusinessName({
    rawName: "Managing Partner and Founder",
    existingWebsite: "https://massinvestordatabase.com",
    extractedEmail: "info@massinvestor.com",
    fallbackCategory: "Printing Shop",
  });
  assert.equal(cleaned, "Massinvestordatabase");
});

test("Gold Lead Scorer rewards owner-direct valid-MX leads and penalizes dead MX", () => {
  const gold = computeGoldLeadScore({
    businessName: "Summit Roofing LLC",
    extractedEmail: "david@summitroofing.com",
    mxValid: true,
    phone: "(512) 555-0192",
    existingWebsite: null,
    websiteStatus: "NO_WEBSITE",
    rating: 4.9,
    reviewCount: 42,
    facebookUrl: "https://facebook.com/summitroofing",
    contactName: "David Miller",
  });
  const dead = computeGoldLeadScore({
    businessName: "Managing Partner and Founder",
    extractedEmail: "info@dead-domain.com",
    mxValid: false,
    phone: null,
    existingWebsite: "https://dead-domain.com",
    websiteStatus: "NEEDS_REDESIGN",
    rating: 0,
    reviewCount: 0,
  });
  assert.ok(gold >= 80, `Expected Gold score >= 80, got ${gold}`);
  assert.ok(dead <= 40, `Expected dead MX lead score <= 40, got ${dead}`);
});

test("WhatsApp pitch builder & Objection Playbook generate clean personalized messages", () => {
  const waUrl = buildWhatsAppPitchUrl({
    phone: "(512) 555-0192",
    businessName: "Summit Roofing",
    contactName: "David Miller",
    city: "Austin, TX",
    demoUrl: "https://ai-bice-chi-26.vercel.app/demo/summit-roofing",
    targetCountry: "us",
  });
  assert.ok(waUrl?.startsWith("https://wa.me/15125550192?text="), `Unexpected WA URL: ${waUrl}`);

  const playbook = buildObjectionPlaybook({
    businessName: "Summit Roofing",
    contactName: "David",
    city: "Austin, TX",
    demoUrl: "https://ai-bice-chi-26.vercel.app/demo/summit-roofing",
    agencyName: "LeadForge Digital",
  });
  assert.equal(playbook.length, 5);
  assert.ok(playbook[0].subject.includes("Summit Roofing"));
  assert.ok(playbook[0].body.includes("Hi David,"));
  assert.ok(playbook[1].body.includes("Summit Roofing"));
});

test("extractSocialLinksFromHtml extracts clean FB/IG URLs and ignores sharer/reel links", () => {
  const html = `
    <a href="https://www.facebook.com/sharer/sharer.php?u=test">Share</a>
    <a href="https://www.facebook.com/summitroofingtx/">Facebook</a>
    <a href="https://www.instagram.com/reel/abc123/">Reel</a>
    <a href="https://www.instagram.com/summitroofingtx/">Instagram</a>
  `;
  const socials = extractSocialLinksFromHtml(html);
  assert.equal(socials.facebookUrl, "https://www.facebook.com/summitroofingtx/");
  assert.equal(socials.instagramUrl, "https://www.instagram.com/summitroofingtx/");
});

test("runDemoHtmlQa passes complete responsive branded demos and catches broken placeholders", () => {
  const goodHtml = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><h1>Summit Roofing Austin</h1><section id="contact"><form><input type="text"></form></section><p>${"Trusted local roofing contractor in Austin TX. ".repeat(110)}</p></body></html>`;
  const passRes = runDemoHtmlQa({ html: goodHtml, businessName: "Summit Roofing" });
  assert.equal(passRes.passed, true);
  assert.equal(passRes.score, 100);

  const badHtml = `<!DOCTYPE html><html><body><p>Lorem ipsum {{COMPANY}}</p><img src="https://broken-stock.example/pic.jpg"/></body></html>`;
  const failRes = runDemoHtmlQa({ html: badHtml, businessName: "Summit Roofing" });
  assert.equal(failRes.passed, false);
  assert.ok(failRes.warnings.length >= 3);
});

test("Auto Mailbox Warmup Ramp-Up & Bounce Circuit-Breaker enforce safe thresholds", () => {
  const day0 = Date.UTC(2026, 0, 1);
  const acc = {
    dailyLimit: 50,
    warmupEnabled: true,
    warmupStartedAt: new Date(day0).toISOString(),
    createdAt: new Date(day0).toISOString(),
  };
  assert.equal(getEffectiveDailyLimit(acc, day0 + 2 * 86400_000).effectiveLimit, 8);
  assert.equal(getEffectiveDailyLimit(acc, day0 + 9 * 86400_000).effectiveLimit, 18);
  assert.equal(getEffectiveDailyLimit(acc, day0 + 16 * 86400_000).effectiveLimit, 28);
  assert.equal(getEffectiveDailyLimit(acc, day0 + 25 * 86400_000).effectiveLimit, 50);

  assert.equal(shouldTriggerBounceCircuitBreaker(5, 1).trigger, false); // < 10 sends
  assert.equal(shouldTriggerBounceCircuitBreaker(40, 1).trigger, false); // 2.5% <= 3%
  assert.equal(shouldTriggerBounceCircuitBreaker(20, 1).trigger, true); // 5.0% > 3%
});

test("extractClientBrandDna extracts real logo, non-gray brand hex colors, services & hours", () => {
  const sampleSite = `<!DOCTYPE html><html><head>
    <meta name="theme-color" content="#1e40af" />
    <style>:root { --primary-brand: #059669; --bg: #ffffff; --text: #333333; }</style>
  </head><body>
    <img class="site-logo" src="/assets/brand-logo.png" alt="Logo" />
    <h1>Trusted Cosmetic Dentistry in Chelsea</h1>
    <h2>Home</h2>
    <h2>Dental Implants</h2>
    <h3>Invisalign Aligners</h3>
    <p>Open Mon-Fri 8am-6pm for appointments.</p>
  </body></html>`;
  const dna = extractClientBrandDna(sampleSite, "https://chelseadental.co.uk/");
  assert.equal(dna.logoUrl, "https://chelseadental.co.uk/assets/brand-logo.png");
  assert.ok(dna.brandColors.includes("#1e40af"));
  assert.ok(dna.brandColors.includes("#059669"));
  assert.ok(!dna.brandColors.includes("#ffffff"));
  assert.ok(dna.detectedServices.includes("Dental Implants"));
  assert.ok(!dna.detectedServices.includes("Home"));
  assert.ok(dna.hoursHint?.includes("Mon-Fri"));
});

test("ensureInteractiveNicheCalculator injects localized calculator once and applyDesignCriticPatchToHtml upgrades safely", () => {
  const baseHtml = `<!DOCTYPE html><html><head><title>Test</title></head><body><h1>Old Title</h1><section id="contact"><form><textarea></textarea></form></section></body></html>`;
  const withCalc = ensureInteractiveNicheCalculator({
    html: baseHtml,
    businessName: "Chelsea Dental Clinic",
    category: "Dental Clinic",
    city: "London, UK",
    currencySymbol: "£",
    detectedServices: ["Dental Implants"],
  });
  assert.ok(withCalc.includes('id="lf-niche-calc"'));
  assert.ok(withCalc.includes("£"));
  assert.ok(withCalc.includes("Dental Implants"));
  // Idempotent on second run
  assert.equal(
    ensureInteractiveNicheCalculator({
      html: withCalc,
      businessName: "Chelsea Dental Clinic",
      category: "Dental Clinic",
      city: "London, UK",
      currencySymbol: "£",
    }),
    withCalc
  );

  const polished = applyDesignCriticPatchToHtml(withCalc, {
    critiqueNotes: ["Improved hero contrast"],
    upgradedHeroHeadline: "Award-Winning Dental Care in Chelsea",
    brandAccentHex: "#0f766e",
    extraTrustBarText: "Same-Day Emergency Appointments in London",
    customCss: "h1 { letter-spacing: -0.02em; }</style><script>alert(1)</script>",
  });
  assert.ok(polished.includes("Award-Winning Dental Care in Chelsea"));
  assert.ok(polished.includes("--lf-accent: #0f766e;"));
  assert.ok(polished.includes('id="lf-ai-trust-ribbon"'));
  assert.ok(!polished.includes("alert(1)"), "must sanitize script injection out of customCss");

  const noContactHtml = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><h1>Chelsea Dental Clinic</h1><p>${"Trusted dental care in London. ".repeat(140)}</p></body></html>`;
  const repaired = ensureContactFormSection({
    html: noContactHtml,
    businessName: "Chelsea Dental Clinic",
    category: "Dental Clinic",
    city: "London, UK",
    phone: "+44 20 7946 0123",
  });
  assert.equal(runDemoHtmlQa({ html: repaired, businessName: "Chelsea Dental Clinic" }).score, 100);
});

async function runAsyncTests() {
  await testAsync("readApiJson parses valid JSON and translates Vercel non-JSON error pages cleanly", async () => {
    const okRes = new Response(JSON.stringify({ success: true, count: 3 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    const parsedOk = await readApiJson<{ success: boolean; count: number }>(okRes);
    assert.equal(parsedOk.success, true);
    assert.equal(parsedOk.count, 3);

    const vercel500Res = new Response("An error occurred with this application.", { status: 500 });
    await assert.rejects(
      () => readApiJson(vercel500Res),
      /non-JSON response \(HTTP 500\).*An error occurred/
    );

    const timeout504Res = new Response("An error occurred while processing: FUNCTION_INVOCATION_TIMEOUT", {
      status: 504,
    });
    await assert.rejects(() => readApiJson(timeout504Res), /timed out on Vercel \(HTTP 504\)/);
  });

  console.log(`\nAll ${passed} verification tests passed!\n`);
}

void runAsyncTests();
