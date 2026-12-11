import { z } from "zod";
import { authClient } from "@/lib/supabase";
import { body, failure, HttpError, sameOrigin } from "@/lib/security";
import { isOpsEmail } from "@/lib/funnel";
import { appUrl } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Founder only: make a draft chatbot for a shop's website and return a demo link to send its
 * owner. Goes through the same "paste your site" path a shop owner uses (so it reads the site
 * the same way), without the founder's sign-in, so the chatbot stays an unclaimed draft that the
 * shop owner can keep with their own email.
 */
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const auth = await authClient();
    const user = auth ? (await auth.auth.getUser()).data.user : null;
    if (!isOpsEmail(user?.email)) throw new HttpError(404, "Not found.");
    const { url } = await body(req, z.object({ url: z.string().trim().min(3).max(500) }));

    const origin = new URL(req.url).origin;
    const res = await fetch(`${origin}/api/shops`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ url, allowed: true }),
      signal: AbortSignal.timeout(110000),
    });
    const created = (await res.json().catch(() => ({}))) as { slug?: string; pages?: number; error?: string };
    if (!res.ok || !created.slug) throw new HttpError(422, created.error || "Couldn't read this site.");
    // The draft's claim token rides on the cookie the paste route set for "this browser".
    const token = (res.headers.getSetCookie?.() || [])
      .map((c) => c.match(/^welcly-draft-[^=]+=([a-f0-9]{64})/)?.[1])
      .find(Boolean);
    if (!token) throw new HttpError(500, "The chatbot was made but its demo link is missing.");
    const base = appUrl.startsWith("http") ? appUrl : origin;
    return Response.json({
      slug: created.slug,
      pages: created.pages ?? 0,
      demo: `${base}/claim/${created.slug}/${token}`,
      chat: `${base}/a/${created.slug}`,
    });
  } catch (error) {
    return failure(error);
  }
}
