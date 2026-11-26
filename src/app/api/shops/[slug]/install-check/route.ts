import { getShop } from "@/lib/store";
import { failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { checkInstall, markSetup } from "@/lib/setup";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Owner asks "is it on my site yet?": fetch the home page and look for the script. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await limited(req, `install-check:${shop.id}`, 20, 3600);
    const result = await checkInstall(shop);
    if (result.found)
      await markSetup(shop, {
        widget_seen_at: new Date().toISOString(),
        widget_seen_host: result.host,
      });
    const seen = shop.setup?.widget_seen_at;
    return Response.json({
      found: result.found || Boolean(seen),
      host: shop.setup?.widget_seen_host || result.host,
      message: result.found
        ? `Found it on ${result.host}. Your chatbot is live.`
        : seen
          ? `Seen live on ${shop.setup?.widget_seen_host}.`
          : result.reachable
            ? `The script isn’t on ${result.host} yet. If you just added it, publish the change and check again. Added with a tag manager? Open your site once and it will show up here.`
            : `Couldn’t open ${result.host} just now. Try again in a minute.`,
    });
  } catch (error) {
    return failure(error);
  }
}
