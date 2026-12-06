import { NextRequest, NextResponse } from "next/server";
import { recordEmailOpen, TRANSPARENT_1X1_GIF } from "@/lib/email-tracking";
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
    await recordEmailOpen({
      trackingId: id,
      userAgent,
      appOrigin: resolvePublicOrigin(req),
    }).catch(() => {});
  }

  return new NextResponse(TRANSPARENT_1X1_GIF, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(TRANSPARENT_1X1_GIF.length),
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
