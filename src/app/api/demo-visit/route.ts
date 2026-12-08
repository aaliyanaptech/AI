import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordDirectDemoVisitBySlug } from "@/lib/email-tracking";
import { resolvePublicOrigin } from "@/lib/oauth-mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const visitSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400, headers: corsHeaders() });
    }

    const userAgent = req.headers.get("user-agent") || "";
    const result = await recordDirectDemoVisitBySlug({
      slug: parsed.data.slug,
      userAgent,
      appOrigin: resolvePublicOrigin(req),
    });

    return NextResponse.json({ ok: true, ...result }, { headers: corsHeaders() });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500, headers: corsHeaders() });
  }
}
