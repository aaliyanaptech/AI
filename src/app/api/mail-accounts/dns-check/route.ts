import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkDomainDeliverability } from "@/lib/deliverability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  emailOrDomain: z.string().trim().min(3).max(200),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide an email or domain to check" }, { status: 400 });
    }
    const report = await checkDomainDeliverability(parsed.data.emailOrDomain);
    return NextResponse.json({ success: true, report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "DNS deliverability check failed" },
      { status: 500 }
    );
  }
}
