import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ConfigurationError } from "@/lib/ai-builder";
import { buildOAuthAuthorizeUrl, isOAuthProviderKey } from "@/lib/oauth-mail";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const isPopup = req.nextUrl.searchParams.get("mode") === "popup";

  if (!isOAuthProviderKey(provider)) {
    return NextResponse.redirect(
      `${origin}/mail?oauth_error=${encodeURIComponent("Unsupported OAuth provider")}`
    );
  }

  try {
    const state = `${provider}_${crypto.randomBytes(18).toString("hex")}`;
    const authUrl = await buildOAuthAuthorizeUrl({ provider, origin, state });

    const res = NextResponse.redirect(authUrl);
    res.cookies.set("leadforge_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 10,
    });
    res.cookies.set("leadforge_oauth_mode", isPopup ? "popup" : "redirect", {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 10,
    });
    return res;
  } catch (err) {
    if (err instanceof ConfigurationError) {
      return NextResponse.redirect(`${origin}/mail?oauth_setup=${provider}`);
    }
    const msg = err instanceof Error ? err.message : "Could not start OAuth login";
    return NextResponse.redirect(`${origin}/mail?oauth_error=${encodeURIComponent(msg)}`);
  }
}
