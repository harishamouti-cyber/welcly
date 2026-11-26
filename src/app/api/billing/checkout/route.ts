import { z } from "zod";
import { getShop } from "@/lib/store";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import { createCheckoutUrl } from "@/lib/billing";

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const data = await body(
      req,
      z.object({ slug: z.string().trim().min(1).max(90) }),
    );
    const shop = await getShop(data.slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const checkout = await createCheckoutUrl(shop, shop.notify_email);
    return Response.json(checkout);
  } catch (error) {
    return failure(error);
  }
}
