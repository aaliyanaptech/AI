import { NextRequest, NextResponse } from "next/server";
import { injectClaimBannerIntoHtml } from "@/lib/demo-banner";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";

export async function renderDemoHtmlResponse(
  req: NextRequest,
  slug: string,
  options: { cacheOnEdge?: boolean } = {}
): Promise<NextResponse> {
  try {
    const cleanSlug = decodeURIComponent(slug || "").trim();
    const lead = cleanSlug
      ? await prisma.lead.findUnique({ where: { slug: cleanSlug } })
      : null;

    if (!lead || !lead.generatedHtml) {
      return new NextResponse(
        `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><meta name="robots" content="noindex,nofollow" /><title>Preview Not Ready</title></head>
<body style="background:#0B0B0F;color:#E4E4E7;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;">
  <div style="text-align:center;max-width:440px;padding:32px;background:#14141B;border:1px solid rgba(255,255,255,0.08);border-radius:16px;">
    <h1 style="font-size:20px;margin:0 0 8px;">Demo Preview Not Built Yet</h1>
    <p style="font-size:14px;color:#A1A1AA;margin:0 0 18px;">This custom interactive preview is either still being prepared or has expired.</p>
    <a href="/" style="display:inline-block;padding:10px 18px;background:#F97316;color:#fff;border-radius:10px;text-decoration:none;font-weight:600;font-size:13px;">Return to Dashboard</a>
  </div>
</body>
</html>`,
        {
          status: 404,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "X-Robots-Tag": "noindex, nofollow",
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const settings = await getEffectiveSettings();
    const enhancedHtml = injectClaimBannerIntoHtml({
      html: lead.generatedHtml,
      slug: lead.slug,
      businessName: lead.businessName,
      agencyName: settings.agencyName,
      bookingLink: settings.calendarBookingLink,
      appOrigin: resolvePublicOrigin(req),
      offerType: lead.offerType,
      enableVoiceAgent: settings.enableDemoVoiceAgent,
    });

    const bypassCache =
      req.nextUrl.searchParams.get("fresh") === "1" ||
      req.nextUrl.searchParams.get("nocache") === "1";

    const cacheControl =
      options.cacheOnEdge && !bypassCache
        ? "public, s-maxage=10, stale-while-revalidate=60"
        : "no-store";

    return new NextResponse(enhancedHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": cacheControl,
        "X-Robots-Tag": "noindex, nofollow",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (err) {
    console.error("renderDemoHtmlResponse error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
