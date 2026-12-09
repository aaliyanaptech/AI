import { ConfigurationError } from "./ai-builder";
import { injectClaimBannerIntoHtml } from "./demo-banner";
import type { EffectiveSettings } from "./settings";

export interface DeployResult {
  demoUrl: string;
  vercelDeploymentId: string;
  vercelStatus: "READY" | "BUILDING";
  hostingMode: "built_in" | "vercel_api";
  fallbackNote?: string;
}

export interface VercelProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface VercelProjectScanResult {
  totalProjects: number;
  demoProjects: VercelProjectSummary[];
  protectedProjectsCount: number;
}

export function normalizePublicOrigin(raw?: string | null): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]"
    ) {
      return null;
    }
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function resolvePublicDemoOrigin(
  settings: EffectiveSettings,
  appOrigin?: string
): string | null {
  const candidates = [
    settings.demoCustomBaseUrl,
    appOrigin,
    process.env.DEMO_BASE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ];
  for (const candidate of candidates) {
    const valid = normalizePublicOrigin(candidate);
    if (valid) return valid;
  }
  return null;
}

function buildBuiltInEdgeResult(
  publicOrigin: string,
  slug: string,
  fallbackNote?: string
): DeployResult {
  return {
    demoUrl: `${publicOrigin}/demo/${encodeURIComponent(slug)}`,
    vercelDeploymentId: `edge_${slug.slice(0, 32)}_${Date.now().toString(36)}`,
    vercelStatus: "READY",
    hostingMode: "built_in",
    ...(fallbackNote ? { fallbackNote } : {}),
  };
}

