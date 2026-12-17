import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const cleanSlug = decodeURIComponent(slug || "").trim();
    if (!cleanSlug) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const slot = req.nextUrl.searchParams.get("slot") === "secondary" ? "secondary" : "hero";
    const lead = await prisma.lead.findUnique({
      where: { slug: cleanSlug },
      select: { heroImageBase64: true, secondaryImageBase64: true },
    });

    const b64 = slot === "secondary" ? lead?.secondaryImageBase64 : lead?.heroImageBase64;
    if (!b64) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const raw = b64.replace(/^data:image\/[a-z+]+;base64,/i, "");
    const buffer = Buffer.from(raw, "base64");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/demo-image/[slug] error:", err);
    return new NextResponse("Error loading image", { status: 500 });
  }
}
