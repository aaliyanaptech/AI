import { ConfigurationError } from "./ai-builder";
import { injectClaimBannerIntoHtml } from "./demo-banner";
import type { EffectiveSettings } from "./settings";

export interface DeployResult {
  demoUrl: string;
  vercelDeploymentId: string;
  vercelStatus: "READY" | "BUILDING";
}

export async function deployHtmlToVercel(params: {
  slug: string;
  businessName: string;
  html: string;
  settings: EffectiveSettings;
  appOrigin?: string;
  offerType?: string | null;
}): Promise<DeployResult> {
  const { slug, businessName, html, settings, appOrigin, offerType } = params;

  if (!settings.vercelToken) {
    throw new ConfigurationError(
      "VERCEL_TOKEN is not configured. Add your Vercel Personal Access Token in /settings to deploy live demo websites."
    );
  }

  const finalHtml =
    appOrigin && appOrigin.startsWith("http")
      ? injectClaimBannerIntoHtml({
          html,
          slug,
          businessName,
          agencyName: settings.agencyName,
          bookingLink: settings.calendarBookingLink,
          appOrigin,
          offerType,
        })
      : html;

  const safeProjectName =
    `demo-${slug}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 58)
      .replace(/^-+|-+$/g, "") || `demo-site-${Date.now()}`;

  const endpoint = new URL("https://api.vercel.com/v13/deployments");
  endpoint.searchParams.set("skipAutoDetectionConfirmation", "1");

  const body: Record<string, unknown> = {
    name: safeProjectName,
    target: "production",
    files: [
      {
        file: "index.html",
        data: finalHtml,
      },
    ],
    projectSettings: {
      framework: null,
      buildCommand: null,
      outputDirectory: ".",
    },
  };

  const cleanProjectId = (settings.vercelProjectId ?? "").trim();
  const hostVercelProjectId = (process.env.VERCEL_PROJECT_ID ?? "").trim();
  // Never deploy client demos into the host LeadForge AI app's own Vercel project,
  // and only pass valid lowercase project slugs to /v13/deployments.
  if (
    cleanProjectId &&
    cleanProjectId !== hostVercelProjectId &&
    !cleanProjectId.startsWith("prj_") &&
    /^[a-z0-9._-]{1,100}$/.test(cleanProjectId) &&
    !cleanProjectId.includes("---")
  ) {
    body.project = cleanProjectId;
  }

  const res = await fetch(endpoint.toString(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.vercelToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });

  const data = (await res.json()) as {
    id?: string;
    url?: string;
    alias?: string[];
    readyState?: string;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(data.error?.message ?? `Vercel Deployments API returned HTTP ${res.status}`);
  }

  const deployedHost = data.alias?.[0] ?? data.url;
  if (!deployedHost) {
    throw new Error("Vercel API did not return a deployment URL.");
  }

  const demoUrl = deployedHost.startsWith("http") ? deployedHost : `https://${deployedHost}`;

  return {
    demoUrl,
    vercelDeploymentId: data.id ?? `dpl_${Date.now()}`,
    vercelStatus: data.readyState === "BUILDING" ? "BUILDING" : "READY",
  };
}
