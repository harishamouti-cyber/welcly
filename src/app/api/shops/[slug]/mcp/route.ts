import { after } from "next/server";
import { getPages, getShop } from "@/lib/store";
import { DEMO_SLUG } from "@/lib/demo";
import { handleRpc } from "@/lib/mcp";
import { incrementShopMetric } from "@/lib/metrics";
import { sharedCache } from "@/lib/rate-limit";
import { HttpError, limited } from "@/lib/security";

/**
 * The shop's MCP server for AI tools (ChatGPT, Claude and others): POST JSON-RPC, stateless.
 * Public and read-only, like the product feed: only claimed (or the sample) chatbots that
 * aren't paused, and rate limited per caller via distributed Redis/Postgres rate limits.
 * See src/lib/mcp.ts.
 */
export const maxDuration = 30;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/** No server-sent stream: this server answers each request directly. */
export function GET() {
  return new Response("This MCP server answers POST requests.", { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const rpcError = (status: number, code: number, message: string) =>
    Response.json({ jsonrpc: "2.0", id: null, error: { code, message } }, { status, headers: CORS });
  const { slug } = await params;
  // The shop and the rate limit are looked up side by side; the shop is kept in L1 + shared
  // Upstash cache for 30 seconds so calls across serverless instances avoid repeat DB hits.
  const [shop, allowed] = await Promise.all([
    sharedCache(`shop:${slug}`, 30, () => getShop(slug)),
    limited(req, `mcp:${slug}`, 60, 60).then(
      () => true,
      (e) => {
        if (e instanceof HttpError) return false;
        throw e;
      },
    ),
  ]);
  if (!shop || (!shop.owner_id && shop.slug !== DEMO_SLUG) || shop.paused)
    return rpcError(404, -32001, "This shop has no public MCP server.");
  if (!allowed) return rpcError(429, -32002, "Too many requests. Please try again in a minute.");
  const raw = await req.text();
  if (raw.length > 65536) return rpcError(413, -32600, "Request too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return rpcError(400, -32700, "Parse error");
  }
  // Pages are read only when a tool needs them, once per request.
  const loadPages = () => sharedCache(`pages:${shop.id}`, 30, () => getPages(shop.id));
  const messages = Array.isArray(body) ? body.slice(0, 20) : [body];
  const replies = (await Promise.all(messages.map((m) => handleRpc(shop, loadPages, (m || {}) as never)))).filter(Boolean);

  // Record atomic MCP tool-call counts in background (zero added latency, no setup JSON race).
  const toolCalls = messages
    .map((m) => {
      const msg = m as { method?: string; params?: { name?: string } } | null;
      return msg?.method === "tools/call" && typeof msg.params?.name === "string"
        ? msg.params.name
        : null;
    })
    .filter((name): name is string => Boolean(name));
  if (toolCalls.length && shop.slug !== DEMO_SLUG) {
    try {
      after(async () => {
        await incrementShopMetric(shop.id, "mcp_call", { delta: toolCalls.length });
        const byTool = new Map<string, number>();
        for (const t of toolCalls) byTool.set(t, (byTool.get(t) || 0) + 1);
        await Promise.all(
          [...byTool.entries()].map(([name, delta]) =>
            incrementShopMetric(shop.id, `mcp:${name}`, { delta }),
          ),
        );
      });
    } catch {
      /* after() is unavailable in direct unit-test invocation outside Next.js request scope */
    }
  }

  if (!replies.length) return new Response(null, { status: 202, headers: CORS });
  return Response.json(Array.isArray(body) ? replies : replies[0], { headers: CORS });
}
