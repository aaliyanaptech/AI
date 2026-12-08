import { NextRequest } from "next/server";
import { renderDemoHtmlResponse } from "@/lib/demo-render";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  return renderDemoHtmlResponse(req, slug, { cacheOnEdge: false });
}
