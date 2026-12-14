import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const cleanSlug = decodeURIComponent(slug || "").trim();
    if (!cleanSlug) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const lead = await prisma.lead.findUnique({
      where: { slug: cleanSlug },
      select: { pitchAudioBase64: true },
    });

    if (!lead?.pitchAudioBase64) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const raw = lead.pitchAudioBase64.replace(/^data:audio\/[a-z0-9+.-]+;base64,/i, "");
    const buffer = Buffer.from(raw, "base64");

    // Detect WAV vs MP3/OGG magic bytes so audio plays reliably in all browsers
    const isWav = buffer.length > 4 && buffer.subarray(0, 4).toString("ascii") === "RIFF";
    const isMp3 =
      buffer.length > 3 &&
      (buffer.subarray(0, 3).toString("ascii") === "ID3" || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0));
    const contentType = isWav ? "audio/wav" : isMp3 ? "audio/mpeg" : "audio/wav";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/pitch-audio/[slug] error:", err);
    return new NextResponse("Error loading pitch audio", { status: 500 });
  }
}
