import { NextRequest, NextResponse } from "next/server";
import { recordEmailClick } from "@/lib/email-tracking";
import { resolvePublicOrigin } from "@/lib/oauth-mail";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 15;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const userAgent = req.headers.get("user-agent") ?? "";

  if (id && /^[a-f0-9]{12,48}$/i.test(id)) {
    const result = await recordEmailClick({
      trackingId: id,
      userAgent,
      appOrigin: resolvePublicOrigin(req),
    }).catch(() => ({
      targetUrl: null,
      clickCount: 0,
    }));

    if (result.targetUrl) {
      return NextResponse.redirect(result.targetUrl, {
        status: 302,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }
  }

  return NextResponse.json({ error: "Tracking link not found or expired." }, { status: 404 });
}
