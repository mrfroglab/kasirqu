import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getOrCreateDefaultSession,
  getSessionStatus,
  subscribe,
  validateSession,
} from "@/lib/scanner/hub";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const requestedSession = searchParams.get("session")?.trim();
  const sessionId = requestedSession || getOrCreateDefaultSession().id;

  if (!validateSession(sessionId)) {
    return NextResponse.json(
      { error: "Kode pairing tidak valid atau sudah kedaluwarsa" },
      { status: 404 }
    );
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;
  let pingInterval: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (eventName: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream already closed
        }
      };

      const unsubscribe = subscribe(sessionId, (scanEvent) => {
        sendEvent("scan", scanEvent);
      });

      sendEvent("connected", getSessionStatus(sessionId));

      pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          if (pingInterval) clearInterval(pingInterval);
        }
      }, 15_000);

      const closeStream = () => {
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Ignore double-close
        }
      };

      cleanup = closeStream;

      if (request.signal.aborted) {
        closeStream();
        return;
      }

      request.signal.addEventListener("abort", closeStream, { once: true });
    },
    cancel() {
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
