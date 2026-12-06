import { getPages, getShop } from "@/lib/store";
import { DEMO_SLUG } from "@/lib/demo";
import { handleRpc } from "@/lib/mcp";
import { HttpError, limited } from "@/lib/security";

/**
 * The shop's MCP server for AI tools (ChatGPT, Claude and others): POST JSON-RPC, stateless.
 * Public and read-only, like the product feed: only claimed (or the sample) chatbots that
 * aren't paused, and rate limited per caller. See src/lib/mcp.ts.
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
  const shop = await getShop(slug);
  if (!shop || (!shop.owner_id && shop.slug !== DEMO_SLUG) || shop.paused)
    return rpcError(404, -32001, "This shop has no public MCP server.");
  try {
    await limited(req, `mcp:${shop.id}`, 60, 60);
  } catch (e) {
    if (e instanceof HttpError) return rpcError(429, -32002, "Too many requests. Please try again in a minute.");
    throw e;
  }
  const raw = await req.text();
  if (raw.length > 65536) return rpcError(413, -32600, "Request too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return rpcError(400, -32700, "Parse error");
  }
  // Pages are read only when a tool needs them, once per request.
  let pages: ReturnType<typeof getPages> | null = null;
  const loadPages = () => (pages ??= getPages(shop.id));
  const messages = Array.isArray(body) ? body.slice(0, 20) : [body];
  const replies = (await Promise.all(messages.map((m) => handleRpc(shop, loadPages, (m || {}) as never)))).filter(Boolean);
  if (!replies.length) return new Response(null, { status: 202, headers: CORS });
  return Response.json(Array.isArray(body) ? replies : replies[0], { headers: CORS });
}