function isVercelLimitError(status: number, message: string): boolean {
  if (status === 402 || status === 429) return true;
  return /200 project|hobby limit|too many projects|project limit|api-deployments-free-per-day|rate limit|limit reached/i.test(
    message
  );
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
  const publicDemoOrigin = resolvePublicDemoOrigin(settings, appOrigin);
  const preferBuiltIn = settings.demoHostingMode !== "vercel_api";

  // Default Zero-Limit Path: Unlimited Built-In Edge Hosting (/demo/[slug])
  // Creates 0 Vercel projects, uses 0 daily Vercel deploy quota, and publishes instantly.
  if (preferBuiltIn && publicDemoOrigin) {
    return buildBuiltInEdgeResult(publicDemoOrigin, slug);
  }

  // If on pure localhost without a public Demo Hosting URL and without a Vercel token, explain clearly.
  if (!settings.vercelToken) {
    throw new ConfigurationError(
      preferBuiltIn
        ? "Cannot publish a public live demo URL from localhost. Open your live Cloud URL, enter your public Demo Hosting Base URL in /settings (e.g. https://your-app.vercel.app) for unlimited demos, or add a VERCEL_TOKEN."
        : "VERCEL_TOKEN is not configured. Switch to Unlimited Built-In Edge Hosting in /settings (recommended, zero project limit) or add a Vercel Personal Access Token."
    );
  }

  // Use publicDemoOrigin (NEVER http://localhost:3000!) so live Vercel demos always have reachable Claim/Visit/Proposal URLs
  const safeBannerOrigin = publicDemoOrigin || normalizePublicOrigin(appOrigin);
  const finalHtml =
    safeBannerOrigin && safeBannerOrigin.startsWith("http")
      ? injectClaimBannerIntoHtml({
          html,
          slug,
          businessName,
          agencyName: settings.agencyName,
          bookingLink: settings.calendarBookingLink,
          appOrigin: safeBannerOrigin,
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
  // Never deploy client demos into the host LeadForge AI app's own Vercel project.
  if (
    cleanProjectId &&
    cleanProjectId !== hostVercelProjectId &&
    (/^[a-z0-9._-]{1,100}$/.test(cleanProjectId) || /^prj_[A-Za-z0-9_-]{8,100}$/.test(cleanProjectId)) &&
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

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    alias?: string[];
    readyState?: string;
    error?: { message?: string };
  };

  if (!res.ok) {
    const rawMsg = data.error?.message ?? `Vercel Deployments API returned HTTP ${res.status}`;

    // Automatic failover when Vercel Hobby hits the 200-project cap or 100/day deploy cap!
    if (isVercelLimitError(res.status, rawMsg)) {
      if (publicDemoOrigin) {
        return buildBuiltInEdgeResult(
          publicDemoOrigin,
          slug,
          "Vercel Hobby limit reached — auto-published via Unlimited Built-In Edge Hosting (/demo)."
        );
      }
      throw new Error(
        `${rawMsg} — Fix permanently: open /settings -> Section 3, set your public Demo Hosting Base URL (e.g. your live Vercel Cloud app URL) for unlimited zero-limit hosting, or use the 1-Click Vercel Demo Project Cleaner.`
      );
    }

    throw new Error(rawMsg);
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
    hostingMode: "vercel_api",
  };
}

interface RawVercelProject {
  id?: string;
  name?: string;
  createdAt?: number;
  updatedAt?: number;
  link?: unknown;
}

export async function listVercelDemoProjects(
  vercelToken: string
): Promise<VercelProjectScanResult> {
  const token = vercelToken.trim();
  if (!token) {
    throw new ConfigurationError(
      "VERCEL_TOKEN is required to scan or clean up old Vercel demo projects."
    );
  }

  const hostProjectId = (process.env.VERCEL_PROJECT_ID ?? "").trim();
  const allProjects: RawVercelProject[] = [];
  let until: number | null = null;

  // Paginate up to 5 pages (500 projects max) to cover Hobby & Pro accounts completely.
  for (let page = 0; page < 5; page++) {
    const url = new URL("https://api.vercel.com/v9/projects");
    url.searchParams.set("limit", "100");
    if (until !== null) {
      url.searchParams.set("until", String(until));
    }

    const res = await fetch(url.toString(), {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      projects?: RawVercelProject[];
      pagination?: { next?: number | null };
      error?: { message?: string };
    };

    if (!res.ok) {
      throw new Error(data.error?.message ?? `Vercel Projects API returned HTTP ${res.status}`);
    }

    const batch = Array.isArray(data.projects) ? data.projects : [];
    allProjects.push(...batch);

    const nextCursor = data.pagination?.next ?? null;
    if (!nextCursor || batch.length === 0) break;
    until = nextCursor;
  }

  // Deduplicate by project ID in case pagination overlaps
  const byId = new Map<string, RawVercelProject>();
  for (const p of allProjects) {
    if (p.id && !byId.has(p.id)) {
      byId.set(p.id, p);
    }
  }

  const uniqueProjects = Array.from(byId.values());
  const demoProjects: VercelProjectSummary[] = [];

  for (const p of uniqueProjects) {
    const id = (p.id ?? "").trim();
    const name = (p.name ?? "").trim();
    if (!id || !name) continue;
    // Strict safety guardrails:
    // 1. NEVER touch the host LeadForge app project
    // 2. ONLY match LeadForge-created `demo-*` projects
    // 3. NEVER touch any project connected to a Git repository (`p.link`)
    if (hostProjectId && (id === hostProjectId || name === hostProjectId)) continue;
    if (!name.startsWith("demo-")) continue;
    if (p.link) continue;

    demoProjects.push({
      id,
      name,
      createdAt: Number(p.createdAt) || 0,
      updatedAt: Number(p.updatedAt) || Number(p.createdAt) || 0,
    });
  }

  // Oldest first so cleanup always removes the oldest demos first
  demoProjects.sort((a, b) => a.createdAt - b.createdAt);

  return {
    totalProjects: uniqueProjects.length,
    demoProjects,
    protectedProjectsCount: Math.max(0, uniqueProjects.length - demoProjects.length),
  };
}

export async function deleteVercelDemoProjects(params: {
  vercelToken: string;
  maxDelete?: number;
  olderThanDays?: number;
}): Promise<{
  deletedProjects: VercelProjectSummary[];
  failedCount: number;
  remainingDemoProjects: number;
  remainingTotalProjects: number;
}> {
  const token = params.vercelToken.trim();
  const maxDelete = Math.min(50, Math.max(1, Math.round(params.maxDelete ?? 25)));
  const olderThanDays = Math.max(0, Number(params.olderThanDays ?? 0));
  const cutoffMs = olderThanDays > 0 ? Date.now() - olderThanDays * 24 * 60 * 60 * 1000 : null;

  const scan = await listVercelDemoProjects(token);
  const eligible =
    cutoffMs !== null
      ? scan.demoProjects.filter((p) => p.createdAt > 0 && p.createdAt <= cutoffMs)
      : scan.demoProjects;

  const targets = eligible.slice(0, maxDelete);
  const deletedProjects: VercelProjectSummary[] = [];
  let failedCount = 0;

  // Delete in small parallel batches of 5 so up to 50 deletions finish quickly inside serverless timeout
  for (let i = 0; i < targets.length; i += 5) {
    const chunk = targets.slice(i, i + 5);
    const results = await Promise.all(
      chunk.map(async (proj) => {
        try {
          const res = await fetch(
            `https://api.vercel.com/v9/projects/${encodeURIComponent(proj.id)}`,
            {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
              signal: AbortSignal.timeout(15000),
            }
          );
          if (res.ok || res.status === 204 || res.status === 404) {
            return { ok: true as const, proj };
          }
          return { ok: false as const, proj };
        } catch {
          return { ok: false as const, proj };
        }
      })
    );

    for (const r of results) {
      if (r.ok) deletedProjects.push(r.proj);
      else failedCount++;
    }
  }

  return {
    deletedProjects,
    failedCount,
    remainingDemoProjects: Math.max(0, scan.demoProjects.length - deletedProjects.length),
    remainingTotalProjects: Math.max(0, scan.totalProjects - deletedProjects.length),
  };
}
