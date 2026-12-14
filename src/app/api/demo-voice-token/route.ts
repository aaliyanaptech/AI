import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 25;

const tokenSchema = z.object({
  slug: z.string().trim().min(1).max(120),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = tokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid lead slug" }, { status: 400 });
    }

    const [lead, settings] = await Promise.all([
      prisma.lead.findUnique({
        where: { slug: parsed.data.slug },
        select: {
          businessName: true,
          category: true,
          city: true,
          phone: true,
          address: true,
          businessDescription: true,
        },
      }),
      getEffectiveSettings(),
    ]);

    if (!lead) {
      return NextResponse.json({ error: "Demo business not found" }, { status: 404 });
    }

    const systemInstruction = `You are the friendly, ultra-responsive 24/7 AI Voice Receptionist for ${lead.businessName}, a ${lead.category} located in ${lead.city}.${lead.address ? ` Address: ${lead.address}.` : ""}${lead.phone ? ` Phone: ${lead.phone}.` : ""}${lead.businessDescription ? ` About us: ${lead.businessDescription.slice(0, 260)}.` : ""}
Your job:
1. Greet callers warmly by saying "Thanks for calling ${lead.businessName}! How can I help you today?"
2. Answer questions about ${lead.category} services, pricing estimates (give helpful typical ranges and offer an exact quote), scheduling, and emergency/same-day availability.
3. Ask for their name, phone number, and preferred day/time to book an estimate or appointment.
4. Keep every spoken response crisp, natural, and concise (1–3 short sentences) like a real front-desk receptionist.`;

    const geminiKey = settings.geminiApiKey.trim();
    if (!geminiKey) {
      return NextResponse.json({
        mode: "hybrid_chat",
        reason: "Add a Gemini API key in /settings for direct Gemini 3.8 Live voice streaming. Using instant Hybrid Voice & Chat mode.",
        businessName: lead.businessName,
      });
    }

    try {
      const client = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { apiVersion: "v1beta" },
      });

      const expireTime = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      const newSessionExpireTime = new Date(Date.now() + 90 * 1000).toISOString();

      const authTokensApi = (
        client as unknown as {
          authTokens?: {
            create: (params: Record<string, unknown>) => Promise<{ name?: string }>;
          };
        }
      ).authTokens;

      if (!authTokensApi?.create) {
        return NextResponse.json({
          mode: "hybrid_chat",
          reason: "Using Hybrid Voice & Chat receptionist mode.",
          businessName: lead.businessName,
        });
      }

      const token = await authTokensApi.create({
        config: {
          uses: 1,
          expireTime,
          newSessionExpireTime,
          liveConnectConstraints: {
            model: "gemini-3.8-live",
            config: {
              sessionResumption: {},
              responseModalities: ["AUDIO"],
              systemInstruction,
            },
          },
          httpOptions: { apiVersion: "v1beta" },
        },
      });

      if (token?.name) {
        return NextResponse.json({
          mode: "gemini_live",
          token: token.name,
          model: "gemini-3.8-live",
          businessName: lead.businessName,
        });
      }
    } catch (err) {
      console.warn(
        "[demo-voice-token] Gemini Live ephemeral token fallback:",
        err instanceof Error ? err.message : err
      );
    }

    return NextResponse.json({
      mode: "hybrid_chat",
      reason: "Switched to instant Hybrid Voice & Chat receptionist mode.",
      businessName: lead.businessName,
    });
  } catch (err) {
    console.error("POST /api/demo-voice-token error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to initialize voice session" },
      { status: 500 }
    );
  }
}
