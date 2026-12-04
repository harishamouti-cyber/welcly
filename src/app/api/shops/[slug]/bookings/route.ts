import { z } from "zod";
import { getShop, saveLead } from "@/lib/store";
import { createBooking } from "@/lib/booking";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { notifyOwner } from "@/lib/notify";
import { dispatchShopEvent } from "@/lib/hooks";
import { randomUUID } from "node:crypto";
import type { Lead } from "@/lib/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    if (shop.booking_enabled === false)
      throw new HttpError(400, "This chatbot is not taking bookings.");
    await limited(req, `book:${shop.id}`, 8, 3600);
    const data = await body(
      req,
      z.object({
        slot_id: z.string().uuid(),
        email: z.email().max(254),
        phone: z.string().trim().max(40).optional(),
        name: z.string().trim().max(80).optional(),
        note: z.string().trim().max(500).optional(),
        consent: z.literal(true, {
          error: "Please agree to be contacted about this booking.",
        }),
      }),
    );
    const booking = await createBooking({
      shopId: shop.id,
      slotId: data.slot_id,
      email: data.email,
      phone: data.phone || null,
      name: data.name || null,
      note: data.note || null,
    });
    const lead: Lead = {
      id: randomUUID(),
      shop_id: shop.id,
      email: data.email,
      phone: data.phone || null,
      kind: "visit",
      note: `Booking request ${booking.id.slice(0, 8)} for ${new Date(booking.created_at).toISOString()}${data.note ? `\n${data.note}` : ""}`,
      created_at: new Date().toISOString(),
      notification_status: "pending",
    };
    await saveLead(lead);
    await notifyOwner(shop, {
      ...lead,
      note: `Booking ${booking.slot_id}\n${lead.note}`,
    });
    void dispatchShopEvent(shop, "booking.created", {
      booking_id: booking.id,
      email: data.email,
      phone: data.phone || null,
      name: data.name || null,
      note: data.note || null,
    });
    return Response.json({ ok: true, booking_id: booking.id }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
