import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runLiveTextGeneration } from "@/lib/ai-builder";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const chatSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(800),
      })
    )
    .min(1)
    .max(20),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid chat message" }, { status: 400 });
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

    const transcript = parsed.data.messages
      .slice(-8)
      .map((m) => `${m.role === "user" ? "Caller" : "Receptionist"}: ${m.text}`)
      .join("\n");

    const systemPrompt = `You are the friendly, realistic 24/7 AI Receptionist for ${lead.businessName}, a ${lead.category} in ${lead.city}.${lead.address ? ` Location: ${lead.address}.` : ""}${lead.phone ? ` Phone: ${lead.phone}.` : ""}${lead.businessDescription ? ` Overview: ${lead.businessDescription.slice(0, 260)}.` : ""}
Respond naturally in 1 to 3 short spoken-style sentences. Be warm, helpful, ask a clarifying question or offer to lock in their name, phone number, and preferred appointment window. Never use markdown bullets or asterisks.`;

    try {
      const { text: reply } = await runLiveTextGeneration({
        systemInstruction: systemPrompt,
        prompt: `Conversation so far:\n${transcript}\n\nWrite the Receptionist's next concise spoken reply:`,
        settings,
        maxTokens: 180,
      });
      return NextResponse.json({
        reply: reply.replace(/^Receptionist:\s*/i, "").trim(),
      });
    } catch {
      const lastUser = parsed.data.messages[parsed.data.messages.length - 1]?.text.toLowerCase() ?? "";
      const fallback = /price|cost|quote|estimate|how much/.test(lastUser)
        ? `We offer free, transparent estimates for all ${lead.category.toLowerCase()} jobs in ${lead.city}. What's your name and best phone number so our team can send your exact quote today?`
        : /book|schedule|appointment|tomorrow|today|time/.test(lastUser)
          ? `We have openings this week at ${lead.businessName}! What day and time works best for you, and what's the best phone number to confirm your appointment?`
          : `Thanks for reaching out to ${lead.businessName} in ${lead.city}! I can help you get a quick estimate or book a visit — what kind of ${lead.category.toLowerCase()} service are you looking for today?`;
      return NextResponse.json({ reply: fallback });
    }
  } catch (err) {
    console.error("POST /api/demo-voice-chat error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Receptionist chat error" },
      { status: 500 }
    );
  }
}
