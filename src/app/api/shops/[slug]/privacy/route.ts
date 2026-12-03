import { recordAudit } from "@/lib/audit";
import { z } from "zod";
import { getLeads, getPages, getShop } from "@/lib/store";
import { listConversations, listKnowledge } from "@/lib/feature-store";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";
import { eraseVisitor, exportExtras, purgeOlderThan } from "@/lib/privacy";

export const runtime = "nodejs";

/** Export all shop data (excluding secrets/hashes) as portable JSON. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const [pages, conversations, leads, knowledge, extras] = await Promise.all([
      getPages(shop.id),
      listConversations(shop.id),
      getLeads(shop.id),
      listKnowledge(shop.id),
      exportExtras(shop.id),
    ]);
    // Each conversation with its messages, so the export holds the chats themselves.
    const byConversation = new Map<string, typeof extras.messages>();
    for (const m of extras.messages) {
      const key = String(m.conversation_id || "");
      if (!byConversation.has(key)) byConversation.set(key, []);
      byConversation.get(key)!.push(m);
    }
    const payload = {
      exported_at: new Date().toISOString(),
      shop: {
        slug: shop.slug,
        name: shop.name,
        site_url: shop.site_url,
        bot_name: shop.bot_name || "Mae",
        greeting: shop.greeting,
        plan: shop.plan || "draft",
        created_at: shop.created_at,
        retention_days: shop.setup?.retention_days ?? 0,
      },
      pages: pages.map((p) => ({
        title: p.title,
        url: p.url,
        fetched_at: p.fetched_at,
        text: p.text,
      })),
      knowledge,
      conversations: conversations.map((c) => ({ ...c, messages: byConversation.get(c.id) || [] })),
      leads,
      bookings: extras.bookings,
      answer_tests: extras.answer_tests,
    };
    await recordAudit(shop, "privacy.exported");
    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="welcly-${shop.slug}-export.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return failure(error);
  }
}

/** GDPR erasure: delete visitor leads & conversation handoffs by email, or purge old chats. */
export async function DELETE(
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
      z
        .object({
          email: z.email().max(254).optional(),
          phone: z.string().trim().regex(/^[+\d][\d\s().-]{6,24}$/, "Use a phone number with at least 7 digits.").optional(),
          older_than_days: z.number().int().min(1).max(3650).optional(),
        })
        .refine((v) => Boolean(v.email || v.phone || v.older_than_days), {
          message: "Give an email or phone number to erase, or a number of days to purge.",
        }),
    );

    const erased = data.email || data.phone
      ? await eraseVisitor(shop.id, { email: data.email, phone: data.phone })
      : { conversations: 0, messages: 0, leads: 0, bookings: 0 };
    const purged = data.older_than_days
      ? await purgeOlderThan(shop.id, new Date(Date.now() - data.older_than_days * 86400_000).toISOString())
      : 0;
    const removedLeads = erased.leads;
    const removedConversations = erased.conversations + purged;
    await recordAudit(shop, "privacy.erased", { by_email: Boolean(data.email), by_phone: Boolean(data.phone), older_than_days: data.older_than_days ?? null, conversations: removedConversations });
    return Response.json({
      ok: true,
      removed_leads: removedLeads,
      removed_conversations: removedConversations,
      removed_messages: erased.messages,
      removed_bookings: erased.bookings,
    });
  } catch (error) {
    return failure(error);
  }
}
