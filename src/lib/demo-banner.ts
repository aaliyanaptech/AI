import { normalizeOfferTrack, OFFER_PROFILES } from "./offer-country";
import { injectBeforeLastTag, safeJsonForScript } from "./security";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(raw?: string | null): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (u.protocol === "http:" || u.protocol === "https:") {
      return u.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Injects a sleek, self-contained floating conversion bar ("Claim This Website" + "Book Call")
 * into generated client demo HTML pages before Vercel deployment or live /preview serving.
 * Idempotent: skips injection if the bar is already present.
 */
export function injectClaimBannerIntoHtml(params: {
  html: string;
  slug: string;
  businessName: string;
  agencyName: string;
  bookingLink?: string | null;
  appOrigin: string;
  offerType?: string | null;
  enableVoiceAgent?: boolean;
}): string {
  const {
    html,
    slug,
    businessName,
    agencyName,
    bookingLink,
    appOrigin,
    offerType,
    enableVoiceAgent = true,
  } = params;
  if (!html || html.includes('id="leadforge-claim-bar"')) {
    return html;
  }

  const offer = OFFER_PROFILES[normalizeOfferTrack(offerType)];
  const originClean = appOrigin.replace(/\/$/, "");
  const claimEndpoint = `${originClean}/api/demo-claim`;
  const visitEndpoint = `${originClean}/api/demo-visit`;
  const proposalPageUrl = `${originClean}/proposal/${encodeURIComponent(slug)}`;
  const voicePageUrl = `${originClean}/voice/${encodeURIComponent(slug)}`;
  const validBooking = safeHref(bookingLink);

  const escBusiness = escapeHtml(businessName);
  const escAgency = escapeHtml(agencyName || "LeadForge Digital");
  const escPrefix = escapeHtml(offer.claimHeadlinePrefix);
  const escCtaLabel = escapeHtml(offer.claimCtaLabel);
  const escSubCopy =
    offer.id === "erp_system"
      ? `Crafted by ${escAgency} · Want this ERP tailored to your SKUs &amp; billing?`
      : offer.id === "ai_automation"
        ? `Crafted by ${escAgency} · Want this 24/7 AI Agent live on your site &amp; phone?`
        : offer.id === "client_portal"
          ? `Crafted by ${escAgency} · Want this branded portal live for your clients?`
          : `Crafted by ${escAgency} · Want this live on your domain in 48 hours?`;
  const escSlugJson = safeJsonForScript(slug);
  const escVisitEndpointJson = safeJsonForScript(visitEndpoint);
  const escEndpointJson = safeJsonForScript(claimEndpoint);
  const escBusinessJson = safeJsonForScript(businessName);

  const modalHeading =
    offer.id === "erp_system"
      ? `Book ${escBusiness}'s ERP Walkthrough`
      : offer.id === "ai_automation"
        ? `Launch ${escBusiness}'s 24/7 AI Agent`
        : offer.id === "client_portal"
          ? `Claim ${escBusiness}'s Client Portal`
          : `Claim ${escBusiness}'s New Website`;
  const modalSubmitLabel =
    offer.id === "erp_system"
      ? "Request Custom ERP Walkthrough"
      : offer.id === "ai_automation"
        ? "Request AI Agent Setup"
        : offer.id === "client_portal"
          ? "Request Portal Launch"
          : "Send Request &amp; Launch in 48h";

  const snippet = `
<!-- LeadForge Claim Conversion Bar -->
<style>
  #leadforge-claim-bar{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:999999;width:calc(100% - 24px);max-width:860px;background:rgba(14,14,20,0.94);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(249,115,22,0.42);border-radius:16px;padding:12px 16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 18px 45px rgba(0,0,0,0.55);font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#f4f4f5;box-sizing:border-box}
  #leadforge-claim-bar *{box-sizing:border-box}
  #leadforge-claim-bar .lf-copy{font-size:13px;line-height:1.4;flex:1 1 260px}
  #leadforge-claim-bar .lf-copy strong{color:#fff}
  #leadforge-claim-bar .lf-sub{display:block;font-size:11px;color:#a1a1aa;margin-top:2px}
  #leadforge-claim-bar .lf-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #leadforge-claim-bar .lf-btn-primary{background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;border:0;border-radius:10px;padding:9px 15px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 4px 16px rgba(249,115,22,0.35)}
  #leadforge-claim-bar .lf-btn-secondary{background:rgba(16,185,129,0.14);color:#34d399;border:1px solid rgba(16,185,129,0.4);border-radius:10px;padding:8px 13px;font-size:12px;font-weight:600;text-decoration:none;white-space:nowrap}
  #leadforge-claim-bar .lf-btn-voice{background:rgba(139,92,246,0.18);color:#c4b5fd;border:1px solid rgba(139,92,246,0.45);border-radius:10px;padding:8px 12px;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap}
  #leadforge-claim-bar .lf-btn-voice:hover{background:rgba(139,92,246,0.3);color:#fff}
  #leadforge-claim-bar .lf-close{background:transparent;border:0;color:#71717a;font-size:18px;line-height:1;cursor:pointer;padding:4px 6px}
  #leadforge-claim-bar .lf-close:hover{color:#fff}
  #leadforge-claim-modal{display:none;position:fixed;inset:0;z-index:1000000;background:rgba(0,0,0,0.72);backdrop-filter:blur(6px);align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif}
  #leadforge-claim-modal.open{display:flex}
  #leadforge-claim-card{width:100%;max-width:430px;background:#14141b;border:1px solid rgba(255,255,255,0.12);border-radius:18px;padding:22px;color:#f4f4f5;box-shadow:0 24px 60px rgba(0,0,0,0.65)}
  #leadforge-claim-card h3{margin:0 0 6px;font-size:17px;font-weight:800;color:#fff}
  #leadforge-claim-card p{margin:0 0 14px;font-size:12px;color:#a1a1aa;line-height:1.5}
  #leadforge-claim-card label{display:block;font-size:11px;font-weight:600;color:#d4d4d8;margin-bottom:4px}
  #leadforge-claim-card input,#leadforge-claim-card textarea{width:100%;background:#0b0b0f;border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:9px 11px;color:#fff;font-size:12px;margin-bottom:10px;font-family:inherit}
  #leadforge-claim-card .lf-modal-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
  #leadforge-claim-card .lf-cancel{background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#d4d4d8;border-radius:10px;padding:9px 14px;font-size:12px;font-weight:600;cursor:pointer}
  #leadforge-claim-card .lf-submit{background:linear-gradient(135deg,#10b981,#059669);border:0;color:#052e16;border-radius:10px;padding:9px 16px;font-size:12px;font-weight:800;cursor:pointer;flex:1}
</style>
<div id="leadforge-claim-bar">
  <div class="lf-copy">
    <strong>${escPrefix} ${escBusiness}</strong>
    <span class="lf-sub">${escSubCopy}</span>
  </div>
  <div class="lf-actions">
    ${enableVoiceAgent ? `<a href="${escapeHtml(voicePageUrl)}" target="_blank" rel="noopener noreferrer" class="lf-btn-voice">🎙️ AI Receptionist</a>` : ""}
    <button type="button" class="lf-btn-primary" id="lf-open-claim">${escCtaLabel}</button>
    ${validBooking ? `<a href="${escapeHtml(validBooking)}" target="_blank" rel="noopener noreferrer" class="lf-btn-secondary">Book 10-Min Call</a>` : `<a href="${escapeHtml(proposalPageUrl)}" target="_blank" rel="noopener noreferrer" class="lf-btn-secondary">View Packages</a>`}
    <button type="button" class="lf-close" id="lf-close-bar" aria-label="Dismiss preview bar">&times;</button>
  </div>
</div>
<div id="leadforge-claim-modal" role="dialog" aria-modal="true" aria-labelledby="lf-claim-title">
  <div id="leadforge-claim-card">
    <h3 id="lf-claim-title">${modalHeading}</h3>
    <p>Confirm who we should reach out to and any copy, logo, workflow, or domain tweaks you want included.</p>
    <form id="lf-claim-form">
      <label for="lf-name">Your Name *</label>
      <input id="lf-name" type="text" required placeholder="e.g. John Smith" />
      <label for="lf-phone">Best Phone or Email *</label>
      <input id="lf-phone" type="text" required placeholder="(555) 123-4567 or you@company.com" />
      <label for="lf-note">Tweaks or Questions (Optional)</label>
      <textarea id="lf-note" rows="3" placeholder="Use our existing domain, custom features, timeline, etc."></textarea>
      <div class="lf-modal-row">
        <button type="button" class="lf-cancel" id="lf-cancel-claim">Cancel</button>
        <button type="submit" class="lf-submit" id="lf-submit-btn">${modalSubmitLabel}</button>
      </div>
      <div id="lf-claim-status" style="margin-top:10px;font-size:12px;color:#34d399;display:none;"></div>
    </form>
  </div>
</div>
<script>
(function(){
  var bar = document.getElementById("leadforge-claim-bar");
  var modal = document.getElementById("leadforge-claim-modal");
  var openBtn = document.getElementById("lf-open-claim");
  var closeBtn = document.getElementById("lf-close-bar");
  var cancelBtn = document.getElementById("lf-cancel-claim");
  var form = document.getElementById("lf-claim-form");
  var statusEl = document.getElementById("lf-claim-status");
  var submitBtn = document.getElementById("lf-submit-btn");
  if (!bar || !modal || !form) return;
  closeBtn && closeBtn.addEventListener("click", function(){ bar.style.display = "none"; });
  openBtn && openBtn.addEventListener("click", function(){ modal.classList.add("open"); });
  cancelBtn && cancelBtn.addEventListener("click", function(){ modal.classList.remove("open"); });
  modal.addEventListener("click", function(e){ if (e.target === modal) modal.classList.remove("open"); });
  form.addEventListener("submit", function(e){
    e.preventDefault();
    var nameVal = ((document.getElementById("lf-name") || {}).value || "").trim();
    var phoneVal = ((document.getElementById("lf-phone") || {}).value || "").trim();
    if (!nameVal || !phoneVal) {
      if (statusEl) {
        statusEl.style.display = "block";
        statusEl.style.color = "#f87171";
        statusEl.textContent = "Please enter your name and best phone or email.";
      }
      return;
    }
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending..."; }
    fetch(${escEndpointJson}, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: ${escSlugJson},
        contactName: nameVal,
        phone: phoneVal,
        note: ((document.getElementById("lf-note") || {}).value || "").trim() || ("Claimed live demo for " + ${escBusinessJson}),
        source: "demo_bar"
      })
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(data){
        if (!r.ok || data.error) {
          throw new Error(data.error || ("HTTP " + r.status));
        }
        return data;
      });
    }).then(function(){
      if (statusEl) {
        statusEl.style.display = "block";
        statusEl.style.color = "#34d399";
        statusEl.textContent = "Received! Our team just got your request and will reach out shortly.";
      }
      if (submitBtn) submitBtn.textContent = "Request Sent!";
      setTimeout(function(){ modal.classList.remove("open"); }, 1800);
    }).catch(function(err){
      if (statusEl) {
        statusEl.style.display = "block";
        statusEl.style.color = "#f87171";
        statusEl.textContent = (err && err.message ? err.message + " — " : "") + "Could not send automatically — please reply to our email directly.";
      }
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Retry"; }
    });
  });

  /* Real human demo visit beacon (skips dashboard iframes, agency ?preview=1 tabs, bots, localhost) */
  try {
    var isTopWindow = window.self === window.top;
    var isAutomated = Boolean(navigator.webdriver);
    var host = (window.location.hostname || "").toLowerCase();
    var isLocalHost = host === "localhost" || host === "127.0.0.1";
    var qs = new URLSearchParams(window.location.search || "");
    var isAgencyPreview = qs.get("preview") === "1" || qs.get("notrack") === "1" || qs.get("tk") === "1";
    var visitKey = "lf_demo_seen_" + ${escSlugJson};
    if (isTopWindow && !isAutomated && !isLocalHost && !isAgencyPreview && !sessionStorage.getItem(visitKey)) {
      sessionStorage.setItem(visitKey, "1");
      fetch(${escVisitEndpointJson}, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: ${escSlugJson} }),
        keepalive: true
      }).catch(function(){});
    }
  } catch(e) {}
})();
</script>
`;

  return injectBeforeLastTag(html, "</body>", snippet);
}
