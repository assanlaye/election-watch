import { NextRequest } from "next/server";
import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { liveElectionState, subscribeToLiveResults } from "@/lib/livePublicResults";
import { rateLimit } from "@/lib/rateLimit";
import { cacheGetOrSet } from "@/lib/ttlCache";

export const dynamic = "force-dynamic";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

let connections = 0;

export async function GET(req: NextRequest) {
  const electionId = req.nextUrl.searchParams.get("electionId");
  if (!electionId || !/^[a-zA-Z0-9_-]{1,96}$/.test(electionId)) {
    return withCors(req, new Response(null, { status: 400 }));
  }
  const admission = rateLimit(`results-stream:${clientIp(req.headers) || "anon"}`, 120);
  if (!admission.ok) {
    return withCors(req, new Response(null, {
      status: 429,
      headers: { "Retry-After": String(admission.retryAfterSec) },
    }));
  }
  if (connections >= 1_000) {
    return withCors(req, new Response(null, { status: 503 }));
  }
  const count = await cacheGetOrSet(
    `results-stream:${electionId}`,
    2_000,
    () => liveElectionState(electionId),
  );
  if (count === null || req.signal.aborted) {
    return withCors(req, new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    }));
  }

  const encoder = new TextEncoder();
  let dispose: (() => void) | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      connections++;
      let closed = false;
      let unsubscribe: (() => void) | undefined;
      const finish = (closeStream: boolean) => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        clearTimeout(timeout);
        unsubscribe?.();
        req.signal.removeEventListener("abort", abort);
        connections--;
        if (closeStream) controller.close();
      };
      const abort = () => finish(true);
      const send = (message: string) => {
        if (closed) return;
        if ((controller.desiredSize ?? 0) < -2) {
          finish(true);
          return;
        }
        controller.enqueue(encoder.encode(message));
      };
      const heartbeat = setInterval(() => send(": keep-alive\n\n"), 15_000);
      const timeout = setTimeout(abort, 55_000);
      dispose = () => finish(false);
      req.signal.addEventListener("abort", abort, { once: true });
      unsubscribe = subscribeToLiveResults(electionId, (totals) => {
        send(`data: ${JSON.stringify(totals)}\n\n`);
        if (!totals) abort();
      });
    },
    cancel() {
      dispose?.();
    },
  });
  return withCors(req, new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  }));
}
