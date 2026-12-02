import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getOAuthRedirectUri,
  listAllOAuthConfigs,
  saveOAuthProviderCredentials,
} from "@/lib/oauth-mail";

export const dynamic = "force-dynamic";

const saveOAuthSchema = z.object({
  provider: z.enum(["google", "microsoft", "yahoo"]),
  clientId: z.string().trim().min(4, "Client ID is required"),
  clientSecret: z.string().trim().optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const configs = await listAllOAuthConfigs();
    return NextResponse.json({
      configs: configs.map((c) => ({
        ...c,
        redirectUri: getOAuthRedirectUri(origin, c.provider),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load OAuth settings" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = saveOAuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid OAuth Client ID and Client Secret", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = await saveOAuthProviderCredentials(parsed.data);
    if (!saved.configured) {
      return NextResponse.json(
        { error: "Both Client ID and Client Secret are required for OAuth sign-in." },
        { status: 400 }
      );
    }

    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const configs = await listAllOAuthConfigs();
    return NextResponse.json({
      success: true,
      configs: configs.map((c) => ({
        ...c,
        redirectUri: getOAuthRedirectUri(origin, c.provider),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save OAuth credentials" },
      { status: 500 }
    );
  }
}
