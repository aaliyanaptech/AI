import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import {
  sendViaConnection,
  verifyMailConnection,
  type MailConnectionInput,
} from "@/lib/email-sender";
import {
  extractSignatureConfig,
  getEmailAccountById,
  markEmailAccountVerification,
} from "@/lib/mail-accounts";
import { emitActivityLog } from "@/lib/realtime";

export const runtime = "nodejs";
export const maxDuration = 60;

const testSchema = z.object({
  mode: z.enum(["verify", "send_test"]),
  accountId: z.string().optional(),
  testTo: z.string().email().optional(),
  // Optional inline form fields so user can verify/test BEFORE saving
  provider: z.string().optional(),
  displayName: z.string().optional(),
  email: z.string().optional(),
  replyTo: z.string().optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().int().optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().optional(),
  smtpPass: z.string().optional(),
  resendApiKey: z.string().optional(),
  sigFullName: z.string().optional(),
  sigTitle: z.string().optional(),
  sigCompany: z.string().optional(),
  sigPhone: z.string().optional(),
  sigWebsite: z.string().optional(),
  sigLinkedin: z.string().optional(),
  sigCustomNote: z.string().optional(),
  sigIncludeHtml: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  let accountIdForUpdate: string | undefined;
  try {
    const body = await req.json();
    const parsed = testSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid test request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    accountIdForUpdate = d.accountId;
    const stored = d.accountId ? await getEmailAccountById(d.accountId) : null;

    const targetHost = (d.smtpHost || stored?.smtpHost || "").trim();
    const targetPort = d.smtpPort || stored?.smtpPort || 465;
    // Security: NEVER send a stored smtpPass to a different caller-supplied host/port (prevents credential exfiltration)
    const hostMatchesStored =
      Boolean(stored) &&
      targetHost.toLowerCase() === (stored?.smtpHost ?? "").trim().toLowerCase() &&
      targetPort === (stored?.smtpPort ?? 465);

    const conn: MailConnectionInput = {
      provider: d.provider || stored?.provider || "custom_smtp",
      displayName: d.displayName || stored?.displayName || "LeadForge Digital",
      email: d.email || stored?.email || "",
      replyTo: d.replyTo ?? stored?.replyTo ?? "",
      smtpHost: targetHost,
      smtpPort: targetPort,
      smtpSecure: d.smtpSecure ?? stored?.smtpSecure ?? true,
      smtpUser: d.smtpUser || stored?.smtpUser || d.email || stored?.email || "",
      smtpPass:
        (d.smtpPass && d.smtpPass.trim()) ||
        (hostMatchesStored ? stored?.smtpPass || "" : ""),
      resendApiKey:
        (d.resendApiKey && d.resendApiKey.trim()) ||
        (stored?.provider === "resend" ? stored?.resendApiKey || "" : ""),
      signature:
        d.sigFullName !== undefined ||
        d.sigCompany !== undefined ||
        d.sigLinkedin !== undefined ||
        d.sigCustomNote !== undefined
          ? {
              fullName: d.sigFullName ?? "",
              title: d.sigTitle ?? "",
              company: d.sigCompany ?? "",
              phone: d.sigPhone ?? "",
              website: d.sigWebsite ?? "",
              linkedin: d.sigLinkedin ?? "",
              customNote: d.sigCustomNote ?? "",
              includeHtml: d.sigIncludeHtml ?? true,
            }
          : stored
            ? extractSignatureConfig(stored)
            : undefined,
    };

    if (d.mode === "verify") {
      const result = await verifyMailConnection(conn, stored);
      if (stored) {
        await markEmailAccountVerification({ id: stored.id, verified: true, error: null });
      }
      emitActivityLog({
        stage: null,
        level: "success",
        message: `Verified mailbox connection: ${conn.email} (${conn.provider}).`,
      });
      return NextResponse.json({ success: true, ...result });
    }

    const targetRecipient = d.testTo || conn.email;
    if (!targetRecipient) {
      return NextResponse.json(
        { error: "Enter a recipient email address to send a live test email." },
        { status: 400 }
      );
    }

    const sent = await sendViaConnection({
      conn,
      storedAccount: stored,
      to: targetRecipient,
      subject: `Live Connection Test — ${conn.displayName} (${conn.provider.toUpperCase()})`,
      text: `Hi there,\n\nThis is a live test email sent directly from your connected ${conn.provider.toUpperCase()} mailbox (${conn.email}) inside LeadForge AI.\n\nYour authentication and email signature below are working in real time!`,
    });

    if (stored) {
      await markEmailAccountVerification({ id: stored.id, verified: true, error: null });
    }

    emitActivityLog({
      stage: null,
      level: "success",
      message: `Sent live test email from ${conn.email} to ${targetRecipient} via ${sent.provider}.`,
    });

    return NextResponse.json({
      success: true,
      provider: sent.provider,
      messageId: sent.externalMessageId,
      message: `Live test email delivered to ${targetRecipient}! Check your inbox to preview your formatted signature.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Mailbox test failed";
    if (accountIdForUpdate) {
      await markEmailAccountVerification({
        id: accountIdForUpdate,
        verified: false,
        error: message,
      }).catch(() => {});
    }
    const status = err instanceof ConfigurationError ? err.statusCode : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
