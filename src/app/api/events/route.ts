import { NextRequest } from "next/server";
import { getRecentActivityLogs, subscribeRealtime } from "@/lib/realtime";
import type { RealtimeEventPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: RealtimeEventPayload) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream already closed
        }
      };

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
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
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
