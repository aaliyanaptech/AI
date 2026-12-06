import { NextRequest } from "next/server";
import { getRecentActivityLogs, subscribeRealtime } from "@/lib/realtime";
import type { RealtimeEventPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();
  const isVercel = process.env.VERCEL === "1";

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (payload: RealtimeEventPayload) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream already closed
        }
      };

      if (isVercel) {
        try {
          controller.enqueue(encoder.encode("retry: 15000\n\n"));
        } catch {
          // Ignore
        }
      }

      // Initial handshake with recent live activity logs
      send({
        type: "connected",
        recentLogs: getRecentActivityLogs(),
        timestamp: new Date().toISOString(),
      });

      const unsubscribe = subscribeRealtime((event) => {
        send(event);
      });

      // Keepalive heartbeat so proxies/browsers keep SSE open
      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      let autoCloseTimer: ReturnType<typeof setTimeout> | null = null;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        if (autoCloseTimer) clearTimeout(autoCloseTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      // On Vercel Serverless, close cleanly before the 60s function limit so no 504 timeout is logged
      if (isVercel) {
        autoCloseTimer = setTimeout(cleanup, 45000);
      }

      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
