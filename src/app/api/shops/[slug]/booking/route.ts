import { shopZone } from "@/lib/hours";
import { z } from "zod";
import { getShop, updateShop } from "@/lib/store";
import { addService, addSlot, listBookings, listOpenSlots, listServices, listSlots } from "@/lib/booking";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const [services, slots, bookings, open] = await Promise.all([
      listServices(shop.id),
      listSlots(shop.id),
      listBookings(shop.id),
      listOpenSlots(shop.id),
    ]);
    return Response.json({
      services,
      slots,
      bookings,
      open,
      booking_link: shop.booking_link || "",
      hours_open: shop.hours_open || "",
      hours_close: shop.hours_close || "",
      hours_tz: shopZone(shop),
    });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const data = await body(
      req,
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("service"),
          name: z.string().trim().min(1).max(80),
          duration_min: z.coerce.number().int().min(10).max(480),
          price: z.string().trim().max(40).optional(),
        }),
        z.object({
          kind: z.literal("slot"),
          service_id: z.string().uuid(),
          starts_at: z.string().datetime(),
        }),
        z.object({
          kind: z.literal("settings"),
          booking_link: z.string().trim().max(500).optional(),
          hours_open: z.string().regex(/^\d{2}:\d{2}$/).or(z.literal("")).optional(),
          hours_close: z.string().regex(/^\d{2}:\d{2}$/).or(z.literal("")).optional(),
          hours_tz: z.string().trim().max(64).optional(),
        }),
      ]),
    );
    if (data.kind === "service") {
      const service = await addService({
        shopId: shop.id,
        name: data.name,
        durationMin: data.duration_min,
        price: data.price || null,
      });
      return Response.json({ service }, { status: 201 });
    }
    if (data.kind === "slot") {
      const starts = new Date(data.starts_at);
      if (Number.isNaN(starts.getTime()) || starts.getTime() < Date.now())
        throw new HttpError(400, "Choose a time in the future.");
      const slot = await addSlot({
        shopId: shop.id,
        serviceId: data.service_id,
        startsAt: starts.toISOString(),
      });
      return Response.json({ slot }, { status: 201 });
    }
    await updateShop(shop.id, {
      booking_link: data.booking_link || null,
      hours_open: data.hours_open || null,
      hours_close: data.hours_close || null,
      hours_tz: data.hours_tz || shopZone({ hours_tz: null, site_url: shop.site_url }),
    });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
