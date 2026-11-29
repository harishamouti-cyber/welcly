import { z } from "zod";
import { getLeads, getPages, getShop } from "@/lib/store";
import { listConversations, listKnowledge } from "@/lib/feature-store";
import { body, failure, HttpError, requireOwner, sameOrigin } from "@/lib/security";
import { adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";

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
    const [pages, conversations, leads, knowledge] = await Promise.all([
      getPages(shop.id),
      listConversations(shop.id),
      getLeads(shop.id),
      listKnowledge(shop.id),
    ]);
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
      conversations,
      leads,
    };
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
          older_than_days: z.number().int().min(1).max(3650).optional(),
        })
        .refine((v) => Boolean(v.email || v.older_than_days), {
          message: "Provide an email to erase or older_than_days to purge.",
        }),
    );

    let removedLeads = 0;
    let removedConversations = 0;

    if (hasDatabase) {
      if (data.email) {
        const cleanEmail = data.email.trim().toLowerCase();
        const { data: delLeads } = await adminDb()
          .from("leads")
          .delete()
          .eq("shop_id", shop.id)
          .ilike("email", cleanEmail)
          .select("id");
        removedLeads = delLeads?.length || 0;
        const { data: delConvs } = await adminDb()
          .from("shop_conversations")
          .delete()
          .eq("shop_id", shop.id)
          .ilike("handoff_email", cleanEmail)
          .select("id");
        removedConversations = delConvs?.length || 0;
      }
      if (data.older_than_days) {
        const cutoff = new Date(
          Date.now() - data.older_than_days * 86400_000,
        ).toISOString();
        const { data: oldConvs } = await adminDb()
          .from("shop_conversations")
          .delete()
          .eq("shop_id", shop.id)
          .lt("last_at", cutoff)
          .select("id");
        removedConversations += oldConvs?.length || 0;
        await adminDb()
          .from("messages")
          .delete()
          .eq("shop_id", shop.id)
          .lt("created_at", cutoff);
      }
    }

    return Response.json({
      ok: true,
      removed_leads: removedLeads,
      removed_conversations: removedConversations,
    });
  } catch (error) {
    return failure(error);
  }
}
